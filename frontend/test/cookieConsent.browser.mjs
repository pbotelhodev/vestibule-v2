import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
const here=path.dirname(fileURLToPath(import.meta.url)), root=path.dirname(here);
const port=4188, base="http://127.0.0.1:"+port;
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"vest-cookie-qa-"));
const profile=path.join(tmp,"profile");
let chrome,server,ws;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check, label) {
 for(let i=0;i<100;i++) {try{const value=await check();if(value)return value;}catch{}await sleep(200);}
 throw Error("Timed out: "+label);
}
try {
 server=spawn(process.execPath,[path.join(root,"node_modules/vite/bin/vite.js"),"preview","--host","127.0.0.1","--port",String(port),"--strictPort"],{cwd:root,windowsHide:true,stdio:"ignore"});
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
 const visible=()=>evaluate("Boolean(document.querySelector('.cookie-preferences'))");
 const choose=text=>evaluate("Array.from(document.querySelectorAll('.cookie-preferences button')).find(b=>b.textContent.trim()==="+JSON.stringify(text)+").click()");
 const open=()=>evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Preferências de cookies' || b.getAttribute('aria-label')==='Preferências de cookies').click()");
 async function go(pathname) { await cdp("Page.navigate",{url:base+pathname}); await until(()=>evaluate("document.readyState==='complete' && document.querySelector('#root')?.children.length>0"),"root"); }
 await cdp("Page.enable"); await cdp("Runtime.enable");
 await cdp("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await go("/"); await until(visible,"mobile banner");
 const metrics=await evaluate("(()=>{const b=document.querySelector('.cookie-preferences');const r=b.getBoundingClientRect();const [a,c]=b.querySelectorAll('.cookie-preferences-actions button');return {left:r.left,right:r.right,bottom:r.bottom,top:r.top,w:innerWidth,h:innerHeight,accept:getComputedStyle(a).backgroundColor,reject:getComputedStyle(c).backgroundColor,acceptHeight:a.getBoundingClientRect().height,rejectHeight:c.getBoundingClientRect().height,cookie:document.cookie}})()");
 assert.ok(metrics.left>=0&&metrics.right<=metrics.w+1&&metrics.top>=0&&metrics.bottom<=metrics.h+1);
 assert.equal(metrics.accept,metrics.reject);assert.equal(metrics.acceptHeight,metrics.rejectHeight);
 assert.ok(metrics.acceptHeight>=44);assert.ok(!metrics.cookie.includes("vestibule_consent"));
 await fs.writeFile(path.join(tmp,"mobile.png"),Buffer.from((await cdp("Page.captureScreenshot",{format:"png"})).data,"base64"));
 await choose("Somente essenciais");
 await until(async()=>!(await visible()),"reject closes");assert.match(await evaluate("document.cookie"),/vestibule_consent=1.essential/);
 await cdp("Page.reload");await until(()=>evaluate("document.readyState==='complete' && Boolean(document.querySelector('footer'))"),"reload");assert.ok(!(await visible()));
 await open();await until(visible,"footer reopens");
 assert.equal(await evaluate("document.querySelector('.cookie-preferences input').checked"),false);
 await choose("Permitir opcionais");await until(async()=>!(await visible()),"accept closes");
 assert.match(await evaluate("document.cookie"),/vestibule_consent=1.functional/);
 await evaluate("sessionStorage.setItem('vestibule:coupon-celebrated:qa:X','1');sessionStorage.setItem('vestibule:pending-coupon','test');");
 await open();await until(visible,"footer reopens after accept");assert.equal(await evaluate("document.querySelector('.cookie-preferences input').checked"),true);
 await choose("Somente essenciais");assert.equal(await evaluate("sessionStorage.getItem('vestibule:coupon-celebrated:qa:X')"),null);assert.equal(await evaluate("sessionStorage.getItem('vestibule:pending-coupon')"),"test");
 await go("/login");await until(()=>evaluate("Boolean(document.querySelector('.cookie-preferences-trigger'))"),"login preference trigger");await open();await until(visible,"login controls");
 await cdp("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
 const desktop=await evaluate("(()=>{const r=document.querySelector('.cookie-preferences').getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:innerWidth,h:innerHeight}})()");
 assert.ok(desktop.left>=0&&desktop.right<=desktop.w+1&&desktop.top>=0&&desktop.bottom<=desktop.h+1);
 await choose("Somente essenciais");await go("/termos-e-privacidade");await until(()=>evaluate("Boolean(document.querySelector('#cookies'))"),"privacy policy");
 assert.match(await evaluate("document.querySelector('#cookies').textContent"),/vestibule_consent/);
 console.log(JSON.stringify({ok:true,initialMobile:metrics,desktop,routeLogin:true,privacyDisclosure:true,declinePersistence:true,revokePurged:true,essentialPreserved:true, screenshot:path.join(tmp,"mobile.png")}));
 // Keep this local screenshot as QA evidence and use only an isolated temporary profile.
} finally {
 if(ws)ws.close();if(chrome)chrome.kill();if(server)server.kill();
}
