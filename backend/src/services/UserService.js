const db = require("../db/prisma");
const bcrypt = require("bcrypt");
const { createHash } = require("node:crypto");
const { issueSessionToken, verifySessionToken } = require("./sessionJwt");
const { getQuota } = require("./attemptQuota");
const {
  subscriptionPeriod,
  planUpgradeCreditCents,
  subscriptionBilling,
} = require("./subscriptionPeriod");
const {
  requestInstitutionWithin,
  requestInstitution,
  membershipState,
  cancelInstitutionRequest,
} = require("./InstitutionMembershipService");
const { blockedAccountError } = require("./AccountAccessSupportService");
const { studentBranding } = require("./InstitutionBrandingService");

const publicSelect = {
  id: true,
  name: true,
  nickname: true,
  email: true,
  role: true,
  status: true,
  authProvider: true,
  studentType: true,
  institutionCode: true,
  avatarUrl: true,
  phone: true,
  emailVerifiedAt: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  planActive: true,
  planExpiresAt: true,
  planStartedAt: true,
  planPaidCents: true,
  targetCourse: true,
  targetScore: true,
};
const tokenHash = (token) => createHash("sha256").update(token).digest("hex");
const error = (message, statusCode = 400) =>
  Object.assign(new Error(message), { statusCode });

const serializeStudent = async (student) => {
  const now = new Date();
  const period = subscriptionPeriod(student, now);
  const planActive = period.planActive;
  const needsInvoice = planActive !== "free" && period.planExpiresAt;
  const start =
    student.planStartedAt == null
      ? null
      : new Date(student.planStartedAt).getTime();
  const hasStart = Number.isFinite(start);
  const invoiceStart = new Date(
    hasStart
      ? start - 86400000
      : (period.planExpiresAt?.getTime() || 0) - 370 * 86400000,
  );
  const invoiceEnd = new Date(
    hasStart ? Math.min(start + 86400000, now.getTime()) : now.getTime(),
  );
  const [quota, institutionMembership, invoices] = await Promise.all([
    getQuota(db, { studentId: student.id, plan: planActive }),
    membershipState(db, student),
    needsInvoice
      ? db.billingInvoice.findMany({
          where: {
            accountId: student.id,
            status: "CONFIRMED",
            billing: { in: ["monthly", "annual"] },
            paidAt: { gte: invoiceStart, lte: invoiceEnd },
          },
          select: {
            status: true,
            billing: true,
            paidAt: true,
            amountCents: true,
          },
        })
      : Promise.resolve([]),
  ]);
  const planBilling = subscriptionBilling(student, invoices, now);
  const publicStudent = Object.fromEntries(
    Object.keys(publicSelect).map((key) => [key, student[key]]),
  );
  const institutionBranding = await studentBranding(
    db,
    student,
    institutionMembership,
    now,
  );
  return {
    ...publicStudent,
    institutionMembership,
    institutionBranding,
    ...period,
    planBilling,
    planUpgradeCreditCents: planUpgradeCreditCents(student, now),
    planQuoteAsOf: now,
    credits: quota.remaining,
    quota,
  };
};

const isInternalEmail = (value) =>
  typeof value === "string" &&
  value.trim().toLowerCase().endsWith("@staff.vestibule.invalid");
const normalizeNickname = (value) => {
  if (value == null || value === "") return null;
  if (
    typeof value !== "string" ||
    value.length > 60 ||
    /[@\p{Cc}\p{Cf}]/u.test(value)
  )
    throw error(
      "Informe um apelido válido, sem e-mail e com até 60 caracteres.",
    );
  return value.trim().replace(/\s+/g, " ") || null;
};

const registerStudent = async (data = {}) => {
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw error("Dados inválidos.");
  const name =
    typeof data.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
  const nickname = normalizeNickname(data.nickname);
  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = data.password;
  if (name.length < 2 || name.length > 120)
    throw error("Informe um nome válido.");
  if (
    isInternalEmail(email) ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    throw error("Informe um e-mail válido.");
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  )
    throw error(
      "A senha precisa ter pelo menos 8 caracteres e no máximo 72 bytes.",
    );
  if (password !== data.confirmePass) throw error("As senhas não coincidem.");
  // Never accept role, plan, status or user identifiers from a signup payload.
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const institutionCode =
      typeof data.institutionCode === "string"
        ? data.institutionCode.trim()
        : "";
    const student = institutionCode
      ? await db.$transaction(
          async (tx) => {
            const row = await tx.student.create({
              data: { name, nickname, email, passwordHash },
              select: publicSelect,
            });
            await requestInstitutionWithin(tx, row.id, institutionCode);
            return row;
          },
          { isolationLevel: "Serializable" },
        )
      : await db.student.create({
          data: { name, nickname, email, passwordHash },
          select: publicSelect,
        });
    return serializeStudent(student);
  } catch (e) {
    if (e.code === "P2002")
      throw error("Já existe uma conta com este e-mail.", 409);
    throw e;
  }
};

