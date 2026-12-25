const {createHash,randomBytes}=require("node:crypto");
const bcrypt=require("bcrypt");
const {contextFor,normalizeEmail,pick,fail}=require("./InstitutionPortalAuthService");
const {normalizeInstitutionSlug}=require("./institutionSlug");
const {schoolForCode}=require("./institutionHost");
const hash=value=>createHash("sha256").update(value).digest("hex"),issue=()=>randomBytes(32).toString("hex");
const invalid=()=>fail("Link inválido, expirado ou já utilizado. Solicite uma nova alteração.");
function mailConfig(){
 const apiKey=process.env.RESEND_API_KEY,from=process.env.EMAIL_FROM;let origin;
 try{origin=new URL(process.env.APP_PUBLIC_URL).origin;}catch{}
 if(!apiKey||!from||origin!=="https://vestibule.com.br")throw fail("O envio seguro de e-mails ainda não está configurado. Seu e-mail atual não foi alterado.",503);
 return {apiKey,from};
}
async function sendMail({to,code,token}){
 const {apiKey,from}=mailConfig(),link="https://"+normalizeInstitutionSlug(code)+".vestibule.com.br/credenciais/trocar-email-institucional#confirm:"+token;
 try{const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject:"Vestibule | Confirme seu novo e-mail institucional",text:"Confirme seu novo e-mail de acesso à instituição: "+link+"\n\nO link é de uso único e expira em 30 minutos. Seu e-mail anterior permanece ativo até a confirmação."}),signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error();}
 catch{throw fail("Não foi possível enviar a confirmação. Seu e-mail atual não foi alterado.",503);}
}
async function transaction(db,fn){
 try{return await db.$transaction(fn,{isolationLevel:"Serializable",maxWait:10000,timeout:30000});}
 catch(e){if(["P2002","P2034"].includes(e.code))throw fail("Alteração simultânea ou e-mail indisponível. Atualize e tente novamente.",409);throw e;}
}
async function start(db,actor,input,mailer=sendMail){
 const {newEmail,password}=pick(input,["newEmail","password"],{requireFields:true}),email=normalizeEmail(newEmail);
 if(typeof password!=="string"||!password||Buffer.byteLength(password,"utf8")>72)throw fail("Informe a senha atual.");
 if(!actor?.id||!actor?.institutionId)throw fail("Acesso não autorizado.",403);
 const token=issue(),tokenHash=hash(token);
 const row=await transaction(db,async tx=>{
  const ctx=await contextFor(tx,actor.id,actor.institutionId);
  if(!ctx)throw fail("Acesso não autorizado.",403);
  if(email===ctx.member.email?.toLowerCase())throw fail("Informe um e-mail diferente do atual.");
  const prior=await tx.institutionTeamMember.findFirst({where:{id:actor.id,institutionId:actor.institutionId,active:true},select:{passwordHash:true,email:true}});
  if(!prior?.passwordHash||!await bcrypt.compare(password,prior.passwordHash))throw fail("Senha atual incorreta.");
  if(await tx.institutionTeamMember.findFirst({where:{institutionId:actor.institutionId,id:{not:actor.id},email:{equals:email,mode:"insensitive"}},select:{id:true}}))throw fail("Este e-mail já é utilizado na instituição.",409);
  if(mailer===sendMail)mailConfig();
  const previous=await tx.institutionMemberEmailChange.findUnique({where:{memberId:actor.id}});
  if(previous&&Date.now()-previous.updatedAt.getTime()<60000)throw fail("Aguarde um minuto para solicitar outro link.",429);
  const data={institutionId:actor.institutionId,currentEmail:prior.email,newEmail:email,passwordFingerprint:hash(prior.passwordHash),tokenHash,expiresAt:new Date(Date.now()+30*60*1000),completedAt:null};
  const request=await tx.institutionMemberEmailChange.upsert({where:{memberId:actor.id},create:{memberId:actor.id,...data},update:data,select:{id:true,newEmail:true}});
  await tx.staffAudit.create({data:{actorStudentId:actor.institutionId,action:"INSTITUTION_MEMBER_EMAIL_REQUESTED",targetType:"INSTITUTION_TEAM_MEMBER",targetId:actor.id,details:{requestId:request.id}}});
  return {...request,code:ctx.institution.institutionCode};
 });
 try{await mailer({to:row.newEmail,code:row.code,token});}
 catch{await db.institutionMemberEmailChange.updateMany({where:{id:row.id,tokenHash},data:{expiresAt:new Date(0)}});throw fail("Não foi possível enviar a confirmação. Seu e-mail atual não foi alterado.",503);}
 return {sent:true};
}
async function confirm(db,tenantCode,input){
 const {token}=pick(input,["token"],{requireFields:true});
 if(!tenantCode||typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token))throw invalid();
 return transaction(db,async tx=>{
  const row=await tx.institutionMemberEmailChange.findUnique({where:{tokenHash:hash(token)}});
  if(!row||row.completedAt||row.expiresAt<=new Date())throw invalid();
  const school=await schoolForCode(tx,tenantCode);
  if(!school||school.id!==row.institutionId)throw invalid();
  const ctx=await contextFor(tx,row.memberId,school.id);
  if(!ctx||ctx.member.email!==row.currentEmail)throw invalid();
  const prior=await tx.institutionTeamMember.findFirst({where:{id:row.memberId,institutionId:school.id,active:true},select:{passwordHash:true}});
  if(!prior?.passwordHash||hash(prior.passwordHash)!==row.passwordFingerprint)throw invalid();
  if(await tx.institutionTeamMember.findFirst({where:{institutionId:school.id,id:{not:row.memberId},email:{equals:row.newEmail,mode:"insensitive"}},select:{id:true}}))throw fail("O novo e-mail não está mais disponível.",409);
  const used=await tx.institutionMemberEmailChange.updateMany({where:{id:row.id,tokenHash:hash(token),completedAt:null,expiresAt:{gt:new Date()}},data:{completedAt:new Date(),tokenHash:hash(issue())}});
  if(used.count!==1)throw invalid();
  const changed=await tx.institutionTeamMember.updateMany({where:{id:row.memberId,institutionId:school.id,active:true,email:row.currentEmail,passwordHash:prior.passwordHash},data:{email:row.newEmail}});
  if(changed.count!==1)throw invalid();
  await tx.institutionSession.deleteMany({where:{memberId:row.memberId}});
  await tx.staffAudit.create({data:{actorStudentId:school.id,action:"INSTITUTION_MEMBER_EMAIL_CONFIRMED",targetType:"INSTITUTION_TEAM_MEMBER",targetId:row.memberId,details:{requestId:row.id}}});
  return {changed:true};
 });
}
module.exports={start,confirm,sendMail};
