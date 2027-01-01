import assert from "node:assert/strict";
import {createServer} from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import {pathToFileURL} from "node:url";
import os from "node:os";
const engine=process.env.STAFF_MODAL_PLAYWRIGHT?pathToFileURL(process.env.STAFF_MODAL_PLAYWRIGHT).href:"playwright-core";
const {chromium}=await import(engine);
const build=path.resolve(process.env.STAFF_MODAL_QA_BUILD||"dist"),tmp=await fs.mkdtemp(path.join(os.tmpdir(),"vest-staff-extended-"));
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".woff2":"font/woff2"};
let base;
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,base).pathname);let file=path.resolve(build,"."+pathname);if(file!==build&&!file.startsWith(build+path.sep)){res.writeHead(403).end();return;}if(!path.extname(file))file=path.join(build,"app-shell.html");res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream"}).end(await fs.readFile(file));}catch{res.writeHead(404).end();}});
await new Promise((r,j)=>{server.listen(0,"127.0.0.1",r);server.on("error",j);});base="http://127.0.0.1:"+server.address().port;
const jwt="x."+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".x";
const lead={id:"lead-qa",status:"CONTACTED",representativeName:"Representante QA",role:"Diretor",institutionName:"Escola QA Lead",institutionEmail:"qa@example.invalid",email:"qa@example.invalid",city:"Montes Claros / MG",studentCount:30,billingCycle:"annual",pricePerStudentCents:1700,totalCents:612000,moduleIds:["simulados"]};
const colleague={id:"collaborator-qa",studentId:"collaborator-qa",username:"qa_colleague",student:{name:"Colaborador QA"},role:"SALES",roles:["SALES"],active:true};
const invoice={id:"invoice-qa",status:"CONFIRMED",account:{name:"Cliente QA"},description:"Cobrança sintética",amountCents:2490,paidAt:"2026-12-27T12:00:00Z"};
const totals=Object.fromEntries(["gross","month","received","pending","overdue","refunds","refundPending","commissionDue","commissionRecovered","commissionReversed","commissionSettled"].map(k=>[k,{count:1,amountCents:2490}]));
totals.subscriptions={pro:1,premium:0,institutions:0,expired:0,unknown:0};
let browser;
async function context(width,height){
 const ctx=await browser.newContext({viewport:{width,height}});const writes=[];const errors=[];
 await ctx.addInitScript(t=>{sessionStorage.setItem("vestibule.staff-session",t);document.cookie="vestibule_consent=1.essential; path=/";},jwt);
 await ctx.route("**/*",async route=>{
  const u=new URL(route.request().url()),method=route.request().method();
  if(!u.pathname.startsWith("/api/"))return u.origin===base?route.continue():route.abort();
  let data={items:[],leads:[],total:0,stats:{},counts:{}};
  if(u.pathname==="/api/staff/me")data={staff:{id:"staff-qa",role:"ADMIN",roles:["ADMIN"],username:"qa",active:true}};
  else if(u.pathname==="/api/staff/institutions"&&method==="GET")data={items:[],leads:[lead],total:0,leadsTotal:1};
  else if(u.pathname==="/api/staff/collaborators")data={items:[colleague],total:1};
  else if(u.pathname==="/api/staff/finance")data={items:[invoice],total:1,totals,asOf:"2026-12-28T12:00:00Z"};
  else if(u.pathname.endsWith("/invoice/invoice-qa"))data={history:Array.from({length:18},(_,i)=>({action:"INVOICE_RECEIVE",createdAt:"2026-12-27T12:00:00Z",details:{reference:"QA "+i,reason:"Registro fictício de histórico para validar rolagem."}}))};
  if(method==="POST"&&(/\/staff\/institutions$|\/staff\/leads\/[^/]+\/convert$/.test(u.pathname))){writes.push({url:u.pathname,body:route.request().postDataJSON()});data={item:{id:"synthetic-institution",temporaryPassword:"fixture-only-secret",temporaryPasswordExpiresAt:"2027-01-01T00:00:00Z"}};}
  else if(!["GET","OPTIONS"].includes(method)){writes.push({url:u.pathname,method});return route.fulfill({status:400,body:"blocked unexpected write"});}
  return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
 });
 const page=await ctx.newPage();page.setDefaultTimeout(12000);page.on("pageerror",e=>errors.push(e.message));
 return {page,ctx,writes,errors};
}
async function verify(page,name,width,height,compact=false){
 const d=page.locator("[data-staff-modal]").last();await d.waitFor();
 const m=await d.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,focus:e.contains(document.activeElement)}});
 assert.ok(m.x>=0&&m.y>=0&&m.right<=width+1&&m.bottom<=height+1);assert.ok(m.scrollWidth<=m.clientWidth+1);assert.ok(m.focus);
 if(compact)assert.ok(m.width<=513);else assert.ok(m.width>Math.min(width*.9,700));
 await d.evaluate(e=>{e.scrollTop=0;});await page.screenshot({path:path.join(tmp,name+"-"+width+".png")});
 await d.evaluate(e=>{e.scrollTop=e.scrollHeight;});if(m.scrollHeight>m.clientHeight)assert.ok(await d.evaluate(e=>e.scrollTop>0));
 await page.screenshot({path:path.join(tmp,name+"-bottom-"+width+".png")});
 await page.keyboard.press("Tab");assert.ok(await d.evaluate(e=>e.contains(document.activeElement)));
 console.log("PASS",name,width,JSON.stringify(m));return d;
}
async function registration(width,height,fromLead,trial){
 const {page,ctx,writes,errors}=await context(width,height);await page.goto(base+"/staff?view=institutions"+(fromLead?"&section=leads":""));
 if(fromLead){await page.getByRole("button",{name:"Representante QA",exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:"Cadastrar",exact:true}).click();}
 else await page.getByRole("button",{name:"Cadastrar instituição",exact:true}).click();
 let d=page.getByRole("dialog").last();await d.waitFor();
 if(trial){await d.getByRole("button",{name:/Teste gratuito/}).click();await d.getByRole("radio",{name:"14 dias"}).check();assert.equal(await d.getByLabel("Tipo de contrato").count(),0);assert.equal(await d.getByRole("group",{name:"Recursos contratados"}).count(),0);assert.equal(await d.getByText("Contrato assinado",{exact:true}).count(),0);assert.ok(await d.getByText(/Todos os recursos disponíveis durante 14 dias/).isVisible());}
 else {assert.ok(await d.getByLabel("Tipo de contrato").isVisible());assert.ok(await d.getByText("Recursos contratados",{exact:true}).first().isVisible());}
 await verify(page,(fromLead?"lead":"direct")+(trial?"-trial":"-contract"),width,height);
 if(trial){if(!fromLead){await d.getByLabel("Nome da instituição").fill("Escola QA");await d.getByLabel("E-mail institucional").fill("qa@example.invalid");}await d.getByRole("button",{name:"Criar acesso de teste"}).click();await page.getByRole("button",{name:"Concluir",exact:true}).waitFor();assert.equal(writes.length,1);assert.equal(writes[0].body.trialDurationDays,14);for(const k of ["pricingMode","fixedAnnualCents","discountBasisPoints","discountCents","pricePerStudentCents","billingCycle","moduleIds","seatLimit"])assert.ok(!(k in writes[0].body),"Trial must omit "+k);await page.getByRole("button",{name:"Concluir",exact:true}).click();}
 else {await page.keyboard.press("Escape");await d.waitFor({state:"hidden"});assert.equal(writes.length,0);}
 assert.deepEqual(errors,[]);await ctx.close();
}
async function extra(name,width,height){
 const {page,ctx,writes,errors}=await context(width,height);
 await page.goto(base+"/staff?view="+(name==="compact"?"collaborators":name==="finance"?"finance":"support"));
 if(name==="compact"){await page.getByRole("row",{name:"Abrir detalhes: Colaborador QA"}).click();await page.getByRole("dialog").getByRole("button",{name:"Excluir",exact:true}).click();}
 if(name==="support")await page.getByRole("button",{name:"Novo chamado",exact:true}).click();
 if(name==="finance"){await page.getByRole("button",{name:"Cobranças e recebimentos"}).click();await page.getByRole("button",{name:"Detalhes da cobrança de Cliente QA"}).click();await page.getByText("QA 17",{exact:false}).first().waitFor();}
 await verify(page,name,width,height,name==="compact");await page.keyboard.press("Escape");await page.locator("[data-staff-modal]").last().waitFor({state:"hidden"});assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);await ctx.close();
}
try{
 browser=await chromium.launch({executablePath:process.env.STAFF_MODAL_CHROME||"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true,args:["--disable-gpu"]});
 for(const [w,h] of [[1440,900],[390,844]])for(const trial of [false,true])await registration(w,h,true,trial);
 await registration(1440,900,false,true);
 for(const name of ["compact","support","finance"]){for(const [w,h] of [[1440,900],[390,844]])await extra(name,w,h);}
 console.log("QA PASS; synthetic only; screenshots",tmp);
}finally{await browser?.close();server.close();}
