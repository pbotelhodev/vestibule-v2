import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
const here=path.dirname(fileURLToPath(import.meta.url)), root=path.dirname(here);
const port=Number(process.env.STAFF_MODAL_QA_PORT)||4198, base="http://127.0.0.1:"+port;
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"vest-staff-modal-qa-"));
const profile=path.join(tmp,"profile");
let chrome,server,ws;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check, label) {
 for(let i=0;i<450;i++) {try{const value=await check();if(value)return value;}catch{}await sleep(200);}
 throw Error("Timed out: "+label);
}
try {
 const build=path.resolve(root,process.env.STAFF_MODAL_QA_BUILD||"dist");
 const contentType={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".woff2":"font/woff2",".png":"image/png"};
 server=createServer(async(req,res)=>{
   try {
     const pathname=decodeURIComponent(new URL(req.url,base).pathname);
     let file=path.resolve(build,"."+pathname);
     if(file!==build&&!file.startsWith(build+path.sep)){res.writeHead(403).end();return;}
     if(!path.extname(file))file=path.join(build,"app-shell.html");
     const bytes=await fs.readFile(file);res.writeHead(200,{"Content-Type":contentType[path.extname(file)]||"application/octet-stream"}).end(bytes);
   } catch {res.writeHead(404).end();}
 });
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,"127.0.0.1",resolve);});
 await until(async()=>(await fetch(base)).ok,"preview");
 chrome=spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",["--headless=new","--disable-gpu","--no-first-run","--disable-background-networking","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{windowsHide:true,stdio:"ignore"});
 const debugPort=await until(async()=>(await fs.readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0],"chrome");
 const page=(await fetch("http://127.0.0.1:"+debugPort+"/json/list").then(x=>x.json())).find(x=>x.type==="page");
 ws=new WebSocket(page.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.addEventListener("open",r,{once:true});ws.addEventListener("error",j,{once:true});});
 let next=1; const pending=new Map();
 ws.addEventListener("message",event=>{const reply=JSON.parse(event.data); if(reply.id&&pending.has(reply.id)){const {resolve,reject}=pending.get(reply.id);pending.delete(reply.id);reply.error?reject(Error(reply.error.message)):resolve(reply.result);}});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=next++;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))reject(Error("CDP timeout "+method));},10000).unref();});
 async function evaluate(expression) {
  const value=await cdp("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
  if(value.exceptionDetails)throw Error(JSON.stringify(value.exceptionDetails)); return value.result.value;
 }

 // No API request may hit a real service. Return synthetic data to every API call.
 await cdp("Fetch.enable",{patterns:[{urlPattern:"*/api/*",requestStage:"Request"}]});
 const unexpected=[];const fixture={id:"qa-staff",studentId:"qa-staff",username:"qa_admin",name:"Synthetic Staff",role:"ADMIN",roles:["ADMIN"],active:true,student:{id:"qa-staff",name:"Synthetic Staff"}};
 ws.addEventListener("message",event=>{
   const payload=JSON.parse(event.data);if(payload.method!=="Fetch.requestPaused")return;
   const {requestId,request}=payload.params;
   const endpoint=new URL(request.url).pathname;
   if(!["GET","OPTIONS"].includes(request.method)) unexpected.push(request.method+" "+endpoint);
   const response=endpoint.endsWith("/staff/me")||endpoint.endsWith("/staff-auth/me")?{staff:fixture}:{items:[],leads:[],total:0,page:1,pageSize:30};
   const headers=[{name:"Access-Control-Allow-Origin",value:base},{name:"Access-Control-Allow-Headers",value:"authorization, content-type, accept"}, {name:"Access-Control-Allow-Methods",value:"GET,OPTIONS"}, {name:"Content-Type",value:"application/json"}];
   cdp("Fetch.fulfillRequest",{requestId,responseCode:200,responseHeaders:headers,body:Buffer.from(JSON.stringify(response)).toString("base64")}).catch(console.error);
 });
 await cdp("Page.enable");await cdp("Runtime.enable");
 const jwt="x."+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".x";
 await cdp("Page.addScriptToEvaluateOnNewDocument",{source:"sessionStorage.setItem('vestibule.staff-session',"+JSON.stringify(jwt)+");document.cookie='vestibule_consent=1.essential; path=/'"});
 const click=text=>evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==="+JSON.stringify(text)+")?.click()");
 const find=text=>evaluate("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==="+JSON.stringify(text)+")");
 const modal=()=>evaluate("Boolean(document.querySelector('[data-staff-modal]'))");
 const measure=()=>evaluate("(()=>{const d=document.querySelector('[data-staff-modal]'),r=d.getBoundingClientRect(),header=d.querySelector('header');return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,viewport:innerWidth,height:innerHeight,scrollHeight:d.scrollHeight,clientHeight:d.clientHeight,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,header:header?.getBoundingClientRect().top,formFields:d.querySelectorAll('input,select,textarea').length}})()");
 for (const scenario of [{view:"collaborators",create:"Cadastrar colaborador",fields:3},{view:"institutions",create:"Cadastrar institui\u00e7\u00e3o",fields:8}]) for (const [width,height,mobile] of [[1440,900,false],[390,844,true]]) {
   await cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
   await cdp("Page.navigate",{url:base+"/staff?view="+scenario.view});
   const create=scenario.create;
   await until(()=>find(create),"create institution");
   await click(create);await until(modal,"institution form modal");
   const m=await measure();console.log(JSON.stringify({view:scenario.view,viewport:width,modal:m}));
   assert.ok(m.left>=0&&m.right<=width+1&&m.top>=0&&m.bottom<=height+1);
   assert.ok(m.scrollWidth<=m.clientWidth+1,"No horizontal overflow");
   assert.ok(m.formFields>scenario.fields,"Actual registration form");
   assert.ok(m.width>(mobile?width*.90:900),"Uses appropriate viewport width");
   await fs.writeFile(path.join(tmp,scenario.view+"-top-"+width+".png"),Buffer.from((await cdp("Page.captureScreenshot",{format:"png"})).data,"base64"));
   assert.ok(await evaluate("document.querySelector('[data-staff-modal]').contains(document.activeElement)"),"Focus enters modal");
   await evaluate("(()=>{const d=document.querySelector('[data-staff-modal]');const nodes=[...d.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled)')].filter(n=>n.getClientRects().length);nodes.at(-1).focus();})()");
   await cdp("Input.dispatchKeyEvent",{type:"keyDown",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
   await cdp("Input.dispatchKeyEvent",{type:"keyUp",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
   await fs.writeFile(path.join(tmp,scenario.view+"-top-"+width+".png"),Buffer.from((await cdp("Page.captureScreenshot",{format:"png"})).data,"base64"));
   assert.ok(await evaluate("document.querySelector('[data-staff-modal]').contains(document.activeElement)"),"Tab stays in dialog");
   await evaluate("(()=>{const d=document.querySelector('[data-staff-modal]');d.scrollTop=d.scrollHeight;})()");
   const scroll=await evaluate("(()=>{const d=document.querySelector('[data-staff-modal]'),r=d.getBoundingClientRect(),a=d.querySelector('footer');return {top:d.scrollTop,need:d.scrollHeight>d.clientHeight,footer:a?.getBoundingClientRect().bottom,bottom:r.bottom}})()");
   assert.ok(!scroll.need||scroll.top>0,"Tall form scrolls"); assert.ok(scroll.footer<=scroll.bottom+2,"Footer reachable by scroll");
   await fs.writeFile(path.join(tmp,scenario.view+"-"+width+".png"),Buffer.from((await cdp("Page.captureScreenshot",{format:"png"})).data,"base64"));
   await cdp("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});await cdp("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
   await until(async()=>!(await modal()),"Escape closes");
 }
 assert.deepEqual(unexpected,[]);console.log(JSON.stringify({ok:true,screenshotDir:tmp,realApi:false}));
} finally {
 if(ws)ws.close();if(chrome)chrome.kill();if(server)server.close();
}
