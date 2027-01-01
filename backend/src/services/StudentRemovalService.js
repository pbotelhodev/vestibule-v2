const { hasStaffRole } = require("./staffRoles");
const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
const validStates = ["ACTIVE", "PENDING", "SUSPENDED"];
const studentSelect = {
  id: true,
  name: true,
  nickname: true,
  email: true,
  status: true,
  deletedAt: true,
  statusBeforeDeletion: true,
  planActive: true,
};
const requestSelect = {
  id: true,
  studentId: true,
  student: { select: studentSelect },
  requestedBy: true,
  reason: true,
  status: true,
  createdAt: true,
  reviewedAt: true,
  reviewedBy: true,
  reviewReason: true,
};
const eligibleWhere = {
  role: "STUDENT",
  staffAccess: { is: null },
  NOT: { email: { endsWith: "@staff.vestibule.invalid" } },
};
const guard = (staff, adminOnly = false) => {
  if (
    !staff?.active ||
    staff.removedAt ||
    !staff.studentId ||
    !hasStaffRole(staff, ...(adminOnly ? ["ADMIN"] : ["ADMIN", "SALES"]))
  )
    throw fail("Acesso não autorizado.", 403);
};
const audit = (tx, staff, action, id, details) =>
  tx.staffAudit.create({
    data: {
      actorStudentId: staff.studentId,
      action,
      targetType: "STUDENT",
      targetId: id,
      details,
    },
  });
