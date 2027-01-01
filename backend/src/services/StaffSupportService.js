const {pagination,actualStudentWhere}=require("./StaffManagementService");
const {hasStaffRole}=require("./staffRoles");
const {canonicalSupportTitle,supportCategoryFilter,isEssayTitle,entries:supportCategories}=require("./supportCategories");
const {retryStates,pendingTicketIds}=require("./StaffEssaySupportService");
const {refundSummary}=require("./StudentSupportService");
const {normalizeAttachments,saveEvidence,withEvidence}=require("./SupportEvidenceService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const statuses=["OPEN","IN_PROGRESS","RESOLVED"];
const priorities=["LOW","NORMAL","HIGH"];
const subjects={OR:[actualStudentWhere,{role:"INSTITUTION"}]};
const select={
  id:true,subjectId:true,title:true,description:true,attachments:true,status:true,priority:true,source:true,studentResponse:true,refundRequest:{select:refundSummary},
  createdBy:true,updatedBy:true,createdAt:true,updatedAt:true,assigneeId:true,assignedAt:true,assigneeNameSnapshot:true,reopenedAt:true,reopenedReason:true,
  assignee:{select:{studentId:true,username:true,student:{select:{name:true}}}},
  subject:{select:{id:true,name:true,email:true,role:true}}
};
const bodyFields=(body,allowed)=>{
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(key=>!allowed.includes(key)))throw fail("Dados inválidos.");
  return body;
};
const textField=(value,label,min,max)=>{
  const text=typeof value==="string"?value.trim().replace(/\r\n?/g,"\n"):"";
  if(text.length<min||text.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text))throw fail(label+" deve ter entre "+min+" e "+max+" caracteres.");
  return text;
};
function idValue(value){
  if(typeof value!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(value))throw fail("Identificador inválido.");
  return value;
}
function enumValue(value,values,label){
  if(!values.includes(value))throw fail(label+" inválido.");
  return value;
}
const access=role=>{if(!["ADMIN","SALES"].includes(role))throw fail("Acesso não autorizado.",403);};
const audit=(tx,actor,action,id,details)=>tx.staffAudit.create({
  data:{actorStudentId:actor,action,targetType:"SUPPORT_TICKET",targetId:id,details}
});
const transact=async(db,fn)=>{
  try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
  catch(error){
    if(error.code==="P2034")throw fail("Alteração concorrente. Tente novamente.",409);
    if(error.code==="P2025"||error.code==="P2003")throw fail("Registro não encontrado.",404);
    throw error;
  }
};
const present=(item,actor,role)=>({...item,attachments:role==="ADMIN"||item.status==="IN_PROGRESS"&&item.assigneeId===actor?item.attachments:[],canEdit:!item.refundRequest&&item.status==="IN_PROGRESS"&&!!actor&&item.assigneeId===actor,...(item.refundRequest?{canViewRefundDetail:role==="ADMIN"||item.assigneeId===actor,canClaimRefund:["ADMIN","SALES"].includes(role)&&item.status==="OPEN"&&item.refundRequest.status==="REQUESTED",canSubmitRefund:["ADMIN","SALES"].includes(role)&&item.assigneeId===actor&&item.status==="IN_PROGRESS"&&item.refundRequest.status==="REQUESTED",canReviewRefund:role==="ADMIN"&&item.refundRequest.status==="PENDING_APPROVAL"}:{})});
async function activeAgent(tx,actor){
  const staff=await tx.staffAccess.findUnique({where:{studentId:actor},select:{active:true,removedAt:true,role:true,roles:true,student:{select:{status:true,name:true}}}});
  if(!staff?.active||staff.removedAt||staff.student?.status!=="ACTIVE"||!hasStaffRole(staff,"ADMIN","SALES"))throw fail("Acesso não autorizado.",403);
  return staff;
}
async function listSupport(db,query={},role="ADMIN",actor=null){
  access(role);
  if(role==="SALES"&&!actor)throw fail("Identidade do responsável não informada.",403);
  const p=pagination(query);
  const available={status:"OPEN",assigneeId:null,OR:[{refundRequest:{is:null}},{refundRequest:{is:{status:"REQUESTED"}}}]};
  const accessScope=role==="SALES"?[{OR:[available,{assigneeId:actor}]}]:[];
  const where={subject:{is:subjects},...(accessScope.length?{AND:[...accessScope]}:{})};
  if(query.category!=null&&query.category!==""){
    const filter=supportCategoryFilter(query.category);if(!filter)throw fail("Categoria inválida.");
    Object.assign(where,filter);
  }
  if(query.essayRetryPending!=null&&query.essayRetryPending!==""){if(role!=="ADMIN")throw fail("Fila exclusiva da administra\u00e7\u00e3o.",403);if(query.essayRetryPending!=="true")throw fail("Filtro inv\u00e1lido.");where.id={in:await pendingTicketIds(db)};Object.assign(where,supportCategoryFilter("REDACAO"));}
  if(query.status!=null&&query.status!=="")where.status=enumValue(query.status,statuses,"Status");
  if(role==="SALES"&&where.status==="RESOLVED"&&actor)where.assigneeId=actor;
  if(query.refundStatus!=null&&query.refundStatus!==""){if(role!=="ADMIN")throw fail("Fila de aprovação exclusiva da administração.",403);where.refundRequest={is:{status:enumValue(query.refundStatus,["REQUESTED","PENDING_APPROVAL","APPROVED","REJECTED"],"Status do estorno")}};}
  if(query.subjectId!=null&&query.subjectId!=="")where.subjectId=idValue(query.subjectId);
  if(query.assignment!=null&&query.assignment!==""){
    const assignment=enumValue(query.assignment,["mine","others"],"Responsável");
    if(!actor)throw fail("Identidade do responsável não informada.",403);
    if(role==="SALES"&&assignment==="others")throw fail("A fila de outros colaboradores é exclusiva da administração.",403);
    if(assignment==="mine")where.assigneeId=actor;
    else {where.assigneeId={not:actor};where.AND=[...(where.AND||[]),{assigneeId:{not:null}}];}
  }
  if(p.search){
    const contains={contains:p.search,mode:"insensitive"};
    const protocol=p.search.replace(/^#\s*/,"");
    const protocolFilter=/^[a-f0-9-]{8,36}$/i.test(protocol)?[{id:{startsWith:protocol,mode:"insensitive"}}]:[];
    where.OR=[...protocolFilter,{title:contains},{description:contains},{subject:{is:{OR:[{name:contains},{email:contains}]}}}];
  }
  const summaryScope={subject:{is:subjects},...(accessScope.length?{AND:accessScope}:{})};
  const count=filter=>db.supportTicket.count({where:{...summaryScope,...filter,...(filter.AND?{AND:[...accessScope,...filter.AND]}:{})}});
  const [items,total,open,mine,others,resolved,approvals,urgent]=await Promise.all([
    db.supportTicket.findMany({where,select,skip:p.skip,take:p.take,orderBy:[{updatedAt:"desc"},{id:"asc"}]}),
    db.supportTicket.count({where}),
    count(role==="SALES"?available:{status:"OPEN"}),
    actor?count({status:"IN_PROGRESS",assigneeId:actor}):Promise.resolve(0),
    role==="ADMIN"&&actor?count({status:"IN_PROGRESS",assigneeId:{not:actor},AND:[{assigneeId:{not:null}}]}):Promise.resolve(null),
    count({status:"RESOLVED",...(role==="ADMIN"?{}:{assigneeId:actor})}),
    role==="ADMIN"?count({refundRequest:{is:{status:"PENDING_APPROVAL"}}}):Promise.resolve(null),
    count({status:{in:["OPEN","IN_PROGRESS"]},priority:"HIGH"})
  ]);
  const states=await retryStates(db,items.filter(item=>isEssayTitle(item.title)).map(item=>item.id));
  return {items:items.map(item=>({...present(item,actor,role),essayRetryState:states.get(item.id)?.status||null})),total,page:p.page,pageSize:p.pageSize,canReviewRefunds:role==="ADMIN",summary:{open,mine,others,resolved,approvals,urgent}};
}
async function createSupport(db,actor,input,role="ADMIN",store){
  access(role);
  const body=bodyFields(input,["subjectId","title","description","priority","attachments"]);
  const subjectId=idValue(body.subjectId);
  const title=canonicalSupportTitle(textField(body.title,"Título",3,160));
  const description=textField(body.description,"Descrição",3,5000);
  const priority=enumValue(body.priority??"NORMAL",priorities,"Prioridade"),images=normalizeAttachments(body.attachments);
  return withEvidence(db,saved=>transact(db,async tx=>{
    const subject=await tx.student.findFirst({where:{id:subjectId,...subjects},select:{id:true,role:true,accountScope:true,studentType:true}});
    if(!subject)throw fail("Estudante ou instituição não encontrada.",404);
    const targetScope=subject.role==="INSTITUTION"?"INSTITUICAO":subject.accountScope?.startsWith("SCHOOL:")||subject.studentType==="INSTITUTIONAL"?"ESCOLA":"PESSOAL";const category=supportCategories.find(c=>c.label===title);if(category&&!category.scopes.includes(targetScope))throw fail("Assunto indisponível para esta conta.");
    let item=await tx.supportTicket.create({data:{subjectId,title,description,priority,status:"OPEN",createdBy:actor,updatedBy:actor},select});
    if(images.length){const attachments=await saveEvidence(images,{store,actor,ticketId:item.id,scope:"staff",stage:"REQUEST"},saved);item=await tx.supportTicket.update({where:{id:item.id},data:{attachments},select});}
    await audit(tx,actor,"CREATE_SUPPORT_TICKET",item.id,{subjectId,status:item.status,priority:item.priority,...(images.length?{attachmentCount:images.length}:{})});
    return item;
  }));
}
async function claimSupport(db,actor,id,role="ADMIN"){
  access(role);idValue(id);
  return transact(db,async tx=>{
    const agent=await activeAgent(tx,actor);
    const current=await tx.supportTicket.findFirst({where:{id,subject:{is:subjects}},select:{id:true,subjectId:true,status:true,assigneeId:true,refundRequest:{select:{status:true}}}});
    if(!current)throw fail("Chamado não encontrado.",404);
    if(current.refundRequest&&current.refundRequest.status!=="REQUESTED")throw fail("Somente solicitações ainda não encaminhadas podem ser assumidas.",403);
    if(current.status!=="OPEN"||current.assigneeId)throw fail("Este chamado já foi assumido ou concluído. Atualize a fila.",409);
    const result=await tx.supportTicket.updateMany({where:{id,status:"OPEN",assigneeId:null},data:{status:"IN_PROGRESS",assigneeId:actor,assignedAt:new Date(),assigneeNameSnapshot:agent.student?.name||null,updatedBy:actor}});
    if(result.count!==1)throw fail("Outro colaborador assumiu este chamado. Atualize a fila.",409);
    const item=await tx.supportTicket.findUnique({where:{id},select});
    await audit(tx,actor,"CLAIM_SUPPORT_TICKET",id,{subjectId:current.subjectId,assigneeId:actor});
    return present(item,actor,role);
  });
}
async function updateSupport(db,actor,id,input,role="ADMIN"){
  access(role);
  idValue(id);
  const body=bodyFields(input,["title","description","status","priority","studentResponse"]);
  if(!Object.keys(body).length)throw fail("Nenhuma alteração informada.");
  const data={updatedBy:actor};
  if(Object.hasOwn(body,"title"))data.title=canonicalSupportTitle(textField(body.title,"Título",3,160));
  if(Object.hasOwn(body,"description"))data.description=textField(body.description,"Descrição",3,5000);
  if(Object.hasOwn(body,"status"))data.status=enumValue(body.status,statuses,"Status");
  if(Object.hasOwn(body,"priority"))data.priority=enumValue(body.priority,priorities,"Prioridade");
  const legacyReply=Object.hasOwn(body,"studentResponse")?textField(body.studentResponse,"Resposta ao cliente",3,4000):null;
  return transact(db,async tx=>{
    const current=await tx.supportTicket.findFirst({where:{id,subject:{is:subjects}},select:{id:true,subjectId:true,title:true,status:true,priority:true,assigneeId:true,source:true,studentResponse:true,refundRequest:{select:{status:true}}}});
    if(!current)throw fail("Chamado não encontrado.",404);
    if(current.refundRequest)throw fail("Use o fluxo específico de análise de estorno.",409);
    const studentCreated=["STUDENT","ACCOUNT_ACCESS","INSTITUTION_PORTAL"].includes(current.source);
    if(studentCreated&&(Object.hasOwn(body,"title")||Object.hasOwn(body,"description")))throw fail("A mensagem original do solicitante é protegida. Use a resposta do chamado.",409);
    if(!studentCreated&&Object.hasOwn(body,"studentResponse"))throw fail("Este atendimento não foi aberto pelo solicitante.",409);
    if(current.status!=="IN_PROGRESS"||current.assigneeId!==actor)throw fail("Somente o responsável pode editar um chamado pendente.",403);
    await activeAgent(tx,actor);
    if(isEssayTitle(current.title)&&(data.status==="RESOLVED"||data.title&&!isEssayTitle(data.title))&&(await retryStates(tx,[id])).get(id)?.status==="REQUESTED")throw fail("Aguarde a decis\u00e3o da nova tentativa antes de concluir ou alterar o assunto.",409);
    if(studentCreated&&data.status==="RESOLVED"&&!legacyReply&&!current.studentResponse){
      const previous=await tx.supportMessage.findFirst({where:{ticketId:id,authorType:"STAFF"},select:{id:true}});
      if(!previous)throw fail("Informe o retorno ao aluno antes de concluir.",409);
    }
    // Older clients may still PATCH studentResponse. Append it rather than
    // overwriting the original legacy response or any conversation message.
    if(legacyReply){
      const message=await tx.supportMessage.create({data:{ticketId:id,authorId:actor,authorType:"STAFF",body:legacyReply},select:{id:true}});
      await audit(tx,actor,"STAFF_REPLY_SUPPORT_TICKET",id,{messageId:message.id,subjectId:current.subjectId});
    }
    if(data.status==="OPEN"){data.assigneeId=null;data.assignedAt=null;data.assigneeNameSnapshot=null;}
    const item=await tx.supportTicket.update({where:{id},data,select});
    await audit(tx,actor,"UPDATE_SUPPORT_TICKET",id,{subjectId:current.subjectId,fields:Object.keys(body),before:{status:current.status,priority:current.priority},after:{status:item.status,priority:item.priority}});
    return present(item,actor,role);
  });
}
module.exports={listSupport,createSupport,claimSupport,updateSupport};
