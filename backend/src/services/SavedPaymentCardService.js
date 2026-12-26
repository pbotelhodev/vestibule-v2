const crypto=require("node:crypto");
const {config,fail}=require("./AsaasClient");
const available=(user,env)=>Boolean(user?.id&&user.accountScope==="PERSONAL"&&user.role==="STUDENT"&&user.status==="ACTIVE"&&config(user.id,env).enabled&&Buffer.from(env.BILLING_CPF_KEY||"","base64").length===32);
const requireAvailable=(user,env)=>{if(!available(user,env))throw fail("Cartões salvos indisponíveis para esta conta.",403);};
const key=env=>crypto.createHmac("sha256",Buffer.from(env.BILLING_CPF_KEY,"base64")).update("vestibule/saved-card/v1").digest();
const aad=row=>Buffer.from(JSON.stringify([row.id,row.studentId,row.environment,row.customerId,row.last4,row.brand]));
const tokenValid=token=>typeof token==="string"&&/^[A-Za-z0-9_-]{16,256}$/.test(token);
const brandOf=number=>number[0]==="4"?"Visa":number[0]==="5"?"Mastercard":"Cartão";
function encrypt(token,row,env){
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key(env),iv);cipher.setAAD(aad(row));
 const encrypted=Buffer.concat([cipher.update(token,"utf8"),cipher.final()]);
 return [iv,cipher.getAuthTag(),encrypted].map(b=>b.toString("base64url")).join(".");
}
function decrypt(row,env){
 const [iv,tag,encrypted]=row.ciphertext.split(".").map(x=>Buffer.from(x,"base64url"));
 const decipher=crypto.createDecipheriv("aes-256-gcm",key(env),iv);decipher.setAAD(aad(row));decipher.setAuthTag(tag);
 const token=Buffer.concat([decipher.update(encrypted),decipher.final()]).toString("utf8");
 if(!tokenValid(token))throw Error("Invalid token");
 return token;
}
const owned=(user,env)=>({studentId:user.id,environment:env.ASAAS_ENV,sourceOrder:{accountId:user.id,status:"CONFIRMED",paymentMethod:"card"}});
const publicCard=row=>row?{id:row.id,brand:row.brand,last4:row.last4}:null;
async function getOwn(db,user,env=process.env){
 if(!available(user,env))return {available:false,card:null};
 const row=await db.savedPaymentCard.findFirst({where:owned(user,env),orderBy:{createdAt:"desc"},select:{id:true,brand:true,last4:true}});
 return {available:true,card:publicCard(row)};
}
async function getForPayment(db,user,id,env=process.env){
 requireAvailable(user,env);
 const row=await db.savedPaymentCard.findFirst({where:{...owned(user,env),id},include:{sourceOrder:{select:{customerId:true}}}});
 if(!row||row.sourceOrder.customerId!==row.customerId)throw fail("Cartão salvo não está mais disponível. Escolha outro cartão.",409);
 try{return {customerId:row.customerId,token:decrypt(row,env)};}catch{throw fail("Não foi possível utilizar o cartão salvo. Escolha outro cartão.",409);}
}
// Called only with the consented, server-validated card and the token returned
// directly by Asaas. No PAN or CVV is written. The source order must later
// reach CONFIRMED through the existing verified settlement flow.
async function savePending(db,user,order,customerId,token,number,env=process.env){
 requireAvailable(user,env);
 if(!tokenValid(token)||order.accountId!==user.id||order.paymentMethod!=="card")throw fail("Não foi possível salvar o cartão.",422);
 const row={id:order.id,studentId:user.id,environment:env.ASAAS_ENV,customerId,brand:brandOf(number),last4:number.slice(-4)};
 await db.savedPaymentCard.create({data:{...row,ciphertext:encrypt(token,row,env)}});
}
async function removeOwn(db,user,env=process.env){
 requireAvailable(user,env);
 await db.savedPaymentCard.deleteMany({where:{studentId:user.id,environment:env.ASAAS_ENV}});
 return {available:true,card:null};
}
module.exports={available,getOwn,getForPayment,savePending,removeOwn};
