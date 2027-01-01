const {createHash}=require("node:crypto");
const {contextFor}=require("./InstitutionPortalAuthService");
const {canonicalSupportTitle,institutionRoleAllowsTitle}=require("./supportCategories");
const {normalizeAttachments,withEvidence,saveEvidence,checkTicketLimit,refs}=require("./SupportEvidenceService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const SOURCE="INSTITUTION_PORTAL",roles=["ADMIN","MANAGER","TEACHER"],activeStatuses=["OPEN","IN_PROGRESS"];
const select={id:true,title:true,description:true,attachments:true,status:true,priority:true,createdAt:true,updatedAt:true};
const messageSelect={id:true,authorType:true,body:true,attachments:true,createdAt:true};
function fields(input,allowed){if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!allowed.includes(k)))throw fail("Dados inválidos.");return input;}
function text(value,label,min,max){const s=typeof value==="string"?value.trim().replace(/\r\n?/g,"\n"):"";if(s.length<min||s.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s))throw fail(label+" deve ter entre "+min+" e "+max+" caracteres.");return s;}
function ticketId(id){if(typeof id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw fail("Identificador inválido.");return id;}
async function live(db,actor){
 if(actor?.scope!=="institution"||!actor.id||!actor.tenantId)throw fail("Sessão inválida.",401);
 // Re-query membership, tenant and role. Never accept identity or institution ID from request body.
 const context=await contextFor(db,actor.id,actor.tenantId);
 if(!context||context.member?.active!==true||context.member.id!==actor.id||context.member.institutionId!==actor.tenantId||context.institution.id!==actor.tenantId||context.institution.status!=="ACTIVE"||!roles.includes(context.member.role))throw fail("Acesso não autorizado.",403);
 return {memberId:actor.id,tenantId:actor.tenantId,role:context.member.role};
}
const own=actor=>({source:SOURCE,subjectId:actor.tenantId,createdBy:actor.memberId});
async function lookup(db,actor,id){const ticket=await db.supportTicket.findFirst({where:{...own(actor),id:ticketId(id)},select:{id:true,status:true,subjectId:true,createdBy:true,source:true}});if(!ticket)throw fail("Chamado não encontrado.",404);return ticket;}
async function authorizeInstitutionTicket(db,actor,id){return lookup(db,await live(db,actor),id);}
const audit=(tx,actor,action,id,details={})=>tx.staffAudit.create({data:{actorStudentId:actor.tenantId,action,targetType:"SUPPORT_TICKET",targetId:id,details:{institutionId:actor.tenantId,actorInstitutionMemberId:actor.memberId,...details}}});
async function transact(db,fn){try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}catch(e){if(e.code==="P2034")throw fail("O chamado foi alterado. Atualize e tente novamente.",409);if(["P2025","P2003"].includes(e.code))throw fail("Chamado não encontrado.",404);throw e;}}
async function listOwnSupport(db,actor,query={}){
 const context=await live(db,actor),where=own(context);const page=Math.max(1,Math.min(100000,parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
 if(query.status!=null&&query.status!==""){if(![...activeStatuses,"RESOLVED"].includes(query.status))throw fail("Status inválido.");where.status=query.status;}
 const [items,total]=await Promise.all([db.supportTicket.findMany({where,select,skip:(page-1)*pageSize,take:pageSize,orderBy:[{updatedAt:"desc"},{id:"asc"}]}),db.supportTicket.count({where})]);
 return {items,total,page,pageSize};
}
// Retry a lost response without creating a second protocol. The key is scoped
// to the authenticated author and school, and cannot be reused for another payload.
const requestKey=value=>{if(value===undefined)return null;if(typeof value!=="string"||!/^[A-Za-z0-9_-]{20,100}$/.test(value))throw fail("Identificador de envio inválido.");return value;};
const requestHash=(title,description,images)=>createHash("sha256").update(JSON.stringify([title,description,images.map(x=>x.dataUrl)])).digest("hex");
async function existingTicket(tx,context,key,hash){
 if(!key)return null;
 const row=await tx.supportTicket.findFirst({where:{...own(context),clientRequestId:key},select:{...select,clientRequestHash:true}});
 if(!row)return null;
 if(row.clientRequestHash!==hash)throw fail("O identificador de envio já foi usado com outro conteúdo. Abra um novo chamado.",409);
 const {clientRequestHash,...item}=row;return item;
}
async function createOwnTicket(db,actor,input,store){
 const body=fields(input,["title","description","attachments","clientRequestId"]),title=canonicalSupportTitle(text(body.title,"Assunto",3,160)),description=text(body.description,"Descrição",3,2000),images=normalizeAttachments(body.attachments),key=requestKey(body.clientRequestId);
 const hash=key?requestHash(title,description,images):null;
 try{
  return await withEvidence(db,saved=>transact(db,async tx=>{
   const context=await live(tx,actor);if(!institutionRoleAllowsTitle(context.role,title))throw fail("Assunto indisponível para sua função.",403);
   const existing=await existingTicket(tx,context,key,hash);if(existing)return existing;
   if(await tx.supportTicket.count({where:{...own(context),status:{in:activeStatuses}}})>=5)throw fail("Você já possui cinco chamados em aberto. Aguarde o atendimento.",409);
   let item=await tx.supportTicket.create({data:{...own(context),title,description,updatedBy:context.memberId,...(key?{clientRequestId:key,clientRequestHash:hash}:{})},select});
   if(images.length){const attachments=await saveEvidence(images,{store,actor:context.memberId,ticketId:item.id,scope:"institution",tenantId:context.tenantId,stage:"REQUEST"},saved);item=await tx.supportTicket.update({where:{id:item.id},data:{attachments},select});}
   await audit(tx,context,"INSTITUTION_CREATE_SUPPORT_TICKET",item.id,{attachmentCount:refs(item.attachments).length});return item;
  }));
 }catch(error){
  if(key&&(error.code==="P2002"||error.status===409)){
   const context=await live(db,actor);
   if(!institutionRoleAllowsTitle(context.role,title))throw fail("Assunto indisponível para sua função.",403);
   const existing=await existingTicket(db,context,key,hash);if(existing)return existing;
  }
  throw error;
 }
}
async function listOwnMessages(db,actor,id){
 const ticket=await authorizeInstitutionTicket(db,actor,id);const messages=await db.supportMessage.findMany({where:{ticketId:ticket.id},select:messageSelect,orderBy:[{createdAt:"asc"},{id:"asc"}]});
 return {messages,status:ticket.status,canReply:activeStatuses.includes(ticket.status)};
}
async function createOwnMessage(db,actor,id,input,store){
 const payload=fields(input,["body","attachments"]),images=normalizeAttachments(payload.attachments);
 if(payload.body!==undefined&&typeof payload.body!=="string")throw fail("Resposta inválida.");const body=text(payload.body,"Resposta",images.length?0:1,4000);
 return withEvidence(db,saved=>transact(db,async tx=>{
  const context=await live(tx,actor),ticket=await lookup(tx,context,id);
  if(!activeStatuses.includes(ticket.status))throw fail("Este chamado foi concluído. Não é possível enviar novas respostas.",409);
  const changed=await tx.supportTicket.updateMany({where:{...own(context),id:ticket.id,status:ticket.status},data:{updatedBy:context.memberId,updatedAt:new Date()}});if(changed.count!==1)throw fail("O chamado foi alterado. Atualize e tente novamente.",409);
  await checkTicketLimit(tx,ticket.id,images.length);
  const attachments=images.length?await saveEvidence(images,{store,actor:context.memberId,ticketId:ticket.id,scope:"institution",tenantId:context.tenantId,stage:"MESSAGE"},saved):undefined;
  const item=await tx.supportMessage.create({data:{ticketId:ticket.id,authorId:context.memberId,authorType:"INSTITUTION",body,...(attachments?{attachments}:{})},select:messageSelect});
  await audit(tx,context,"INSTITUTION_REPLY_SUPPORT_TICKET",ticket.id,{messageId:item.id,attachmentCount:refs(item.attachments).length});return item;
 }));
}
module.exports={authorizeInstitutionTicket,listOwnSupport,createOwnTicket,listOwnMessages,createOwnMessage};
