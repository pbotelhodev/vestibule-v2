const db = require("../db/prisma");
const bcrypt = require("bcrypt");
const { randomBytes, createHash } = require("node:crypto");
const { getQuota, normalizePlan } = require("./attemptQuota");

const publicSelect = {
  id: true, name: true, email: true, role: true, status: true,
  authProvider: true, studentType: true, institutionCode: true,
  avatarUrl: true, phone: true, emailVerifiedAt: true, lastLoginAt: true,
  createdAt: true, updatedAt: true, planActive: true, targetCourse: true, targetScore: true,
};
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;
const tokenHash = token => createHash("sha256").update(token).digest("hex");
const error = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

const serializeStudent = async student => {
  const planActive = normalizePlan(student.planActive);
  const quota = await getQuota(db, { studentId: student.id, plan: planActive });
  const publicStudent = Object.fromEntries(Object.keys(publicSelect).map(key => [key, student[key]]));
  return { ...publicStudent, planActive, credits: quota.remaining, quota };
};

const registerStudent = async (data = {}) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw error('Dados inválidos.');
  const name = typeof data.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = data.password;
  if (name.length < 2 || name.length > 120) throw error("Informe um nome válido.");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw error("Informe um e-mail válido.");
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) throw error("A senha precisa ter pelo menos 8 caracteres e no máximo 72 bytes.");
  if (password !== data.confirmePass) throw error("As senhas não coincidem.");
  // Never accept role, plan, status or user identifiers from a signup payload.
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const student = await db.student.create({ data: { name, email, passwordHash }, select: publicSelect });
    return serializeStudent(student);
  } catch (e) {
    if (e.code === "P2002") throw error("Já existe uma conta com este e-mail.", 409);
    throw e;
  }
};

const loginStudent = async (data = {}) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw error('Dados inválidos.');
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = data.password;
  if (!email || typeof password !== "string" || !password || Buffer.byteLength(password,"utf8") > 72) throw error("Informe e-mail e senha.");
  const student = await db.student.findUnique({ where: { email } });
  // Uniform failure message; no privileged fields are returned.
  if (!student?.passwordHash || !(await bcrypt.compare(password, student.passwordHash)) || student.status !== "ACTIVE" || student.role !== "STUDENT") {
    throw error("E-mail ou senha inválidos.", 401);
  }
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + sessionDurationMs);
  const updated = await db.$transaction(async tx => {
    await tx.studentSession.deleteMany({ where: { studentId: student.id, expiresAt: { lte: new Date() } } });
    await tx.studentSession.create({ data: { tokenHash: tokenHash(token), studentId: student.id, expiresAt } });
    return tx.student.update({ where: { id: student.id }, data: { lastLoginAt: new Date() }, select: publicSelect });
  });
  return { token, expiresAt, student: await serializeStudent(updated) };
};

const getSession = async (token) => {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db.studentSession.findUnique({ where: { tokenHash: tokenHash(token) }, include: { student: { select: publicSelect } } });
  if (!session || session.expiresAt <= new Date() || session.student.status !== "ACTIVE" || session.student.role !== "STUDENT") return null;
  return session;
};

const logoutStudent = async sessionId => db.studentSession.deleteMany({ where: { id: sessionId } });

const updateStudent = async (studentId, data = {}) => {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw error("Dados inválidos.");
  const updates = {};
  if (Object.hasOwn(data, "name")) {
    if (typeof data.name !== "string" || data.name.trim().length < 2 || data.name.trim().length > 120) throw error("Informe um nome válido.");
    updates.name = data.name.trim().replace(/\s+/g, " ");
  }
  if (Object.hasOwn(data, "phone")) {
    const phone = String(data.phone ?? "").replace(/\D/g, "");
    if (phone && (phone.length < 10 || phone.length > 15)) throw error("Informe um telefone válido.");
    updates.phone = phone || null;
  }
  if (Object.hasOwn(data, "targetCourse")) {
    if (data.targetCourse !== null && (typeof data.targetCourse !== "string" || data.targetCourse.length > 120)) throw error("Curso inválido.");
    updates.targetCourse = data.targetCourse?.trim() || null;
  }
  if (Object.hasOwn(data, "targetScore")) {
    if (data.targetScore !== null && (!Number.isInteger(data.targetScore) || data.targetScore < 0 || data.targetScore > 1000)) throw error("A meta precisa estar entre 0 e 1000.");
    updates.targetScore = data.targetScore;
  }
  const student = await db.student.update({ where: { id: studentId }, data: updates, select: publicSelect });
  return serializeStudent(student);
};
const changePassword = async (studentId, data = {}) => {
  const { currentPassword, newPassword, confirmPassword } = data ?? {};
  if (typeof currentPassword !== "string" || !currentPassword || typeof newPassword !== "string" || newPassword.length < 8 || Buffer.byteLength(newPassword,"utf8") > 72 || newPassword !== confirmPassword) throw error("Confira a senha atual e a nova senha (mínimo de 8 caracteres).");
  const student = await db.student.findUnique({ where: { id: studentId }, select: { passwordHash: true } });
  if (!student?.passwordHash || !(await bcrypt.compare(currentPassword,student.passwordHash))) throw error("Senha atual incorreta.", 400);
  const passwordHash = await bcrypt.hash(newPassword,12);
  await db.$transaction([db.student.update({where:{id:studentId},data:{passwordHash}}),db.studentSession.deleteMany({where:{studentId}})]);
};
module.exports = { registerStudent, loginStudent, getSession, logoutStudent, serializeStudent, updateStudent, changePassword };
