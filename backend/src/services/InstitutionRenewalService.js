const {createHash}=require("node:crypto");
const {hasStaffRole}=require("./staffRoles");
const {normalizeContractModules,trialModules,MODULES}=require("./institutionContract");
const {normalizePricingPatch,validatePricing,pricingShape,computePricing,PRICING_SELECT}=require("./institutionPricing");
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const kinds=["CONTRACT","PAYMENT_INSTRUCTIONS","PAYMENT_PROOF","RECEIPT"],visible=["PROPOSED","AWAITING_PAYMENT","PAID_SCHEDULED","ACTIVE"],paid=["PAID_SCHEDULED","ACTIVE"];
const validId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,120}$/.test(id);
const asDate=v=>v&&Number.isFinite(+new Date(v))?new Date(v):null;
const iso=v=>asDate(v)?.toISOString()??null;
const strict=(input,fields)=>{if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!fields.includes(k)))throw fail("Dados inválidos.");return input;};
const confirm=input=>{strict(input,["confirmed"]);if(input.confirmed!==true)throw fail("Confirme esta operação.");};
const staffGuard=(staff,admin=false)=>{if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,...(admin?["ADMIN"]:["ADMIN","SALES"])))throw fail("Acesso não autorizado.",403);return staff.studentId;};
const tenantGuard=(member,admin=false)=>{if(!member?.active||!member.id||!member.institutionId||!(admin?["ADMIN"]:["ADMIN","MANAGER"]).includes(member.role)||member.mustChangePassword===true)throw fail("Acesso não autorizado.",403);return member.institutionId;};
async function transaction(db,work){
 try{return typeof db.$transaction==="function"?await db.$transaction(work,{isolationLevel:"Serializable",maxWait:10000,timeout:30000}):await work(db);}
 catch(e){if(["P2002","P2034","P2025"].includes(e.code))throw fail("Registro atualizado. Recarregue e confira a renovação.",409);throw e;}
}
const profileSelect={institutionId:true,createdAt:true,cnpj:true,...PRICING_SELECT,seatLimit:true,moduleIds:true,billingCycle:true,pricePerStudentCents:true,planStatus:true,planStartsAt:true,planEndsAt:true,trialStartsAt:true,trialEndsAt:true,trialSelectedModuleIds:true,trialRequestedAt:true,institution:{select:{id:true,name:true,status:true,role:true,deletedAt:true,createdAt:true}}};
const documentSelect={kind:true,size:true,createdAt:true};
const include={profile:{select:{institution:{select:{name:true}}}},documents:{select:documentSelect}};
function source(profile,type,now=new Date()){
 if(!profile||profile.institution?.role!=="INSTITUTION"||profile.institution?.status!=="ACTIVE"||profile.institution?.deletedAt)return null;
 const s=asDate(profile.planStartsAt),e=asDate(profile.planEndsAt),ts=asDate(profile.trialStartsAt),te=asDate(profile.trialEndsAt);
 const time=+now;
 if(type==="TRIAL"){
  if(!ts||!te||+ts>=+te||+te>time||(["ACTIVE","ENDED","SUSPENDED"].includes(profile.planStatus)&&(!e||+e>+ts)))return null;
 }else if(type==="INITIAL"){if(ts||te||!["NOT_CONFIGURED","PROPOSED"].includes(profile.planStatus)||!asDate(profile.institution.createdAt??profile.createdAt))return null;}else if(type==="ANNUAL"){
  if(profile.billingCycle!=="annual"||!["ACTIVE","ENDED"].includes(profile.planStatus)||!s||!e||+s>=+e||+s>time||+e>time+30*86400000)return null;
 }else return null;
 const endsAt=type==="TRIAL"?te:type==="INITIAL"?asDate(profile.institution.createdAt??profile.createdAt):e;
 // Compare the full source entitlement and commercial terms before activation.
 const fingerprint=createHash("sha256").update(JSON.stringify([type,profile.institutionId,profile.planStatus,iso(s),iso(e),profile.billingCycle,profile.seatLimit,profile.pricePerStudentCents,pricingShape(profile),[...(profile.moduleIds||[])].sort(),iso(ts),iso(te)])).digest("hex");
 return {sourceEndsAt:endsAt,sourceFingerprint:fingerprint};
}
function termDates(sourceEndsAt,billingCycle,now=new Date()){
 const startsAt=new Date(Math.max(+new Date(sourceEndsAt),+now)),months=billingCycle==="annual"?12:1;
 const endsAt=new Date(startsAt);const day=endsAt.getUTCDate();
 endsAt.setUTCDate(1);endsAt.setUTCMonth(endsAt.getUTCMonth()+months);
 const last=new Date(Date.UTC(endsAt.getUTCFullYear(),endsAt.getUTCMonth()+1,0)).getUTCDate();
 endsAt.setUTCDate(Math.min(day,last));return {startsAt,endsAt};
}
function normalizeProposal(input,type,{checkAvailability=true}={}){
 const body=strict(input,["moduleIds","seatLimit","billingCycle","pricePerStudentCents","pricingMode","fixedAnnualCents","discountBasisPoints","discountCents"]);
 const moduleIds=normalizeContractModules(body.moduleIds);
 if(!moduleIds.length||moduleIds.some(id=>!(checkAvailability?trialModules():MODULES).includes(id)))throw fail("Selecione ao menos um recurso disponível.");
 if(!["monthly","annual"].includes(body.billingCycle)||type==="ANNUAL"&&body.billingCycle!=="annual")throw fail("A renovação anual exige modalidade anual.");
 const price=body.pricePerStudentCents??null,seatLimit=body.seatLimit??null;
 const pricing={...pricingShape(null),...normalizePricingPatch(body)};
 if(seatLimit!==null&&(!Number.isSafeInteger(seatLimit)||seatLimit<1||seatLimit>100000)||pricing.pricingMode==="PER_STUDENT"&&seatLimit===null)throw fail("Informe uma previsão entre 1 e 100.000 alunos.");
 const proposal={moduleIds,seatLimit,billingCycle:body.billingCycle,pricePerStudentCents:price,...pricing};
 validatePricing(proposal,{requirePrice:true});
 const totalCents=computePricing(proposal,seatLimit??0).netCycleCents;
 if(!Number.isSafeInteger(totalCents)||totalCents<=0)throw fail("A renovação com pagamento exige um valor positivo. Contrato gratuito requer outro fluxo de autorização.");
 return {...proposal,totalCents};
}
function validatedSavedProposal(row,{checkAvailability=true}={}){
 if(!row.proposal)throw fail("Salve a proposta antes de continuar.",409);
 const {totalCents,...terms}=row.proposal;
 const p=normalizeProposal(terms,row.sourceType,{checkAvailability});
 if(totalCents!==p.totalCents||!Number.isSafeInteger(totalCents)||totalCents<0)throw fail("Proposta divergente. Revise os valores.",409);
 return p;
}
function publicRow(row,tenant=false){
 const docs=(row.documents||[]).filter(d=>!tenant||d.kind==="CONTRACT"||d.kind==="PAYMENT_INSTRUCTIONS"&&["AWAITING_PAYMENT",...paid].includes(row.status)||d.kind==="PAYMENT_PROOF"&&["AWAITING_PAYMENT",...paid].includes(row.status)||d.kind==="RECEIPT"&&paid.includes(row.status));
 const {profile,sourceFingerprint,createdBy,approvedBy,paidBy,paymentReference,paidAmountCents,...safe}=row;
 return {...safe,paidAmountCents:paidAmountCents==null?null:Number(paidAmountCents),institutionName:profile?.institution?.name??null,documents:docs,...(!tenant?{paymentReference:paymentReference??null}:{} )};
}
function candidate(profile,type,sourceData){
 return {institutionId:profile.institutionId,institutionName:profile.institution.name,sourceType:type,sourceEndsAt:sourceData.sourceEndsAt,moduleIds:type==="TRIAL"?profile.trialSelectedModuleIds||[]:profile.moduleIds||[],seatLimit:profile.seatLimit??null,...(type!=="TRIAL"?{billingCycle:profile.billingCycle,pricePerStudentCents:profile.pricePerStudentCents,...pricingShape(profile)}:{})};
}
async function listStaff(db,staff,query={},now=new Date()){
 staffGuard(staff);if(query instanceof Date){now=query;query={};}
 const page=Number(query.page??1),pageSize=Number(query.pageSize??30),status=query.status??"ALL",type=query.sourceType??"ALL",search=query.search??"";
 if(!Number.isSafeInteger(page)||page<1||page>100000||![20,30,50,100].includes(pageSize)||!["ALL","CANDIDATE","DRAFT","SUBMITTED",...visible].includes(status)||!["ALL","TRIAL","ANNUAL","INITIAL"].includes(type)||typeof search!=="string"||search.length>100)throw fail("Filtros inválidos.");
 const term=search.trim(),schoolFilter={role:"INSTITUTION",status:"ACTIVE",deletedAt:null,...(term?{name:{contains:term,mode:"insensitive"}}:{})};
 const where={...(status!=="ALL"&&status!=="CANDIDATE"?{status}:{}),...(type!=="ALL"?{sourceType:type}:{}),...(term?{profile:{institution:{name:{contains:term,mode:"insensitive"}}}}:{})};
 const [rows,total,profiles]=await Promise.all([
  status==="CANDIDATE"?[]:db.institutionRenewal.findMany({where,include,orderBy:[{createdAt:"desc"},{id:"asc"}],skip:(page-1)*pageSize,take:pageSize}),
  status==="CANDIDATE"?0:db.institutionRenewal.count({where}),
  ["ALL","CANDIDATE"].includes(status)?db.institutionProfile.findMany({where:{institution:{is:schoolFilter},OR:[...(["ALL","TRIAL"].includes(type)?[{trialEndsAt:{lte:now}}]:[]),...(["ALL","ANNUAL"].includes(type)?[{billingCycle:"annual",planEndsAt:{lte:new Date(+now+30*86400000)}}]:[]),...(["ALL","INITIAL"].includes(type)?[{trialStartsAt:null,trialEndsAt:null,planStatus:{in:["NOT_CONFIGURED","PROPOSED"]}}]:[])]},select:profileSelect,orderBy:{institutionId:"asc"},take:301}):[]
 ]);
 const missingProfiles=["ALL","CANDIDATE"].includes(status)&&["ALL","INITIAL"].includes(type)&&typeof db.student?.findMany==="function"?await db.student.findMany({where:{...schoolFilter,institutionProfile:{is:null}},select:{id:true,name:true,status:true,role:true,deletedAt:true,createdAt:true},orderBy:{id:"asc"},take:301}):[]; const potential=[];
 for(const p of [...profiles.slice(0,300),...missingProfiles.slice(0,300).map(institution=>({institutionId:institution.id,institution,planStatus:"NOT_CONFIGURED"}))])for(const t of ["ANNUAL","TRIAL","INITIAL"]){if(type!=="ALL"&&type!==t)continue;const d=source(p,t,now);if(d)potential.push(candidate(p,t,d));}
 const existing=potential.length?await db.institutionRenewal.findMany({where:{OR:potential.map(c=>({institutionId:c.institutionId,sourceType:c.sourceType,sourceEndsAt:c.sourceEndsAt}))},select:{institutionId:true,sourceType:true,sourceEndsAt:true}}):[];
 const candidates=potential.filter(c=>!existing.some(r=>r.institutionId===c.institutionId&&r.sourceType===c.sourceType&&+new Date(r.sourceEndsAt)===+c.sourceEndsAt));
 const items=await Promise.all(rows.map(async r=>{
  const v=publicRow(r);
  if(r.status==="PAID_SCHEDULED"){const profile=await readProfile(db,r.institutionId),d=source(profile,r.sourceType,now);v.activationBlocked=!d||d.sourceFingerprint!==r.sourceFingerprint||+d.sourceEndsAt!==+new Date(r.sourceEndsAt)||+new Date(r.endsAt)<=+now;}
  return v;
 }));
 return {items,total,page,pageSize,candidates,candidatesTruncated:profiles.length>300||missingProfiles.length>300};
}
async function listTenant(db,member){
 const institutionId=tenantGuard(member);
 const rows=await db.institutionRenewal.findMany({where:{institutionId,status:{in:visible}},include,orderBy:[{createdAt:"desc"},{id:"asc"}],take:100});
 return {items:rows.map(r=>publicRow(r,true))};
}
async function findRow(tx,id,institutionId){
 if(!validId(id))throw fail("Renovação não encontrada.",404);
 const row=await tx.institutionRenewal.findFirst({where:{id,...(institutionId?{institutionId}:{})},include});
 if(!row)throw fail("Renovação não encontrada.",404);return row;
}
async function readProfile(tx,id){return tx.institutionProfile.findUnique({where:{institutionId:id},select:profileSelect});}
async function verifySource(tx,row,now){const p=await readProfile(tx,row.institutionId),d=source(p,row.sourceType,now);if(!d||+d.sourceEndsAt!==+new Date(row.sourceEndsAt)||d.sourceFingerprint!==row.sourceFingerprint)throw fail("O contrato de origem foi alterado. Revise a renovação sem modificar o contrato atual.",409);return p;}
async function audit(tx,actor,action,row,details={}){return tx.staffAudit.create({data:{actorStudentId:actor,action,targetType:"INSTITUTION_RENEWAL",targetId:row.id,details:{institutionId:row.institutionId,sourceType:row.sourceType,sourceEndsAt:iso(row.sourceEndsAt),...details}}});}
async function change(tx,row,data){
 const result=await tx.institutionRenewal.updateMany({where:{id:row.id,status:row.status,updatedAt:row.updatedAt},data});
 if(result.count!==1)throw fail("A renovação foi alterada. Recarregue.",409);
 return findRow(tx,row.id);
}
async function createRenewal(db,staff,input,now=new Date()){
 const actor=staffGuard(staff),body=strict(input,["institutionId","sourceType"]);
 if(!validId(body.institutionId)||!["TRIAL","ANNUAL","INITIAL"].includes(body.sourceType))throw fail("Selecione uma instituição e origem válidas.");
 return transaction(db,async tx=>{
  let p=await readProfile(tx,body.institutionId);if(!p&&body.sourceType==="INITIAL"){const school=await tx.student.findFirst({where:{id:body.institutionId,role:"INSTITUTION",status:"ACTIVE",deletedAt:null},select:{id:true}});if(!school)throw fail("Instituição não encontrada.",404);await tx.institutionProfile.upsert({where:{institutionId:school.id},create:{institutionId:school.id},update:{}});p=await readProfile(tx,school.id);}const d=source(p,body.sourceType,now);
  if(!d)throw fail("Ainda não é possível renovar este contrato ou período de teste.",409);
  const old=await tx.institutionRenewal.findFirst({where:{institutionId:body.institutionId,sourceType:body.sourceType,sourceEndsAt:d.sourceEndsAt}});
  if(old)throw fail("Já existe uma renovação para este período.",409);
  const isTrial=body.sourceType==="TRIAL",proposal={moduleIds:!isTrial?p.moduleIds||[]:p.trialSelectedModuleIds||[],seatLimit:p.seatLimit??null,billingCycle:!isTrial?p.billingCycle??null:null,pricePerStudentCents:!isTrial?p.pricePerStudentCents??null:null,...pricingShape(!isTrial?p:null),totalCents:null}; const row=await tx.institutionRenewal.create({data:{institutionId:body.institutionId,sourceType:body.sourceType,...d,proposal,createdBy:actor},include});
  await audit(tx,actor,"INSTITUTION_RENEWAL_CREATED",row);
  return {item:publicRow(row)};
 });
}
async function setProposal(db,staff,id,input,now=new Date()){
 const actor=staffGuard(staff),admin=hasStaffRole(staff,"ADMIN");
 return transaction(db,async tx=>{
  const row=await findRow(tx,id);
  if(row.status!=="DRAFT"&&!(admin&&row.status==="SUBMITTED"))throw fail("A proposta já foi encaminhada ou está em análise.",409);
  await verifySource(tx,row,now);const proposal=normalizeProposal(input,row.sourceType);
  const updated=await change(tx,row,{proposal,...termDates(row.sourceEndsAt,proposal.billingCycle,now)});
  await audit(tx,actor,"INSTITUTION_RENEWAL_DRAFT_UPDATED",updated,{moduleIds:proposal.moduleIds,totalCents:proposal.totalCents});
  return {item:publicRow(updated)};
 });
}
const hasDocs=(row,...required)=>required.every(k=>row.documents?.some(d=>d.kind===k));
async function release(db,staff,id,input,submitOnly,now=new Date()){
 const actor=staffGuard(staff,!submitOnly);confirm(input);
 return transaction(db,async tx=>{
  const row=await findRow(tx,id);
  if(submitOnly?row.status!=="DRAFT":!["DRAFT","SUBMITTED"].includes(row.status))throw fail("A proposta não está disponível para essa etapa.",409);
  await verifySource(tx,row,now);const proposal=validatedSavedProposal(row);
  if(!hasDocs(row,"CONTRACT","PAYMENT_INSTRUCTIONS"))throw fail("Anexe o contrato e as instruções de pagamento em PDF.",409);
  const updated=await change(tx,row,{status:submitOnly?"SUBMITTED":"PROPOSED",...termDates(row.sourceEndsAt,proposal.billingCycle,now),...(submitOnly?{submittedAt:now}:{proposedAt:now,approvedBy:actor})});
  await audit(tx,actor,submitOnly?"INSTITUTION_RENEWAL_SUBMITTED":"INSTITUTION_RENEWAL_RELEASED",updated,{totalCents:proposal.totalCents});
  return {item:publicRow(updated)};
 });
}
async function accept(db,member,id,input,now=new Date()){
 const institutionId=tenantGuard(member,true);confirm(input);
 return transaction(db,async tx=>{
  const row=await findRow(tx,id,institutionId);if(row.status!=="PROPOSED")throw fail("A proposta não está disponível para aceite.",409);
  await verifySource(tx,row,now);const proposal=validatedSavedProposal(row);
  const updated=await change(tx,row,{status:"AWAITING_PAYMENT",acceptedAt:now});
  await audit(tx,institutionId,"INSTITUTION_RENEWAL_ACCEPTED",updated,{actorInstitutionMemberId:member.id,totalCents:proposal.totalCents});
  return {item:publicRow(updated,true)};
 });
}
const MAX_PDF=3*1024*1024;
function decodePDF(dataUrl){
 if(typeof dataUrl!=="string"||dataUrl.length>Math.ceil(MAX_PDF/3)*4+64)throw fail("PDF acima do limite de 3 MiB.",413);
 const match=/^data:application\/pdf;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);if(!match)throw fail("Anexe um PDF válido.");
 const bytes=Buffer.from(match[1],"base64");if(bytes.length>MAX_PDF)throw fail("PDF acima do limite de 3 MiB.",413);
 if(bytes.toString("base64")!==match[1]||bytes.length<16||!/^%PDF-[12]\.\d/.test(bytes.subarray(0,8).toString("ascii"))||! /%%EOF[\x00\t\n\r\f ]*$/.test(bytes.subarray(-1024).toString("ascii")))throw fail("Arquivo PDF inválido ou incompleto.");
 return {bytes,size:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")};
}
async function uploadDocument(db,actor,id,kind,input,{tenant=false,now=new Date()}={}){
 const institutionId=tenant?tenantGuard(actor,true):null,actorId=tenant?actor.id:staffGuard(actor);
 if(!kinds.includes(kind)||tenant&&kind!=="PAYMENT_PROOF")throw fail("Documento não autorizado.",403);
 const body=strict(input,["dataUrl"]),pdf=decodePDF(body.dataUrl);
 return transaction(db,async tx=>{
  const row=await findRow(tx,id,institutionId),admin=!tenant&&hasStaffRole(actor,"ADMIN");
  if(kind==="PAYMENT_PROOF"&&tx.institutionBoleto&&await tx.institutionBoleto.findUnique({where:{renewalId:id},select:{renewalId:true}}))throw fail("Já existe boleto para esta proposta; aguarde a conciliação pelo gateway.",409); const allowed=kind==="PAYMENT_PROOF"?row.status==="AWAITING_PAYMENT":kind==="RECEIPT"?admin&&paid.includes(row.status)&&!hasDocs(row,kind):!tenant&&(row.status==="DRAFT"||admin&&row.status==="SUBMITTED");
  if(!allowed)throw fail("O documento não pode ser alterado nesta etapa.",409);
  await tx.institutionRenewalDocument.upsert({where:{renewalId_kind:{renewalId:id,kind}},create:{renewalId:id,kind,...pdf,uploadedBy:actorId,createdAt:now},update:{...pdf,uploadedBy:actorId,createdAt:now},select:documentSelect});
  const updated=await change(tx,row,{updatedAt:now});
  await audit(tx,tenant?institutionId:actorId,"INSTITUTION_RENEWAL_DOCUMENT_UPLOADED",updated,{kind,size:pdf.size,sha256:pdf.sha256,...(tenant?{actorInstitutionMemberId:actorId}:{})});
  return {item:publicRow(updated,tenant)};
 });
}
async function readDocument(db,actor,id,kind,{tenant=false}={}){
 const institutionId=tenant?tenantGuard(actor):null;if(!tenant)staffGuard(actor);
 if(!kinds.includes(kind))throw fail("Documento não encontrado.",404);
 const row=await findRow(db,id,institutionId);
 if(tenant&&(!visible.includes(row.status)||kind==="PAYMENT_PROOF"||kind==="PAYMENT_INSTRUCTIONS"&&!["AWAITING_PAYMENT",...paid].includes(row.status)||kind==="RECEIPT"&&!paid.includes(row.status)))throw fail("Documento não encontrado.",404);
 const doc=await db.institutionRenewalDocument.findUnique({where:{renewalId_kind:{renewalId:id,kind}},select:{bytes:true,size:true,sha256:true}});
 if(!doc)throw fail("Documento não encontrado.",404);
 const bytes=Buffer.from(doc.bytes);if(bytes.length!==doc.size||bytes.length>MAX_PDF||createHash("sha256").update(bytes).digest("hex")!==doc.sha256)throw fail("Documento indisponível.",409);
 return bytes;
}
async function activateDueRenewal(db,institutionId,now=new Date()){
 if(!db?.institutionRenewal||!validId(institutionId))return false;
 return transaction(db,async tx=>{
  const row=await tx.institutionRenewal.findFirst({where:{institutionId,status:"PAID_SCHEDULED",startsAt:{lte:now}},include,orderBy:[{startsAt:"asc"},{id:"asc"}]});
  if(!row)return false;
  let p;try{p=await verifySource(tx,row,now);}catch(e){if(e.status===409)return false;throw e;}
  if(!row.startsAt||!row.endsAt||+new Date(row.endsAt)<=+now||!row.paidAt||row.paidAmountCents==null||!row.paidBy)return false; if(row.paymentSource==="ASAAS_SANDBOX_BOLETO"){const instrument=await tx.institutionBoleto?.findUnique({where:{renewalId:row.id}});if(!instrument||instrument.status!=="PAID"||!instrument.providerPaymentId||row.paymentReference!=="asaas-boleto:"+instrument.providerPaymentId||BigInt(instrument.amountCents)!==BigInt(row.paidAmountCents))return false;}else if(!hasDocs(row,"PAYMENT_PROOF"))return false;
  const proposal=validatedSavedProposal(row,{checkAvailability:false});
  if(BigInt(proposal.totalCents)!==BigInt(row.paidAmountCents))return false;
  const {totalCents,...terms}=proposal;
  const updatedProfile=await tx.institutionProfile.updateMany({where:{institutionId,planStatus:p.planStatus,planStartsAt:p.planStartsAt,planEndsAt:p.planEndsAt},data:{...terms,planStatus:"ACTIVE",planStartsAt:row.startsAt,planEndsAt:row.endsAt}});
  if(updatedProfile.count!==1)throw fail("O contrato de origem foi alterado.",409);
  const updated=await change(tx,row,{status:"ACTIVE",activatedAt:now});
  await audit(tx,row.paidBy,"INSTITUTION_RENEWAL_ACTIVATED",updated,{startsAt:iso(row.startsAt),endsAt:iso(row.endsAt),agreedAmountCents:proposal.totalCents});
  return true;
 });
}
async function confirmPayment(db,staff,id,input,now=new Date()){
 const actor=staffGuard(staff,true),body=strict(input,["confirmed","amountCents","reference"]);
 const reference=typeof body.reference==="string"?body.reference.trim():"";
 if(body.confirmed!==true||!Number.isSafeInteger(body.amountCents)||body.amountCents<0||reference.length<3||reference.length>200||/[\p{Cc}\p{Cf}]/u.test(reference))throw fail("Confirme o valor recebido e informe a referência da conciliação.");
 return transaction(db,async tx=>{
  const row=await findRow(tx,id);if(row.status!=="AWAITING_PAYMENT"||!row.acceptedAt)throw fail("A renovação não aguarda confirmação de pagamento.",409);
  if(tx.institutionBoleto&&await tx.institutionBoleto.findUnique({where:{renewalId:id},select:{renewalId:true}}))throw fail("Boleto existente: aguarde a confirmação do gateway.",409); await verifySource(tx,row,now);const proposal=validatedSavedProposal(row);
  if(body.amountCents!==proposal.totalCents||!hasDocs(row,"PAYMENT_PROOF"))throw fail("O valor recebido deve ser igual ao total acordado e exigir comprovante anexado.",409);
  const dates=termDates(row.sourceEndsAt,proposal.billingCycle,now);
  const updated=await change(tx,row,{status:"PAID_SCHEDULED",paidAt:now,paidBy:actor,paidAmountCents:BigInt(body.amountCents),paymentReference:reference,paymentSource:"MANUAL",...dates});
  await audit(tx,actor,"INSTITUTION_RENEWAL_PAYMENT_CONFIRMED",updated,{agreedAmountCents:proposal.totalCents,startsAt:iso(dates.startsAt),endsAt:iso(dates.endsAt)});
  if(+dates.startsAt<=+now&&!await activateDueRenewal(tx,row.institutionId,now))throw fail("Não foi possível ativar o contrato sem divergir da origem.",409);
  return {item:publicRow(await findRow(tx,id))};
 });
}
async function authorizeBoletoRenewal(tx,id,now=new Date()){
 const row=await findRow(tx,id);
 if(row.status!=="AWAITING_PAYMENT"||!row.acceptedAt||hasDocs(row,"PAYMENT_PROOF"))throw fail("A proposta deve aguardar pagamento sem comprovante manual.",409);
 const profile=await verifySource(tx,row,now),proposal=validatedSavedProposal(row);
 return {row,proposal,profile};
}
// Internal gateway-only transition: reads durable PAID boleto in the same transaction.
// No route accepts paymentSource or invokes this function from arbitrary request data.
async function confirmGatewayPaid(tx,renewalId,now=new Date()){
 const instrument=await tx.institutionBoleto.findUnique({where:{renewalId}});
 if(!instrument||instrument.status!=="PAID"||!instrument.providerPaymentId||!instrument.paidAt)throw fail("Confirmação do boleto não verificada.",409);
 const row=await findRow(tx,renewalId),reference="asaas-boleto:"+instrument.providerPaymentId;
 if(paid.includes(row.status)){if(row.paymentSource==="ASAAS_SANDBOX_BOLETO"&&row.paymentReference===reference&&BigInt(row.paidAmountCents)===BigInt(instrument.amountCents))return true;throw fail("Pagamento já associado a outra operação.",409);}
 const {proposal}=await authorizeBoletoRenewal(tx,renewalId,now);
 if(BigInt(proposal.totalCents)!==BigInt(instrument.amountCents))throw fail("Valor do boleto divergente.",409);
 const dates=termDates(row.sourceEndsAt,proposal.billingCycle,now);
 const updated=await change(tx,row,{status:"PAID_SCHEDULED",paidAt:instrument.paidAt,paidBy:instrument.createdBy,paidAmountCents:BigInt(instrument.amountCents),paymentReference:reference,paymentSource:"ASAAS_SANDBOX_BOLETO",...dates});
 await audit(tx,instrument.createdBy,"INSTITUTION_RENEWAL_BOLETO_RECEIVED",updated,{agreedAmountCents:proposal.totalCents,providerPaymentId:instrument.providerPaymentId,startsAt:iso(dates.startsAt),endsAt:iso(dates.endsAt)});
 if(+dates.startsAt<=+now&&!await activateDueRenewal(tx,row.institutionId,now))throw fail("Não foi possível ativar o contrato sem divergir da origem.",409);
 return true;
}
module.exports={authorizeBoletoRenewal,confirmGatewayPaid,listStaff,listTenant,createRenewal,setProposal,release,accept,uploadDocument,readDocument,confirmPayment,activateDueRenewal,termDates,normalizeProposal,source,decodePDF};