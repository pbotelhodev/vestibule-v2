const crypto=require("node:crypto");
const bcrypt=require("bcrypt");
const {fail}=require("./AsaasClient");
const {sendTransactional}=require("./TransactionalMailService");
const cards=require("./SavedPaymentCardService");
const purpose="SAVED_CARD_PAYMENT";
const accountSelect={id:true,email:true,passwordHash:true,emailVerifiedAt:true,accountScope:true,role:true,status:true};
const digest=(env,value)=>crypto.createHmac("sha256",Buffer.from(env.BILLING_CPF_KEY,"base64")).update(value).digest("hex");
const fingerprint=(env,user,sessionId,cardId)=>digest(env,JSON.stringify(["saved-card-auth",user.id,user.email,user.passwordHash,sessionId,cardId]));
const codeHash=(env,fp,code)=>digest(env,JSON.stringify([fp,code]));
async function method(db,user){
 const row=await db.student.findUnique({where:{id:user.id},select:accountSelect});
 return row?.passwordHash?"password":row?.emailVerifiedAt?"email":null;
}
async function requestCode(db,user,sessionId,cardId,{env=process.env,mailer=sendTransactional,now=new Date()}={}){
 if(!cards.available(user,env)||!sessionId||typeof cardId!=="string")throw fail("Cartão indisponível.",403);
 const saved=await cards.getOwn(db,user,env);
 if(saved.card?.id!==cardId)throw fail("Cartão indisponível.",409);
 const code=String(crypto.randomInt(0,1000000)).padStart(6,"0");
 const row=await db.$transaction(async tx=>{
  const account=await tx.student.findUnique({where:{id:user.id},select:accountSelect});
  if(!account||account.status!=="ACTIVE"||account.passwordHash||!account.emailVerifiedAt)throw fail("Use a senha da conta ou um novo cartão.",403);
  const where={studentId_purpose:{studentId:user.id,purpose}};
  const prior=await tx.studentEmailToken.findUnique({where});
  if(prior&&+now-+new Date(prior.updatedAt)<60000)throw fail("Aguarde um minuto para solicitar outro código.",429);
  const fp=fingerprint(env,account,sessionId,cardId),tokenHash=codeHash(env,fp,code);
  const data={accountScope:account.accountScope,email:account.email,fingerprint:fp,tokenHash,expiresAt:new Date(+now+10*60000),consumedAt:null};
  return tx.studentEmailToken.upsert({where,create:{studentId:user.id,purpose,...data},update:data,select:{id:true,email:true,tokenHash:true}});
 },{isolationLevel:"Serializable"});
 try{await mailer({to:row.email,subject:"Vestibule | Confirme seu pagamento",text:"Seu código para utilizar o cartão salvo é "+code+". Ele expira em 10 minutos e só pode ser utilizado uma vez. Se você não iniciou uma compra, não compartilhe este código."});}
 catch{await db.studentEmailToken.updateMany({where:{id:row.id,tokenHash:row.tokenHash},data:{expiresAt:new Date(0)}});throw fail("Não foi possível enviar o código. Tente novamente.",503);}
 return {sent:true};
}
async function verify(tx,user,sessionId,cardId,verification,env=process.env,now=new Date()){
 if(!sessionId||typeof verification!=="string"||!verification||Buffer.byteLength(verification)>72)throw fail("Confirme sua identidade para usar o cartão salvo.",403);
 const account=await tx.student.findUnique({where:{id:user.id},select:accountSelect});
 if(!account||account.status!=="ACTIVE"||account.accountScope!=="PERSONAL"||account.role!=="STUDENT")throw fail("Conta indisponível.",403);
 if(account.passwordHash){
  if(!await bcrypt.compare(verification,account.passwordHash))throw fail("Senha da conta incorreta.",403);
  return;
 }
 if(!account.emailVerifiedAt||!/^\d{6}$/.test(verification))throw fail("Código inválido ou expirado.",403);
 const fp=fingerprint(env,account,sessionId,cardId);
 const consumed=await tx.studentEmailToken.updateMany({where:{studentId:account.id,purpose,email:account.email,fingerprint:fp,tokenHash:codeHash(env,fp,verification),consumedAt:null,expiresAt:{gt:now}},data:{consumedAt:now}});
 if(consumed.count!==1)throw fail("Código inválido ou expirado.",403);
}
module.exports={method,requestCode,verify};
