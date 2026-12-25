const bcrypt=require("bcrypt");
const {rolesOf}=require("./staffRoles");
const {staffSelect,normalizeUsername}=require("./StaffAuthService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const allowed=(staff)=>staff?.studentId&&staff.active&&!staff.removedAt&&rolesOf(staff).length>0;
function guard(staff){if(!allowed(staff))throw fail("Acesso interno inválido ou indisponível.",403);}
function body(input,keys){if(!input||typeof input!=="object"||Array.isArray(input)||!Object.keys(input).length||Object.keys(input).some(key=>!keys.includes(key)))throw fail("Dados inválidos.");return input;}
function displayName(value){if(typeof value!=="string")throw fail("Informe um nome.");const name=value.trim();if(name.length<2||name.length>100||/[\p{Cc}\p{Cf}]/u.test(name))throw fail("Informe um nome de 2 a 100 caracteres.");return name;}
function email(value){if(value==null||value==="")return null;if(typeof value!=="string")throw fail("E-mail inválido.");const v=value.trim().toLowerCase();if(v.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)||v.endsWith("@staff.vestibule.invalid"))throw fail("E-mail inválido.");return v;}
function phone(value){if(value==null||value==="")return null;if(typeof value!=="string"||!/^\+?[-(). 0-9]+$/.test(value))throw fail("Telefone inválido.");const digits=value.replace(/\D/g,"");if(digits.length<10||digits.length>15)throw fail("Informe um telefone válido com DDD.");return digits;}
async function currentStaff(tx,actor,withPassword=false){
 const current=await tx.staffAccess.findUnique({where:{studentId:actor},select:{...staffSelect,...(withPassword?{passwordHash:true}:{})}});
 if(!allowed(current)||current.student?.status!=="ACTIVE")throw fail("Acesso interno inválido ou indisponível.",403);return current;
}
async function run(db,fn){try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}catch(e){if(e.code==="P2002")throw fail("Este nome de usuário já está em uso.",409);if(e.code==="P2034")throw fail("A conta foi alterada. Tente novamente.",409);throw e;}}
async function updateProfile(db,staff,input){
 guard(staff);const values=body(input,["displayName","contactEmail","contactPhone"]),data={};
 if(Object.hasOwn(values,"displayName"))data.displayName=displayName(values.displayName);
 if(Object.hasOwn(values,"contactEmail"))data.contactEmail=email(values.contactEmail);
 if(Object.hasOwn(values,"contactPhone"))data.contactPhone=phone(values.contactPhone);
 return run(db,async tx=>{
  const current=await currentStaff(tx,staff.studentId);
  if(Object.hasOwn(data,"contactPhone"))await require("./PhoneVerificationService").preventDirectChange(tx,"STAFF",staff.studentId,current.contactPhone,data.contactPhone);
  const next=await tx.staffAccess.update({where:{studentId:staff.studentId},data,select:staffSelect});
  await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"UPDATE_OWN_STAFF_PROFILE",targetType:"STAFF",targetId:staff.studentId,details:{fields:Object.keys(data)}}});
  return next;
 });
}
async function updateSecurity(db,staff,sessionId,input){
 guard(staff);const values=body(input,["username","currentPassword","newPassword"]);
 if(typeof sessionId!=="string"||!sessionId)throw fail("Sessão inválida.",403);
 if(typeof values.currentPassword!=="string"||!values.currentPassword||Buffer.byteLength(values.currentPassword,"utf8")>72)throw fail("Informe sua senha atual.");
 const data={};
 if(Object.hasOwn(values,"username")){
  const username=normalizeUsername(values.username);if(!/^[a-z0-9_.-]{3,64}$/.test(username))throw fail("Use de 3 a 64 letras, números, ponto, hífen ou sublinhado.");data.username=username;
 }
 if(Object.hasOwn(values,"newPassword")){
  if(typeof values.newPassword!=="string"||values.newPassword.length<8||Buffer.byteLength(values.newPassword,"utf8")>72)throw fail("A nova senha deve ter pelo menos 8 caracteres e até 72 bytes.");
 }
 if(!Object.hasOwn(values,"username")&&!Object.hasOwn(values,"newPassword"))throw fail("Nenhuma alteração informada.");
 return run(db,async tx=>{
  const current=await currentStaff(tx,staff.studentId,true);
  if(!current.passwordHash||!await bcrypt.compare(values.currentPassword,current.passwordHash))throw fail("Senha atual incorreta.",403);
  const session=await tx.staffSession.findUnique({where:{id:sessionId},select:{studentId:true,expiresAt:true}});
  if(!session||session.studentId!==staff.studentId||session.expiresAt<=new Date())throw fail("Sessão inválida.",403);
  if(Object.hasOwn(data,"username")&&data.username===current.username)delete data.username;
  if(Object.hasOwn(values,"newPassword"))data.passwordHash=await bcrypt.hash(values.newPassword,12);
  if(!Object.keys(data).length)throw fail("Nenhuma alteração informada.");
  const next=await tx.staffAccess.update({where:{studentId:staff.studentId},data,select:staffSelect});
  // Keep the authenticated session so the collaborator sees the saved result; invalidate all others.
  await tx.staffSession.deleteMany({where:{studentId:staff.studentId,id:{not:sessionId}}});
  await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"UPDATE_OWN_STAFF_SECURITY",targetType:"STAFF",targetId:staff.studentId,details:{usernameChanged:Object.hasOwn(data,"username"),passwordChanged:Object.hasOwn(data,"passwordHash"),otherSessionsRevoked:true}}});
  return next;
 });
}
module.exports={updateProfile,updateSecurity};
