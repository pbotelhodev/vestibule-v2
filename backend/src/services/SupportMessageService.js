const {normalizeAttachments,checkTicketLimit,saveEvidence,withEvidence,refs}=require("./SupportEvidenceService");
const { hasStaffRole } = require("./staffRoles");
const { actualStudentWhere } = require("./StaffManagementService");
const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
const activeStatuses = ["OPEN", "IN_PROGRESS"];
const studentSources = ["STUDENT", "ACCOUNT_ACCESS", "REFUND"];
const studentScope = {
  status: "ACTIVE",
  role: "STUDENT",
  deletedAt: null,
  NOT: { email: { endsWith: "@staff.vestibule.invalid" } },
};
const staffSubjects = { OR: [actualStudentWhere, { role: "INSTITUTION" }] };
const ticketSelect = {
  id: true,
  status: true,
  assigneeId: true,
  subjectId: true,
  refundRequest: { select: { status: true } },
};
const messageSelect = {
  id: true,
  authorType: true,
  body: true,
  attachments: true,
  createdAt: true,
};
const ticketIdValue = (id) => {
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id))
    throw fail("Identificador inválido.");
  return id;
};
function messageBody(input) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((k) => !["body","attachments"].includes(k)) || (input.body!==undefined&&typeof input.body!=="string")
  )
    throw fail("Dados inválidos.");
  const images=normalizeAttachments(input.attachments);
  const value =
    typeof input.body === "string"
      ? input.body.trim().replace(/\r\n?/g, "\n")
      : "";
  if (
    (!value.length&&!images.length) ||
    value.length > 4000 ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)
  )
    throw fail("A resposta deve ter entre 1 e 4.000 caracteres.");
  return {body:value,images};
}
async function studentTicket(db, actor, id) {
  if (!actor) throw fail("Sessão inválida.", 401);
  const student = await db.student.findFirst({
    where: { id: actor, ...studentScope },
    select: { id: true },
  });
  if (!student) throw fail("Acesso indisponível.", 403);
  const ticket = await db.supportTicket.findFirst({
    where: {
      id,
      subjectId: actor,
      createdBy: actor,
      source: { in: studentSources },
    },
    select: ticketSelect,
  });
  if (!ticket) throw fail("Chamado não encontrado.", 404);
  return ticket;
}
async function staffTicket(db, actor, role, id) {
  if (!actor || !["ADMIN", "SALES"].includes(role))
    throw fail("Acesso não autorizado.", 403);
  // Check live staff status/roles rather than accepting a cached or supplied claim.
  const staff = await db.staffAccess.findUnique({
    where: { studentId: actor },
    select: {
      active: true,
      removedAt: true,
      roles: true,
      role: true,
      student: { select: { status: true } },
    },
  });
  if (
    !staff?.active ||
    staff.removedAt ||
    staff.student?.status !== "ACTIVE" ||
    !hasStaffRole(staff, role)
  )
    throw fail("Acesso não autorizado.", 403);
  const ticket = await db.supportTicket.findFirst({
    where: { id, subject: { is: staffSubjects } },
    select: ticketSelect,
  });
  const available =
    ticket?.status === "OPEN" &&
    !ticket.assigneeId &&
    (!ticket.refundRequest || ticket.refundRequest.status === "REQUESTED");
  if (
    !ticket ||
    (role === "SALES" && ticket.assigneeId !== actor && !available)
  )
    throw fail("Chamado não encontrado.", 404);
  return ticket;
}
async function history(db, ticket, canReply,canReadAttachments=true) {
  const messages = await db.supportMessage.findMany({
    where: { ticketId: ticket.id },
    select: messageSelect,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return { messages:canReadAttachments?messages:messages.map(m=>({...m,attachments:[]})), canReply, status: ticket.status };
}
async function listOwnMessages(db, actor, id) {
  const ticket = await studentTicket(db, actor, ticketIdValue(id));
  return history(db, ticket, activeStatuses.includes(ticket.status));
}
async function listStaffMessages(db, actor, role, id) {
  const ticket = await staffTicket(db, actor, role, ticketIdValue(id));
  return history(
    db,
    ticket,
    ticket.status === "IN_PROGRESS" && ticket.assigneeId === actor,
    role==="ADMIN"||(ticket.status==="IN_PROGRESS"&&ticket.assigneeId===actor),
  );
}
async function transact(db, fn) {
  try {
    return await db.$transaction(fn, { isolationLevel: "Serializable" });
  } catch (e) {
    if (e.code === "P2034")
      throw fail("O chamado foi alterado. Atualize e tente novamente.", 409);
    if (e.code === "P2025" || e.code === "P2003")
      throw fail("Chamado não encontrado.", 404);
    throw e;
  }
}
// The conditional write serializes replies against close, reassignment,
// refund decision and account status changes, avoiding a late append.
async function append(db, ticket, actor, authorType, message,saved,store) {
  if (!activeStatuses.includes(ticket.status))
    throw fail(
      "Este chamado foi concluído. Não é possível enviar novas respostas.",
      409,
    );
  if (
    authorType === "STAFF" &&
    (ticket.status !== "IN_PROGRESS" || ticket.assigneeId !== actor)
  )
    throw fail(
      "Somente o responsável pode responder a este chamado pendente.",
      403,
    );
  const where = { id: ticket.id, status: ticket.status };
  if (authorType === "STAFF") where.assigneeId = actor;
  else where.subjectId = actor;
  const touched = await db.supportTicket.updateMany({
    where,
    data: { updatedBy: actor, updatedAt: new Date() },
  });
  if (touched.count !== 1)
    throw fail("O chamado foi alterado. Atualize e tente novamente.", 409);
  await checkTicketLimit(db,ticket.id,message.images.length);
  const attachments=message.images.length?await saveEvidence(message.images,{store,actor,ticketId:ticket.id,scope:authorType==="STUDENT"?"student":"staff"},saved):undefined;
  const item = await db.supportMessage.create({
    data: { ticketId: ticket.id, authorId: actor, authorType, body:message.body,...(attachments?{attachments}:{}) },
    select: messageSelect,
  });
  await db.staffAudit.create({
    data: {
      actorStudentId: actor,
      action:
        authorType === "STUDENT"
          ? "STUDENT_REPLY_SUPPORT_TICKET"
          : "STAFF_REPLY_SUPPORT_TICKET",
      targetType: "SUPPORT_TICKET",
      targetId: ticket.id,
      details: { messageId: item.id, subjectId: ticket.subjectId, ...(attachments?{attachmentCount:attachments.length}:{}) },
    },
  });
  return item;
}
async function createOwnMessage(db, actor, id, input, store) {
  const ticketId = ticketIdValue(id),
    body = messageBody(input);
  return withEvidence(db,saved=>transact(db, async (tx) =>
    append(
      tx,
      await studentTicket(tx, actor, ticketId),
      actor,
      "STUDENT",
      body,saved,store,
    ),
  ));
}
async function createStaffMessage(db, actor, role, id, input, store) {
  const ticketId = ticketIdValue(id),
    body = messageBody(input);
  return withEvidence(db,saved=>transact(db, async (tx) =>
    append(
      tx,
      await staffTicket(tx, actor, role, ticketId),
      actor,
      "STAFF",
      body,saved,store,
    ),
  ));
}
async function canReadSupportEvidence(db,actor,meta){
 try{
  const ticket=actor.scope==="student"?await studentTicket(db,actor.id,meta.relatedId):actor.scope==="staff"?await staffTicket(db,actor.id,hasStaffRole(actor.staff,"ADMIN")?"ADMIN":"SALES",meta.relatedId):actor.scope==="institution"?await require("./InstitutionSupportService").authorizeInstitutionTicket(db,actor,meta.relatedId):null;
  if(!ticket)return false;
  if(actor.scope==="staff"&&!hasStaffRole(actor.staff,"ADMIN")&&(ticket.status!=="IN_PROGRESS"||ticket.assigneeId!==actor.id))return false;
  const url="/api/media/"+meta.id;
  const row=await db.supportTicket.findUnique({where:{id:ticket.id},select:{attachments:true}});
  if(refs(row?.attachments).some(a=>a?.url===url))return true;
  const messages=await db.supportMessage.findMany({where:{ticketId:ticket.id},select:{attachments:true}});
  return messages.some(m=>refs(m.attachments).some(a=>a?.url===url));
 }catch(e){if(e.status===401||e.status===403||e.status===404)return false;throw e;}
}
module.exports = {
  canReadSupportEvidence,
  listOwnMessages,
  listStaffMessages,
  createOwnMessage,
  createStaffMessage,
};
