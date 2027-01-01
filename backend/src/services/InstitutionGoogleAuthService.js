const bcrypt=require("bcrypt");
const {createHash,randomBytes}=require("node:crypto");
const {schoolForCode}=require("./institutionHost");
const {contextFor,ROLES,fail,clientInstitutionContext}=require("./InstitutionPortalAuthService");
const {issueInstitutionToken}=require("./institutionJwt");
const hash=v=>createHash("sha256").update(v).digest("hex");
const fingerprint=member=>hash(JSON.stringify([member.id,member.institutionId,member.email?.toLowerCase(),member.passwordHash,member.role,member.isMaster===true]));
const eligible=m=>Boolean(m?.active===true&&m.mustChangePassword!==true&&ROLES.includes(m.role)&&m.email&&m.passwordHash);
const invalid=()=>fail("O acesso Google não está autorizado para esta instituição. Utilize o e-mail cadastrado pela escola.",403);
const expired=()=>fail("A autenticação Google expirou. Entre novamente.",401);
const validGrant=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);

async function findMember(db,identity,code){
 const school=await schoolForCode(db,code);if(!school)throw invalid();
 const rows=await db.institutionTeamMember.findMany({where:{institutionId:school.id,email:{equals:identity.email,mode:"insensitive"}},take:2});
 const member=rows.length===1?rows[0]:null;
 if(!eligible(member))throw invalid();
 return {member,school};
}
const authorized=(link,member,identity)=>link?.institutionId===member.institutionId&&link.googleId===identity.sub&&link.fingerprint===fingerprint(member);
async function grant(tx,school,member,identity){
 const raw=randomBytes(32).toString("hex");
 await tx.institutionGoogleLoginGrant.deleteMany({where:{memberId:member.id,expiresAt:{lte:new Date()}}});
 await tx.institutionGoogleLoginGrant.create({data:{tokenHash:hash(raw),institutionId:school.id,memberId:member.id,googleId:identity.sub,fingerprint:fingerprint(member),expiresAt:new Date(Date.now()+90_000)}});
 return {institutionStaff:{schoolCode:school.institutionCode,grant:raw}};
}
async function transaction(db,fn){
 try{return await db.$transaction(fn,{isolationLevel:"Serializable",timeout:30000});}
 catch(error){if(["P2002","P2034"].includes(error.code))throw fail("O acesso foi alterado. Tente novamente.",409);throw error;}
}
async function begin(db,identity,code){
 return transaction(db,async tx=>{
  const {member,school}=await findMember(tx,identity,code);
  const link=await tx.institutionGoogleIdentity.findUnique({where:{memberId:member.id}});
  if(authorized(link,member,identity))return grant(tx,school,member,identity);
  if(link?.fingerprint===fingerprint(member)&&link.googleId!==identity.sub)throw fail("Esta conta já está vinculada a outro Google. Entre com a senha institucional.",409);
  return {needsLink:true,memberId:member.id,fingerprint:fingerprint(member)};
 });
}
async function complete(db,identity,code,proof,password){
 if(typeof password!=="string"||!password||Buffer.byteLength(password)>72)throw fail("Confirme a senha atual da sua conta institucional.",401);
 return transaction(db,async tx=>{
  const {member,school}=await findMember(tx,identity,code);
  if(member.id!==proof.memberId||fingerprint(member)!==proof.fingerprint)throw expired();
  const prior=await tx.institutionGoogleIdentity.findUnique({where:{memberId:member.id}});
  if(authorized(prior,member,identity))throw expired();
  if(prior?.fingerprint===fingerprint(member)&&prior.googleId!==identity.sub)throw fail("Esta conta já está vinculada a outro Google.",409);
  if(!await bcrypt.compare(password,member.passwordHash))throw fail("Senha institucional incorreta.",401);
  await tx.institutionGoogleIdentity.upsert({where:{memberId:member.id},create:{memberId:member.id,institutionId:school.id,googleId:identity.sub,fingerprint:fingerprint(member)},update:{institutionId:school.id,googleId:identity.sub,fingerprint:fingerprint(member)}});
  await tx.staffAudit.create({data:{actorStudentId:school.id,action:"LINK_INSTITUTION_GOOGLE",targetType:"INSTITUTION_TEAM_MEMBER",targetId:member.id,details:{institutionId:school.id,actorInstitutionMemberId:member.id}}});
  return grant(tx,school,member,identity);
 });
}
async function redeem(db,code,input){
 if(!code||!input||Object.keys(input).some(k=>k!=="grant")||!validGrant(input.grant))throw expired();
 return transaction(db,async tx=>{
  const school=await schoolForCode(tx,code);
  const tokenHash=hash(input.grant),row=await tx.institutionGoogleLoginGrant.findUnique({where:{tokenHash}});
  if(!school||!row||row.institutionId!==school.id||+new Date(row.expiresAt)<=Date.now())throw expired();
  const member=await tx.institutionTeamMember.findFirst({where:{id:row.memberId,institutionId:school.id}});
  const link=member&&await tx.institutionGoogleIdentity.findUnique({where:{memberId:member.id}});
  if(!eligible(member)||row.fingerprint!==fingerprint(member)||!authorized(link,member,{sub:row.googleId}))throw expired();
  const context=await contextFor(tx,member.id,school.id);if(!context)throw expired();
  const consumed=await tx.institutionGoogleLoginGrant.deleteMany({where:{tokenHash,expiresAt:{gt:new Date()}}});if(consumed.count!==1)throw expired();
  const {token,expiresAt}=issueInstitutionToken(member.id);
  await tx.institutionSession.deleteMany({where:{memberId:member.id,expiresAt:{lte:new Date()}}});
  await tx.institutionSession.create({data:{tokenHash:hash(token),memberId:member.id,expiresAt}});
  return clientInstitutionContext({token,expiresAt,...context});
 });
}
module.exports={begin,complete,redeem,fingerprint};