function cleanReason(input, required = true) {
  if (input == null && !required) return null;
  if (
    typeof input !== "string" ||
    input.trim().length > 500 ||
    (required && !input.trim()) ||
    /[\p{Cc}\p{Cf}]/u.test(input)
  )
    throw fail("Informe um motivo válido com até 500 caracteres.");
  return input.trim() || null;
}
const txrun = async (db, fn) => {
  for (let i = 0; i < 3; i++) {
    try {
      return await db.$transaction(fn, { isolationLevel: "Serializable" });
    } catch (error) {
      if (["P2002", "P2034"].includes(error.code)) {
        if (i < 2) continue;
        throw fail("Alteração concorrente. Atualize a página.", 409);
      }
      throw error;
    }
  }
};
async function target(tx, id, deleted = false) {
  const student = await tx.student.findFirst({
    where: {
      id,
      ...eligibleWhere,
      status: deleted ? "DELETED" : { in: validStates },
    },
    select: studentSelect,
  });
  if (!student)
    throw fail(
      deleted
        ? "Aluno não encontrado na lixeira."
        : "Aluno não encontrado ou indisponível para exclusão.",
      404,
    );
  return student;
}
async function moveToTrash(tx, staff, student, reason) {
  if (!validStates.includes(student.status))
    throw fail("A conta já está na lixeira.", 409);
  const result = await tx.student.updateMany({
    where: {
      id: student.id,
      ...eligibleWhere,
      status: student.status,
      deletedAt: null,
    },
    data: {
      status: "DELETED",
      deletedAt: new Date(),
      statusBeforeDeletion: student.status,
    },
  });
  if (result.count !== 1)
    throw fail("A conta foi alterada. Atualize e tente novamente.", 409);
  await tx.studentSession.deleteMany({ where: { studentId: student.id } });
  await tx.institutionMembershipRequest.updateMany({
    where: { studentId: student.id, status: "PENDING" },
    data: {
      status: "CANCELED",
      reviewedAt: new Date(),
      reviewedBy: staff.studentId,
      reason: "Conta movida para a lixeira.",
    },
  });
  await audit(tx, staff, "DELETE_STUDENT_TO_TRASH", student.id, {
    previousStatus: student.status,
    reason,
  });
}
async function requestRemoval(db, staff, id, input = {}) {
  guard(staff);
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => key !== "reason")
  )
    throw fail("Dados inválidos.");
  const admin = hasStaffRole(staff, "ADMIN");
  const reason = cleanReason(input.reason, !admin);
  if (id === staff.studentId)
    throw fail("Não é possível excluir sua própria conta.", 403);
  return txrun(db, async (tx) => {
    const student = await target(tx, id);
    const existing = await tx.studentRemovalRequest.findFirst({
      where: { studentId: id, status: "PENDING" },
      select: { id: true, reason: true },
    });
    if (admin) {
      await moveToTrash(tx, staff, student, reason ?? existing?.reason ?? null);
      if (existing)
        await tx.studentRemovalRequest.updateMany({
          where: { id: existing.id, status: "PENDING" },
          data: {
            status: "APPROVED",
            reviewedBy: staff.studentId,
            reviewedAt: new Date(),
            reviewReason: reason,
          },
        });
      return { queued: false, removed: true };
    }
    if (existing)
      throw fail(
        "Já existe uma solicitação de exclusão pendente para este aluno.",
        409,
      );
    const request = await tx.studentRemovalRequest.create({
      data: { studentId: id, requestedBy: staff.studentId, reason },
      select: requestSelect,
    });
    await audit(tx, staff, "REQUEST_STUDENT_REMOVAL", id, {
      requestId: request.id,
      reason,
    });
    return { queued: true, request };
  });
}
async function reviewRemoval(db, staff, requestId, input) {
  guard(staff, true);
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !["decision", "reason"].includes(key)) ||
    !["APPROVED", "REJECTED"].includes(input.decision)
  )
    throw fail("Decisão inválida.");
  const reason = cleanReason(input.reason, input.decision === "REJECTED");
  return txrun(db, async (tx) => {
    const req = await tx.studentRemovalRequest.findFirst({
      where: { id: requestId, status: "PENDING" },
      select: { id: true, studentId: true, reason: true, requestedBy: true },
    });
    if (!req) throw fail("Solicitação não encontrada ou já analisada.", 409);
    if (input.decision === "APPROVED") {
      const requester = await tx.staffAccess.findUnique({
        where: { studentId: req.requestedBy },
        select: {
          active: true,
          removedAt: true,
          role: true,
          roles: true,
          student: { select: { status: true } },
        },
      });
      if (
        !requester?.active ||
        requester.removedAt ||
        requester.student?.status !== "ACTIVE" ||
        !hasStaffRole(requester, "SALES")
      )
        throw fail(
          "O solicitante não possui mais a autorização comercial. Rejeite o pedido ou exclua o aluno diretamente.",
          409,
        );
      const student = await target(tx, req.studentId);
      await moveToTrash(tx, staff, student, req.reason);
    }
    const updated = await tx.studentRemovalRequest.updateMany({
      where: { id: requestId, status: "PENDING" },
      data: {
        status: input.decision,
        reviewedAt: new Date(),
        reviewedBy: staff.studentId,
        reviewReason: reason,
      },
    });
    if (updated.count !== 1) throw fail("Solicitação já analisada.", 409);
    await audit(
      tx,
      staff,
      input.decision === "APPROVED"
        ? "APPROVE_STUDENT_REMOVAL"
        : "REJECT_STUDENT_REMOVAL",
      req.studentId,
      { requestId, reason, requestedBy: req.requestedBy },
    );
    return { id: requestId, status: input.decision };
  });
}
async function restoreStudent(db, staff, id) {
  guard(staff, true);
  return txrun(db, async (tx) => {
    const student = await target(tx, id, true);
    const status = validStates.includes(student.statusBeforeDeletion)
      ? student.statusBeforeDeletion
      : "PENDING";
    const result = await tx.student.updateMany({
      where: { id, ...eligibleWhere, status: "DELETED" },
      data: { status, deletedAt: null, statusBeforeDeletion: null },
    });
    if (result.count !== 1) throw fail("A conta já foi restaurada.", 409);
    // A restauração nunca reativa sessões antigas.
    await tx.studentSession.deleteMany({ where: { studentId: id } });
    await audit(tx, staff, "RESTORE_STUDENT_FROM_TRASH", id, {
      restoredStatus: status,
    });
    return { restored: true, status };
  });
}
function pagination(query) {
  const number = (v, d, m) =>
    v == null
      ? d
      : /^\d+$/.test(String(v)) && Number(v) >= 1 && Number(v) <= m
        ? Number(v)
        : null;
  const page = number(query.page, 1, 100000),
    pageSize = number(query.pageSize, 20, 100);
  if (
    !page ||
    !pageSize ||
    (query.search != null && typeof query.search !== "string")
  )
    throw fail("Filtros inválidos.");
  return {
    page,
    pageSize,
    search: (query.search || "").trim().slice(0, 100),
    skip: (page - 1) * pageSize,
  };
}
function removalAccountScope(query) {
  if (query.institutionId == null || query.institutionId === "") return "PERSONAL";
  if (typeof query.institutionId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(query.institutionId))
    throw fail("Instituição inválida.");
  return "SCHOOL:" + query.institutionId;
}
async function listRequests(db, staff, query = {}) {
  guard(staff);
  const p = pagination(query),
    admin = hasStaffRole(staff, "ADMIN"),
    status = query.status ?? "PENDING";
  if (!["PENDING", "APPROVED", "REJECTED", "ALL"].includes(status))
    throw fail("Status inválido.");
  const where = {
    student: { is: { accountScope: removalAccountScope(query) } },
    ...(admin ? {} : { requestedBy: staff.studentId }),
    ...(status === "ALL" ? {} : { status }),
  };
  if (p.search) {
    const contains = { contains: p.search, mode: "insensitive" };
    where.student = {
      is: {
        accountScope: removalAccountScope(query),
        OR: [
          { name: contains },
          { nickname: contains },
          ...(admin ? [{ email: contains }] : []),
        ],
      },
    };
  }
  const [rows, total] = await db.$transaction(
    [
      db.studentRemovalRequest.findMany({
        where,
        select: requestSelect,
        skip: p.skip,
        take: p.pageSize,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
      db.studentRemovalRequest.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  const ids = admin ? [...new Set(rows.map((row) => row.requestedBy))] : [];
  const names = new Map(
    ids.length
      ? (
          await db.student.findMany({
            where: { id: { in: ids } },
            select: { id: true, name: true },
          })
        ).map((row) => [row.id, row.name])
      : [],
  );
  const items = rows.map((row) => ({
    ...row,
    requestedByName: names.get(row.requestedBy) || null,
    student: { ...row.student, email: admin ? row.student?.email : null },
  }));
  return { items, total, page: p.page, pageSize: p.pageSize };
}
async function listTrash(db, staff, query = {}) {
  guard(staff, true);
  const p = pagination(query),
    where = { ...eligibleWhere, status: "DELETED", accountScope: removalAccountScope(query) };
  if (p.search) {
    const contains = { contains: p.search, mode: "insensitive" };
    where.OR = [
      { name: contains },
      { nickname: contains },
      { email: contains },
    ];
  }
  const [items, total] = await db.$transaction(
    [
      db.student.findMany({
        where,
        select: studentSelect,
        skip: p.skip,
        take: p.pageSize,
        orderBy: [
          { deletedAt: { sort: "desc", nulls: "last" } },
          { id: "desc" },
        ],
      }),
      db.student.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return { items, total, page: p.page, pageSize: p.pageSize };
}
module.exports = {
  requestRemoval,
  reviewRemoval,
  restoreStudent,
  listRequests,
  listTrash,
};
