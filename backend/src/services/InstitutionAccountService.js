const {contextFor,fail,pick}=require("./InstitutionPortalAuthService");
const {normalizeContractModules,simulationSource,activeInstitutionContract,BASE_MODULES,SIMULATION_SOURCES}=require("./institutionContract");
const {profilePatch,updateProfile}=require("./StaffInstitutionService");
const {hasStaffRole}=require("./staffRoles");
const {normalizeInstitutionSlug}=require("./institutionSlug");
const {updateInstitution}=require("./StaffManagementService");
const {PRICING_FIELDS,pricingShape,normalizePricingPatch}=require("./institutionPricing"); const ACTION="CONTRACT_ADDENDUM";
const contacts=["responsibleName","phone","city"];
const terms=[...PRICING_FIELDS,"seatLimit","moduleIds","billingCycle","pricePerStudentCents","planStatus","planStartsAt","planEndsAt"];
const selectProfile={institutionId:true,cnpj:true,...Object.fromEntries([...contacts,...terms,"updatedAt"].map(k=>[k,true]))};
const selectTerms=Object.fromEntries(terms.map(k=>[k,true]));
const selectRequest={id:true,status:true,payload:true,before:true,result:true,reason:true,createdAt:true,reviewedAt:true};
const serialize=v=>JSON.parse(JSON.stringify(v));
function manager(ctx){return ctx&&["ADMIN","MANAGER"].includes(ctx.member?.role);}
async function live(db,actor){
 if(!actor?.id||!actor?.institutionId)throw fail("Acesso não autorizado.",403);
 const ctx=await contextFor(db,actor.id,actor.institutionId);
 if(!manager(ctx))throw fail("Acesso exclusivo da gestão da instituição.",403);
 return ctx;
}
async function transaction(db,work,level="Serializable"){
 try{return await db.$transaction(work,{isolationLevel:level,maxWait:10000,timeout:30000});}
 catch(e){if(["P2002","P2034","P2025"].includes(e.code))throw fail("O registro foi alterado simultaneamente. Atualize e tente novamente.",409);throw e;}
}
async function audit(tx,ctx,action,targetId,details={}){
 return tx.staffAudit.create({data:{actorStudentId:ctx.institution.id,action,targetType:action==="INSTITUTION_CONTACT_UPDATED"?"INSTITUTION":"INSTITUTION_CHANGE_REQUEST",targetId,details:{...details,institutionId:ctx.institution.id,actorInstitutionMemberId:ctx.member.id}}});
}
const emptyContact={cnpj:null,responsibleName:null,phone:null,city:null,updatedAt:null};
function profileContact(profile){const p=profile??emptyContact;return {...Object.fromEntries(contacts.map(k=>[k,p[k]??null])),cnpj:p.cnpj??null,version:p.updatedAt?.toISOString()??null};}
async function getAccount(db,actor){
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor),profile=await tx.institutionProfile.findUnique({where:{institutionId:ctx.institution.id},select:selectProfile});
  return {institution:{id:ctx.institution.id,name:ctx.institution.name,code:ctx.institution.institutionCode,email:ctx.institution.email},contact:profileContact(profile),canChangeCode:ctx.member.isMaster===true&&ctx.member.role==="ADMIN"};
 },"RepeatableRead");
}
async function changeCode(db,actor,input){
 const body=pick(input,["institutionCode","currentCode"],{requireFields:true});
 const code=normalizeInstitutionSlug(body.institutionCode);
 if(typeof body.currentCode!=="string")throw fail("Atualize os dados antes de alterar o código.");
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor);
  if(ctx.member.isMaster!==true||ctx.member.role!=="ADMIN")throw fail("Apenas o master da instituição pode alterar o código.",403);
  if(ctx.institution.institutionCode!==body.currentCode)throw fail("O código foi atualizado. Entre novamente no endereço da escola.",409);
  if(code===ctx.institution.institutionCode)return {institutionCode:code,changed:false};
  const saved=await updateInstitution({$transaction:async fn=>fn(tx)},ctx.institution.id,ctx.institution.id,{institutionCode:code});
  await tx.staffAudit.create({data:{actorStudentId:ctx.institution.id,action:"INSTITUTION_MASTER_CODE_CHANGED",targetType:"INSTITUTION",targetId:ctx.institution.id,details:{actorInstitutionMemberId:ctx.member.id,previousInstitutionCode:body.currentCode,institutionCode:saved.institutionCode}}});
  return {institutionCode:saved.institutionCode,changed:true};
 });
}
function normalizeContact(patch){
 const input=pick(patch,[...contacts,"version"],{requireFields:true});
 if(!Object.hasOwn(input,"version")||(input.version!==null&&(typeof input.version!=="string"||!Number.isFinite(+new Date(input.version))||new Date(input.version).toISOString()!==input.version)))throw fail("Atualize o cadastro antes de salvar.");
 const values=Object.fromEntries(contacts.filter(k=>Object.hasOwn(input,k)).map(k=>[k,input[k]]));
 if(!Object.keys(values).length)throw fail("Informe ao menos um dado de contato.");
 // Reuse the staff contact field validators, without passing legal or contract fields.
 return {version:input.version,values:profilePatch({studentId:"contact-valid",active:true,role:"ADMIN"},{planStatus:"NOT_CONFIGURED"},values)};
}
async function updateContact(db,actor,input){
 const update=normalizeContact(input);
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor),id=ctx.institution.id;
  const previous=await tx.institutionProfile.findUnique({where:{institutionId:id},select:selectProfile});
  if((previous?.updatedAt?.toISOString()??null)!==update.version)throw fail("O cadastro foi atualizado. Recarregue antes de salvar.",409);
  const saved=await tx.institutionProfile.upsert({where:{institutionId:id},create:{institutionId:id,...update.values},update:update.values,select:selectProfile});
  await audit(tx,ctx,"INSTITUTION_CONTACT_UPDATED",id,{fields:Object.keys(update.values)});
  return {contact:profileContact(saved)};
 });
}
function effectiveModules(ids=[]){
 const normalized=normalizeContractModules(ids);
 if(simulationSource(normalized)==="BOTH"&&normalized.includes("simulados"))return [...BASE_MODULES.filter(k=>normalized.includes(k)),...SIMULATION_SOURCES];
 return normalized;
}
function validateRequest(input,current){
 const body=pick(input,["seatLimit","moduleIds","requestReason"],{requireFields:true});
 if(!activeInstitutionContract(current))throw fail("O aditivo exige contrato vigente. Entre em contato com o comercial para regularizar.",409);
 // An enrollment forecast is not a contracted capacity. Preserve the original for historical requests.
 const old=effectiveModules(current.moduleIds),next=effectiveModules(body.moduleIds);
 if(old.some(id=>!next.includes(id)))throw fail("Um aditivo não pode retirar recursos contratados.");
 if(next.every(id=>old.includes(id)))throw fail("Selecione ao menos um recurso adicional. Não é necessário aditivo para aumentar a quantidade de estudantes.");
 const reason=typeof body.requestReason==="string"?body.requestReason.trim():"";
 if(!reason||reason.length>500||/[\p{Cc}\p{Cf}]/u.test(reason.replace(/\r?\n/g,"")))throw fail("Informe o motivo do aditivo com até 500 caracteres.");
 return {seatLimit:current.seatLimit??null,moduleIds:next,requestReason:reason};
}
function addendumContact(ctx,profile){return {school:{name:ctx.institution.name,code:ctx.institution.institutionCode,email:ctx.institution.email||null,cnpj:profile?.cnpj||null,city:profile?.city||null,responsibleName:profile?.responsibleName||null,phone:profile?.phone||null},requester:{name:ctx.member.name,role:ctx.member.isMaster?"MASTER":ctx.member.role,email:ctx.member.email||null,phone:ctx.member.phone||null}};}
const safeRequest=row=>({id:row.id,status:row.status,payload:{seatLimit:row.payload.seatLimit,moduleIds:row.payload.moduleIds,requestReason:row.payload.requestReason},reason:row.reason,createdAt:row.createdAt,reviewedAt:row.reviewedAt,contact:row.before?.contact??null,approvedProfile:row.status==="APPROVED"&&row.result?.profile?Object.fromEntries(terms.map(k=>[k,row.result.profile[k]])):null});
async function listAddenda(db,actor,query={}){
 const pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):20;
 const page=typeof query.page==="string"&&/^\d+$/.test(query.page)?Number(query.page):query.page==null?1:query.page;
 if(!Number.isSafeInteger(page)||page<1||page>100000)throw fail("Página inválida.");
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor),where={action:ACTION,institutionId:ctx.institution.id};
  const [items,total,pending]=await Promise.all([tx.institutionChangeRequest.findMany({where,select:selectRequest,take:pageSize,skip:(page-1)*pageSize,orderBy:[{createdAt:"desc"},{id:"desc"}]}),tx.institutionChangeRequest.count({where}),tx.institutionChangeRequest.count({where:{...where,status:"PENDING"}})]);
  return {items:items.map(safeRequest),total,page,pageSize,pending};
 },"RepeatableRead");
}
async function requestAddendum(db,actor,input){
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor),id=ctx.institution.id;
  const profile=await tx.institutionProfile.findUnique({where:{institutionId:id},select:selectProfile});
  const payload=validateRequest(input,profile);
  const existing=await tx.institutionChangeRequest.findFirst({where:{action:ACTION,institutionId:id,status:"PENDING"},select:{id:true}});
  if(existing)throw fail("Já existe um aditivo pendente para esta instituição.",409);
  const row=await tx.institutionChangeRequest.create({data:{action:ACTION,institutionId:id,requestedBy:ctx.member.id,payload,before:serialize({institution:{id,name:ctx.institution.name},requester:{id:ctx.member.id,name:ctx.member.name,role:ctx.member.role},profile:Object.fromEntries(terms.map(k=>[k,profile[k]])),contact:addendumContact(ctx,profile)}),status:"PENDING"},select:selectRequest});
  await audit(tx,ctx,"INSTITUTION_ADDENDUM_REQUESTED",row.id,{seatLimit:payload.seatLimit,moduleIds:payload.moduleIds});
  return {request:safeRequest(row)};
 });
}
async function applyAddendum(tx,row,staff,input){
 if(staff?.active!==true||staff.removedAt||!hasStaffRole(staff,"ADMIN"))throw fail("Apenas o administrador do Vestibule pode aprovar aditivos.",403);
 const body=pick(input,["confirmContract","pricePerStudentCents",...PRICING_FIELDS],{requireFields:true});
 const pricingPatch=normalizePricingPatch(body);
 const hasRate=Object.hasOwn(body,"pricePerStudentCents")&&body.pricePerStudentCents!==null;
 const hasFixed=Number.isSafeInteger(pricingPatch.fixedAnnualCents);
 if(body.confirmContract!==true||!hasRate&&!hasFixed||hasRate&&(!Number.isSafeInteger(body.pricePerStudentCents)||body.pricePerStudentCents<0||body.pricePerStudentCents>100000000))throw fail("Confirme as condições do aditivo e informe o preço negociado.");
 const id=row.institutionId;
 // Resolve the original requester from the database again, not from an untrusted body.
 const ctx=await contextFor(tx,row.requestedBy,id);
 if(!manager(ctx))throw fail("O solicitante não possui acesso ativo de gestor. Rejeite e solicite novo envio.",409);
 const profile=await tx.institutionProfile.findUnique({where:{institutionId:id},select:selectTerms});
 if(!profile||!row.before?.profile||JSON.stringify(terms.filter(k=>k!=="seatLimit").map(k=>serialize(({...profile,...pricingShape(profile)})[k])))!==JSON.stringify(terms.filter(k=>k!=="seatLimit").map(k=>(({...row.before.profile,...pricingShape(row.before.profile)})[k]))))throw fail("O contrato mudou desde o envio. Rejeite e solicite um novo aditivo.",409);
 const payload=validateRequest(row.payload,profile);
 const bound={$transaction:async fn=>fn(tx)};
 return updateProfile(bound,staff,id,{moduleIds:payload.moduleIds,...pricingPatch,...(Object.hasOwn(body,"pricePerStudentCents")?{pricePerStudentCents:body.pricePerStudentCents}:{})});
}
module.exports={ACTION,getAccount,updateContact,changeCode,listAddenda,requestAddendum,applyAddendum,validateRequest,effectiveModules,normalizeContact,addendumContact};
