const management = require("./StaffManagementService");
const institutions = require("./StaffInstitutionService");
const account = require("./InstitutionAccountService");
const {hasStaffRole} = require("./staffRoles");

const {PRICING_FIELDS,PRICING_SELECT,pricingShape}=require("./institutionPricing"); const ACTION_FIELDS=Object.freeze({
 CREATE_INSTITUTION:[...PRICING_FIELDS,"name","email","institutionCode","pricePerStudentCents","billingCycle","seatLimit","moduleIds","cnpj","city","responsibleName","phone"],
 UPDATE_INSTITUTION:["name","email","institutionCode","status"],
 UPDATE_PROFILE:[...PRICING_FIELDS,"cnpj","city","phone","responsibleName","seatLimit","moduleIds","billingCycle","pricePerStudentCents","planStatus","planStartsAt","planEndsAt"],
 CREATE_TEAM:["name","email","phone","role","active"],
 UPDATE_TEAM:["name","email","phone","role","active"],
 ASSIGN_SIMULATION:["simulationId"],UNASSIGN_SIMULATION:[],UPDATE_LEAD:["status"],
 CONVERT_LEAD:[...PRICING_FIELDS,"name","email","institutionCode","pricePerStudentCents","billingCycle","seatLimit","moduleIds","cnpj","city","responsibleName","phone"],ARCHIVE_LEAD:[]
});
const ACTIONS=[...Object.keys(ACTION_FIELDS),account.ACTION];
const STATUSES=["PENDING","APPROVED","REJECTED"];
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const validId=value=>typeof value==="string"&&value.length>=1&&value.length<=120&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
const plain=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const serialize=value=>value==null?null:JSON.parse(JSON.stringify(value));
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
 return value;
}
const snapshotPricing=value=>value?.profile?{...value,profile:{...value.profile,...pricingShape(value.profile)}}:value; const same=(a,b)=>JSON.stringify(canonical(snapshotPricing(a)))===JSON.stringify(canonical(snapshotPricing(b)));
const idOrNull=value=>value==null?null:validId(value)?value:(()=>{throw fail("Identificador inválido.");})();
const staffOk=staff=>staff?.active===true&&!staff.removedAt&&validId(staff.studentId);
function guard(staff,role){
 if(!staffOk(staff)||!hasStaffRole(staff,...(role==="QUEUE"?["SALES"]:role==="ADMIN"?["ADMIN"]:["ADMIN","SALES"])))throw fail("Acesso não autorizado.",403);
 if(role==="QUEUE"&&hasStaffRole(staff,"ADMIN"))throw fail("Acesso não autorizado.",403);
 return staff.studentId;
}
const staffSelect={studentId:true,role:true,roles:true,active:true,removedAt:true,displayName:true,student:{select:{id:true,name:true,role:true,status:true}}};
async function activeStaff(tx,id,role){
 const staff=await tx.staffAccess.findUnique({where:{studentId:id},select:staffSelect});
 guard(staff,role);
 if(staff.student?.id!==id||staff.student?.role!=="STUDENT"||staff.student?.status!=="ACTIVE")throw fail("O colaborador não possui acesso ativo.",403);
 return staff;
}
const transaction=async(db,fn,isolationLevel="Serializable")=>{
 try{return await db.$transaction(fn,{isolationLevel,maxWait:10000,timeout:30000});}
 catch(error){if(["P2002","P2034"].includes(error.code))throw fail("Alteração concorrente ou registro duplicado. Atualize e tente novamente.",409);throw error;}
};
const audit=(tx,actor,action,targetId,details)=>tx.staffAudit.create({data:{actorStudentId:actor,action,targetType:"INSTITUTION_CHANGE_REQUEST",targetId,details}});
function normalizeEnvelope(action,envelope){
 if(typeof action!=="string"||!Object.hasOwn(ACTION_FIELDS,action)||!plain(envelope)||Object.keys(envelope).some(key=>!["institutionId","resourceId","payload"].includes(key)))throw fail("Solicitação inválida.");
 const institutionId=idOrNull(envelope.institutionId);
 let resourceId=idOrNull(envelope.resourceId);
 const body=envelope.payload;
 if(!plain(body)||Object.keys(body).some(key=>!ACTION_FIELDS[action].includes(key)))throw fail("Dados da solicitação inválidos.");
 if(!["UNASSIGN_SIMULATION","ARCHIVE_LEAD"].includes(action)&&Object.keys(body).length===0)throw fail("Informe os dados da alteração.");
 for(const [key,value] of Object.entries(body)){
   if(key==="moduleIds"){
     if(!Array.isArray(value)||value.some(item=>typeof item!=="string"))throw fail("Selecione módulos válidos.");
   }else if(value!==null&&typeof value!=="string"&&typeof value!=="boolean"&&!(typeof value==="number"&&Number.isFinite(value)))throw fail("Dados da solicitação inválidos.");
 }
 const payload=serialize(body);
 if(Buffer.byteLength(JSON.stringify(payload),"utf8")>24000)throw fail("A solicitação excede o tamanho permitido.");
 if(action==="ASSIGN_SIMULATION"){
   if(!validId(payload.simulationId)||resourceId&&resourceId!==payload.simulationId)throw fail("Identificador de simulado inválido.");
   resourceId=payload.simulationId;
 }
 const withInstitution=!["CREATE_INSTITUTION","UPDATE_LEAD","CONVERT_LEAD","ARCHIVE_LEAD"].includes(action);
 const withResource=["UPDATE_TEAM","ASSIGN_SIMULATION","UNASSIGN_SIMULATION","UPDATE_LEAD","CONVERT_LEAD","ARCHIVE_LEAD"].includes(action);
 if(Boolean(institutionId)!==withInstitution||Boolean(resourceId)!==withResource)throw fail("Identificadores da solicitação inválidos.");
 return {action,institutionId,resourceId,payload};
}
const institutionFields={id:true,name:true,email:true,status:true,institutionCode:true,updatedAt:true};
const profileFields={...PRICING_SELECT,institutionId:true,cnpj:true,city:true,phone:true,responsibleName:true,seatLimit:true,moduleIds:true,billingCycle:true,pricePerStudentCents:true,planStatus:true,planStartsAt:true,planEndsAt:true,updatedAt:true};
const teamFields={id:true,institutionId:true,name:true,email:true,phone:true,role:true,active:true,updatedAt:true};
const simulationFields={id:true,title:true,subject:true,requiredPlan:true,published:true,reviewStatus:true,updatedAt:true};
const leadFields={id:true,institutionName:true,status:true,archivedAt:true,convertedInstitutionId:true,updatedAt:true};
async function snapshot(tx,record){
 const {action,institutionId,resourceId}=record;
 if(action==="CREATE_INSTITUTION")return null;
 if(["UPDATE_LEAD","CONVERT_LEAD","ARCHIVE_LEAD"].includes(action)){
   const lead=await tx.enterpriseLead.findUnique({where:{id:resourceId},select:action==="CONVERT_LEAD"?{...leadFields,email:true,institutionEmail:true,cnpj:true,city:true,address:true,role:true,representativeName:true,whatsapp:true,studentCount:true,moduleIds:true,billingCycle:true,pricePerStudentCents:true,totalCents:true}:leadFields});
   if(!lead)throw fail("Solicitação comercial não encontrada.",404);
   return serialize({lead});
 }
 const institution=await tx.student.findFirst({where:{id:institutionId,role:"INSTITUTION",status:{not:"DELETED"},deletedAt:null},select:institutionFields});
 if(!institution)throw fail("Instituição não encontrada.",404);
 const before={institution};
 if(action==="UPDATE_PROFILE")before.profile=await tx.institutionProfile.findUnique({where:{institutionId},select:profileFields});
 if(action==="UPDATE_TEAM"){
   before.member=await tx.institutionTeamMember.findFirst({where:{id:resourceId,institutionId},select:teamFields});
   if(!before.member)throw fail("Contato institucional não encontrado.",404);
 }
 if(["ASSIGN_SIMULATION","UNASSIGN_SIMULATION"].includes(action)){
   before.simulation=await tx.simulation.findUnique({where:{id:resourceId,ownerInstitutionId:null},select:simulationFields});
   if(!before.simulation)throw fail("Simulado não encontrado.",404);
   before.association=await tx.institutionSimulation.findUnique({where:{institutionId_simulationId:{institutionId,simulationId:resourceId}},select:{createdAt:true}});
 }
 return serialize(before);
}
function ensureAssociationChange(record,before){
 if(record.action==="ASSIGN_SIMULATION"&&before.association)throw fail("Este simulado já está vinculado à instituição.",409);
 if(record.action==="UNASSIGN_SIMULATION"&&!before.association)throw fail("Este simulado não está vinculado à instituição.",409);
}
// Existing operations are all database-only. This adapter binds their transaction callback
// to our outer, serializable transaction instead of letting them commit independently.
const bound=tx=>({$transaction:async work=>{if(typeof work!=="function")throw fail("Operação inválida.",500);return work(tx);}});
async function apply(tx,record,staff,trialOption={}){
 const db=bound(tx),actor=staff.studentId,{action,payload,institutionId,resourceId}=record;
 switch(action){
 case "CREATE_INSTITUTION":return {item:await management.createInstitution(db,actor,{...payload,...(trialOption.durationDays!==undefined?{trialDurationDays:trialOption.durationDays}:{})},{trialAdmin:trialOption.admin})};
 case "UPDATE_INSTITUTION":return {item:await management.updateInstitution(db,actor,institutionId,payload)};
 case "UPDATE_PROFILE":return institutions.updateProfile(db,staff,institutionId,payload);
 case "CREATE_TEAM":return institutions.createTeamMember(db,staff,institutionId,payload);
 case "UPDATE_TEAM":return institutions.updateTeamMember(db,staff,institutionId,resourceId,payload);
 case "ASSIGN_SIMULATION":return institutions.assignSimulation(db,staff,institutionId,payload);
 case "UNASSIGN_SIMULATION":return institutions.unassignSimulation(db,staff,institutionId,resourceId);
 case "UPDATE_LEAD":return {item:await management.updateLead(db,actor,resourceId,payload)};
 case "CONVERT_LEAD":return {item:await management.convertLead(db,actor,resourceId,{...payload,...(trialOption.durationDays!==undefined?{trialDurationDays:trialOption.durationDays}:{})},{trialAdmin:trialOption.admin})};
 case "ARCHIVE_LEAD":return {item:await management.archiveLead(db,actor,resourceId)};
 default:throw fail("Solicitação inválida.");
 }
}
async function preflight(tx,record,staff){
 // Static PostgreSQL savepoint. Every write (including the underlying audit) is undone,
 // regardless of validation or database failure. Never apply an external effect here.
 await tx.$executeRawUnsafe("SAVEPOINT institution_approval_preflight");
 let result;
 try{result=await apply(tx,record,staff);}
 finally{
   await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT institution_approval_preflight");
   await tx.$executeRawUnsafe("RELEASE SAVEPOINT institution_approval_preflight");
 }
 if(["CREATE_INSTITUTION","UPDATE_INSTITUTION","CONVERT_LEAD"].includes(record.action)){
   if(["CREATE_INSTITUTION","CONVERT_LEAD"].includes(record.action)||Object.hasOwn(record.payload,"institutionCode"))record.payload.institutionCode=result.item.institutionCode;
   if(Object.hasOwn(record.payload,"email"))record.payload.email=result.item.email;
   if(Object.hasOwn(record.payload,"name"))record.payload.name=result.item.name;
 }
}
async function duplicatePending(tx,record){
 const {action,institutionId,resourceId,payload}=record;
 const payloadFilter=action==="CREATE_INSTITUTION"?{path:["email"],equals:payload.email}:{equals:payload};
 const terminalLead=["CONVERT_LEAD","ARCHIVE_LEAD"].includes(action);
 const duplicate=await tx.institutionChangeRequest.findFirst({where:terminalLead?{action:{in:["CONVERT_LEAD","ARCHIVE_LEAD"]},resourceId,status:"PENDING"}:{action,institutionId,resourceId,status:"PENDING",payload:payloadFilter},select:{id:true}});
 if(duplicate)throw fail("Já existe uma solicitação pendente para esta alteração.",409);
}
const selectFields={id:true,action:true,institutionId:true,resourceId:true,requestedBy:true,payload:true,before:true,status:true,reviewedAt:true,reviewedBy:true,reason:true,result:true,createdAt:true,updatedAt:true};
function resourceName(item){
 const before=item.before||{},payload=item.payload||{};
 if(["UPDATE_LEAD","CONVERT_LEAD","ARCHIVE_LEAD"].includes(item.action))return before.lead?.institutionName||null;
 if(["CREATE_TEAM","UPDATE_TEAM"].includes(item.action))return item.result?.item?.name||payload.name||before.member?.name||null;
 if(["ASSIGN_SIMULATION","UNASSIGN_SIMULATION"].includes(item.action))return before.simulation?.title||null;
 return null;
}
async function enrich(db,rows){
 const ids=[...new Set(rows.flatMap(row=>[row.requestedBy,row.reviewedBy,row.institutionId]).filter(Boolean))];
 const people=ids.length?await db.student.findMany({where:{id:{in:ids}},select:{id:true,name:true}}):[];
 const names=new Map(people.map(row=>[row.id,row.name]));
 return rows.map(row=>({...row,requesterName:row.action===account.ACTION?row.before?.requester?.name||"Gestor da instituição":names.get(row.requestedBy)||null,reviewerName:row.result?.reviewer?.name||names.get(row.reviewedBy)||null,institutionName:(row.action===account.ACTION?row.before?.institution?.name:null)||names.get(row.institutionId)||row.before?.institution?.name||row.before?.lead?.institutionName||(row.action==="CREATE_INSTITUTION"?row.payload?.name:null)||null,resourceName:resourceName(row)}));
}
async function queueInstitutionChange(db,staff,action,envelope){
 const actor=guard(staff,"QUEUE");
 const record=normalizeEnvelope(action,envelope);
 return transaction(db,async tx=>{
   const currentStaff=await activeStaff(tx,actor,"QUEUE");
   const before=await snapshot(tx,record);
   ensureAssociationChange(record,before);
   await preflight(tx,record,currentStaff);
   await duplicatePending(tx,record);
   const row=await tx.institutionChangeRequest.create({data:{...record,requestedBy:actor,status:"PENDING",...(before===null?{}:{before})},select:selectFields});
   await audit(tx,actor,"INSTITUTION_CHANGE_REQUEST_SUBMITTED",row.id,{action,institutionId:row.institutionId,resourceId:row.resourceId});
   return {queued:true,request:(await enrich(tx,[row]))[0]};
 });
}
function listQuery(query){
 if(!plain(query))throw fail("Filtros inválidos.");
 const integer=(value,fallback,max)=>{
   if(value==null||value==="")return fallback;
   if(!["string","number"].includes(typeof value)||!/^\d+$/.test(String(value))||!Number.isSafeInteger(Number(value))||Number(value)<1||Number(value)>max)throw fail("Paginação inválida.");
   return Number(value);
 };
 const page=integer(query.page,1,1000000),pageSize=integer(query.pageSize,20,100);
 const status=query.status==null||query.status===""?null:query.status;
 if(status!==null&&!STATUSES.includes(status))throw fail("Estado de aprovação inválido.");
 if(query.search!=null&&typeof query.search!=="string")throw fail("Pesquisa inválida.");
 const search=(query.search||"").trim().slice(0,100);
 return {page,pageSize,status,search};
}
const scopeOf=staff=>hasStaffRole(staff,"ADMIN")?{}:{OR:[{requestedBy:staff.studentId},{action:account.ACTION}]};
async function matches(tx,search){
 if(!search)return {};
 const contains={contains:search,mode:"insensitive"};
 const people=await tx.student.findMany({where:{name:contains},select:{id:true},take:1000});
 const ids=people.map(row=>row.id);
 const actions=ACTIONS.filter(action=>action.includes(search.toUpperCase())||action===account.ACTION&&/aditiv|contrato/i.test(search));
 const paths=[["name"],["email"],["institutionCode"]];
 const versions=[["institution","name"],["requester","name"],["member","name"],["simulation","title"],["lead","institutionName"]];
 return {OR:[
   {id:contains},{institutionId:contains},{resourceId:contains},{requestedBy:contains},
   ...(ids.length?[{requestedBy:{in:ids}},{reviewedBy:{in:ids}},{institutionId:{in:ids}}]:[]),
   ...(actions.length?[{action:{in:actions}}]:[]),
   ...paths.map(path=>({payload:{path,string_contains:search,mode:"insensitive"}})),
   ...versions.map(path=>({before:{path,string_contains:search,mode:"insensitive"}})),{result:{path:["reviewer","name"],string_contains:search,mode:"insensitive"}}
 ]};
}
async function listInstitutionChanges(db,staff,query={}){
 guard(staff,"READ");
 const {page,pageSize,status,search}=listQuery(query);
 return transaction(db,async tx=>{
   const base={AND:[scopeOf(staff),await matches(tx,search)]};
   const where={...base,...(status?{status}:{})};
   const [rows,total,grouped]=await Promise.all([
     tx.institutionChangeRequest.findMany({where,select:selectFields,skip:(page-1)*pageSize,take:pageSize,orderBy:[{createdAt:"desc"},{id:"asc"}]}),
     tx.institutionChangeRequest.count({where}),
     tx.institutionChangeRequest.groupBy({by:["status"],where:base,_count:{_all:true}})
   ]);
   const stats={PENDING:0,APPROVED:0,REJECTED:0};
   for(const group of grouped)if(STATUSES.includes(group.status))stats[group.status]=group._count._all;
   return {items:await enrich(tx,rows),total,page,pageSize,stats};
 },"RepeatableRead");
}

