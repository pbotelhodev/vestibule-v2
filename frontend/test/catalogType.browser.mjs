import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),".."),port=Number(process.env.CATALOG_QA_PORT)||4198,base="http://127.0.0.1:"+port;
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"vest-catalog-qa-")),profile=path.join(tmp,"chrome");
let chrome,vite,ws;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(work,label){for(let i=0;i<450;i++){try{const x=await work();if(x)return x;}catch{}await sleep(250);}throw Error("Timeout "+label);}
try{
 vite=spawn(process.execPath,[path.join(root,"node_modules/vite/bin/vite.js"),...(process.env.CATALOG_BUILD_DIR?["preview","--outDir",process.env.CATALOG_BUILD_DIR]:[]),"--host","127.0.0.1","--port",String(port),"--strictPort"],{cwd:root,windowsHide:true,stdio:"ignore"});
 await until(async()=>(await fetch("http://127.0.0.1:"+port)).ok,"local Vite");
 chrome=spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",["--headless=new","--disable-gpu","--no-first-run","--disable-background-networking","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{windowsHide:true,stdio:"ignore"});
 const debugPort=await until(async()=>(await fs.readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0],"chrome");
 const page=(await fetch("http://127.0.0.1:"+debugPort+"/json/list").then(x=>x.json())).find(x=>x.type==="page");
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener("open",r,{once:true});ws.addEventListener("error",j,{once:true});});
 let next=1;const pending=new Map();
 ws.addEventListener("message",event=>{const reply=JSON.parse(event.data);if(reply.id&&pending.has(reply.id)){const {resolve,reject}=pending.get(reply.id);pending.delete(reply.id);reply.error?reject(Error(reply.error.message)):resolve(reply.result);}});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=next++;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))reject(Error("CDP timeout "+method));},25000).unref();});
 async function evaluate(expression){const r=await cdp("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
 const student={id:"qa-catalog",name:"Aluno Sintético",email:"qa@example.invalid",role:"STUDENT",planActive:"PREMIUM",status:"ACTIVE"};
 const rows=[{id:"enem",publicId:"enem",title:"ENEM 2026 fixture",subject:"GERAL",enemYear:2026},{id:"contest",publicId:"contest",title:"Concurso Câmara fixture",subject:"GERAL",enemYear:null}].map(r=>({...r,description:"Fixture",requiredPlan:"FREE",attemptPlan:"premium",canStart:true,questionCount:10,attemptsUsed:0,timePerQuestionsSecond:60}));
 let calls=[];
 await cdp("Fetch.enable",{patterns:[{urlPattern:"*",requestStage:"Request"}]});
 ws.addEventListener("message",event=>{
 const p=JSON.parse(event.data);if(p.method!=="Fetch.requestPaused")return;
 const {requestId,request}=p.params,url=new URL(request.url),endpoint=url.pathname;
 if(url.origin===base&&!endpoint.startsWith("/api/")){void cdp("Fetch.continueRequest",{requestId});return;}
 if(!endpoint.startsWith("/api/")){void cdp("Fetch.failRequest",{requestId,errorReason:"BlockedByClient"});return;}
 let result={};if(endpoint==="/api/auth/me")result={student};else if(endpoint==="/api/simulations"){
 const type=url.searchParams.get("examType")||"all";calls.push(type);
 const items=type==="concursos"?[rows[1]]:type==="vestibulares"?[rows[0]]:rows;
 result={items,total:items.length,page:1,pageSize:30,counts:{all:items.length,available:items.length,done:0,locked:0},quota:{plan:"premium",remaining:null}};
 }else if(endpoint==="/api/public/features")result={};
 void cdp("Fetch.fulfillRequest",{requestId,responseCode:200,responseHeaders:[{name:"Access-Control-Allow-Origin",value:base},{name:"Access-Control-Allow-Headers",value:"authorization, content-type, accept"},{name:"Access-Control-Allow-Methods",value:"GET,OPTIONS"},{name:"Content-Type",value:"application/json"}],body:Buffer.from(JSON.stringify(result)).toString("base64")});
 });
 await cdp("Page.enable");await cdp("Runtime.enable");
 const token="x."+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".x";
 await cdp("Page.addScriptToEvaluateOnNewDocument",{source:"sessionStorage.setItem('vestibule.session',"+JSON.stringify(token)+");document.cookie='vestibule_consent=1.essential; path=/'"});
 const select=type=>evaluate("(()=>{const e=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='concursos'));if(!e)return false;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,"+JSON.stringify(type)+");e.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
 const has=txt=>evaluate("document.body.innerText.includes("+JSON.stringify(txt)+")");
 for(const [width,height,mobile] of [[1440,900,false],[390,844,true]]){
  await cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
  await cdp("Page.navigate",{url:base+"/student/simulados"});
  await until(()=>has("Tipo de prova"),"catalog UI");await select("all");
  await until(async()=>await has("Concurso Câmara fixture")&&await has("ENEM 2026 fixture"),"all rows");
  await select("concursos");await until(async()=>calls.at(-1)==="concursos"&&await has("Concurso Câmara fixture")&&!await has("ENEM 2026 fixture"),"contest only");
  await cdp("Page.reload",{ignoreCache:true});await until(async()=>calls.at(-1)==="concursos"&&await has("Concurso Câmara fixture")&&!await has("ENEM 2026 fixture"),"remember filter");
  await select("vestibulares");await until(async()=>calls.at(-1)==="vestibulares"&&await has("ENEM 2026 fixture")&&!await has("Concurso Câmara fixture"),"entrance only");
  const dims=await evaluate("(()=>{const e=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='concursos'));const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:innerWidth}})()");
  assert.ok(dims.left>=0&&dims.right<=dims.width+1);console.log(JSON.stringify({width,filter:true,persistence:true,serverRequests:calls.slice(-5),dims}));
 }
}finally{ws?.close();chrome?.kill();vite?.kill();}