const loginStudent = async (data = {}, tenantCode = null) => {
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw error("Dados inválidos.");
  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = data.password;
  if (
    !email ||
    typeof password !== "string" ||
    !password ||
    Buffer.byteLength(password, "utf8") > 72
  )
    throw error("Informe e-mail e senha.");
  if (isInternalEmail(email)) throw error("E-mail ou senha inválidos.", 401);
  const student = await db.student.findUnique({ where: { email } });
  // Uniform failure message; no privileged fields are returned.
  const valid = await bcrypt.compare(
    password,
    student?.passwordHash ||
      "$2b$12$C6UzMDM.H6dfI/f/IKcEe.9DwkQxM15W7sk28eZmcE2ozs1uyRQ6W",
  );
  if (!valid || !student?.passwordHash || student.role !== "STUDENT") {
    throw error("E-mail ou senha inválidos.", 401);
  }
  if (student.status !== "ACTIVE") throw blockedAccountError(student);
  if (!tenantCode && student.studentType === "INSTITUTIONAL" && student.institutionCode) { throw Object.assign(error("Esta conta pertence à sua instituição. Entre pelo portal da escola.",403),{schoolCode:student.institutionCode}); }
  if (
    tenantCode &&
    !(await require("./institutionHost").studentAllowedOnTenant(
      db,
      student,
      tenantCode,
    ))
  )
    throw error(
      "Sua conta não possui vínculo ou solicitação com esta instituição. Acesse vestibule.com.br para solicitar o vínculo.",
      403,
    );
  const { token, expiresAt } = issueSessionToken(student.id);
  const updated = await db.$transaction(async (tx) => {
    await tx.studentSession.deleteMany({
      where: { studentId: student.id, expiresAt: { lte: new Date() } },
    });
    await tx.studentSession.create({
      data: { tokenHash: tokenHash(token), studentId: student.id, expiresAt },
    });
    return tx.student.update({
      where: { id: student.id },
      data: { lastLoginAt: new Date() },
      select: publicSelect,
    });
  });
  return { token, expiresAt, student: await serializeStudent(updated) };
};

const getSession = async (token) => {
  const claims = verifySessionToken(token);
  if (!claims) return null;
  const session = await db.studentSession.findUnique({
    where: { tokenHash: tokenHash(token) },
    include: { student: { select: publicSelect } },
  });
  if (
    !session ||
    session.student?.id !== claims.sub ||
    session.expiresAt <= new Date() ||
    session.student.status !== "ACTIVE" ||
    session.student.role !== "STUDENT"
  )
    return null;
  return session;
};

const logoutStudent = async (sessionId) =>
  db.studentSession.deleteMany({ where: { id: sessionId } });

const updateStudent = async (studentId, data = {}) => {
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw error("Dados inválidos.");
  const updates = {};
  if (Object.hasOwn(data, "email") && isInternalEmail(data.email))
    throw error("Informe um e-mail válido.");
  if (Object.hasOwn(data, "name")) {
    if (
      typeof data.name !== "string" ||
      data.name.trim().length < 2 ||
      data.name.trim().length > 120
    )
      throw error("Informe um nome válido.");
    updates.name = data.name.trim().replace(/\s+/g, " ");
  }
  if (Object.hasOwn(data, "nickname"))
    updates.nickname = normalizeNickname(data.nickname);
  if (Object.hasOwn(data, "phone")) {
    const phone = String(data.phone ?? "").replace(/\D/g, "");
    if (phone && (phone.length < 10 || phone.length > 15))
      throw error("Informe um telefone válido.");
    updates.phone = phone || null;
  }
  if (Object.hasOwn(data, "targetCourse")) {
    if (
      data.targetCourse !== null &&
      (typeof data.targetCourse !== "string" || data.targetCourse.length > 120)
    )
      throw error("Curso inválido.");
    updates.targetCourse = data.targetCourse?.trim() || null;
  }
  if (Object.hasOwn(data, "targetScore")) {
    if (
      data.targetScore !== null &&
      (!Number.isInteger(data.targetScore) ||
        data.targetScore < 0 ||
        data.targetScore > 1000)
    )
      throw error("A meta precisa estar entre 0 e 1000.");
    updates.targetScore = data.targetScore;
  }
  const student = await db.student.update({
    where: { id: studentId },
    data: updates,
    select: publicSelect,
  });
  return serializeStudent(student);
};
const changePassword = async (studentId, data = {}) => {
  const { currentPassword, newPassword, confirmPassword } = data ?? {};
  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    Buffer.byteLength(newPassword, "utf8") > 72 ||
    newPassword !== confirmPassword
  )
    throw error(
      "Confira a senha atual e a nova senha (mínimo de 8 caracteres).",
    );
  const student = await db.student.findUnique({
    where: { id: studentId },
    select: { passwordHash: true },
  });
  if (
    !student?.passwordHash ||
    !(await bcrypt.compare(currentPassword, student.passwordHash))
  )
    throw error("Senha atual incorreta.", 400);
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db.$transaction([
    db.student.update({ where: { id: studentId }, data: { passwordHash } }),
    db.studentSession.deleteMany({ where: { studentId } }),
  ]);
};
const joinInstitution = async (studentId, data = {}) => {
  await requestInstitution(db, studentId, data?.code);
  const student = await db.student.findUnique({
    where: { id: studentId },
    select: publicSelect,
  });
  return serializeStudent(student);
};
const cancelInstitution = async (studentId, id) => {
  await cancelInstitutionRequest(db, studentId, id);
  return serializeStudent(
    await db.student.findUnique({
      where: { id: studentId },
      select: publicSelect,
    }),
  );
};
module.exports = {
  joinInstitution,
  cancelInstitution,
  registerStudent,
  loginStudent,
  getSession,
  logoutStudent,
  serializeStudent,
  updateStudent,
  changePassword,
};
