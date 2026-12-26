const {createHash,randomBytes}=require("node:crypto");
const bcrypt=require("bcrypt");
const {PERSONAL,schoolScope}=require("./StudentAccountScopes");
const {schoolForCode,studentAllowedOnTenant}=require("./institutionHost");
const {normalizeEmail}=require("./EmailChangeService");
const {mailConfig,accountLink,sendTransactional}=require("./TransactionalMailService");
const {credentialEmailHtml}=require("./CredentialEmailTemplate");
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const invalid=()=>fail("Link inválido, expirado ou já utilizado. Solicite um novo e-mail.");
const hash=value=>createHash("sha256").update(value).digest("hex");
const fingerprint=row=>hash(row.passwordHash+"\0"+row.email+"\0"+row.accountScope);
const generate=()=>randomBytes(32).toString("hex");
const validToken=token=>typeof token==="string"&&/^[a-f0-9]{64}$/.test(token);
const eligible={role:"STUDENT",status:"ACTIVE",deletedAt:null,OR:[{staffAccess:{is:null}},{accountScope:PERSONAL,studentType:"INDIVIDUAL"}],passwordHash:{not:null},NOT:{email:{endsWith:"@staff.vestibule.invalid"}}};
const select={id:true,email:true,accountScope:true,passwordHash:true,emailVerifiedAt:true,status:true,role:true,studentType:true,institutionCode:true};
const ttl=purpose=>purpose==="RESET"?30*60*1000:24*60*60*1000;
const accepted={accepted:true};
async function sendMail({to,purpose,code,token}){
 const config=mailConfig(),reset=purpose==="RESET",link=accountLink(config,{code,fragment:"#" +(reset?"password-reset":"verify-email")+":"+token});
 await sendTransactional({to,html:credentialEmailHtml({kind:purpose,link}),subject:"Vestibule | "+(reset?"Redefinição de senha":"Confirme seu e-mail"),text:"Olá!\n\n"+(reset?"Recebemos uma solicitação para redefinir a senha da sua conta.":"Confirme que você possui acesso a este endereço de e-mail.")+"\n\n"+link+"\n\nO link é de uso único e expira em "+(reset?"30 minutos":"24 horas")+". Se não reconhece a solicitação, ignore esta mensagem. Nenhum dado será alterado sem sua confirmação."},config);
}
async function scopeFor(db,tenantCode){
 if(!tenantCode)return {scope:PERSONAL,tenant:null};
 const tenant=await schoolForCode(db,tenantCode);
 return tenant?{scope:schoolScope(tenant.id),tenant}:null;
}
async function account(db,student,context){
 return student&&student.accountScope===context?.scope&&(!context.tenant||await studentAllowedOnTenant(db,student,context.tenant.institutionCode));
}
async function transaction(db,fn){
 try{return await db.$transaction(fn,{isolationLevel:"Serializable",maxWait:10000,timeout:30000});}
 catch(e){if(["P2002","P2034"].includes(e.code))throw fail("A solicitação foi atualizada. Tente novamente.",409);throw e;}
}
async function issue(db,{email,studentId,tenantCode,purpose},mailer){
 const token=generate(),tokenHash=hash(token);
 const row=await transaction(db,async tx=>{
  const ctx=await scopeFor(tx,tenantCode);if(!ctx)return null;
  const student=await tx.student.findFirst({where:{...eligible,accountScope:ctx.scope,...(studentId?{id:studentId}:{email:{equals:email,mode:"insensitive"}})},select});
  if(!await account(tx,student,ctx))return null;
  if(purpose==="VERIFY"&&student.emailVerifiedAt)return {verified:true};
  const where={studentId_purpose:{studentId:student.id,purpose}};
  const prior=await tx.studentEmailToken.findUnique({where});
  if(prior&&Date.now()-new Date(prior.updatedAt).getTime()<60000)return {cooldown:true};
  const data={accountScope:student.accountScope,email:student.email,fingerprint:fingerprint(student),tokenHash,expiresAt:new Date(Date.now()+ttl(purpose)),consumedAt:null};
  const record=await tx.studentEmailToken.upsert({where,create:{studentId:student.id,purpose,...data},update:data,select:{id:true,email:true}});
  return {...record,code:ctx.tenant?.institutionCode||null};
 });
 if(!row||row.verified||row.cooldown)return row;
 try{await mailer({to:row.email,purpose,code:row.code,token});}
 catch(error){await db.studentEmailToken.updateMany({where:{id:row.id,tokenHash},data:{expiresAt:new Date(0)}});throw fail("Não foi possível enviar o e-mail. Tente novamente mais tarde.",503);}
 return {sent:true};
}
async function requestReset(db,tenantCode,body,mailer=sendMail){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>k!=="email"))throw fail("Informe seu e-mail.");
 const email=normalizeEmail(body.email);
 if(mailer===sendMail){
  mailConfig(); // same failure regardless of whether the email exists
  // The API response does not wait for a provider call; delivery latency must not reveal accounts.
  setImmediate(()=>issue(db,{email,tenantCode,purpose:"RESET"},mailer).catch(()=>{}));
  return accepted;
 }
 try{await issue(db,{email,tenantCode,purpose:"RESET"},mailer);}
 catch(e){if(e.statusCode===503||e.status===503||e.statusCode===409)return accepted;throw e;}
 return accepted;
}
async function requestStaffReset(db,staff,studentId,tenantCode=null,mailer=sendMail){
 if(!staff?.studentId||!staff.active||staff.removedAt||!require("./staffRoles").hasStaffRole(staff,"ADMIN","SALES"))throw fail("Acesso não autorizado.",403);
 if(typeof studentId!=="string"||!studentId||studentId.length>128)throw fail("Conta inválida.",400);
 if(mailer===sendMail)mailConfig();
 const result=await issue(db,{studentId,tenantCode,purpose:"RESET"},mailer);
 if(!result)throw fail("Conta indisponível para redefinição de senha.",404);
 if(result.cooldown)throw fail("Aguarde um minuto para solicitar outro e-mail.",429);
 await db.staffAudit.create({data:{actorStudentId:staff.studentId,action:"REQUEST_STUDENT_PASSWORD_RESET",targetType:"STUDENT",targetId:studentId,details:{scope:tenantCode?"INSTITUTION":"PERSONAL"}}});
 return {sent:true};
}
async function requestVerification(db,student,tenantCode,mailer=sendMail){
 if(!student?.id)throw fail("Sessão inválida.",401);
 if(student.emailVerifiedAt)return {verified:true};
 if(mailer===sendMail)mailConfig();
 const result=await issue(db,{studentId:student.id,tenantCode,purpose:"VERIFY"},mailer);
 if(!result)throw fail("Conta indisponível.",403);
 if(result.cooldown)throw fail("Aguarde um minuto para solicitar outro e-mail.",429);
 return result;
}
async function confirm(db,tenantCode,body,purpose){
 if(!body||typeof body!=="object"||Array.isArray(body)||!validToken(body.token))throw invalid();
 if(Object.keys(body).some(key=>!(purpose==="RESET"?["token","newPassword","confirmPassword"]:["token"]).includes(key)))throw invalid();
 const reset=purpose==="RESET",newPassword=body.newPassword;
 if(reset&&(typeof newPassword!=="string"||newPassword.length<8||Buffer.byteLength(newPassword,"utf8")>72||newPassword!==body.confirmPassword))throw fail("Informe e confirme uma senha de pelo menos 8 caracteres e no máximo 72 bytes.");
 const tokenHash=hash(body.token);
 return transaction(db,async tx=>{
  const request=await tx.studentEmailToken.findUnique({where:{tokenHash}});
  if(!request||request.purpose!==purpose||request.consumedAt||+new Date(request.expiresAt)<=Date.now())throw invalid();
  const ctx=await scopeFor(tx,tenantCode);
  if(!ctx||request.accountScope!==ctx.scope)throw invalid();
  const student=await tx.student.findFirst({where:{id:request.studentId,accountScope:ctx.scope,email:request.email,...eligible},select});
  if(!await account(tx,student,ctx)||fingerprint(student)!==request.fingerprint)throw invalid();
  const now=new Date(),nextHash=reset?await bcrypt.hash(newPassword,12):null;
  const consumed=await tx.studentEmailToken.updateMany({where:{id:request.id,tokenHash,purpose,consumedAt:null,expiresAt:{gt:new Date()}},data:{consumedAt:now,tokenHash:hash(generate())}});
  if(consumed.count!==1)throw invalid();
  const changed=await tx.student.updateMany({where:{...eligible,id:student.id,accountScope:student.accountScope,email:student.email,passwordHash:student.passwordHash},data:{emailVerifiedAt:student.emailVerifiedAt||now,...(reset?{passwordHash:nextHash}:{})}});
  if(changed.count!==1)throw invalid();
  if(reset){
   await tx.studentSession.deleteMany({where:{studentId:student.id}});
   await tx.studentLoginGrant.deleteMany({where:{studentId:student.id}});
   await tx.emailChangeRequest.deleteMany({where:{studentId:student.id}});
   await tx.studentEmailToken.updateMany({where:{studentId:student.id,consumedAt:null},data:{expiresAt:new Date(0)}});
  }
  return reset?{changed:true}:{verified:true};
 });
}
module.exports={requestStaffReset,requestReset,requestVerification,confirmReset:(db,tenant,body)=>confirm(db,tenant,body,"RESET"),confirmVerification:(db,tenant,body)=>confirm(db,tenant,body,"VERIFY"),sendMail};
