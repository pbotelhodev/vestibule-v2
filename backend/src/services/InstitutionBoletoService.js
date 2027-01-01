const {createHash}=require("node:crypto");
const {hasStaffRole}=require("./staffRoles");
const provider=require("./AsaasClient");
const renewal=require("./InstitutionRenewalService");
const PREFIX="vestibule-institution-boleto-";
const CUSTOMER_PREFIX="vestibule-institution-customer-";
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const hash=v=>createHash("sha256").update(String(v)).digest("hex");
const customerRef=id=>CUSTOMER_PREFIX+hash(id);
const paymentRef=id=>PREFIX+hash(id);
const safeId=(id,prefix)=>typeof id==="string"&&id.startsWith(prefix)&&/^[A-Za-z0-9_-]{1,160}$/.test(id);
const validLocalId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,120}$/.test(id);
const admin=staff=>{if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN"))throw fail("Acesso exclusivo do administrador.",403);return staff.studentId;};
function enabled(institutionId,env){return provider.config(institutionId,env).enabled;}
function cnpjValue(value){
 const v=typeof value==="string"?value.replace(/[.\/-]/g,""):"";
 if(!/^\d{14}$/.test(v)||/^(\d)\1{13}$/.test(v))throw fail("Cadastre um CNPJ válido da instituição.");
 const digit=weights=>{const n=weights.reduce((sum,w,i)=>sum+Number(v[i])*w,0)%11;return n<2?0:11-n;};
 if(digit([5,4,3,2,9,8,7,6,5,4,3,2])!==Number(v[12])||digit([6,5,4,3,2,9,8,7,6,5,4,3,2])!==Number(v[13]))throw fail("Cadastre um CNPJ válido da instituição.");
 return v;
}
function dueValue(value,now=new Date()){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw fail("Informe a data de vencimento.");
 const date=new Date(value+"T00:00:00Z"),fmt=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}),today=new Date(fmt.format(now)+"T00:00:00Z");
 if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==value||+date<+today||+date>+today+365*86400000)throw fail("Vencimento deve estar entre hoje e 365 dias.");
 return value;
}
function cents(value){
 if(typeof value!=="number"||!Number.isFinite(value)||value<=0||!/^\d+(?:\.\d{1,2})?$/.test(String(value)))return null;
 const [w,d=""]=String(value).split("."),n=BigInt(w)*100n+BigInt(d.padEnd(2,"0"));
 return n<=BigInt(Number.MAX_SAFE_INTEGER)?n:null;
}
function bankSlipUrl(value){
 if(typeof value!=="string"||value.length>2048)return null;
 try{const url=new URL(value);if(url.protocol!=="https:"||!["sandbox.asaas.com","www.sandbox.asaas.com"].includes(url.hostname)||url.port||url.username||url.password||!url.pathname.startsWith("/b/"))return null;return url.href;}
 catch{return null;}
}
function digitLine(value){if(typeof value!=="string"||!/^[0-9. -]{47,64}$/.test(value))return null;const line=value.replace(/[. -]/g,"");return /^\d{47}$/.test(line)?line:null;}
function dto(row){
 const payable=row?.status==="PENDING"&&["PENDING","OVERDUE"].includes(row.providerStatus); return row?{status:row.status,dueDate:row.dueDate,amountCents:Number(row.amountCents),bankSlipUrl:payable?bankSlipUrl(row.bankSlipUrl):null,identificationField:payable?digitLine(row.identificationField):null,providerStatus:row.providerStatus??null,createdAt:row.createdAt,paidAt:row.paidAt??null,emailState:row.emailState??null,emailSentAt:row.emailSentAt??null}:null;
}
async function transaction(db,work){
 return typeof db.$transaction==="function"?db.$transaction(work,{isolationLevel:"Serializable",maxWait:10000,timeout:30000}):work(db);
}
async function audit(tx,actor,action,row,details={}){
 return tx.staffAudit.create({data:{actorStudentId:actor,action,targetType:"INSTITUTION_RENEWAL",targetId:row.renewalId,details:{...details,amountCents:Number(row.amountCents),dueDate:row.dueDate}}});
}
async function getRenewal(db,id,scope){
 if(!validLocalId(id))throw fail("Renovação não encontrada.",404);
 const row=await db.institutionRenewal.findFirst({where:{id,...(scope?{institutionId:scope}:{})},select:{id:true,institutionId:true,status:true,acceptedAt:true,documents:{select:{kind:true}},profile:{select:{cnpj:true,institution:{select:{name:true,status:true,role:true,deletedAt:true}}}}}});
 if(!row||row.profile?.institution?.status!=="ACTIVE"||row.profile?.institution?.role!=="INSTITUTION"||row.profile?.institution?.deletedAt)throw fail("Renovação não encontrada.",404);
 return row;
}
async function boletoPublic(db,actor,id,{tenant=false,env=process.env}={}){
 let scope=null;
 if(tenant){if(!actor?.active||!actor.id||!actor.institutionId||actor.mustChangePassword===true||!["ADMIN","MANAGER"].includes(actor.role))throw fail("Acesso não autorizado.",403);scope=actor.institutionId;}
 else if(!actor?.active||actor.removedAt||!actor.studentId||!hasStaffRole(actor,"ADMIN","SALES"))throw fail("Acesso não autorizado.",403);
 const r=await getRenewal(db,id,scope);
 if(tenant&&!["AWAITING_PAYMENT","PAID_SCHEDULED","ACTIVE"].includes(r.status))return {available:false,boleto:null};
 const row=await db.institutionBoleto.findUnique({where:{renewalId:id}});
 return {available:enabled(r.institutionId,env)&&r.status==="AWAITING_PAYMENT"&&!!r.acceptedAt&&!row&&!r.documents?.some(d=>d.kind==="PAYMENT_PROOF"),boleto:dto(row)};
}
function exactList(result,ref){
 if(!Array.isArray(result?.data)||result.hasMore===true||result.totalCount!=null&&result.totalCount!==result.data.length||result.data.length>1||result.data.some(x=>x?.externalReference!==ref))throw fail("Referência do gateway não conciliada. Nenhuma nova operação será enviada.",409);
 return result.data[0]??null;
}
function verifyCustomer(candidate,record,cnpj){
 if(!safeId(candidate?.id,"cus_")||candidate.externalReference!==record.externalReference||String(candidate.cpfCnpj||"").replace(/\D/g,"")!==cnpj||candidate.deleted===true||candidate.notificationDisabled!==true||record.providerCustomerId&&record.providerCustomerId!==candidate.id)throw fail("Cliente institucional divergente no gateway.",409);
 return candidate.id;
}
async function ensureCustomer(db,profile,env,api){
 const institutionId=profile.institutionId,cnpj=cnpjValue(profile.cnpj),ref=customerRef(institutionId),cnpjFingerprint=hash(cnpj);
 let record=await db.institutionBoletoCustomer.findUnique({where:{institutionId}}),fresh=false;
 if(!record){
  try{record=await transaction(db,tx=>tx.institutionBoletoCustomer.create({data:{institutionId,externalReference:ref,cnpjFingerprint}}));fresh=true;}
  catch(e){if(!["P2002","P2034"].includes(e.code))throw e;record=await db.institutionBoletoCustomer.findUnique({where:{institutionId}});if(!record)throw fail("Cliente institucional está em processamento. Confira novamente.",409);}
 }
 if(record.externalReference!==ref||record.cnpjFingerprint!==cnpjFingerprint)throw fail("O CNPJ da instituição foi alterado; conciliação manual necessária.",409);
 let candidate;
 try{
  candidate=exactList(await api.get("/customers?externalReference="+ref+"&limit=100"),ref);
  if(!candidate){
   if(!fresh)throw fail("Cliente institucional ainda não conciliado. Não será enviado outro cadastro.",409);
   candidate=await api.post("/customers",{name:profile.institution.name,cpfCnpj:cnpj,externalReference:ref,notificationDisabled:true});
  }
  const id=verifyCustomer(candidate,record,cnpj),current=await api.get("/customers/"+id);
  verifyCustomer(current,{...record,providerCustomerId:id},cnpj);
  const saved=await db.institutionBoletoCustomer.updateMany({where:{institutionId,externalReference:ref,cnpjFingerprint,OR:[{providerCustomerId:null},{providerCustomerId:id}]},data:{providerCustomerId:id,status:"READY"}});
  if(saved.count!==1)throw fail("Cliente institucional alterado durante conciliação.",409);
  return id;
 }catch(e){
  await db.institutionBoletoCustomer.updateMany({where:{institutionId,status:{not:"READY"}},data:{status:e.status===409?"REVIEW":"UNCERTAIN"}});
  throw fail("Não foi possível conciliar o cliente institucional no sandbox. Nenhuma cobrança foi enviada.",409);
 }
}
function verifyPayment(payment,record){
 if(!safeId(payment?.id,"pay_")||record.providerPaymentId&&record.providerPaymentId!==payment.id||payment.customer!==record.providerCustomerId||payment.externalReference!==record.externalReference||payment.billingType!=="BOLETO"||payment.subscription||payment.installment||payment.dueDate!==record.dueDate||cents(payment.value)!==BigInt(record.amountCents)||payment.deleted===true)throw fail("Boleto divergente da proposta aprovada.",409);
 return payment;
}
function paymentStatus(value){return typeof value==="string"&&/^[A-Z_]{1,60}$/.test(value)?value:null;}
async function persistVerified(tx,record,payment,{line=null,now=new Date(),allowPaid=false}={}){
 verifyPayment(payment,record);
 const status=paymentStatus(payment.status);
 if(!status)throw fail("Status do boleto desconhecido.",409);
 const paid=status==="RECEIVED"&&allowPaid,review=!["PENDING","OVERDUE","CONFIRMED","RECEIVED"].includes(status);
 if(record.status==="REVIEW"&&record.paidAt)return record; // a reversal already flagged for review cannot be silently cleared by an old event
 if(record.status==="PAID"){
  if(status==="RECEIVED"||status==="PENDING"||status==="OVERDUE"||status==="CONFIRMED")return record; // stale events never regress a confirmed payment
  await tx.institutionBoleto.updateMany({where:{renewalId:record.renewalId,status:"PAID"},data:{status:"REVIEW",providerStatus:status}});
  return {...record,status:"REVIEW",providerStatus:status}; // a reversed payment requires manual review; do not fabricate refund/revocation
 }
 const data={providerPaymentId:payment.id,providerStatus:status,status:paid?"PAID":review?"REVIEW":"PENDING",bankSlipUrl:bankSlipUrl(payment.bankSlipUrl)||bankSlipUrl(record.bankSlipUrl),...(line?{identificationField:line}:{}),...(paid?{paidAt:now}:{})};
 const result=await tx.institutionBoleto.updateMany({where:{renewalId:record.renewalId,status:record.status,OR:[{providerPaymentId:null},{providerPaymentId:payment.id}]},data});
 if(result.count!==1)throw fail("Boleto alterado simultaneamente. Recarregue.",409);
 if(paid){await renewal.confirmGatewayPaid(tx,record.renewalId,now);}
 return {...record,...data};
}
async function readLine(api,id){
 try{return digitLine((await api.get("/payments/"+id+"/identificationField"))?.identificationField);}
 catch{return null;}
}
async function createBoleto(db,staff,id,input,{env=process.env,api,now=new Date()}={}){
 const actor=admin(staff);if(!validLocalId(id))throw fail("Renovação não encontrada.",404);
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).length!==2||input.confirmed!==true)throw fail("Confirme a emissão do boleto sandbox.");
 const dueDate=dueValue(input.dueDate,now);
 const existing=await db.institutionBoleto.findUnique({where:{renewalId:id}});if(existing)return boletoPublic(db,staff,id,{env});
 const initial=await renewal.authorizeBoletoRenewal(db,id,now);
 if(!enabled(initial.row.institutionId,env))throw fail("Boleto disponível somente no sandbox autorizado.",403);
 const amountCents=BigInt(initial.proposal.totalCents),value=Number(amountCents)/100;
 if(amountCents<=0n||cents(value)!==amountCents)throw fail("Valor do boleto fora da precisão aceita.");
 api=api||provider.client(env);
 const providerCustomerId=await ensureCustomer(db,initial.profile,env,api);
 let record;
 try{
  record=await transaction(db,async tx=>{
   const {row,proposal,profile}=await renewal.authorizeBoletoRenewal(tx,id,now);
   if(!enabled(row.institutionId,env)||BigInt(proposal.totalCents)!==amountCents||hash(cnpjValue(profile.cnpj))!==hash(cnpjValue(initial.profile.cnpj)))throw fail("Proposta ou dados da instituição alterados. Recarregue.",409);
   const claim=await tx.institutionRenewal.updateMany({where:{id,status:"AWAITING_PAYMENT",updatedAt:row.updatedAt},data:{updatedAt:new Date()}});
   if(claim.count!==1)throw fail("Proposta alterada. Recarregue.",409);
   const created=await tx.institutionBoleto.create({data:{renewalId:id,externalReference:paymentRef(id),providerCustomerId,amountCents,dueDate,createdBy:actor}});
   await audit(tx,actor,"INSTITUTION_BOLETO_CLAIMED",created);
   return created;
  });
 }catch(e){if(["P2002","P2034"].includes(e.code))return boletoPublic(db,staff,id,{env});throw e;}
 try{
  // Claim is committed BEFORE this POST. Only this creator may send it once.
  let payment=exactList(await api.get("/payments?externalReference="+record.externalReference+"&limit=100"),record.externalReference);
  if(!payment)payment=await api.post("/payments",{customer:providerCustomerId,billingType:"BOLETO",value,dueDate,description:"Vestibule - contrato institucional sandbox",externalReference:record.externalReference});
  verifyPayment(payment,record);
  const line=await readLine(api,payment.id);
  await transaction(db,tx=>persistVerified(tx,record,payment,{line,now,allowPaid:false}));
 }catch(e){
  await db.institutionBoleto.updateMany({where:{renewalId:id,status:"CREATING"},data:{status:e.status===409?"REVIEW":"UNCERTAIN"}});
 }
 return boletoPublic(db,staff,id,{env});
}
async function reconcileBoleto(db,staff,id,{env=process.env,api,now=new Date()}={}){
 admin(staff);const r=await getRenewal(db,id);
 if(!enabled(r.institutionId,env))throw fail("Boleto disponível somente no sandbox autorizado.",403);
 const record=await db.institutionBoleto.findUnique({where:{renewalId:id}});if(!record)throw fail("Boleto não encontrado.",404);
 api=api||provider.client(env);
 try{
  const listed=exactList(await api.get("/payments?externalReference="+record.externalReference+"&limit=100"),record.externalReference);
  if(!listed)throw fail("Boleto ainda não localizado no gateway. Não será enviada outra cobrança.",409);
  verifyPayment(listed,record);
  const payment=await api.get("/payments/"+listed.id);verifyPayment(payment,record);
  const line=await readLine(api,payment.id);
  await transaction(db,async tx=>{const latest=await tx.institutionBoleto.findUnique({where:{renewalId:id}});await persistVerified(tx,latest,payment,{line,now,allowPaid:true});});
 }catch(e){
  // Never overwrite a confirmed payment on communication error; review mismatch explicitly.
  await db.institutionBoleto.updateMany({where:{renewalId:id,status:{in:["CREATING","UNCERTAIN","PENDING","REVIEW"]}},data:{status:e.status===409?"REVIEW":"UNCERTAIN"}});
  throw fail("Conciliação do boleto pendente. Nenhuma nova cobrança foi enviada.",409);
 }
 return boletoPublic(db,staff,id,{env});
}
async function applyVerifiedInstitutionBoleto(tx,payment,{env=process.env,now=new Date(),eventType}={}){
 if(!tx?.institutionBoleto)return false;
 const ref=typeof payment?.externalReference==="string"?payment.externalReference:"",known=ref.startsWith(PREFIX);
 const record=await tx.institutionBoleto.findFirst({where:{OR:[...(known?[{externalReference:ref}]:[]),...(safeId(payment?.id,"pay_")?[{providerPaymentId:payment.id}]:[])]}});
 if(!record){if(known)throw fail("Boleto institucional ainda não vinculado.",409);return false;}
 const r=await getRenewal(tx,record.renewalId);
 if(!enabled(r.institutionId,env))throw fail("Boleto fora do sandbox autorizado.",403);
 verifyPayment(payment,record);
 await persistVerified(tx,record,payment,{now,allowPaid:eventType==="PAYMENT_RECEIVED"});
 return true;
}
async function gatewayConfirmation(db,eventPayment,{env=process.env,api,now=new Date(),eventType="PAYMENT_RECEIVED"}={}){
 if(!provider.credentials(env)||!safeId(eventPayment?.id,"pay_"))throw fail("Evento de boleto inválido.",400);
 api=api||provider.client(env);
 const payment=await api.get("/payments/"+eventPayment.id);
 if(payment?.id!==eventPayment.id)throw fail("Referência do boleto divergente.",409);
 return {handled:await transaction(db,tx=>applyVerifiedInstitutionBoleto(tx,payment,{env,now,eventType}))};
}
module.exports={PREFIX,createBoleto,reconcileBoleto,boletoPublic,applyVerifiedInstitutionBoleto,gatewayConfirmation,bankSlipUrl,digitLine,dueValue,cnpjValue,paymentRef,customerRef};