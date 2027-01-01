import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import {pathToFileURL} from "node:url";
const {chromium}=await import(process.env.STAFF_MODAL_PLAYWRIGHT?pathToFileURL(process.env.STAFF_MODAL_PLAYWRIGHT).href:"playwright-core");
const build=path.resolve(process.env.STAFF_MODAL_QA_BUILD||"dist"),tmp=await fs.mkdtemp(path.join(os.tmpdir(),"vest-staff-responses-"));
const main="https://vestibule.com.br",token="x."+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".x";
let browser;
async function context(width,height,role){
 const ctx=await browser.newContext({viewport:{width,height}}),writes=[],errors=[];
 await ctx.addInitScript(t=>{document.cookie="vestibule_consent=1.essential; path=/";sessionStorage.setItem("vestibule.staff-session",t);Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.__fixtureClipboard=text;}}});},token);
 await ctx.route("**/*",async route=>{
  const u=new URL(route.request().url());
  if(u.pathname.startsWith("/api/")){
   if(!["GET","OPTIONS"].includes(route.request().method())){writes.push(u.pathname);return route.fulfill({status:400});}
   const data=u.pathname==="/api/staff/me"?{staff:{id:"staff-"+role,role,roles:[role],active:true,username:"qa"}}:{items:[],total:0,stats:{},counts:{},summary:{}};
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  }
  if(u.origin!==main)return route.abort();
  let file=path.resolve(build,"."+decodeURIComponent(u.pathname));if(file!==build&&!file.startsWith(build+path.sep))return route.fulfill({status:403});
  if(!path.extname(file))file=path.join(build,"app-shell.html");
  try{return await route.fulfill({status:200,path:file});}catch{return route.fulfill({status:404});}
 });
 const page=await ctx.newPage();page.setDefaultTimeout(15000);page.on("pageerror",e=>errors.push(e.message));return {ctx,page,writes,errors};
}
async function admin(width,height){
 const {ctx,page,writes,errors}=await context(width,height,"ADMIN");await page.goto(main+"/staff?view=responses");
 await page.getByRole("heading",{name:"Respostas prontas",exact:true}).waitFor();assert.ok(await page.getByText("30 modelos",{exact:true}).isVisible());
 await page.screenshot({path:path.join(tmp,"responses-"+width+".png")});
 await page.getByRole("searchbox",{name:"Pesquisar modelos"}).fill("valores");await page.getByRole("button",{name:/Valores dos planos/}).click();await page.getByRole("button",{name:"Copiar resposta"}).click();
 const copied=await page.evaluate(()=>window.__fixtureClipboard);assert.match(copied,/24,90/);assert.match(copied,/44,90/);assert.ok(!copied.includes("Confirme"));
 await page.getByRole("button",{name:"Criar cópia própria"}).click();
 await page.getByLabel("Título").fill("Modelo QA");
 await page.getByLabel("Mensagem").fill("Olá [nome], teste de cópia <b>texto</b>.");
 await page.getByRole("button",{name:"Salvar neste navegador"}).click();assert.ok(await page.getByText("Modelo salvo neste navegador.").isVisible());
 await page.reload();await page.getByRole("searchbox",{name:"Pesquisar modelos"}).fill("Modelo QA");await page.getByRole("button",{name:/Modelo QA/}).click();assert.ok(await page.getByText("Olá [nome], teste de cópia <b>texto</b>.",{exact:true}).isVisible());assert.equal(await page.locator("b").filter({hasText:"texto"}).count(),0);
 await page.getByRole("button",{name:"Editar",exact:true}).click();await page.getByLabel("Mensagem").fill("Mensagem editada [nome].");await page.getByRole("button",{name:"Salvar neste navegador"}).click();assert.ok(await page.getByText("Mensagem editada [nome].",{exact:true}).isVisible());
 await page.getByRole("button",{name:"Remover",exact:true}).click();await page.getByRole("button",{name:"Remover modelo"}).click();assert.ok(await page.getByText("Modelo próprio removido.").isVisible());
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);console.log("PASS admin",width);await ctx.close();
}
try{
 browser=await chromium.launch({executablePath:process.env.STAFF_MODAL_CHROME||"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true,args:["--disable-gpu"]});
 await admin(1440,900);await admin(390,844);
 const {ctx,page,writes,errors}=await context(1440,900,"SALES");await page.goto(main+"/staff?view=responses");await page.locator("[data-staff-shell]").waitFor();assert.equal(await page.getByRole("heading",{name:"Respostas prontas",exact:true}).count(),0);assert.equal(await page.getByText("Respostas prontas",{exact:true}).count(),0);assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);await ctx.close();console.log("QA PASS",tmp);
}finally{await browser?.close();}
