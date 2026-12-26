const crypto=require("node:crypto");
const {allowlisted}=require("./AsaasClient");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
function scope(actor,env=process.env){
 if(!actor||actor.accountScope!=="PERSONAL"||actor.role!=="STUDENT"||actor.status!=="ACTIVE"||!actor.id)throw fail("Acesse sua conta individual.",403);
 if(!["sandbox","production"].includes(env.ASAAS_ENV))throw fail("Cadastro de cobrança temporariamente indisponível.",503);
 if(env.ASAAS_ENV==="sandbox"&&!allowlisted(actor.id,env))throw fail("Cadastro de cobrança temporariamente indisponível.",403);
 return env.ASAAS_ENV;
}
function key(env=process.env){
 const value=Buffer.from(env.BILLING_CPF_KEY||"","base64");
 if(value.length!==32)throw fail("Cadastro de cobrança temporariamente indisponível.",503);
 return value;
}
function normalizedCpf(value){
 if(typeof value!=="string"||!/^[\d.\s-]+$/.test(value))throw fail("Informe um CPF válido.");
 const cpf=value.replace(/\D/g,"");if(cpf.length!==11||/^(\d)\1+$/.test(cpf))throw fail("Informe um CPF válido.");
 const digit=(s,n)=>((s.split("").reduce((sum,v,i)=>sum+Number(v)*(n-i),0)*10)%11)%10;
 if(digit(cpf.slice(0,9),10)!==Number(cpf[9])||digit(cpf.slice(0,10),11)!==Number(cpf[10]))throw fail("Informe um CPF válido.");
 return cpf;
}
function encrypt(cpf,studentId,environment,env){
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key(env),iv);
 cipher.setAAD(Buffer.from(studentId+"|"+environment));
 const c=Buffer.concat([cipher.update(cpf,"utf8"),cipher.final()]);
 return [iv,cipher.getAuthTag(),c].map(b=>b.toString("base64url")).join(".");
}
function decrypt(row,studentId,environment,env){
 const [iv,tag,encrypted]=row.ciphertext.split(".").map(x=>Buffer.from(x,"base64url"));
 const decipher=crypto.createDecipheriv("aes-256-gcm",key(env),iv);decipher.setAAD(Buffer.from(studentId+"|"+environment));decipher.setAuthTag(tag);
 return Buffer.concat([decipher.update(encrypted),decipher.final()]).toString("utf8");
}
const where=(actor,environment)=>({studentId_environment:{studentId:actor.id,environment}});
async function getOwn(db,actor,env=process.env){
 const environment=scope(actor,env);key(env);const row=await db.studentBillingDocument.findUnique({where:where(actor,environment),select:{last4:true}});
 return {available:true,environment,saved:!!row,maskedCpf:row?"***.***.*"+row.last4.slice(0,2)+"-"+row.last4.slice(2):null};
}
async function saveOwn(db,actor,input,env=process.env){
 const environment=scope(actor,env);if(!input||Object.keys(input).some(k=>k!=="cpf"&&k!=="consent")||input.consent!==true)throw fail("Confirme que deseja salvar o CPF para próximas compras.");
 const cpf=normalizedCpf(input.cpf);if(environment==="sandbox"&&cpf!=="24971563792")throw fail("No ambiente de testes, use exclusivamente o CPF fictício 249.715.637-92.");
 const data={ciphertext:encrypt(cpf,actor.id,environment,env),last4:cpf.slice(-4)};
 await db.studentBillingDocument.upsert({where:where(actor,environment),create:{studentId:actor.id,environment,...data},update:data});
 return getOwn(db,actor,env);
}
async function getForPayment(db,actor,env=process.env){
 const environment=scope(actor,env);const row=await db.studentBillingDocument.findUnique({where:where(actor,environment),select:{ciphertext:true}});
 if(!row)throw fail("Não existe CPF salvo para este ambiente.",409);
 try{return normalizedCpf(decrypt(row,actor.id,environment,env));}catch{throw fail("Não foi possível recuperar o CPF salvo. Informe novamente.",409);}
}
async function removeOwn(db,actor,env=process.env){const environment=scope(actor,env);await db.studentBillingDocument.deleteMany({where:{studentId:actor.id,environment}});return {available:true,environment,saved:false,maskedCpf:null};}
module.exports={getOwn,saveOwn,getForPayment,removeOwn,normalizedCpf};