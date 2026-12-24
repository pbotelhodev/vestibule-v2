const jwt=require("jsonwebtoken");
const {reasonText}=require("./accountStatusReasons");
const {randomUUID}=require("node:crypto");
const AUDIENCE="vestibule-account-support";
const BLOCKED=["PENDING","SUSPENDED"];
const fail=(message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
function secret(){
  const value=process.env.JWT_SECRET;
  if(typeof value!=="string"||Buffer.byteLength(value,"utf8")<32||/^(change-me|replace-with|troque)/i.test(value))throw new Error("Configure JWT_SECRET com pelo menos 32 bytes aleatórios.");
  return value;
}
function blockedAccountError(student){
  if(!BLOCKED.includes(student.status))return fail("E-mail ou senha inválidos.",401);
  const status=student.status;
  const reason=reasonText(status,student.statusReason)|| (status==="PENDING"?"Seu acesso está aguardando regularização pela equipe.":"Seu acesso foi suspenso. Entre em contato com o suporte para solicitar uma análise.");
  const supportToken=jwt.sign({status,revision:new Date(student.updatedAt).toISOString()},secret(),{algorithm:"HS256",issuer:"vestibule",audience:AUDIENCE,subject:student.id,jwtid:randomUUID(),expiresIn:"10m"});
  return Object.assign(fail(status==="PENDING"?"Sua conta está pendente.":"Sua conta está suspensa.",403),{accountAccess:{status,reason,supportToken}});
}
function verifySupportToken(token){
  if(typeof token!=="string"||token.length>4096||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return null;
  try{
    const claims=jwt.verify(token,secret(),{algorithms:["HS256"],issuer:"vestibule",audience:AUDIENCE});
    return typeof claims.sub==="string"&&typeof claims.jti==="string"&&BLOCKED.includes(claims.status)&&typeof claims.revision==="string"?claims:null;
  }catch{return null;}
}
async function openAccessTicket(db,input){
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["supportToken","description"].includes(k)))throw fail("Dados inválidos.");
  const claims=verifySupportToken(input.supportToken);
  if(!claims)throw fail("A verificação expirou. Entre novamente para abrir um chamado.",401);
  const description=typeof input.description==="string"?input.description.trim().replace(/\r\n?/g,"\n"):"";
  if(description.length<3||description.length>2000||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(description))throw fail("Descreva sua solicitação em 3 a 2.000 caracteres.");
  const where={subjectId:claims.sub,source:"ACCOUNT_ACCESS",status:{in:["OPEN","IN_PROGRESS"]}};
  for(let attempt=0;attempt<4;attempt++){
    try{return await db.$transaction(async tx=>{
      const student=await tx.student.findUnique({where:{id:claims.sub},select:{id:true,status:true,role:true,updatedAt:true}});
      if(!student||student.role!=="STUDENT"||student.status!==claims.status||new Date(student.updatedAt).toISOString()!==claims.revision)throw fail("O status da conta mudou. Entre novamente para continuar.",409);
      const prior=await tx.supportTicket.findFirst({where,select:{id:true,status:true}});
      if(prior)return {ticketId:prior.id,status:prior.status,existing:true};
      const ticket=await tx.supportTicket.create({data:{subjectId:student.id,title:"Solicitação de acesso à conta",description,source:"ACCOUNT_ACCESS",status:"OPEN",priority:"NORMAL",createdBy:student.id,updatedBy:student.id},select:{id:true,status:true}});
      await tx.staffAudit.create({data:{actorStudentId:student.id,action:"STUDENT_CREATE_ACCESS_TICKET",targetType:"SUPPORT_TICKET",targetId:ticket.id,details:{subjectId:student.id,accountStatus:student.status}}});
      return {ticketId:ticket.id,status:ticket.status,existing:false};
    },{isolationLevel:"Serializable"});}
    catch(e){if(!["P2002","P2034"].includes(e.code)||attempt===3)throw e;}
  }
}
module.exports={blockedAccountError,verifySupportToken,openAccessTicket};
