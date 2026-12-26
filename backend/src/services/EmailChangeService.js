const {randomBytes,createHash}=require("node:crypto");
const bcrypt=require("bcrypt");
const {hasStaffRole}=require("./staffRoles");
const {PERSONAL,accountTenant}=require("./StudentAccountScopes");
const {mailConfig,accountLink,sendTransactional}=require("./TransactionalMailService");
const {credentialEmailHtml}=require("./CredentialEmailTemplate");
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
async function sendMail({to,stage,token,code}){
 const config=mailConfig();
 const verb=stage==="CURRENT"?"Autorizar alteração de e-mail":"Confirmar novo e-mail";
 const link=accountLink(config,{code,fragment:"#"+stage.toLowerCase()+":"+token,path:"/credenciais/trocar-email"});
 const content="Olá!\n\nRecebemos uma solicitação de troca de e-mail da sua conta Vestibule. "+(stage==="CURRENT"?"Se foi você quem solicitou, acesse o link abaixo para indicar o novo endereço.":"Confirme que você tem acesso ao novo endereço pelo link abaixo.")+"\n\n"+link+"\n\nO link expira em 30 minutos e só pode ser usado uma vez. Se não reconhece este pedido, ignore esta mensagem.";
 await sendTransactional({to,html:credentialEmailHtml({kind:stage,link}),subject:"Vestibule | "+verb,text:content},config);
}
async function contextCode(db,student){
 if(student.accountScope===PERSONAL)return null;
 const school=await accountTenant(db,student);
 if(!school)throw invalid();
 return school.institutionCode;
}
const targetWhere={role:"STUDENT",status:"ACTIVE",deletedAt:null,OR:[{staffAccess:{is:null}},{accountScope:PERSONAL,studentType:"INDIVIDUAL"}],passwordHash:{not:null},NOT:{email:{endsWith:"@staff.vestibule.invalid"}}};
const select={id:true,email:true,passwordHash:true,accountScope:true,role:true,status:true,studentType:true,institutionCode:true};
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
   const code=await contextCode(tx,student);
   const prior=await tx.emailChangeRequest.findUnique({where:{studentId:id}});
   if(prior&&Date.now()-prior.updatedAt.getTime()<60000)throw fail("Aguarde um minuto antes de solicitar outro e-mail.",429);
   const data={currentEmail:student.email,newEmail:null,tokenHash,stage:"CURRENT",expiresAt:expiry(),initiatedBy:actor.studentId||id,completedAt:null};
   const row=await tx.emailChangeRequest.upsert({where:{studentId:id},create:{studentId:id,...data},update:data});
   await audit(tx,actor.studentId||id,"REQUEST_EMAIL_CHANGE",id,{requestId:row.id,source:actor.studentId?"STAFF":"STUDENT"});
   return {...row,code};
 });
 try{await mailer({to:request.currentEmail,stage:"CURRENT",token,code:request.code});}
 catch(e){await db.emailChangeRequest.updateMany({where:{id:request.id,tokenHash},data:{expiresAt:new Date(0)}});throw e;}
 return {sent:true};
}
async function getPending(tx,token,stage,tenantCode){
 if(!validToken(token))throw invalid();
 const request=await tx.emailChangeRequest.findUnique({where:{tokenHash:hash(token)}});
 if(!request||request.stage!==stage||request.expiresAt<=new Date()||request.completedAt)throw invalid();
 const student=await tx.student.findFirst({where:{id:request.studentId,...targetWhere},select});
 if(!student||student.email!==request.currentEmail)throw invalid();
 const code=await contextCode(tx,student);
 if((tenantCode||null)!==code)throw invalid();
 return {request,student,code};
}
async function choose(db,{token,newEmail,password}={},mailer=sendMail,tenantCode=null){
 if(mailer===sendMail)mailConfig();
 const email=normalizeEmail(newEmail);
 if(typeof password!=="string"||!password||Buffer.byteLength(password,"utf8")>72)throw fail("Informe sua senha atual.");
 const next=issue(),nextHash=hash(next);
 const request=await transaction(db,async tx=>{
   const {request,student,code}=await getPending(tx,token,"CURRENT",tenantCode);
   if(!(await bcrypt.compare(password,student.passwordHash)))throw fail("Senha atual incorreta.");
   if(email===student.email)throw fail("Informe um e-mail diferente do atual.");
   if(await tx.student.findFirst({where:{email:{equals:email,mode:"insensitive"},accountScope:student.accountScope},select:{id:true}}))throw fail("Este e-mail não está disponível.",409);
   const changed=await tx.emailChangeRequest.updateMany({where:{id:request.id,tokenHash:hash(token),stage:"CURRENT",expiresAt:{gt:new Date()}},data:{newEmail:email,stage:"NEW",tokenHash:nextHash,expiresAt:expiry()}});
   if(changed.count!==1)throw invalid();
   return {...request,code};
 });
 try{await mailer({to:email,stage:"NEW",token:next,code:request.code});}
 catch(e){await db.emailChangeRequest.updateMany({where:{id:request.id,tokenHash:nextHash,stage:"NEW"},data:{newEmail:null,stage:"CURRENT",tokenHash:hash(token),expiresAt:request.expiresAt}});throw e;}
 return {sent:true};
}
async function confirm(db,{token}={},tenantCode=null){
 return transaction(db,async tx=>{
   const {request,student}=await getPending(tx,token,"NEW",tenantCode);
   if(!request.newEmail)throw invalid();
   if(await tx.student.findFirst({where:{email:{equals:request.newEmail,mode:"insensitive"},accountScope:student.accountScope},select:{id:true}}))throw fail("Este e-mail não está disponível. Solicite outra troca.",409);
   const locked=await tx.emailChangeRequest.updateMany({where:{id:request.id,tokenHash:hash(token),stage:"NEW",expiresAt:{gt:new Date()},completedAt:null},data:{stage:"COMPLETED",tokenHash:hash(issue()),completedAt:new Date()}});
   if(locked.count!==1)throw invalid();
   const updated=await tx.student.updateMany({where:{id:student.id,email:request.currentEmail,...targetWhere},data:{email:request.newEmail,emailVerifiedAt:new Date(),googleId:null,authProvider:"LOCAL"}});
   if(updated.count!==1)throw invalid();
   await tx.studentSession.deleteMany({where:{studentId:student.id}});
   await audit(tx,student.id,"CONFIRM_EMAIL_CHANGE",student.id,{requestId:request.id,initiatedBy:request.initiatedBy});
   return {changed:true};
 });
}
module.exports={start,choose,confirm,normalizeEmail,sendMail};
