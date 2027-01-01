import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {pathToFileURL} from "node:url";
import os from "node:os";
const {chromium}=await import(process.env.STAFF_MODAL_PLAYWRIGHT?pathToFileURL(process.env.STAFF_MODAL_PLAYWRIGHT).href:"playwright-core");
const build=path.resolve(process.env.STAFF_MODAL_QA_BUILD||"dist"),tmp=await fs.mkdtemp(path.join(os.tmpdir(),"vest-support-csv-"));
const main="https://vestibule.com.br",tenant="https://school-qa.vestibule.com.br";
const token="x."+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".x";
const member={id:"member-qa",name:"Gestor QA",role:"ADMIN",active:true,email:"qa@example.invalid",isMaster:true};
const institution={id:"institution-qa",name:"Escola QA",institutionCode:"school-qa",status:"ACTIVE"};
const report={institution:institution.name,period:{start:"2027-01-01",end:"2027-01-01"},scope:"Gestão: avaliações institucionais",summary:{participants:0,attempts:0,questions:0,correct:0,blank:0,accuracy:null},rows:[],rowCount:0};
const fixtureRow={studentId:"student-qa",student:"Aluno QA",classNames:"Turma QA",subject:"MATEMATICA",attempts:1,questions:4,correct:3,blank:0,accuracy:75};
const header='"Aluno";"Turma(s) atual(is)";"Matéria";"Avaliações";"Questões";"Acertos";"Em branco";"Aproveitamento (%)"\r\n';
let browser;
async function context(width,height,{role="ADMIN",hasRows=false,publicPage=false,plan=null}={}){
 const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true});let requests=[],errors=[];
 await ctx.addInitScript(({token,publicPage,plan})=>{document.cookie="vestibule_consent=1.essential; path=/";if(!publicPage&&!plan){sessionStorage.setItem("vestibule.staff-session",token);sessionStorage.setItem("vestibule.institution-session",token);}if(plan)sessionStorage.setItem("vestibule.session",token);},{token,publicPage,plan});
 await ctx.route("**/*",async route=>{
  const url=new URL(route.request().url()),method=route.request().method();
  if(url.pathname.startsWith("/api/")){
   requests.push({path:url.pathname,query:Object.fromEntries(url.searchParams),method});
   if(!["GET","OPTIONS"].includes(method))return route.fulfill({status:400,body:"unexpected write"});
   let data={items:[],total:0,stats:{},counts:{},summary:{},results:[]};
   if(url.pathname==="/api/staff/me")data={staff:{id:"staff-qa",role,roles:[role],username:"qa",active:true}};
   else if(url.pathname==="/api/staff/support")data={items:[],total:0,canReviewRefunds:role==="ADMIN",summary:{open:0,mine:0,others:0,approvals:0}};
   else if(url.pathname==="/api/institution-auth/me")data={member,institution};
   else if(url.pathname==="/api/institution/overview")data={member,institution,permissions:{canUseAdvancedReports:true,canManageTeam:true},contract:{planStatus:"ACTIVE",moduleIds:["relatorios"]}};
   else if(url.pathname==="/api/institution/reports/options")data={defaults:report.period,subjects:[{id:"MATEMATICA",name:"Matemática"}],classes:[{id:"class-qa",name:"Turma QA"}],students:[{id:"student-qa",name:"Aluno QA",classIds:["class-qa"]}]};
   else if(url.pathname==="/api/institution/reports/preview")data=hasRows?{...report,rows:[fixtureRow],rowCount:1,summary:{participants:1,attempts:1,questions:4,correct:3,blank:0,accuracy:75}}:report;
   else if(url.pathname==="/api/institution/reports/export")return route.fulfill({status:200,contentType:"text/csv; charset=utf-8",headers:{"Content-Disposition":'attachment; filename="fixture.csv"'},body:"\ufeff"+header+(hasRows?'"Aluno QA";"Turma QA";"Matemática";1;4;3;0;75\r\n':"")});
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  }
  if(![main,tenant].includes(url.origin))return route.abort();
  let file=path.resolve(build,"."+decodeURIComponent(url.pathname));
  if(file!==build&&!file.startsWith(build+path.sep))return route.fulfill({status:403});
  if(!path.extname(file))file=path.join(build,"app-shell.html");
  try{return await route.fulfill({status:200,path:file});}catch{return route.fulfill({status:404});}
 });
 const page=await ctx.newPage();page.setDefaultTimeout(15000);page.on("pageerror",e=>errors.push(e.message));
 return {ctx,page,requests,errors};
}
async function support(width,height,role){
 const {ctx,page,requests,errors}=await context(width,height,{role});
 await page.goto(main+"/staff?view=support");const nav=page.getByRole("navigation",{name:"Etapas dos chamados"});await nav.waitFor();
 const labels=await nav.getByRole("button").allTextContents();
 assert.equal(labels.length,role==="ADMIN"?9:6);
 const m=await nav.evaluate(n=>{const r=n.getBoundingClientRect(),buttons=[...n.querySelectorAll("button")].map(b=>b.getBoundingClientRect());return {height:r.height,width:r.width,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth,buttonWidths:buttons.map(b=>b.width),rows:new Set(buttons.map(b=>Math.round(b.y))).size};});
 assert.ok(m.scrollWidth<=m.clientWidth+1);assert.ok(m.height<(width>700?115:220));assert.ok(Math.max(...m.buttonWidths)<220);
 await page.screenshot({path:path.join(tmp,"support-"+role+"-"+width+".png")});
 await nav.getByRole("button",{name:"Redação",exact:true}).click();assert.equal(await nav.getByRole("button",{name:"Redação",exact:true}).getAttribute("aria-pressed"),"true");
 await nav.getByRole("button",{name:role==="ADMIN"?"Meus atendimentos":"Meus chamados",exact:true}).click();
 await nav.getByRole("button",{name:"Solicitações",exact:true}).click();await page.getByText("Central de solicitações",{exact:true}).waitFor();
 assert.equal(await nav.getByRole("button",{name:"Solicitações",exact:true}).getAttribute("aria-pressed"),"true");
 assert.ok(await page.getByRole("button",{name:"Novo chamado",exact:true}).isVisible());
 assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.method==="GET"||r.method==="OPTIONS"));console.log("PASS staff",role,width,JSON.stringify(m));await ctx.close();
}
async function csv(width,height,hasRows){
 const {ctx,page,requests,errors}=await context(width,height,{hasRows});
 await page.goto(tenant+"/instituicao/relatorios?view=exportar");await page.getByLabel("Matéria").selectOption("MATEMATICA");await page.getByLabel("Turma").selectOption("class-qa");await page.locator("label").filter({hasText:/^Aluno/}).locator("select").selectOption("student-qa");await page.getByRole("button",{name:"Gerar prévia"}).click();
 const csvButton=page.getByRole("button",{name:"CSV",exact:true});await csvButton.waitFor();
 assert.ok(await csvButton.isEnabled());assert.equal(await page.getByRole("button",{name:"PDF",exact:true}).isEnabled(),hasRows);assert.equal(await page.getByRole("button",{name:"Excel",exact:true}).isEnabled(),hasRows);
 if(!hasRows)assert.ok(await page.getByText(/CSV contém somente os cabeçalhos/).isVisible());
 await page.screenshot({path:path.join(tmp,"csv-"+hasRows+"-"+width+".png")});
 const [download]=await Promise.all([page.waitForEvent("download"),csvButton.click()]);
 assert.match(download.suggestedFilename(),/\.csv$/);const bytes=await fs.readFile(await download.path());assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);assert.equal(bytes.toString().split("\r\n").length,hasRows?3:2);
 const request=requests.find(r=>r.path.endsWith("/reports/export"));assert.deepEqual(request.query,{start:report.period.start,end:report.period.end,studentId:"student-qa",classId:"class-qa",subject:"MATEMATICA",format:"csv"});
 assert.deepEqual(errors,[]);console.log("PASS csv",hasRows,width,request.query);await ctx.close();
}
try{
 browser=await chromium.launch({executablePath:process.env.STAFF_MODAL_CHROME||"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true,args:["--disable-gpu"]});
 for(const [width,height] of [[1479,900],[390,844]]){await support(width,height,"ADMIN");await support(width,height,"SALES");await csv(width,height,false);await csv(width,height,true);}
 console.log("QA PASS",tmp);
}finally{await browser?.close();}
