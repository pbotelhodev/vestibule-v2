const {hasStaffRole}=require("./staffRoles");
const {isEssayTitle}=require("./supportCategories");
const {actualStudentWhere}=require("./StaffManagementService");
const {dayKey,currentDaily,studentScope}=require("./EssayService");
const {retryEligibility,permitRetryTx}=require("./StaffEssayService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const action={REQUESTED:"SUPPORT_ESSAY_RETRY_REQUESTED",APPROVED:"SUPPORT_ESSAY_RETRY_APPROVED",REJECTED:"SUPPORT_ESSAY_RETRY_REJECTED"};
const statusFor=Object.fromEntries(Object.entries(action).map(([k,v])=>[v,k]));
const idValue=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
async function retryStates(db,ids){
 if(ids&&ids.length===0)return new Map();
 const events=await db.staffAudit.findMany({where:{targetType:"SUPPORT_TICKET",action:{in:Object.values(action)},...(ids?{targetId:{in:ids}}:{})},select:{targetId:true,action:true,details:true,createdAt:true},orderBy:[{createdAt:"desc"},{id:"desc"}]});
 const map=new Map();for(const event of events)if(!map.has(event.targetId)||map.get(event.targetId).status==="REQUESTED"&&statusFor[event.action]!=="REQUESTED")map.set(event.targetId,{status:statusFor[event.action],essayId:event.details?.essayId||null,attempt:event.details?.attempt||null,at:event.createdAt});return map;
}
async function pendingTicketIds(db){return [...await retryStates(db)].filter(([,s])=>s.status==="REQUESTED").map(([id])=>id);}
async function context(tx,actor,role,ticketId){
 if(!idValue(ticketId))throw fail("Identificador inv\u00e1lido.");
 if(!actor||!["ADMIN","SALES"].includes(role))throw fail("Acesso n\u00e3o autorizado.",403);
 const staff=await tx.staffAccess.findUnique({where:{studentId:actor},select:{active:true,removedAt:true,role:true,roles:true,student:{select:{status:true}}}});
 if(!staff?.active||staff.removedAt||staff.student?.status!=="ACTIVE"||!hasStaffRole(staff,role))throw fail("Acesso n\u00e3o autorizado.",403);
 const ticket=await tx.supportTicket.findFirst({where:{id:ticketId,subject:{is:actualStudentWhere}},select:{id:true,title:true,status:true,source:true,subjectId:true,assigneeId:true,refundRequest:{select:{status:true}},subject:{select:{id:true,role:true,status:true,deletedAt:true,accountScope:true,studentType:true,institutionCode:true}}}});
 if(!ticket||!isEssayTitle(ticket.title)||ticket.refundRequest||role==="SALES"&&ticket.assigneeId!==actor)throw fail("Chamado de reda\u00e7\u00e3o n\u00e3o encontrado ou sem permiss\u00e3o.",404);
 const state=(await retryStates(tx,[ticketId])).get(ticketId)||null;
 const canAct=role==="ADMIN"?["OPEN","IN_PROGRESS"].includes(ticket.status):ticket.status==="IN_PROGRESS"&&ticket.assigneeId===actor;
 let candidate=null,reason="Nenhuma reda\u00e7\u00e3o enviada hoje est\u00e1 dispon\u00edvel para uma nova tentativa.";
 const s=ticket.subject;
 try{
  const school=Boolean(s.accountScope?.startsWith("SCHOOL:")||s.studentType==="INSTITUTIONAL"&&s.institutionCode);
  const scope=await studentScope(tx,{id:ticket.subjectId},school?String(s.institutionCode||"").toLowerCase():null,school);
  const today=dayKey();let current=(await currentDaily(tx,scope,today)).item;
  if(!current)current=await tx.essaySubmission.findFirst({where:{...scope,archivedAt:null,status:{in:["PENDING","REVIEWING","REVIEWED"]},submittedAt:{not:null}},select:{id:true,themeId:true,themeTitle:true,studentId:true,institutionId:true,status:true,submittedAt:true,archivedAt:true},orderBy:{submittedAt:"desc"}});
  if(current&&!current.archivedAt&&current.submittedAt&&dayKey(new Date(current.submittedAt))===today){const eligible=await retryEligibility(tx,current,today);reason=eligible.reason||null;if(eligible.allowed)candidate={id:current.id,themeTitle:current.themeTitle,submittedAt:current.submittedAt,status:current.status,attempt:eligible.attempt};}
 }catch(e){if(e.status===403)reason="O acesso \u00e0 reda\u00e7\u00e3o desta conta n\u00e3o est\u00e1 ativo.";else throw e;}
 return {ticket,state,canAct,candidate,reason};
}
function present(c,role){const pending=c.state?.status==="REQUESTED",fresh=!c.state;return {state:c.state,candidate:c.candidate,reason:c.reason,canRequest:c.canAct&&role==="SALES"&&fresh&&!!c.candidate,canApprove:c.canAct&&role==="ADMIN"&&!!c.candidate&&(fresh||pending&&c.state.essayId===c.candidate.id),canReject:c.canAct&&role==="ADMIN"&&pending};}
async function get(db,actor,role,id){return db.$transaction(async tx=>present(await context(tx,actor,role,id),role));}
async function change(db,actor,role,id,input){
 if(!input||Object.keys(input).some(k=>!["action","essayId","confirm"].includes(k))||input.confirm!==true||!["request","approve","reject"].includes(input.action)||!idValue(input.essayId))throw fail("Confirme a opera\u00e7\u00e3o e a reda\u00e7\u00e3o.");
 try{return await db.$transaction(async tx=>{
  const c=await context(tx,actor,role,id);const flags=present(c,role);const pending=c.state?.status==="REQUESTED";
  if(input.action==="request"&&role!=="SALES"||input.action!=="request"&&role!=="ADMIN")throw fail("Somente a administra\u00e7\u00e3o pode autorizar uma nova tentativa.",403);
  if(!c.canAct)throw fail("O chamado n\u00e3o est\u00e1 dispon\u00edvel para altera\u00e7\u00e3o.",409);
  if(pending&&c.state.essayId!==input.essayId)throw fail("A solicita\u00e7\u00e3o mudou. Atualize o chamado.",409);
  if(input.action==="reject"?!flags.canReject:!(input.action==="request"?flags.canRequest:flags.canApprove)||c.candidate?.id!==input.essayId)throw fail("A solicita\u00e7\u00e3o ou a tentativa mudou. Atualize o chamado.",409);
  const result=input.action==="approve"?await permitRetryTx(tx,{studentId:actor,role:"ADMIN",active:true},input.essayId,{confirm:true,reason:"SUPPORT_REQUEST"},id):null;
  const state=input.action==="request"?"REQUESTED":input.action==="approve"?"APPROVED":"REJECTED";
  await tx.staffAudit.create({data:{actorStudentId:actor,action:action[state],targetType:"SUPPORT_TICKET",targetId:id,details:{essayId:input.essayId,...(result?{newEssayId:result.newEssayId,attempt:result.attempt}:{})}}});
  if(result){await tx.supportMessage.create({data:{ticketId:id,authorId:actor,authorType:"STAFF",body:"Uma nova tentativa de reda\u00e7\u00e3o foi autorizada pelo suporte para hoje, com o mesmo tema. Acesse Reda\u00e7\u00e3o e volte ao tema do dia. Seu envio anterior continua no hist\u00f3rico."}});}
  await tx.supportTicket.update({where:{id},data:{updatedBy:actor,updatedAt:new Date()}});
  return {status:state,attempt:result?.attempt||null};
 },{isolationLevel:"Serializable"});}catch(e){if(["P2002","P2034"].includes(e.code))throw fail("A solicita\u00e7\u00e3o mudou. Atualize o chamado.",409);if(e.statusCode)throw fail(e.message,e.statusCode);throw e;}
}
module.exports={get,change,retryStates,pendingTicketIds};
