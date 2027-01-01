const fs=require("node:fs"),path=require("node:path");
const model="@cf/openai/gpt-oss-20b",maxTokens=2500;
const fail=(code,retryable=false)=>Object.assign(new Error("Cloudflare Workers AI indisponível."),{status:503,code,retryable});
const validToken=value=>typeof value==="string"&&/^[A-Za-z0-9._~-]{1,512}$/.test(value);
function inside(file,dir){
 const rel=path.relative(dir,file);
 return !rel||(!rel.startsWith(".."+path.sep)&&rel!==".."&&!path.isAbsolute(rel));
}
function privateTokenPath(file){
 // Windows UNC/device paths are not local files.
 if(process.platform==="win32"&&!/^[A-Za-z]:[\\/]/.test(file))return false;
 const repo=path.resolve(__dirname,"../../..");
 const declaredRoots=[repo,process.env.OneDrive,process.env.OneDriveCommercial,process.env.OneDriveConsumer].filter(Boolean);
 if(file.split(/[\\/]/).some(part=>/^onedrive(?:$|[ _-])/i.test(part)))return false;
 for(const root of declaredRoots){
  if(inside(file,path.resolve(root)))return false;
  try{if(inside(file,fs.realpathSync(root)))return false;}catch{}
 }
 return true;
}
function readToken(requireFile=false){
 const inline=process.env.ESSAY_AI_CF_API_TOKEN?.trim(),file=process.env.ESSAY_AI_CF_API_TOKEN_FILE?.trim();
 if(inline&&file)return null;
 if(!file)return !requireFile&&validToken(inline)?inline:null;
 if(!path.isAbsolute(file)||!privateTokenPath(path.resolve(file)))return null;
 try{
  const resolved=fs.realpathSync(file);
  if(!privateTokenPath(resolved))return null;
  const fd=fs.openSync(resolved,"r");
  try{
   const stat=fs.fstatSync(fd);
   if(!stat.isFile()||stat.size<1||stat.size>4096)return null;
   const token=fs.readFileSync(fd,"utf8").trim();
   return validToken(token)?token:null;
  }finally{fs.closeSync(fd);}
 }catch{return null;}
}
function config({validationProbe=false}={}){
 const account=process.env.ESSAY_AI_CF_ACCOUNT_ID?.trim(),quotaDir=process.env.ESSAY_AI_CF_QUOTA_DIR;
 // A validation probe is exclusively invoked by the standalone synthetic QA script.
 // Distinguish verified calibration from a technically tested, explicitly enabled practice-only service.
 // Both routes require student authorization in EssayService; the probe must use a private file.
 if((!validationProbe&&(process.env.ESSAY_AI_ENABLED!=="true"||process.env.ESSAY_AI_PROVIDER!=="cloudflare"||(process.env.ESSAY_AI_CF_VALIDATED!=="true"&&process.env.ESSAY_AI_CF_PRACTICE_ENABLED!=="true")))||process.env.ESSAY_AI_CF_FREE_PLAN_CONFIRMED!=="true"||!/^[a-f0-9]{32}$/i.test(account||"")||!quotaDir||!path.isAbsolute(quotaDir))return null;
 const token=readToken(validationProbe);if(!token)return null;
 const cap=Number(process.env.ESSAY_AI_CF_DAILY_NEURONS||8000);
 if(!Number.isSafeInteger(cap)||cap<1||cap>9000)return null;
 try{if(!fs.statSync(quotaDir).isDirectory())return null;}catch{return null;}
 return {account,token,quotaDir,cap};
}
function quotaDate(now=new Date()){return now.toISOString().slice(0,10);}
function estimateNeurons(payload){
 // Upper-biased byte estimate plus formatting overhead and full permitted output budget.
 // Provider billing remains the source of truth; free plan is the actual account-level hard stop.
 return Math.ceil((Buffer.byteLength(payload,"utf8")+1024)*18182/1000000+maxTokens*27273/1000000);
}
function reserve(config,neurons,now=new Date()){
 if(!Number.isSafeInteger(neurons)||neurons<1)throw fail("quota_invalid");
 const file=path.join(config.quotaDir,quotaDate(now)+".neurons"),lock=file+".lock";
 let fd;
 try{fd=fs.openSync(lock,"wx");}catch{throw fail("quota_busy",true);}
 try{
  let ledger="";try{ledger=fs.readFileSync(file,"utf8");}catch(e){if(e.code!=="ENOENT")throw e;}
  if(ledger&&!/^\d+\n(?:\d+\n)*$/.test(ledger))throw fail("quota_ledger_invalid");
  const used=ledger.split("\n").filter(Boolean).reduce((total,n)=>total+Number(n),0);
  if(!Number.isSafeInteger(used)||used+neurons>config.cap)throw fail("quota_exhausted",true);
  const out=fs.openSync(file,"a");
  try{fs.writeSync(out,String(neurons)+"\n");fs.fsyncSync(out);}finally{fs.closeSync(out);}
 }catch(e){if(e.status)throw e;throw fail("quota_unavailable");}
 finally{fs.closeSync(fd);fs.unlinkSync(lock);}
}
function quotaAvailable(c){
 try{
  const file=path.join(c.quotaDir,quotaDate()+".neurons");
  if(fs.existsSync(file+".lock"))return false;
  if(!fs.existsSync(file))return true;
  const ledger=fs.readFileSync(file,"utf8");
  return (!ledger||/^\d+\n(?:\d+\n)*$/.test(ledger))&&ledger.split("\n").filter(Boolean).reduce((sum,n)=>sum+Number(n),0)<c.cap;
 }catch{return false;}
}
const requestPayload=(messages,format)=>JSON.stringify({model,messages,response_format:format,max_tokens:maxTokens,reasoning_effort:"low",temperature:0.1,stream:false,options:{rejectIfBusy:true}});
async function run(c,messages,format){
 const payload=requestPayload(messages,format);
 reserve(c,estimateNeurons(payload));
 let r;
 try{r=await fetch("https://api.cloudflare.com/client/v4/accounts/"+c.account+"/ai/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+c.token,"Content-Type":"application/json"},signal:AbortSignal.timeout(45000),redirect:"error",body:payload});}
 catch{throw fail("request_unavailable",true);}
 if(!r.ok)throw fail("http_"+r.status,r.status===429||r.status===408||r.status>=500);
 try{const result=await r.json();const choice=result.choices?.[0];if(!choice||choice.finish_reason==="length"||typeof choice.message?.content!=="string")throw Error();return JSON.parse(choice.message.content);}
 catch{throw fail("invalid_response");}
}
module.exports={config,readToken,requestPayload,quotaDate,estimateNeurons,reserve,quotaAvailable,run,model,maxTokens};
