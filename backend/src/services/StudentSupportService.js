const {hasStaffRole}=require("./staffRoles");
const {canonicalSupportTitle,schoolAllowsTitle,entries:supportCategories}=require("./supportCategories");
const {normalizeAttachments,saveEvidence,checkTicketLimit,withEvidence,refs,getSupportEvidenceStore}=require("./SupportEvidenceService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const publicInvoice={id:true,description:true,billing:true,amountCents:true,paidAt:true,status:true,refundedAt:true,updatedAt:true};
const refundSummary={id:true,status:true,createdAt:true,submittedAt:true,reviewedAt:true,appealedAt:true,planCancellationStatus:true,planCanceledAt:true,invoice:{select:publicInvoice}};
const publicRefund={...refundSummary,decisionReason:true,appealReason:true,previousDecisionReason:true,previousReviewedAt:true};
const studentTicket={id:true,title:true,description:true,attachments:true,studentResponse:true,source:true,status:true,priority:true,createdAt:true,updatedAt:true,refundRequest:{select:publicRefund}};
const scope={status:"ACTIVE",role:"STUDENT",deletedAt:null,NOT:{email:{endsWith:"@staff.vestibule.invalid"}}};
const dateParts=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit"}).formatToParts(d);
const monthKey=d=>dateParts(d).filter(x=>["year","month"].includes(x.type)).map(x=>x.value).join("-");
function eligibleInvoice(invoice,now=new Date()){
 if(!invoice||invoice.status!=="CONFIRMED"||!invoice.paidAt||invoice.refundedAt||(!["monthly","annual"].includes(invoice.billing)&&!(invoice.billing==="one_time"&&invoice.amountCents===500&&invoice.description==="Vestibule - tentativa avulsa (SANDBOX)"))||!(invoice.amountCents>0))return false;
 const paid=new Date(invoice.paidAt);
 if(!Number.isFinite(+paid)||paid>now)return false;
 const withinSevenDays=now-paid<=7*86400000;
 return invoice.billing==="monthly"?monthKey(paid)===monthKey(now)||withinSevenDays:withinSevenDays;
}
const tx=async(db,fn)=>{try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}catch(e){if(e.code==="P2002")throw fail("Já existe uma solicitação para este pagamento.",409);if(e.code==="P2034")throw fail("Alteração concorrente. Atualize e tente novamente.",409);throw e;}};
function fields(input,allowed){if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!allowed.includes(k)))throw fail("Dados inválidos.");return input;}
function text(v,label,min,max){const s=typeof v==="string"?v.trim().replace(/\r\n?/g,"\n"):"";if(s.length<min||s.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s))throw fail(label+" deve ter entre "+min+" e "+max+" caracteres.");return s;}
function id(v){if(typeof v!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(v))throw fail("Identificador inválido.");return v;}
async function assertStudent(db,actor){if(!actor)throw fail("Sessão inválida.",401);const student=await db.student.findFirst({where:{id:actor,...scope},select:{id:true}});if(!student)throw fail("Acesso indisponível.",403);}
async function assertStaff(db,staff,role){if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,role))throw fail("Acesso não autorizado.",403);const row=await db.staffAccess.findUnique({where:{studentId:staff.studentId},select:{active:true,removedAt:true,roles:true,role:true,student:{select:{status:true}}}});if(!row?.active||row.removedAt||row.student?.status!=="ACTIVE"||!hasStaffRole(row,role))throw fail("Acesso não autorizado.",403);}
const audit=(db,actor,action,targetId,details)=>db.staffAudit.create({data:{actorStudentId:actor,action,targetType:"SUPPORT_TICKET",targetId,details}});
const invoiceWhere=actor=>({accountId:actor,status:"CONFIRMED",billing:{in:["monthly","annual","one_time"]},paidAt:{not:null},refundRequest:{is:null}});
async function listOwnSupport(db,actor,now=new Date(),query={}){
 await assertStudent(db,actor);
 const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
 const where={subjectId:actor,createdBy:actor,source:{in:["STUDENT","REFUND","ACCOUNT_ACCESS"]}};
 const [items,invoices,total]=await Promise.all([
  db.supportTicket.findMany({where,select:studentTicket,skip:(page-1)*pageSize,take:pageSize,orderBy:[{updatedAt:"desc"},{id:"asc"}]}),
  db.billingInvoice.findMany({where:{...invoiceWhere(actor),paidAt:{gte:new Date(+now-32*86400000),lte:now}},select:publicInvoice,orderBy:{paidAt:"desc"},take:100}),
  query.pageSize!=null?db.supportTicket.count({where}):Promise.resolve(null)
 ]);
 return {items,total:total??items.length,page,pageSize,eligibleInvoices:invoices.filter(x=>eligibleInvoice(x,now))};
}
async function listOwnSchoolSupport(db,actor,query={}){
 await assertStudent(db,actor);
 const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
 const where={subjectId:actor,createdBy:actor,source:"STUDENT"};
 const [items,total]=await Promise.all([db.supportTicket.findMany({where,select:{...studentTicket,refundRequest:false},skip:(page-1)*pageSize,take:pageSize,orderBy:[{updatedAt:"desc"},{id:"asc"}]}),db.supportTicket.count({where})]);
 return {items,total,page,pageSize};
}
async function assertOwnSchoolSupportTicket(db,actor,ticketId){
 await assertStudent(db,actor);id(ticketId);
 if(!await db.supportTicket.findFirst({where:{id:ticketId,subjectId:actor,createdBy:actor,source:"STUDENT"},select:{id:true}}))throw fail("Chamado não encontrado.",404);
}
async function createOwnSchoolTicket(db,actor,input,store){
 if(!schoolAllowsTitle(input?.title))throw fail("Selecione um assunto disponível no ambiente escolar.");
 return createOwnTicket(db,actor,input,store,"ESCOLA");
}
async function createOwnTicket(db,actor,input,store,categoryScope="PESSOAL"){
 const body=fields(input,["title","description","attachments"]);
 const title=canonicalSupportTitle(text(body.title,"Título",3,160)),description=text(body.description,"Descrição",3,2000),images=normalizeAttachments(body.attachments);
 const category=supportCategories.find(c=>c.label===title);if(category&&!category.scopes.includes(categoryScope))throw fail("Assunto indisponível neste ambiente.");
 return withEvidence(db,saved=>tx(db,async transaction=>{
  await assertStudent(transaction,actor);
  const count=await transaction.supportTicket.count({where:{subjectId:actor,status:{in:["OPEN","IN_PROGRESS"]},source:"STUDENT"}});
  if(count>=5)throw fail("Você já possui cinco chamados em aberto. Aguarde o atendimento.",409);
  let item=await transaction.supportTicket.create({data:{subjectId:actor,title,description,source:"STUDENT",createdBy:actor,updatedBy:actor},select:studentTicket});
  if(images.length){const attachments=await saveEvidence(images,{store,actor,ticketId:item.id,scope:"student",stage:"REQUEST"},saved);item=await transaction.supportTicket.update({where:{id:item.id},data:{attachments},select:studentTicket});}
  await audit(transaction,actor,"STUDENT_CREATE_SUPPORT_TICKET",item.id,{subjectId:actor,...(images.length?{attachmentCount:images.length}:{})});
  return item;
 }));
}
async function createOwnRefund(db,actor,input,now=new Date(),store){
 const body=fields(input,["invoiceId","reason","attachments"]),invoiceId=id(body.invoiceId),reason=text(body.reason,"Motivo",3,2000),images=normalizeAttachments(body.attachments);
 return withEvidence(db,saved=>tx(db,async transaction=>{
  await assertStudent(transaction,actor);
  const invoice=await transaction.billingInvoice.findFirst({where:{id:invoiceId,accountId:actor},select:{...publicInvoice,refundRequest:{select:{id:true}}}});
  if(!invoice)throw fail("Pagamento não encontrado.",404);
  if(invoice.refundRequest)throw fail("Já existe uma solicitação para este pagamento.",409);
  if(!eligibleInvoice(invoice,now))throw fail("Pagamento fora do período de solicitação. Abra um chamado comum para análise.",409);
  const ticket=await transaction.supportTicket.create({data:{subjectId:actor,title:invoice.billing==="one_time"?"Estorno da tentativa avulsa":invoice.billing==="annual"?"Cancelamento do plano anual":"Estorno da mensalidade",description:reason,source:"REFUND",createdBy:actor,updatedBy:actor,priority:"HIGH"},select:{id:true}});
  await transaction.refundRequest.create({data:{ticketId:ticket.id,invoiceId},select:{id:true}});
  if(images.length){const attachments=await saveEvidence(images,{store,actor,ticketId:ticket.id,scope:"student",stage:"REFUND"},saved);await transaction.supportTicket.update({where:{id:ticket.id},data:{attachments}});}
  await audit(transaction,actor,"STUDENT_REQUEST_REFUND",ticket.id,{subjectId:actor,invoiceId,amountCents:invoice.amountCents,billing:invoice.billing,...(images.length?{attachmentCount:images.length}:{})});
  return transaction.supportTicket.findUnique({where:{id:ticket.id},select:studentTicket});
 }));
}
async function contestOwnRefund(db,actor,ticketId,input,store){
 id(ticketId);
 const body=fields(input,["reason","attachments"]),reason=text(body.reason,"Motivo da contestação",10,2000),images=normalizeAttachments(body.attachments);
 return withEvidence(db,saved=>tx(db,async transaction=>{
  await assertStudent(transaction,actor);
  const row=await transaction.refundRequest.findUnique({where:{ticketId},select:{
   id:true,status:true,appealedAt:true,decisionReason:true,reviewedAt:true,reviewedBy:true,submittedBy:true,submittedAt:true,commercialNote:true,customerRequest:true,evidence:true,noEvidenceReason:true,
   invoice:{select:{id:true,accountId:true,status:true,refundedAt:true}},ticket:{select:{id:true,subjectId:true,createdBy:true,source:true,status:true}}
  }});
  if(!row||row.ticket.subjectId!==actor||row.ticket.createdBy!==actor||row.ticket.source!=="REFUND"||row.invoice.accountId!==actor)throw fail("Solicitação não encontrada.",404);
  if(row.appealedAt)throw fail("Esta decisão já foi contestada. Acompanhe o protocolo existente.",409);
  if(row.status!=="REJECTED"||row.ticket.status!=="RESOLVED"||row.invoice.status!=="CONFIRMED"||row.invoice.refundedAt)throw fail("Esta solicitação não está disponível para contestação.",409);
  const now=new Date();
  const previousReview={reviewedBy:row.reviewedBy??null,submittedBy:row.submittedBy??null,submittedAt:row.submittedAt?.toISOString?.()??null,commercialNote:row.commercialNote??null,customerRequest:row.customerRequest??null,evidence:row.evidence??[],noEvidenceReason:row.noEvidenceReason??null};
  const result=await transaction.refundRequest.updateMany({where:{id:row.id,status:"REJECTED",appealedAt:null},data:{
    status:"REQUESTED",appealedAt:now,appealReason:reason,previousDecisionReason:row.decisionReason,previousReviewedAt:row.reviewedAt,previousReview,
    reviewedAt:null,reviewedBy:null,decisionReason:null,submittedAt:null,submittedBy:null,commercialNote:null,customerRequest:null,evidence:[],noEvidenceReason:null
  }});
  if(result.count!==1)throw fail("A solicitação já foi contestada. Atualize a página.",409);
  await transaction.supportTicket.update({where:{id:ticketId},data:{status:"OPEN",assigneeId:null,assignedAt:null,assigneeNameSnapshot:null,reopenedAt:null,reopenedReason:null,updatedBy:actor}});
  if(images.length){await checkTicketLimit(transaction,ticketId,images.length);const attachments=await saveEvidence(images,{store,actor,ticketId,scope:"student",stage:"APPEAL"},saved);await transaction.supportMessage.create({data:{ticketId,authorId:actor,authorType:"STUDENT",body:"Evidências da contestação.",attachments}});}
  await audit(transaction,actor,"STUDENT_CONTEST_REFUND",ticketId,{refundId:row.id,invoiceId:row.invoice.id,previousDecision:"REJECTED",previousReviewedBy:row.reviewedBy,previousReviewedAt:row.reviewedAt?.toISOString?.()??null,...(images.length?{attachmentCount:images.length}:{})});
  return transaction.supportTicket.findUnique({where:{id:ticketId},select:studentTicket});
 }));
}
const maxBytes=800*1024;
const magic=(type,b)=>{
 if(type==="image/png")return b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.subarray(12,16).toString()==="IHDR";
 if(type==="image/jpeg")return b.length>=8&&b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217;
 if(type==="image/webp")return b.length>=20&&b.subarray(0,4).toString()==="RIFF"&&b.subarray(8,12).toString()==="WEBP"&&b.readUInt32LE(4)+8===b.length;
 return false;
};
function normalizeEvidence(v){
 if(!Array.isArray(v)||v.length>3)throw fail("Anexe até três imagens.");
 return v.map(item=>{
  fields(item,["name","mime","data"]);
  const name=text(item.name,"Nome da imagem",1,120);
  if(!["image/png","image/jpeg","image/webp"].includes(item.mime)||typeof item.data!=="string"||item.data.length>Math.ceil(maxBytes/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(item.data))throw fail("Use imagens PNG, JPEG ou WebP com até 800 KB.");
  const bytes=Buffer.from(item.data,"base64");
  if(bytes.length>maxBytes||bytes.toString("base64")!==item.data||!magic(item.mime,bytes))throw fail("Imagem inválida ou acima de 800 KB.");
  return {name,mime:item.mime,data:item.data};
 });
}
const detailSelect={...publicRefund,commercialNote:true,customerRequest:true,evidence:true,noEvidenceReason:true,previousReview:true,submittedBy:true,reviewedBy:true,ticket:{select:{id:true,status:true,assigneeId:true,subjectId:true,title:true,description:true,attachments:true}}};
async function customerEvidence(db,ticketId,initial=[]){
 const messages=await db.supportMessage.findMany({where:{ticketId,authorType:"STUDENT"},select:{attachments:true},orderBy:{createdAt:"asc"}});
 return [...refs(initial),...messages.flatMap(m=>refs(m.attachments))].filter(a=>typeof a?.url==="string").slice(0,24);
}
async function refundDetail(db,staff,ticketId){
 id(ticketId);
 const admin=hasStaffRole(staff,"ADMIN");
 await assertStaff(db,staff,admin?"ADMIN":"SALES");
 const row=await db.refundRequest.findUnique({where:{ticketId},select:detailSelect});
 if(!row)throw fail("Solicitação não encontrada.",404);
 if(!admin&&row.ticket.assigneeId!==staff.studentId)throw fail("Acesso restrito ao responsável pelo atendimento.",403);
 if(!admin&&row.ticket?.status!=="IN_PROGRESS")return {...row,evidence:[],previousReview:row.previousReview?{...row.previousReview,evidence:[]}:null,ticket:{...row.ticket,attachments:[]},customerEvidence:[]};
 return {...row,customerEvidence:await customerEvidence(db,ticketId,row.ticket?.attachments)};
}
async function submitRefund(db,staff,ticketId,input,mediaStore){
 id(ticketId);
 const body=fields(input,["commercialNote","customerRequest","evidence","noEvidenceReason","useTicketEvidence"]);
 const commercialNote=text(body.commercialNote,"Motivo e análise comercial",10,4000),customerRequest=text(body.customerRequest,"Pedido do cliente",3,4000),evidence=normalizeEvidence(body.evidence??[]);
 const useTicketEvidence=body.useTicketEvidence===true;if(body.useTicketEvidence!==undefined&&typeof body.useTicketEvidence!=="boolean")throw fail("Dados inválidos.");
 if(useTicketEvidence&&evidence.length>=3)throw fail("Deixe ao menos uma vaga para evidência do aluno.");
 const noEvidenceReason=evidence.length||useTicketEvidence?null:text(body.noEvidenceReason,"Justificativa para ausência de imagem",10,1500);
 return withEvidence(db,savedFiles=>tx(db,async transaction=>{
  await assertStaff(transaction,staff,hasStaffRole(staff,"ADMIN")?"ADMIN":"SALES");
  const row=await transaction.refundRequest.findUnique({where:{ticketId},select:{id:true,status:true,invoice:{select:{id:true,status:true,accountId:true}},ticket:{select:{status:true,assigneeId:true,subjectId:true,attachments:true}}}});
  if(!row)throw fail("Solicitação não encontrada.",404);
  if(row.ticket.assigneeId!==staff.studentId||row.ticket.status!=="IN_PROGRESS")throw fail("Assuma este chamado antes de encaminhar.",403);
  if(row.status!=="REQUESTED")throw fail("Solicitação já encaminhada ou analisada.",409);
  if(row.invoice.accountId!==row.ticket.subjectId||row.invoice.status!=="CONFIRMED")throw fail("Pagamento não está mais disponível para estorno.",409);
  // Store only newly submitted evidence; legacy base64 stays readable without migration.
  const storedEvidence=[];
  if(useTicketEvidence){const existing=await customerEvidence(transaction,ticketId,row.ticket.attachments);if(!existing.length)throw fail("Não há imagens enviadas pelo aluno neste chamado.",409);storedEvidence.push(...existing.slice(0,Math.max(0,3-evidence.length)));}
  for(const image of evidence){
   const evidenceStore=mediaStore||getSupportEvidenceStore();
   const saved=await evidenceStore.write("data:"+image.mime+";base64,"+image.data,{kind:"evidence",scope:"staff",ownerId:staff.studentId,relatedId:ticketId});
   savedFiles.push({store:evidenceStore,media:saved,ticketId});
   storedEvidence.push({name:"Imagem adicional "+(storedEvidence.length+1),mime:saved.meta.mime,url:saved.url});
  }
  const result=await transaction.refundRequest.updateMany({where:{id:row.id,status:"REQUESTED"},data:{status:"PENDING_APPROVAL",commercialNote,customerRequest,evidence:storedEvidence,noEvidenceReason,submittedBy:staff.studentId,submittedAt:new Date()}});
  if(result.count!==1)throw fail("Solicitação já encaminhada. Atualize a página.",409);
  await transaction.supportTicket.update({where:{id:ticketId},data:{updatedBy:staff.studentId}});
  await audit(transaction,staff.studentId,"SUBMIT_REFUND_APPROVAL",ticketId,{refundId:row.id,invoiceId:row.invoice.id,evidenceCount:storedEvidence.length});
  return transaction.refundRequest.findUnique({where:{id:row.id},select:refundSummary});
 }));
}
// Cancel only the entitlement actually financed by the approved invoice.
async function cancelPlanForRefund(transaction,invoice,now=new Date()){
 // A tentativa avulsa não financia assinatura; sua revogação é feita exclusivamente na conciliação do gateway.
 if(invoice.billing==="one_time")return {status:"NOT_APPLICABLE"};
 const account=await transaction.student.findUnique({where:{id:invoice.accountId},select:{id:true,role:true,planActive:true,planStartedAt:true,planExpiresAt:true,planPaidCents:true}});
 if(!account||account.role!=="STUDENT")return {status:"NEEDS_REVIEW"};
 if(account.planActive==="FREE"||(account.planExpiresAt&&+new Date(account.planExpiresAt)<=+now))return {status:"ALREADY_FREE"};
 if(!["PRO","PREMIUM"].includes(account.planActive)||!["monthly","annual"].includes(invoice.billing)||!invoice.paidAt)return {status:"NEEDS_REVIEW"};
 if(!account.planStartedAt||!Number.isSafeInteger(account.planPaidCents))return {status:"NEEDS_REVIEW"};
 const start=+new Date(account.planStartedAt),paid=+new Date(invoice.paidAt);
 if(!Number.isFinite(start)||!Number.isFinite(paid))return {status:"NEEDS_REVIEW"};
 if(start-paid>86400000)return {status:"DIFFERENT_TERM"};
 if(Math.abs(start-paid)>86400000||account.planPaidCents!==invoice.amountCents)return {status:"NEEDS_REVIEW"};
 // A separate confirmed purchase is not revoked by refunding an earlier one.
 const newer=await transaction.billingInvoice.findFirst({where:{accountId:account.id,id:{not:invoice.id},status:"CONFIRMED",billing:{in:["monthly","annual"]},paidAt:{gte:invoice.paidAt}},select:{id:true}});
 if(newer)return {status:"DIFFERENT_TERM"};
 const result=await transaction.student.updateMany({where:{id:account.id,planActive:account.planActive,planStartedAt:account.planStartedAt,planExpiresAt:account.planExpiresAt,planPaidCents:account.planPaidCents},data:{planActive:"FREE",planStartedAt:null,planExpiresAt:null,planPaidCents:null}});
 if(result.count!==1)throw fail("A assinatura foi alterada simultaneamente. Atualize e tente novamente.",409);
 return {status:"CANCELED",before:{planActive:account.planActive,planStartedAt:account.planStartedAt?.toISOString?.()??null,planExpiresAt:account.planExpiresAt?.toISOString?.()??null,planPaidCents:account.planPaidCents}};
}
async function decideRefund(db,staff,ticketId,input,confirmation=null){
 id(ticketId);
 const body=fields(input,["decision","reason"]);
 if(!["APPROVED","REJECTED"].includes(body.decision))throw fail("Decisão inválida.");
 const decisionReason=text(body.reason,"Motivo da decisão",3,2000);
 return tx(db,async transaction=>{
  await assertStaff(transaction,staff,"ADMIN");
  const row=await transaction.refundRequest.findUnique({where:{ticketId},select:{id:true,status:true,submittedBy:true,invoice:{select:{id:true,status:true,accountId:true,billing:true,paidAt:true,amountCents:true,updatedAt:true}},ticket:{select:{subjectId:true}}}});
  if(!row)throw fail("Solicitação não encontrada.",404);
  if(row.status!=="PENDING_APPROVAL"||!row.submittedBy)throw fail("Aguarde o encaminhamento da análise.",409);
  if(body.decision==="APPROVED"&&(row.invoice.status!=="CONFIRMED"||row.invoice.accountId!==row.ticket.subjectId))throw fail("Pagamento não está mais disponível para estorno.",409);
  if(body.decision==="APPROVED"&&confirmation&&(row.invoice.amountCents!==confirmation.amountCents||+new Date(row.invoice.updatedAt)!==+new Date(confirmation.expectedUpdatedAt)))throw fail("A cobrança mudou. Atualize antes de aprovar.",409);
  const now=new Date();
  const cancellation=body.decision==="APPROVED"?await cancelPlanForRefund(transaction,row.invoice,now):null;
  const result=await transaction.refundRequest.updateMany({where:{id:row.id,status:"PENDING_APPROVAL"},data:{status:body.decision,decisionReason,reviewedBy:staff.studentId,reviewedAt:now,planCancellationStatus:cancellation?.status??null,planCanceledAt:cancellation?.status==="CANCELED"?now:null}});
  if(result.count!==1)throw fail("Solicitação já analisada.",409);
  await transaction.supportTicket.update({where:{id:ticketId},data:{status:"RESOLVED",updatedBy:staff.studentId}});
  await audit(transaction,staff.studentId,"DECIDE_REFUND_APPROVAL",ticketId,{refundId:row.id,invoiceId:row.invoice.id,decision:body.decision,planCancellationStatus:cancellation?.status??null,previousPlan:cancellation?.before??null});
  // Approval cancels the matching entitlement, not the financial transfer.
  return transaction.refundRequest.findUnique({where:{id:row.id},select:publicRefund});
 });
}
// The gateway owns duplicate prevention and verified financial reconciliation.
async function decideAndDispatchRefund(db,staff,ticketId,input,{requestGateway=require("./StaffGatewayRefundService").requestRefund}={}){
 const body=fields(input,["decision","reason","confirmed","amountCents","expectedUpdatedAt"]);
 if(body.decision==="REJECTED")return {item:await decideRefund(db,staff,ticketId,{decision:body.decision,reason:body.reason})};
 if(body.decision!=="APPROVED"||body.confirmed!==true||!Number.isSafeInteger(body.amountCents)||body.amountCents<=0||typeof body.expectedUpdatedAt!=="string"||!Number.isFinite(+new Date(body.expectedUpdatedAt)))throw fail("Confirme a devolução integral e o valor atualizado.");
 const item=await decideRefund(db,staff,ticketId,{decision:body.decision,reason:body.reason},body);
 let financial;
 try{
  financial=await requestGateway(db,staff,item.invoice.id,{confirmed:true,amountCents:body.amountCents,expectedUpdatedAt:body.expectedUpdatedAt,reason:item.decisionReason.trim().slice(0,300)});
 }catch{
  financial={status:"UNCONFIRMED",message:"A aprovação foi registrada. A devolução ainda não foi confirmada. Confira a situação no financeiro antes de outra operação."};
 }
 try{await db.staffAudit.create({data:{actorStudentId:staff.studentId,action:"SUPPORT_REFUND_DISPATCH_RESULT",targetType:"BillingInvoice",targetId:item.invoice.id,details:{status:financial.status,ticketId}}});}catch{}
 return {item,financial};
}
module.exports={decideAndDispatchRefund,listOwnSchoolSupport,assertOwnSchoolSupportTicket,createOwnSchoolTicket,listOwnSupport,createOwnTicket,createOwnRefund,contestOwnRefund,refundDetail,submitRefund,decideRefund,cancelPlanForRefund,refundSummary,eligibleInvoice,normalizeEvidence};
