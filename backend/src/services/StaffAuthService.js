const bcrypt = require("bcrypt");
const { createHash } = require("node:crypto");
const { issueStaffToken, verifyStaffToken } = require("./staffJwt");

const STAFF_ROLES = new Set(["ADMIN", "SALES", "CONTENT", "AFFILIATE"]);
const staffSelect = {
  studentId: true, username: true, role: true, active: true, promoCode: true,
  commissionBps: true, createdAt: true, updatedAt: true,
  student: { select: { id: true, name: true, email: true, status: true, role: true } }
};
const tokenHash = token => createHash("sha256").update(token).digest("hex");
// A fixed placeholder preserves bcrypt work even for unknown usernames.
const dummyHash = "$2b$12$C6UzMDM.H6dfI/f/IKcEe.9DwkQxM15W7sk28eZmcE2ozs1uyRQ6W";
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const normalizeUsername = value => typeof value === "string" ? value.trim().toLowerCase() : "";
const eligible = staff => staff?.active === true && STAFF_ROLES.has(staff.role)
  && !!staff.username && staff.student?.role === "STUDENT" && staff.student?.status === "ACTIVE";
const publicStaff = staff => Object.fromEntries(Object.keys(staffSelect).map(key => [key, staff[key]]));

async function staffLogin(db, input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw fail("Dados inválidos.");
  const username = normalizeUsername(input.username);
  const password = input.password;
  if (!/^[a-z0-9_.-]{3,64}$/.test(username) || typeof password !== "string" || !password || Buffer.byteLength(password,"utf8") > 72) {
    throw fail("Usuário ou senha inválidos.", 401);
  }
  const staff = await db.staffAccess.findUnique({ where: { username }, select: { ...staffSelect, passwordHash: true } });
  const valid = await bcrypt.compare(password, staff?.passwordHash || dummyHash);
  if (!valid || !staff?.passwordHash || !eligible(staff)) throw fail("Usuário ou senha inválidos.", 401);
  const { token, expiresAt } = issueStaffToken(staff.studentId);
  await db.$transaction(async tx => {
    const current = await tx.staffAccess.findUnique({ where: { studentId: staff.studentId }, select: { ...staffSelect, passwordHash: true } });
    if (!eligible(current) || current.username !== username || current.passwordHash !== staff.passwordHash) throw fail("Usuário ou senha inválidos.", 401);
    await tx.staffSession.deleteMany({ where: { studentId: staff.studentId, expiresAt: { lte: new Date() } } });
    await tx.staffSession.create({ data: { tokenHash: tokenHash(token), studentId: staff.studentId, expiresAt } });
  }, { isolationLevel: "Serializable" });
  return { token, expiresAt, staff: publicStaff(staff) };
}

async function getStaffSession(db, token) {
  const claims = verifyStaffToken(token);
  if (!claims) return null;
  const session = await db.staffSession.findUnique({
    where: { tokenHash: tokenHash(token) },
    select: { id: true, studentId: true, expiresAt: true, staff: { select: staffSelect } }
  });
  if (!session || session.studentId !== claims.sub || session.staff?.studentId !== claims.sub || session.expiresAt <= new Date() || !eligible(session.staff)) return null;
  return session;
}

module.exports = { staffLogin, getStaffSession, normalizeUsername, staffSelect };