const bcrypt=require("bcrypt");
const {temporaryAllowed}=require("./InstitutionTemporaryPassword");
const {createHash}=require("node:crypto");
const {issueInstitutionToken,verifyInstitutionToken}=require("./institutionJwt");
const {simulationSource,activeInstitutionContract,activeInstitutionAccess,effectiveInstitutionModules,trialInfo,TRIAL_SELECT,institutionProfileWithRenewal}=require("./institutionContract");
const {visibleJobTitle}=require("./institutionJobTitle");
const ROLES=Object.freeze(["ADMIN","MANAGER","TEACHER"]);
const SUBJECTS=Object.freeze(["GERAL","MATEMATICA","PORTUGUES","FISICA","QUIMICA","BIOLOGIA","FILOSOFIA","SOCIOLOGIA","TECNOLOGIA","INGLES","ESPANHOL","HISTORIA","GEOGRAFIA"]);
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const dummyHash="$2b$12$C6UzMDM.H6dfI/f/IKcEe.9DwkQxM15W7sk28eZmcE2ozs1uyRQ6W";
const tokenHash=token=>createHash("sha256").update(token).digest("hex");
const memberSelect={id:true,institutionId:true,name:true,email:true,phone:true,avatarUrl:true,role:true,jobTitle:true,isMaster:true,subjects:true,active:true,passwordHash:true,mustChangePassword:true,temporaryPasswordExpiresAt:true,createdAt:true,updatedAt:true};
const schoolSelect={id:true,name:true,email:true,institutionCode:true,status:true,role:true,deletedAt:true};
const {PRICING_SELECT,pricingShape}=require("./institutionPricing"); const contractSelect={...TRIAL_SELECT,...PRICING_SELECT,institutionId:true,seatLimit:true,moduleIds:true,planStatus:true,planStartsAt:true,planEndsAt:true,billingCycle:true,pricePerStudentCents:true,brandColor:true,logoUrl:true};
const allowedSchool={role:"INSTITUTION",status:"ACTIVE",deletedAt:null};
function pick(input,fields,{requireFields=false}={}){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(field=>!fields.includes(field))||requireFields&&!Object.keys(input).length)throw fail("Dados inválidos.");
 return input;
}
function normalizeEmail(value){
 const email=typeof value==="string"?value.trim().toLowerCase():"";
 if(!email||email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||/[\p{Cc}\p{Cf}]/u.test(email)||email.endsWith("@staff.vestibule.invalid"))throw fail("Informe um e-mail válido.");
 return email;
}
function passwordValid(value){
 return typeof value==="string"&&value.length>=8&&Buffer.byteLength(value,"utf8")<=72&&!/[\x00-\x1F\x7F]/.test(value);
}
function assertPassword(password){if(!passwordValid(password))throw fail("A senha precisa ter pelo menos 8 caracteres e no máximo 72 bytes.");return password;}
function normalizeCode(value){
 const code=typeof value==="string"?value.trim().toLowerCase():"";
 if(!/^[a-z0-9_-]{3,64}$/.test(code))throw fail("Instituição, e-mail ou senha inválidos.",401);
 return code;
}
function publicMember(member,logoUrl=null){
 const {passwordHash,...safe}=member;
 return {...safe,jobTitle:visibleJobTitle(safe),...(safe.isMaster?{name:"Conta master",avatarUrl:logoUrl||null}:{}),subjects:Array.isArray(safe.subjects)?safe.subjects:[],hasCredentials:typeof passwordHash==="string"&&!!passwordHash};
}
function isEligible(member,now=new Date()){
 return !!member&&member.active===true&&ROLES.includes(member.role)&&typeof member.email==="string"&&!!member.passwordHash&&temporaryAllowed(member,now);
}
function activeContract(profile,now=new Date()){
 if(profile?.planStatus!=="ACTIVE"||!profile.planStartsAt||!profile.planEndsAt)return false;
 const start=+new Date(profile.planStartsAt),end=+new Date(profile.planEndsAt),time=+new Date(now);
 return [start,end,time].every(Number.isFinite)&&start<=time&&time<end;
}
function publicContract(profile,now=new Date()){
 return {
  institutionId:profile?.institutionId??null,seatLimit:profile?.seatLimit??null,moduleIds:effectiveInstitutionModules(profile,now),paidModuleIds:Array.isArray(profile?.moduleIds)?profile.moduleIds:[],paidActive:activeInstitutionContract(profile,now),trial:trialInfo(profile,now),
  planStatus:profile?.planStatus??"NOT_CONFIGURED",planStartsAt:profile?.planStartsAt??null,planEndsAt:profile?.planEndsAt??null,
  billingCycle:profile?.billingCycle??null,pricePerStudentCents:profile?.pricePerStudentCents??null,...pricingShape(profile),
  brandColor:profile?.brandColor??"teal",logoUrl:profile?.logoUrl??null,active:activeInstitutionAccess(profile,now),
 };
}
function publicInstitution(school,contract){
 return {id:school.id,name:school.name,email:school.email,institutionCode:school.institutionCode,status:school.status,brandColor:contract.brandColor,logoUrl:contract.logoUrl};
}
function permissionsFor(member,contract){
 const manager=["ADMIN","MANAGER"].includes(member.role),master=member.role==="ADMIN"&&member.isMaster===true;
 const own=contract.active&&["OWN","BOTH"].includes(simulationSource(contract.moduleIds));
 return {canUseAdvancedReports:contract.active&&contract.moduleIds.includes("relatorios"),canReviewEssays:contract.active&&contract.moduleIds.some(id=>id==="redacao"||id==="redacao_ia")&&(manager||member.subjects?.includes("PORTUGUES")),canManageTeam:manager,canManageStudents:manager,canEnrollStudents:manager&&(contract.active||contract.planStatus==="PROPOSED"),canManageManagers:master,canDelegateRoles:master,canViewStudents:manager||contract.active,canManageBranding:manager,contractActive:contract.active,canManageSimulations:own&&(manager||member.subjects?.length>0),canPublishSimulations:own&&manager,canUseQuestionBank:own&&(manager||member.subjects?.length>0)&&contract.moduleIds.includes("questoes")};
}
async function resolveSchool(db,institutionId){
 const institution=await db.student.findFirst({where:{id:institutionId,...allowedSchool},select:schoolSelect});
 if(!institution?.institutionCode)return null;
 const matches=await db.student.findMany({where:{role:"INSTITUTION",institutionCode:{equals:institution.institutionCode,mode:"insensitive"}},select:{id:true},take:2});
 if(matches.length!==1||matches[0].id!==institution.id)return null;
 return institution;
}
async function contextFor(db,memberId,institutionId,now=new Date(),{allowTemporary=false}={}){
 const member=await db.institutionTeamMember.findFirst({where:{id:memberId,...(institutionId?{institutionId}:{}),active:true},select:memberSelect});
 if(!isEligible(member,now)||member.mustChangePassword===true&&!allowTemporary)return null;
 const school=await resolveSchool(db,member.institutionId);
 if(!school)return null;
 if(member.mustChangePassword===true)return {member:{id:member.id,institutionId:member.institutionId,email:member.email,role:member.role,isMaster:member.isMaster,active:true,name:"Conta master",mustChangePassword:true,temporaryPasswordExpiresAt:member.temporaryPasswordExpiresAt},institution:{id:school.id,name:school.name,institutionCode:school.institutionCode,status:school.status},contract:null,permissions:{}}; const profile=await institutionProfileWithRenewal(db,school.id,contractSelect,now);
 const contract=publicContract(profile??{institutionId:school.id},now),safeMember=publicMember(member,contract.logoUrl);
 // Teachers need resource availability, not the institution billing terms.
 const visibleContract=member.role==="TEACHER"?{...contract,seatLimit:null,billingCycle:null,pricePerStudentCents:null,pricingMode:null,fixedAnnualCents:null,discountBasisPoints:null,discountCents:null}:contract;
 return {member:safeMember,institution:publicInstitution(school,contract),contract:visibleContract,permissions:permissionsFor(safeMember,contract)};
}
async function institutionLogin(db,input){
 const invalid=()=>fail("Instituição, e-mail ou senha inválidos.",401);
 let code,email,password;
 try{const body=pick(input,["code","email","password"]);code=normalizeCode(body.code);email=normalizeEmail(body.email);password=body.password;if(typeof password!=="string"||!password||Buffer.byteLength(password,"utf8")>72)throw invalid();}
 catch{throw invalid();}
 const schools=await db.student.findMany({where:{role:"INSTITUTION",institutionCode:{equals:code,mode:"insensitive"}},select:schoolSelect,take:2});
 const school=schools.length===1&&schools[0].status==="ACTIVE"&&!schools[0].deletedAt?schools[0]:null;
 const rows=school?await db.institutionTeamMember.findMany({where:{institutionId:school.id,email:{equals:email,mode:"insensitive"}},select:memberSelect,take:2}):[];
 const member=rows.length===1?rows[0]:null;
 const valid=await bcrypt.compare(password,member?.passwordHash||dummyHash);
 if(!valid||!isEligible(member)||!school)throw invalid();
 const {token,expiresAt}=issueInstitutionToken(member.id);
 const context=await db.$transaction(async tx=>{
  const current=await tx.institutionTeamMember.findFirst({where:{id:member.id,institutionId:school.id},select:memberSelect});
  if(!isEligible(current)||current.email.toLowerCase()!==email||current.passwordHash!==member.passwordHash)throw invalid();
  const currentContext=await contextFor(tx,member.id,school.id,new Date(),{allowTemporary:true});
  if(!currentContext)throw invalid();
  await tx.institutionSession.deleteMany({where:{memberId:member.id,expiresAt:{lte:new Date()}}});
  await tx.institutionSession.create({data:{tokenHash:tokenHash(token),memberId:member.id,expiresAt}});
  return currentContext;
 },{isolationLevel:"Serializable"});
 return {token,expiresAt,...context};
}
async function getInstitutionSession(db,token){
 const claims=verifyInstitutionToken(token);if(!claims)return null;
 const row=await db.institutionSession.findUnique({where:{tokenHash:tokenHash(token)},select:{id:true,memberId:true,expiresAt:true}});
 if(!row||row.memberId!==claims.sub||!row.expiresAt||+new Date(row.expiresAt)<=Date.now())return null;
 const context=await contextFor(db,row.memberId,null,new Date(),{allowTemporary:true});
 return context?{id:row.id,...context}:null;
}
async function logoutInstitution(db,memberId,sessionId){
 await db.institutionSession.deleteMany({where:{id:sessionId,memberId}});return {loggedOut:true};
}
async function changeInstitutionPassword(db,member,input){
 const body=pick(input,["currentPassword","newPassword","confirmPassword"]);
 if(typeof body.currentPassword!=="string"||!body.currentPassword||Buffer.byteLength(body.currentPassword,"utf8")>72||body.newPassword!==body.confirmPassword)throw fail("Confira a senha atual e a confirmação da nova senha.");
 assertPassword(body.newPassword);if(body.newPassword===body.currentPassword)throw fail("Escolha uma senha diferente da atual.");
 const prior=await db.institutionTeamMember.findFirst({where:{id:member.id,institutionId:member.institutionId,active:true},select:memberSelect});
 if(!isEligible(prior)||!(await bcrypt.compare(body.currentPassword,prior.passwordHash)))throw fail("Senha atual incorreta.");
 const passwordHash=await bcrypt.hash(body.newPassword,12);
 return db.$transaction(async tx=>{
  const context=await contextFor(tx,member.id,member.institutionId,new Date(),{allowTemporary:true});if(!context)throw fail("Acesso não autorizado.",403);
  const result=await tx.institutionTeamMember.updateMany({where:{id:member.id,institutionId:member.institutionId,active:true,passwordHash:prior.passwordHash,...(prior.mustChangePassword===true?{mustChangePassword:true,temporaryPasswordExpiresAt:{gt:new Date()}}:{mustChangePassword:false})},data:{passwordHash,mustChangePassword:false,temporaryPasswordExpiresAt:null}});
  if(result.count!==1)throw fail("A credencial foi alterada. Entre novamente.",409);
  await tx.institutionSession.deleteMany({where:{memberId:member.id}});
  await tx.staffAudit.create({data:{actorStudentId:member.institutionId,action:"CHANGE_INSTITUTION_MEMBER_PASSWORD",targetType:"INSTITUTION_TEAM_MEMBER",targetId:member.id,details:{institutionId:member.institutionId,actorInstitutionMemberId:member.id}}});
  return {changed:true};
 },{isolationLevel:"Serializable"});
}
// The full contract remains server-side for permission evaluation; teachers see capabilities only.
function clientInstitutionContext(result){return result?.member?.role==="TEACHER"?{...result,contract:null}:result;}
module.exports={clientInstitutionContext,ROLES,SUBJECTS,fail,pick,normalizeEmail,assertPassword,memberSelect,publicMember,resolveSchool,contextFor,publicContract,activeContract,permissionsFor,institutionLogin,getInstitutionSession,logoutInstitution,changeInstitutionPassword};
