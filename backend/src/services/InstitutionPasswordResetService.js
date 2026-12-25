const {randomBytes,createHash}=require("node:crypto");
const bcrypt=require("bcrypt");
const {contextFor}=require("./InstitutionPortalAuthService");
const {normalizeInstitutionSlug}=require("./institutionSlug");
const {institutionStudentWhere}=require("./InstitutionPeopleService");
const {schoolForCode}=require("./institutionHost");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const invalid=()=>fail("Link inválido, expirado ou já utilizado. Solicite um novo link à sua escola.");
const hash=value=>createHash("sha256").update(value).digest("hex");
const newToken=()=>randomBytes(32).toString("hex");
const validToken=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const target={status:"ACTIVE",role:"STUDENT",deletedAt:null,staffAccess:{is:null},passwordHash:{not:null},NOT:{email:{endsWith:"@staff.vestibule.invalid"}}};
function mailConfig(){
 const apiKey=process.env.RESEND_API_KEY,from=process.env.EMAIL_FROM;
 let origin;try{origin=new URL(process.env.APP_PUBLIC_URL).origin;}catch{}
 if(!apiKey||!from||origin!=="https://vestibule.com.br")throw fail("O envio seguro de e-mails ainda não está configurado. Nenhuma senha foi alterada.",503);
 return {apiKey,from};
}
async function sendMail({to,code,token}){
 const {apiKey,from}=mailConfig();
 const link="https://"+normalizeInstitutionSlug(code)+".vestibule.com.br/credenciais/recuperar#reset:"+token;
 try{
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject:"Vestibule | Redefinição de senha",text:"Olá! O master da sua escola solicitou um link para você escolher uma nova senha. Acesse: "+link+"\n\nO link é de uso único e expira em 30 minutos. Se não reconhece a solicitação, ignore esta mensagem. Sua senha continuará a mesma até você confirmar a mudança."}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("Mail provider refused");
 }catch{throw fail("Não foi possível enviar o link. Tente novamente mais tarde. Nenhuma senha foi alterada.",503);}
}
async function transaction(db,fn){
 try{return await db.$transaction(fn,{isolationLevel:"Serializable",maxWait:10000,timeout:30000});}
 catch(e){if(["P2002","P2034"].includes(e.code))throw fail("A solicitação foi alterada. Atualize e tente novamente.",409);throw e;}
}
async function start(db,actor,studentId,mailer=sendMail){
 if(!actor?.id||!actor?.institutionId||typeof studentId!=="string"||!studentId)throw fail("Acesso não autorizado.",403);
 const token=newToken(),tokenHash=hash(token);
 const row=await transaction(db,async tx=>{
  const ctx=await contextFor(tx,actor.id,actor.institutionId);
  if(!ctx?.member?.isMaster||ctx.member.role!=="ADMIN")throw fail("Apenas o master da instituição pode solicitar redefinição.",403);
  const student=await tx.student.findFirst({where:{id:studentId,...institutionStudentWhere(ctx),...target},select:{id:true,email:true,passwordHash:true}});
  if(!student)throw fail("Aluno não encontrado ou não elegível para redefinição.",404);
  const links=await tx.institutionMembershipRequest.findMany({where:{studentId,institutionId:ctx.institution.id,status:"APPROVED"},select:{id:true},take:2});
  if(links.length!==1)throw fail("Vínculo inválido. Atualize a página.",409);
  if(mailer===sendMail)mailConfig();
  const prior=await tx.institutionPasswordReset.findUnique({where:{studentId}});
  if(prior&&Date.now()-prior.updatedAt.getTime()<60000)throw fail("Aguarde um minuto antes de solicitar outro link.",429);
  const data={institutionId:ctx.institution.id,membershipId:links[0].id,initiatedBy:ctx.member.id,email:student.email,passwordFingerprint:hash(student.passwordHash),tokenHash,expiresAt:new Date(Date.now()+30*60*1000),usedAt:null};
  const request=await tx.institutionPasswordReset.upsert({where:{studentId},create:{studentId,...data},update:data,select:{id:true,email:true}});
  await tx.staffAudit.create({data:{actorStudentId:ctx.institution.id,action:"INSTITUTION_PASSWORD_RESET_REQUESTED",targetType:"STUDENT",targetId:studentId,details:{requestId:request.id,actorInstitutionMemberId:ctx.member.id,institutionId:ctx.institution.id}}});
  return {...request,code:ctx.institution.institutionCode};
 });
 try{await mailer({to:row.email,code:row.code,token});}
 catch{await db.institutionPasswordReset.updateMany({where:{id:row.id,tokenHash},data:{expiresAt:new Date(0)}});throw fail("Não foi possível enviar o link. Tente novamente mais tarde. Nenhuma senha foi alterada.",503);}
 return {sent:true};
}
async function confirm(db,tenantCode,body){
 if(!tenantCode||!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["token","newPassword","confirmPassword"].includes(k))||!validToken(body.token))throw invalid();
 const {token,newPassword,confirmPassword}=body;
 if(typeof newPassword!=="string"||newPassword.length<8||Buffer.byteLength(newPassword,"utf8")>72||newPassword!==confirmPassword)throw fail("Informe e confirme uma senha com pelo menos 8 caracteres e até 72 bytes.");
 return transaction(db,async tx=>{
  const request=await tx.institutionPasswordReset.findUnique({where:{tokenHash:hash(token)}});
  if(!request||request.usedAt||request.expiresAt<=new Date())throw invalid();
  const school=await schoolForCode(tx,tenantCode);
  if(!school||school.id!==request.institutionId)throw invalid();
  const master=await contextFor(tx,request.initiatedBy,school.id);
  if(!master?.member?.isMaster||master.member.role!=="ADMIN")throw invalid();
  const student=await tx.student.findFirst({where:{id:request.studentId,...institutionStudentWhere(master),...target,email:request.email,membershipApplications:{some:{id:request.membershipId,institutionId:school.id,status:"APPROVED"}}},select:{id:true,passwordHash:true}});
  if(!student||hash(student.passwordHash)!==request.passwordFingerprint)throw invalid();
  const passwordHash=await bcrypt.hash(newPassword,12);
  const locked=await tx.institutionPasswordReset.updateMany({where:{id:request.id,tokenHash:hash(token),usedAt:null,expiresAt:{gt:new Date()}},data:{usedAt:new Date(),tokenHash:hash(newToken())}});
  if(locked.count!==1)throw invalid();
  const changed=await tx.student.updateMany({where:{id:student.id,...target,email:request.email,passwordHash:student.passwordHash},data:{passwordHash,emailVerifiedAt:new Date()}});
  if(changed.count!==1)throw invalid();
  await tx.studentSession.deleteMany({where:{studentId:student.id}});
  await tx.studentLoginGrant.deleteMany({where:{studentId:student.id}});
  await tx.emailChangeRequest.deleteMany({where:{studentId:student.id}});
  await tx.studentEmailToken.updateMany({where:{studentId:student.id,consumedAt:null},data:{expiresAt:new Date(0)}});
  await tx.staffAudit.create({data:{actorStudentId:student.id,action:"INSTITUTION_PASSWORD_RESET_CONFIRMED",targetType:"STUDENT",targetId:student.id,details:{requestId:request.id,institutionId:school.id}}});
  return {changed:true};
 });
}
module.exports={start,confirm,sendMail};
