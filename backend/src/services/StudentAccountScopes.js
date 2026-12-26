const bcrypt=require("bcrypt");
const {randomBytes,createHash}=require("node:crypto");
const {schoolForCode,studentAllowedOnTenant}=require("./institutionHost");
const PERSONAL="PERSONAL", NON_STUDENT="NON_STUDENT";
const schoolScope=id=>"SCHOOL:"+id;
const schoolId=student=>student?.accountScope?.startsWith("SCHOOL:")?student.accountScope.slice(7):null;
const fail=(message,statusCode=400)=>Object.assign(new Error(message),{statusCode,status:statusCode});
const hash=value=>createHash("sha256").update(value).digest("hex");
const credentialFingerprint=row=>hash(row.passwordHash+"\0"+row.email);
const dummy="$2b$12$C6UzMDM.H6dfI/f/IKcEe.9DwkQxM15W7sk28eZmcE2ozs1uyRQ6W";
const emailWhere=email=>({email:{equals:email,mode:"insensitive"}});
const scopedEmail=(email,accountScope)=>({...emailWhere(email),accountScope});
async function matchingCredentials(rows,password){
 const candidates=rows.length?rows:[null];
 const validity=await Promise.all(candidates.map(async row=>{
  const ok=await bcrypt.compare(password,row?.passwordHash||dummy);
  return ok&&row?.passwordHash?row:null;
 }));
 return validity.filter(Boolean);
}
async function assertSignupAllowed(tx,email,scope,password){
 const rows=await tx.student.findMany({where:{...emailWhere(email),role:"STUDENT",accountScope:{not:NON_STUDENT}},select:{id:true,accountScope:true,passwordHash:true,status:true,deletedAt:true,emailVerifiedAt:true}});
 if(rows.some(row=>row.accountScope===scope))throw fail("Já existe uma conta com este e-mail neste ambiente. Entre com sua senha ou vincule seu Google.",409);
 const existing=rows.some(row=>row.accountScope===PERSONAL)?rows.filter(row=>row.accountScope===PERSONAL):rows;
 const matches=existing.length?await matchingCredentials(existing.filter(r=>r.status==="ACTIVE"&&!r.deletedAt),password):[];
 if(existing.length&&!matches.length)throw fail("Não foi possível criar a conta. Se já usa este e-mail no Vestibule, utilize sua senha atual.",409);
 return matches[0]||null;
}
async function loginCandidates(db,email,tenantCode){
 const tenant=tenantCode?await schoolForCode(db,tenantCode):null;
 const rows=await db.student.findMany({where:{...emailWhere(email),role:"STUDENT",accountScope:tenantCode?(tenant?schoolScope(tenant.id):"INVALID"):{not:NON_STUDENT}}});
 return {tenant,rows};
}
async function accountTenant(db,row){
 const id=schoolId(row);
 if(!id)return null;
 const school=await db.student.findFirst({where:{id,role:"INSTITUTION",status:"ACTIVE",deletedAt:null},select:{id:true,name:true,institutionCode:true}});
 if(!school?.institutionCode||!await studentAllowedOnTenant(db,row,school.institutionCode))return null;
 return school;
}
async function issueChoiceGrants(db,rows,ttlMs=5*60*1000){
 const options=[];
 for(const row of rows){
  const tenant=await accountTenant(db,row);
  if(row.accountScope!==PERSONAL&&!tenant)continue;
  const grant=randomBytes(32).toString("hex");
  await db.studentLoginGrant.create({data:{tokenHash:hash(grant),studentId:row.id,tenantId:tenant?.id||null,fingerprint:credentialFingerprint(row),expiresAt:new Date(Date.now()+ttlMs)}});
  options.push({grant,type:tenant?"institution":"individual",name:tenant?.name||"Vestibule",schoolCode:tenant?.institutionCode||null});
 }
 return options;
}
async function redeemChoiceGrant(db,rawGrant,tenantCode){
 if(typeof rawGrant!=="string"||!/^[a-f0-9]{64}$/.test(rawGrant))throw fail("Seleção inválida ou expirada.",401);
 const tenant=tenantCode?await schoolForCode(db,tenantCode):null;
 if(tenantCode&&!tenant)throw fail("Seleção inválida ou expirada.",401);
 return db.$transaction(async tx=>{
  const tokenHash=hash(rawGrant);
  const record=await tx.studentLoginGrant.findUnique({where:{tokenHash},include:{student:true}});
  const row=record?.student;
  if(!record||record.expiresAt<=new Date()||record.tenantId!==(tenant?.id||null)||!row?.passwordHash||record.fingerprint!==credentialFingerprint(row)||row.role!=="STUDENT"||row.status!=="ACTIVE"||row.deletedAt||row.accountScope!==(tenant?schoolScope(tenant.id):PERSONAL)||(tenant&&!await studentAllowedOnTenant(tx,row,tenantCode)))throw fail("Seleção inválida ou expirada.",401);
  const consumed=await tx.studentLoginGrant.deleteMany({where:{tokenHash,expiresAt:{gt:new Date()}}});
  if(consumed.count!==1)throw fail("Seleção inválida ou expirada.",401);
  return row;
 },{isolationLevel:"ReadCommitted"});
}
function sameStudentIdentity(source,target){
 return Boolean(source&&target&&source.role==="STUDENT"&&target.role==="STUDENT"&&source.status==="ACTIVE"&&target.status==="ACTIVE"&&!source.deletedAt&&!target.deletedAt&&source.email.toLowerCase()===target.email.toLowerCase()&&!(source.googleId&&target.googleId&&source.googleId!==target.googleId)&&((source.emailVerifiedAt&&target.emailVerifiedAt)||(source.passwordHash&&source.passwordHash===target.passwordHash)));
}
// A session on the main domain grants a short-lived, one-use token only for
// an already-proven school profile. The JWT itself never crosses origins.
async function institutionSessionGrant(db,actor,input){
 if(actor?.role!=="STUDENT"||actor.accountScope!==PERSONAL||actor.status!=="ACTIVE")throw fail("Acesse sua conta individual.",403);
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>k!=="code")||typeof input.code!=="string")throw fail("Informe o código institucional.");
 const code=input.code.trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(code))throw fail("Instituição inválida.");
 return db.$transaction(async tx=>{
  const source=await tx.student.findUnique({where:{id:actor.id}});
  if(!source||source.accountScope!==PERSONAL||source.status!=="ACTIVE"||source.role!=="STUDENT"||source.deletedAt||source.email!==actor.email)throw fail("Sua sessão mudou. Entre novamente.",401);
  const school=await schoolForCode(tx,code);
  if(!school)throw fail("Instituição indisponível.",404);
  const target=await tx.student.findFirst({where:{...emailWhere(source.email),role:"STUDENT",accountScope:schoolScope(school.id),status:"ACTIVE",deletedAt:null}});
  if(!target||!await studentAllowedOnTenant(tx,target,school.institutionCode))throw fail("Seu acesso a esta instituição está indisponível.",403);
  if(!sameStudentIdentity(source,target))throw fail("Confirme este perfil institucional uma vez com sua senha ou Google.",409);
  const [choice]=await issueChoiceGrants(tx,[target],90*1000);
  if(!choice||choice.schoolCode!==school.institutionCode)throw fail("Seu acesso a esta instituição está indisponível.",403);
  return choice;
 },{isolationLevel:"Serializable"});
}
// Account directory is derived exclusively from the authenticated personal profile.
async function institutionAccounts(db,student){
 if(student?.accountScope!==PERSONAL||student.role!=="STUDENT"||student.status!=="ACTIVE"||student.deletedAt)throw fail("Acesse sua conta individual.",403);
 const rows=await db.student.findMany({where:{...emailWhere(student.email),role:"STUDENT",deletedAt:null,accountScope:{startsWith:"SCHOOL:"}},select:{id:true,accountScope:true,status:true,institutionCode:true}});
 const ids=[...new Set(rows.map(schoolId).filter(Boolean))];
 if(!ids.length)return [];
 const [schools,memberships]=await Promise.all([
  db.student.findMany({where:{id:{in:ids},role:"INSTITUTION",deletedAt:null},select:{id:true,name:true,institutionCode:true,status:true}}),
  db.institutionMembershipRequest.findMany({where:{studentId:{in:rows.map(r=>r.id)},institutionId:{in:ids}},select:{studentId:true,institutionId:true,status:true},orderBy:[{createdAt:"desc"},{id:"desc"}]})
 ]);
 const byId=new Map(schools.map(s=>[s.id,s]));
 return rows.flatMap(row=>{
  const id=schoolId(row),school=byId.get(id);
  if(!school?.institutionCode)return [];
  const latest=memberships.find(m=>m.studentId===row.id&&m.institutionId===id);
  const active=school.status==="ACTIVE"&&row.status==="ACTIVE";
  return [{name:school.name,code:school.institutionCode,status:!active?"UNAVAILABLE":latest?.status==="APPROVED"&&row.institutionCode?.toLowerCase()===school.institutionCode.toLowerCase()?"APPROVED":latest?.status==="PENDING"?"PENDING":"UNAVAILABLE"}];
 }).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
}
module.exports={PERSONAL,NON_STUDENT,schoolScope,schoolId,emailWhere,scopedEmail,matchingCredentials,assertSignupAllowed,loginCandidates,accountTenant,issueChoiceGrants,redeemChoiceGrant,institutionAccounts,sameStudentIdentity,institutionSessionGrant};
