const {timingSafeEqual}=require("node:crypto");
const API="https://api-sandbox.asaas.com/v3";
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const credentials=env=>env.ASAAS_ENV==="sandbox"&&typeof env.ASAAS_API_KEY==="string"&&/^(\$aact_hmlg_|sandbox)/i.test(env.ASAAS_API_KEY)&&env.ASAAS_WEBHOOK_TOKEN?.length>=32;
const allowlisted=(studentId,env=process.env)=>typeof studentId==="string"&&studentId.length>0&&env.ASAAS_ENV==="sandbox"&&(env.ASAAS_SANDBOX_ALL_ACCOUNTS==="true"||String(env.ASAAS_SANDBOX_TEST_ACCOUNT_IDS||"").split(",").map(s=>s.trim()).includes(studentId));
function config(studentId,env=process.env){
 const enabled=Boolean(credentials(env)&&env.ASAAS_WEBHOOK_READY==="true"&&allowlisted(studentId,env));
 return {enabled,environment:"sandbox",pix:enabled,card:enabled,pixAutomatic:enabled&&env.ASAAS_PIX_AUTOMATIC_ENABLED==="true"};
}
const validWebhookToken=(actual,env=process.env)=>{
 const expected=env.ASAAS_WEBHOOK_TOKEN;
 if(!credentials(env)||typeof actual!=="string"||!expected||Buffer.byteLength(actual)!==Buffer.byteLength(expected))return false;
 return timingSafeEqual(Buffer.from(actual),Buffer.from(expected));
};
function client(env=process.env,fetchImpl=fetch){
 if(!credentials(env))throw fail("Pagamento sandbox indisponível.",503);
 async function request(method,path,body){
  if(!/^\/[a-zA-Z0-9/_?=&.%:-]+$/.test(path)||path.includes("..")||path.startsWith("//"))throw fail("Operação inválida.");
  let r;
  try{r=await fetchImpl(API+path,{method,headers:{access_token:env.ASAAS_API_KEY,"User-Agent":"Vestibule/1.0","Content-Type":"application/json",Accept:"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(method==="POST"&&(body?.creditCard||body?.creditCardToken)?65000:12000)});}
  catch{throw fail("Não foi possível confirmar a solicitação no Asaas. Consulte a situação antes de tentar outra vez.",502);}
  if(!r.ok){const e=fail("O Asaas não concluiu a operação no sandbox.",r.status>=500?502:422);e.providerStatus=r.status;throw e;}
  try{return await r.json();}catch{throw fail("Resposta inválida do Asaas.",502);}
 }
 return {get:path=>request("GET",path),post:(path,body)=>request("POST",path,body),delete:path=>request("DELETE",path)};
}
module.exports={client,config,allowlisted,validWebhookToken,credentials,fail};