async function listApprovedAddenda(db,staff,query={}){
 guard(staff,"ADMIN");
 const {page,pageSize,search}=listQuery(query);
 return transaction(db,async tx=>{
  const where={action:account.ACTION,status:"APPROVED",AND:[await matches(tx,search)]};
  const [rows,total]=await Promise.all([tx.institutionChangeRequest.findMany({where,select:selectFields,skip:(page-1)*pageSize,take:pageSize,orderBy:[{reviewedAt:"desc"},{id:"desc"}]}),tx.institutionChangeRequest.count({where})]);
  return {items:await enrich(tx,rows),total,page,pageSize};
 },"RepeatableRead");
}
async function getInstitutionChange(db,staff,id){
 guard(staff,"READ");if(!validId(id))throw fail("Identificador inválido.");
 return transaction(db,async tx=>{
   const row=await tx.institutionChangeRequest.findFirst({where:{id,...scopeOf(staff)},select:selectFields});
   if(!row)throw fail("Solicitação de aprovação não encontrada.",404);
   return {request:(await enrich(tx,[row]))[0]};
 },"RepeatableRead");
}
async function lockPending(tx,id){
 if(!validId(id))throw fail("Identificador inválido.");
 await tx.$queryRaw`SELECT "id" FROM "InstitutionChangeRequest" WHERE "id" = ${id} FOR UPDATE`;
 const row=await tx.institutionChangeRequest.findUnique({where:{id},select:selectFields});
 if(!row)throw fail("Solicitação de aprovação não encontrada.",404);
 if(row.status!=="PENDING")throw fail("Esta solicitação já foi analisada.",409);
 return row;
}
const auditDetails=row=>({action:row.action,requestedBy:row.requestedBy,institutionId:row.institutionId,resourceId:row.resourceId});
async function approveInstitutionChange(db,staff,id,input={}){
 const reviewerId=guard(staff,"ADMIN");
 return transaction(db,async tx=>{
   const reviewer=await activeStaff(tx,reviewerId,"ADMIN");
   const row=await lockPending(tx,id);
   if(row.action===account.ACTION){
      const applied=await account.applyAddendum(tx,row,reviewer,input);
      const updated=await tx.institutionChangeRequest.update({where:{id:row.id},data:{status:"APPROVED",reviewedAt:new Date(),reviewedBy:reviewerId,reason:null,result:serialize({...applied,reviewer:{id:reviewerId,name:reviewer.displayName||reviewer.student?.name||null}})},select:selectFields});
      await audit(tx,reviewerId,"INSTITUTION_CHANGE_REQUEST_APPROVED",row.id,auditDetails(updated));
      return {request:(await enrich(tx,[updated]))[0]};
   }
   const requester=await activeStaff(tx,row.requestedBy,"QUEUE");
   const record=normalizeEnvelope(row.action,{institutionId:row.institutionId,resourceId:row.resourceId,payload:row.payload});
   let current;
   try{current=await snapshot(tx,record);}
   catch(error){if([404,409].includes(error.status))throw fail("Os dados da instituição mudaram desde a solicitação. Revise ou rejeite a solicitação.",409);throw error;}
   if(!same(current,row.before))throw fail("Os dados da instituição mudaram desde a solicitação. Revise ou rejeite a solicitação.",409);
   ensureAssociationChange(record,current);
   const hasTrial=input&&Object.hasOwn(input,"trialDurationDays");
   if(hasTrial&&!["CREATE_INSTITUTION","CONVERT_LEAD"].includes(row.action))throw fail("O teste está disponível somente para cadastro institucional.");
   const durationDays=hasTrial?require("./InstitutionTrialService").validateTrialDuration(reviewer,input.trialDurationDays):undefined;
   const applied=await apply(tx,record,requester,{durationDays,admin:reviewer});
   const {temporaryPassword,temporaryPasswordExpiresAt,...safeItem}=applied.item||{}; const result=serialize(applied.item?{...applied,item:safeItem}:applied);
   const updated=await tx.institutionChangeRequest.update({where:{id:row.id},data:{
     status:"APPROVED",reviewedAt:new Date(),reviewedBy:reviewerId,reason:null,result,
     ...(["CREATE_INSTITUTION","CONVERT_LEAD"].includes(row.action)?{institutionId:applied.item.id}:{}),
     ...(row.action==="CREATE_TEAM"?{resourceId:applied.item.id}:{})
   },select:selectFields});
   await audit(tx,reviewerId,"INSTITUTION_CHANGE_REQUEST_APPROVED",row.id,auditDetails(updated));
   return {request:(await enrich(tx,[updated]))[0],...(temporaryPassword?{temporaryPassword,temporaryPasswordExpiresAt}:{})};
 });
}
async function rejectInstitutionChange(db,staff,id,input){
 const reviewerId=guard(staff,"ADMIN");
 if(!plain(input)||Object.keys(input).some(key=>key!=="reason")||typeof input.reason!=="string"||!input.reason.trim()||input.reason.trim().length>500||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(input.reason))throw fail("Informe o motivo da rejeição com até 500 caracteres.");
 const reason=input.reason.trim();
 return transaction(db,async tx=>{
   await activeStaff(tx,reviewerId,"ADMIN");
   const row=await lockPending(tx,id);
   const updated=await tx.institutionChangeRequest.update({where:{id:row.id},data:{status:"REJECTED",reviewedAt:new Date(),reviewedBy:reviewerId,reason},select:selectFields});
   await audit(tx,reviewerId,"INSTITUTION_CHANGE_REQUEST_REJECTED",row.id,auditDetails(updated));
   return {request:(await enrich(tx,[updated]))[0]};
 });
}
module.exports={listApprovedAddenda,queueInstitutionChange,listInstitutionChanges,getInstitutionChange,approveInstitutionChange,rejectInstitutionChange,normalizeEnvelope,ACTIONS,STATUSES};
