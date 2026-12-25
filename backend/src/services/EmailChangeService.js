const {randomBytes,createHash}=require("node:crypto");
const bcrypt=require("bcrypt");
const {hasStaffRole}=require("./staffRoles");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const hash=token=>createHash("sha256").update(token).digest("hex");
const issue=()=>randomBytes(32).toString("hex");
const validToken=token=>typeof token==="string"&&/^[a-f0-9]{64}$/.test(token);
const invalid=()=>fail("Link inválido, já utilizado ou expirado. Solicite um novo link.",400);
function normalizeEmail(value){
 const email=typeof value==="string"?value.trim().toLowerCase():"";
 if(email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||/[\p{Cc}\p{Cf}]/u.test(email)||email.endsWith("@staff.vestibule.invalid"))throw fail("Informe um e-mail válido.");
 return email;
}
function mailConfig(){
 const apiKey=process.env.RESEND_API_KEY,from=process.env.EMAIL_FROM,base=process.env.APP_PUBLIC_URL;
 let url;try{url=new URL(base);}catch{}
 if(!apiKey||!from||!url||url.protocol!=="https:"||url.username||url.password)throw fail("O serviço de envio de e-mails ainda não está configurado. Entre em contato com o suporte.",503);
 return {apiKey,from,origin:url.origin};
}
async function sendMail({to,stage,token}){
 const {apiKey,from,origin}=mailConfig();
 const verb=stage==="CURRENT"?"Autorizar alteração de e-mail":"Confirmar novo e-mail";
 const link=origin+"/credenciais/trocar-email#"+stage.toLowerCase()+":"+token;
 const content="Olá!\n\nRecebemos uma solicitação de troca de e-mail da sua conta Vestibule. "+(stage==="CURRENT"?"Se foi você quem solicitou, acesse o link abaixo para indicar o novo endereço.":"Confirme que você tem acesso ao novo endereço pelo link abaixo.")+"\n\n"+link+"\n\nO link expira em 30 minutos e só pode ser usado uma vez. Se não reconhece este pedido, ignore esta mensagem. Seu e-mail de acesso não será alterado sem as confirmações necessárias.";
 try{
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject:"Vestibule | "+verb,text:content}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error("provider refused");
 }catch{throw fail("Não foi possível enviar o e-mail de confirmação. Tente novamente mais tarde.",503);}
}
const targetWhere={role:"STUDENT",status:"ACTIVE",deletedAt:null,staffAccess:{is:null},passwordHash:{not:null},NOT:{email:{endsWith:"@staff.vestibule.invalid"}}};
const select={id:true,email:true,passwordHash:true,accountScope:true};
const expiry=()=>new Date(Date.now()+30*60*1000);
async function transaction(db,fn){
 try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
 catch(e){if(["P2002","P2034"].includes(e.code))throw fail("O pedido foi alterado ou o e-mail não está disponível. Tente novamente.",409);throw e;}
}
async function audit(tx,actor,action,id,details){
 await tx.staffAudit.create({data:{actorStudentId:actor,action,targetType:"STUDENT",targetId:id,details}});
}
async function start(db,id,actor,mailer=sendMail){
 if(actor?.studentId){if(!actor.active||actor.removedAt||!hasStaffRole(actor,"ADMIN","SALES"))throw fail("Acesso não autorizado.",403);}
 else if(actor?.id!==id)throw fail("Acesso não autorizado.",403);
 if(mailer===sendMail)mailConfig();
 const token=issue(),tokenHash=hash(token),request=await transaction(db,async tx=>{
   const student=await tx.student.findFirst({where:{id,...targetWhere},select});
   if(!student)throw fail("Conta não elegível. Procure a administração.",404);
   const prior=await tx.emailChangeRequest.findUnique({where:{studentId:id}});
   if(prior&&Date.now()-prior.updatedAt.getTime()<60000)throw fail("Aguarde um minuto antes de solicitar outro e-mail.",429);
   const data={currentEmail:student.email,newEmail:null,tokenHash,stage:"CURRENT",expiresAt:expiry(),initiatedBy:actor.studentId||id,completedAt:null};
   const row=await tx.emailChangeRequest.upsert({where:{studentId:id},create:{studentId:id,...data},update:data});
   await audit(tx,actor.studentId||id,"REQUEST_EMAIL_CHANGE",id,{requestId:row.id,source:actor.studentId?"STAFF":"STUDENT"});
   return row;
 });
 try{await mailer({to:request.currentEmail,stage:"CURRENT",token});}
 catch(e){await db.emailChangeRequest.updateMany({where:{id:request.id,tokenHash},data:{expiresAt:new Date(0)}});throw e;}
 return {sent:true};
}
async function getPending(tx,token,stage){
 if(!validToken(token))throw invalid();
 const request=await tx.emailChangeRequest.findUnique({where:{tokenHash:hash(token)}});
 if(!request||request.stage!==stage||request.expiresAt<=new Date()||request.completedAt)throw invalid();
 const student=await tx.student.findFirst({where:{id:request.studentId,...targetWhere},select});
 if(!student||student.email!==request.currentEmail)throw invalid();
 return {request,student};
}
async function choose(db,{token,newEmail,password}={},mailer=sendMail){
 if(mailer===sendMail)mailConfig();
 const email=normalizeEmail(newEmail);
 if(typeof password!=="string"||!password||Buffer.byteLength(password,"utf8")>72)throw fail("Informe sua senha atual.");
 const next=issue(),nextHash=hash(next);
 const request=await transaction(db,async tx=>{
   const {request,student}=await getPending(tx,token,"CURRENT");
   if(!(await bcrypt.compare(password,student.passwordHash)))throw fail("Senha atual incorreta.");
   if(email===student.email)throw fail("Informe um e-mail diferente do atual.");
   if(await tx.student.findFirst({where:{email:{equals:email,mode:"insensitive"},accountScope:student.accountScope},select:{id:true}}))throw fail("Este e-mail não está disponível.",409);
   const changed=await tx.emailChangeRequest.updateMany({where:{id:request.id,tokenHash:hash(token),stage:"CURRENT",expiresAt:{gt:new Date()}},data:{newEmail:email,stage:"NEW",tokenHash:nextHash,expiresAt:expiry()}});
   if(changed.count!==1)throw invalid();
   return request;
 });
 try{await mailer({to:email,stage:"NEW",token:next});}
 catch(e){await db.emailChangeRequest.updateMany({where:{id:request.id,tokenHash:nextHash,stage:"NEW"},data:{newEmail:null,stage:"CURRENT",tokenHash:hash(token),expiresAt:request.expiresAt}});throw e;}
 return {sent:true};
}
async function confirm(db,{token}={}){
 return transaction(db,async tx=>{
   const {request,student}=await getPending(tx,token,"NEW");
   if(!request.newEmail)throw invalid();
   if(await tx.student.findFirst({where:{email:{equals:request.newEmail,mode:"insensitive"},accountScope:student.accountScope},select:{id:true}}))throw fail("Este e-mail não está disponível. Solicite outra troca.",409);
   const locked=await tx.emailChangeRequest.updateMany({where:{id:request.id,tokenHash:hash(token),stage:"NEW",expiresAt:{gt:new Date()},completedAt:null},data:{stage:"COMPLETED",tokenHash:hash(issue()),completedAt:new Date()}});
   if(locked.count!==1)throw invalid();
   const updated=await tx.student.updateMany({where:{id:student.id,email:request.currentEmail,...targetWhere},data:{email:request.newEmail,emailVerifiedAt:new Date()}});
   if(updated.count!==1)throw invalid();
   await tx.studentSession.deleteMany({where:{studentId:student.id}});
   await audit(tx,student.id,"CONFIRM_EMAIL_CHANGE",student.id,{requestId:request.id,initiatedBy:request.initiatedBy});
   return {changed:true};
 });
}
module.exports={start,choose,confirm,normalizeEmail,sendMail};
