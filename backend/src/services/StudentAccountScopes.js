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
 const rows=await tx.student.findMany({where:{...emailWhere(email),role:"STUDENT",accountScope:{not:NON_STUDENT}},select:{id:true,accountScope:true,passwordHash:true,status:true}});
 if(rows.some(row=>row.accountScope===scope))throw fail("Já existe uma conta com este e-mail neste ambiente.",409);
 const existing=rows.some(row=>row.accountScope===PERSONAL)?rows.filter(row=>row.accountScope===PERSONAL):rows;
 if(existing.length&&!((await matchingCredentials(existing.filter(r=>r.status==="ACTIVE"),password)).length))
  throw fail("Não foi possível criar a conta. Se já usa este e-mail no Vestibule, utilize sua senha atual.",409);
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
async function issueChoiceGrants(db,rows){
 const options=[];
 for(const row of rows){
  const tenant=await accountTenant(db,row);
  if(row.accountScope!==PERSONAL&&!tenant)continue;
  const grant=randomBytes(32).toString("hex");
  await db.studentLoginGrant.create({data:{tokenHash:hash(grant),studentId:row.id,tenantId:tenant?.id||null,fingerprint:credentialFingerprint(row),expiresAt:new Date(Date.now()+5*60*1000)}});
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
module.exports={PERSONAL,NON_STUDENT,schoolScope,schoolId,emailWhere,scopedEmail,matchingCredentials,assertSignupAllowed,loginCandidates,accountTenant,issueChoiceGrants,redeemChoiceGrant};
