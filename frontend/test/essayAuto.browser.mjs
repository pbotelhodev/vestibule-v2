import assert from "node:assert/strict";
import path from "node:path";
import {pathToFileURL} from "node:url";
const {chromium}=await import(process.env.ESSAY_PLAYWRIGHT?pathToFileURL(process.env.ESSAY_PLAYWRIGHT).href:"playwright-core");
const build=path.resolve("dist"),main="https://vestibule.com.br";
const student={id:"essay-qa",name:"Aluno QA",email:"qa@example.invalid",role:"STUDENT",planActive:"PREMIUM",status:"ACTIVE"};
const token="x."+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".x";
const theme={id:"theme-qa",title:"Tema de treino QA",prompt:"Escreva um texto argumentativo original."};
const features={aiConfigured:true,aiAvailable:true,aiProvider:"cloudflare"};
const browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true,args:["--disable-gpu"]});
async function run(width,height,authorize){
 const ctx=await browser.newContext({viewport:{width,height}});let writes=[],errors=[],gets=0,item={id:"qa-essay",clientKey:"daily-qa",themeId:theme.id,themeTitle:theme.title,status:"DRAFT",body:"",updatedAt:new Date().toISOString()};
 await ctx.addInitScript(t=>{document.cookie="vestibule_consent=1.essential; path=/";sessionStorage.setItem("vestibule.session",t);},token);
 await ctx.route("**/*",async route=>{
  const u=new URL(route.request().url()),method=route.request().method();
  if(u.pathname.startsWith("/api/")){
   let data={};
   if(u.pathname==="/api/auth/me")data={student};
   else if(u.pathname==="/api/student/essays"&&method==="GET")data={...features,themes:[theme],themeCount:245,daily:{itemId:item.id,status:item.status},items:item.status==="DRAFT"?[]:[item],total:item.status==="DRAFT"?0:1};
   else if(u.pathname==="/api/student/essays"&&method==="POST"){
    let input=route.request().postDataJSON();writes.push(input);
    item={...item,status:"PENDING",body:input.body,aiNextAttemptAt:input.autoCorrection?new Date().toISOString():null};data={item,isToday:true};
   }else if(u.pathname==="/api/student/essays/qa-essay"){
    if(item.status==="PENDING"&&item.aiNextAttemptAt&&++gets>=1)item={...item,status:"REVIEWED",score:600,reviewSource:"AI",aiNextAttemptAt:null,feedback:{competencies:Array.from({length:5},(_,i)=>({name:"Competência "+(i+1),score:120,comment:"Feedback sintético"})),summary:"Parecer de treino",nextSteps:[{title:"Melhore a tese",action:"Apresente sua ideia principal.",example:"Defenda a coleta de lixo nas cidades."},{title:"Aprofunde o argumento",action:"Explique uma causa e consequência.",example:"A falta de coleta aumenta o descarte inadequado."}]}};
    data={...features,item,theme,isToday:true};
   }else if(!["GET","OPTIONS"].includes(method)){writes.push({unexpected:u.pathname});return route.fulfill({status:400});}
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  }
  if(u.origin!==main)return route.abort();
  let file=path.resolve(build,"."+decodeURIComponent(u.pathname));
  if(file!==build&&!file.startsWith(build+path.sep))return route.fulfill({status:403});
  if(!path.extname(file))file=path.join(build,"app-shell.html");
  try{return await route.fulfill({status:200,path:file});}catch{return route.fulfill({status:404});}
 });
 const page=await ctx.newPage();page.setDefaultTimeout(20000);page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(main+"/student/reda%C3%A7%C3%A3o");
 try{await page.getByRole("button",{name:/Tema de treino QA/}).click();await page.getByRole("textbox",{name:"Sua redação"}).fill("Redação sintética original para teste de fila.");
 assert.equal(await page.getByText("Cloudflare Workers AI",{exact:false}).count(),0);
 await page.getByRole("button",{name:"Enviar redação",exact:true}).click();
 const dialog=page.getByRole("dialog");await dialog.waitFor();
 assert.equal(writes.length,0);
 assert.equal(await dialog.getByRole("button",{name:"Enviar sem correção por IA"}).count(),0);
 await dialog.getByRole("button",{name:authorize?"Enviar e corrigir":"Cancelar",exact:true}).click();
 if(authorize){await page.getByText("Correção em andamento",{exact:true}).waitFor();await page.getByText("Sua avaliação",{exact:true}).waitFor();await page.getByText("Parecer de treino").waitFor();await page.getByText("Melhore a tese").waitFor();assert.equal(await page.getByText("Exemplo prático",{exact:true}).count(),2);assert.equal(await page.getByText("Correção por IA",{exact:true}).count(),1);}
 else await page.getByRole("textbox",{name:"Sua redação"}).waitFor();
 assert.equal(writes.length,authorize?1:0);if(authorize){assert.equal(writes[0].autoCorrection,true);assert.equal(writes[0].adultConfirmed,true);}
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log("PASS",width,authorize?"automatic feedback":"no consent");
 }catch(e){console.log((await page.locator("body").innerText()).slice(0,2500));console.log(errors);throw e;}
 finally{await ctx.close();}
}
try{await run(1440,900,true);await run(390,844,true);await run(390,844,false);}finally{await browser.close();}
