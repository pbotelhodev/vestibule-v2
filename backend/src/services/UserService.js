const db = require("../db/prisma");
const bcrypt = require("bcrypt");
const {legalAcceptance}=require("./legalAcceptance");
const scopes = require("./StudentAccountScopes");
const {schoolForCode,studentAllowedOnTenant}=require("./institutionHost");
const { createHash } = require("node:crypto");
const { issueSessionToken, verifySessionToken } = require("./sessionJwt");
const { getQuota } = require("./attemptQuota");
const {
  subscriptionPeriod,
  subscriptionBilling,
} = require("./subscriptionPeriod");
const {
  requestInstitutionWithin,
  membershipState,
  cancelInstitutionRequest,
} = require("./InstitutionMembershipService");
const {resolveUpgradeCredit}=require("./UpgradeCreditService");
const { blockedAccountError } = require("./AccountAccessSupportService");
const { studentBranding } = require("./InstitutionBrandingService");

const publicSelect = {
  id: true,
  name: true,
  nickname: true,
  email: true,
  accountScope: true,
  schoolProfilePending: true,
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
    planUpgradeCreditCents: await resolveUpgradeCredit(db,student,now),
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
  const acceptedLegal = legalAcceptance(data);
  // Never accept role, plan, status or user identifiers from a signup payload.
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const institutionCode =
      typeof data.institutionCode === "string"
        ? data.institutionCode.trim()
        : "";
    let displacedPhoneEmail=null;
    const student = await db.$transaction(async tx=>{
      const school=institutionCode?await schoolForCode(tx,institutionCode.toLowerCase()):null;
      if(institutionCode&&!school)throw error("Instituição indisponível.",404);
      const accountScope=school?scopes.schoolScope(school.id):scopes.PERSONAL;
      const existingIdentity=await scopes.assertSignupAllowed(tx,email,accountScope,password);
      const phoneVerification=require("./PhoneVerificationService");
      const existingVerifiedPhone=existingIdentity&&!data.phoneProof?await phoneVerification.verifiedStudentPhone(tx,existingIdentity.id):null;
      const wantsPhone=Boolean(data.phoneProof||!existingVerifiedPhone&&(data.phone||phoneVerification.smsReady()));
      const verifiedPhone=wantsPhone?await phoneVerification.redeemProof(tx,phoneVerification.signupBinding(email,accountScope),data.phoneProof):null;
      const row=await tx.student.create({data:{name,nickname,email,passwordHash:existingIdentity?.passwordHash||passwordHash,emailVerifiedAt:existingIdentity?.emailVerifiedAt||null,accountScope,...acceptedLegal},select:publicSelect});
      if(school)await requestInstitutionWithin(tx,row.id,school.institutionCode);
      if(verifiedPhone){displacedPhoneEmail=await phoneVerification.claim(tx,phoneVerification.owner("STUDENT",row.id),verifiedPhone);return tx.student.findUnique({where:{id:row.id},select:publicSelect});}
      return row;
    },{isolationLevel:"Serializable"});
    await require("./PhoneVerificationService").revokeNotification(displacedPhoneEmail);
    return serializeStudent(student);
  } catch (e) {
    if (["P2002","P2034"].includes(e.code))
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
  const {tenant,rows:candidates}=await scopes.loginCandidates(db,email,tenantCode);
  const matches=await scopes.matchingCredentials(candidates,password);
  if(!matches.length)throw error("E-mail ou senha inválidos.",401);
  const active=matches.filter(row=>row.status==="ACTIVE"&&!row.deletedAt);
  if(!active.length)throw blockedAccountError(matches[0]);
  if(tenantCode){
    const student=active[0];
    if(!tenant||!await studentAllowedOnTenant(db,student,tenantCode))throw error("Seu acesso a esta instituição está indisponível.",403);
    return createStudentSession(student);
  }
  if(active.length===1&&active[0].accountScope===scopes.PERSONAL)return createStudentSession(active[0]);
  const choices=await scopes.issueChoiceGrants(db,active);
  if(!choices.length)throw error("Seu acesso está indisponível.",403);
  return {choices,canCreateIndividual:!active.some(row=>row.accountScope===scopes.PERSONAL)};
};
const selectAccount=async(data={},tenantCode=null)=>{
  const student=await scopes.redeemChoiceGrant(db,data?.grant,tenantCode);
  return createStudentSession(student);
};
const createStudentSession=async student=>{
  const { token, expiresAt } = issueSessionToken(student.id);
  const updated = await db.$transaction(async (tx) => {
    // Lock against the same verified credential. A simultaneous reset, email change,
    // suspension or scope change must not leave a fresh session authenticated by old data.
    const verified=await tx.student.updateMany({
      where:{id:student.id,email:student.email,passwordHash:student.passwordHash,googleId:student.googleId??null,accountScope:student.accountScope,role:"STUDENT",status:"ACTIVE",deletedAt:null},
      data:{lastLoginAt:new Date()},
    });
    if(verified.count!==1)throw error("Sua sessão mudou. Entre novamente.",401);

    await tx.studentSession.deleteMany({
      where: { studentId: student.id, expiresAt: { lte: new Date() } },
    });
    await tx.studentSession.create({
      data: { tokenHash: tokenHash(token), studentId: student.id, expiresAt },
    });
    await require("./SharedStudentProfileService").reconcileProfile(tx,student.id);
    return tx.student.findUnique({where:{id:student.id},select:publicSelect});
  });
  // Media copies use a separate scoped file for each profile. A media storage
  // error must not prevent authentication or return an unauthorized URL.
  const copied=await require("./StudentAvatarSyncService").syncStudentAvatar(db,student.id).catch(()=>0);
  const phoneSync=await require("./PhoneVerificationService").syncStudentPhone(db,student.id).catch(()=>null);
  const current=copied||(phoneSync?.verified&&updated.phone!==phoneSync.phone)?await db.student.findUnique({where:{id:student.id},select:publicSelect}):updated;
  return { token, expiresAt, student: await serializeStudent(current||updated) };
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
  const student = await db.$transaction(async tx=>{
    if(Object.hasOwn(updates,"phone")){const current=await tx.student.findUnique({where:{id:studentId},select:{phone:true}});await require("./PhoneVerificationService").preventDirectChange(tx,"STUDENT",studentId,current?.phone,updates.phone);}
    const updated=await tx.student.update({where:{id:studentId},data:updates,select:publicSelect});
    await require("./SharedStudentProfileService").syncName(tx,studentId,updates);
    return updated;
  },{isolationLevel:"Serializable"});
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
  await db.$transaction(async tx=>{
    const result=await tx.student.updateMany({where:{id:studentId,passwordHash:student.passwordHash,role:"STUDENT",status:"ACTIVE",deletedAt:null},data:{passwordHash}});
    if(result.count!==1)throw error("Sua senha mudou. Entre novamente.",409);
    await tx.studentSession.deleteMany({where:{studentId}});
    await tx.studentLoginGrant.deleteMany({where:{studentId}});
    await tx.emailChangeRequest.deleteMany({where:{studentId}});
    await tx.studentEmailToken.updateMany({where:{studentId,consumedAt:null},data:{expiresAt:new Date(0)}});
  },{isolationLevel:"Serializable"});
};
const joinInstitution = async () => {
  throw error("Crie uma conta independente no portal da sua instituição para solicitar o vínculo.",409);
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
  selectAccount,
  getSession,
  logoutStudent,
  serializeStudent,
  createStudentSession,
  updateStudent,
  changePassword,
};
