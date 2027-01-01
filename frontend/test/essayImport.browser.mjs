import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
const {chromium}=await import(process.env.ESSAY_PLAYWRIGHT?pathToFileURL(process.env.ESSAY_PLAYWRIGHT).href:"playwright-core");
const build=path.resolve(process.env.ESSAY_OCR_BUILD||"dist"),fixture=path.resolve("test/fixtures/essay-ocr");
const mime={".html":"text/html",".js":"application/javascript",".mjs":"application/javascript",".wasm":"application/wasm",".css":"text/css",".gz":"application/octet-stream",".png":"image/png",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,"http://127.0.0.1");let f=path.resolve(build,"."+decodeURIComponent(u.pathname));if(f!==build&&!f.startsWith(build+path.sep)){res.writeHead(403).end();return;}if(!path.extname(f))f=path.join(build,"app-shell.html");const bytes=await fs.readFile(f);res.writeHead(200,{"content-type":mime[path.extname(f)]||"application/octet-stream"}).end(bytes);}catch(e){console.log("Missing",req.url);if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const main="http://127.0.0.1:"+server.address().port,student={id:"essay-ocr-qa",name:"Aluno QA",email:"qa@example.invalid",role:"STUDENT",planActive:"PREMIUM",status:"ACTIVE"};
const token="x."+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".x";
const theme={id:"theme-qa",title:"Tema de treino QA",prompt:"Escreva um texto argumentativo original."};
const features={aiConfigured:true,aiAvailable:true,aiProvider:"cloudflare"};
const browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true,args:["--disable-gpu"]});
async function run(width,height,filename,numbered=false,plainHandwriting=false){
 const ctx=await browser.newContext({viewport:{width,height}});let writes=[],errors=[],external=[],ocrAssets=[];
 const item={id:"qa-essay",clientKey:"daily-qa",themeId:theme.id,themeTitle:theme.title,status:"DRAFT",body:"Texto original no editor.",updatedAt:new Date().toISOString()};
 await ctx.addInitScript(t=>{document.cookie="vestibule_consent=1.essential; path=/";sessionStorage.setItem("vestibule.session",t);},token);
 await ctx.route("**/*",async route=>{
  const u=new URL(route.request().url()),method=route.request().method();
  if(u.pathname.startsWith("/api/")){
   let data={};if(method!=="GET"&&method!=="OPTIONS"){writes.push({method,path:u.pathname});return route.fulfill({status:400});}
   if(u.pathname==="/api/auth/me")data={student};
   else if(u.pathname==="/api/student/essays")data={...features,themes:[theme],daily:{itemId:item.id,status:item.status},items:[],total:0};
   else if(u.pathname==="/api/student/essays/qa-essay")data={...features,item,theme,isToday:true};
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  }
  if(u.origin!==main){external.push(u.hostname);return route.abort();}
  if(u.pathname.startsWith("/ocr/"))ocrAssets.push(u.pathname);
  if(process.env.ESSAY_FORCE_FALLBACK&&u.pathname==="/ocr/paddle/PP-OCRv6_tiny_rec.tar")return route.fulfill({status:404});
  return route.continue();
 });
 const page=await ctx.newPage();page.setDefaultTimeout(120000);page.on("pageerror",e=>errors.push(e.message));
 try{
  await page.goto(main+"/student/reda%C3%A7%C3%A3o");await page.getByRole("button",{name:/Tema de treino QA/}).click();
  const editor=page.getByRole("textbox",{name:"Sua redação"});
  assert.equal(await editor.inputValue(),item.body);assert.equal(ocrAssets.length,0,"OCR is not loaded until a file is selected");
  const card=page.getByRole("region",{name:"Importar redação escrita no papel"});
  await card.getByText("Já escreveu no papel?",{exact:true}).waitFor();
  await card.getByText("Escolha uma foto, confira o texto e continue no editor.",{exact:true}).waitFor();
  const cardBounds=await card.boundingBox(),editorBounds=await editor.boundingBox(),buttonBounds=await card.getByRole("button",{name:"Importar texto de arquivo"}).boundingBox();
  assert.ok(cardBounds.y<editorBounds.y && cardBounds.width>=editorBounds.width-5,"Full-width import card above editor");
  if(width<500)assert.ok(buttonBounds.width>=cardBounds.width-40,"Import button uses mobile card width");
  await page.getByRole("button",{name:"Importar texto de arquivo"}).click();
  const dialog=page.getByRole("dialog",{name:"Importar texto de arquivo"});
  await dialog.getByLabel("Escolher arquivo de redação").setInputFiles(path.isAbsolute(filename)?filename:path.join(fixture,filename));
  const preview=dialog.getByRole("textbox",{name:/Texto para revisar/});await preview.waitFor();
  const read=await preview.inputValue();const normalized=read.toLocaleLowerCase("pt-BR");
  if(numbered||plainHandwriting){
   assert.ok(numbered?normalized.includes("envelhecimento")&&normalized.includes("isolamento")&&normalized.includes("idosos"):normalized.includes("brasil")&&normalized.includes("idosas")&&normalized.includes("dignidade")&&normalized.includes("acolhedora"),"Sheet retained body text: "+read);
   if(numbered){assert.ok(!/^\s*\d{1,2}[.)|,/]*\s/m.test(read),"Printed margin numbers absent: "+read); await dialog.getByText("Numeração de linhas detectada na margem e ignorada.",{exact:false}).waitFor();}
   assert.ok(!/Z PDA|MERDA Era|PAOnMiddo|DARI O|ARIADNE/i.test(read),"Ruling artifacts absent: "+read);
   assert.equal(read.split(/\n\n+/).length,4,"Reconstructed four prose paragraphs: "+read);
  }else assert.ok(normalized.includes("leitura")&&normalized.includes("sociedade"),"Real OCR result: "+read);
  assert.equal(await editor.inputValue(),item.body);
  assert.equal(await dialog.getByRole("button",{name:"Usar texto no editor"}).isDisabled(),true);
  await preview.fill("os aluno leem.");
  await dialog.getByLabel("Acrescentar ao final").check();
  await dialog.getByLabel(/Conferi a transcrição/).check();
  await dialog.getByRole("button",{name:"Usar texto no editor"}).click();
  assert.equal(await editor.inputValue(),item.body+"\n\nos aluno leem.");
  await page.getByRole("button",{name:"Importar texto de arquivo"}).click();
  await dialog.getByLabel("Escolher arquivo de redação").setInputFiles({name:"texto.txt",mimeType:"text/plain",buffer:Buffer.from("Ação sem autocorreção.")});
  await dialog.getByRole("textbox",{name:/Texto para revisar/}).waitFor();
  assert.equal(await dialog.getByRole("textbox",{name:/Texto para revisar/}).inputValue(),"Ação sem autocorreção.");
  await dialog.getByRole("button",{name:"Cancelar",exact:true}).click();
  assert.equal(await editor.inputValue(),item.body+"\n\nos aluno leem.");
  assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok(!external.some(x=>/jsdelivr|tessdata|paddle-model/i.test(x)),"no OCR CDN");
  assert.ok(ocrAssets.includes("/ocr/paddle/worker.js")&&ocrAssets.includes("/ocr/paddle/PP-OCRv6_tiny_rec.tar"),"New OCR actually loaded");
  assert.equal(ocrAssets.includes("/ocr/worker.min.js"),!!process.env.ESSAY_FORCE_FALLBACK,"Fallback only when requested");
  if(numbered)assert.ok(read.includes("muitos idoso")&&read.includes("não ajuda")&&read.includes("deve cria"));
  if(plainHandwriting)assert.ok(read.includes("todas consegue")&&read.includes("pessoas acaba")&&read.includes("não existe"));
  const output=JSON.stringify({width,filename,paragraphs:read.split(/\n\n+/).length,recognized:read.trim(),ocrAssets,externalBlocked:external.length,writes:writes.length});console.log(output);if(process.env.ESSAY_RESULT_FILE)await fs.appendFile(process.env.ESSAY_RESULT_FILE,output+"\n","utf8");
 }finally{await ctx.close();}
}
try{await run(1440,900,"printed.png");if(!process.env.ESSAY_FORCE_FALLBACK)await run(390,844,"simulated-handprint.png");if(process.env.ESSAY_NUMBERED_FIXTURE)await run(390,844,process.env.ESSAY_NUMBERED_FIXTURE,true);if(process.env.ESSAY_PLAIN_FIXTURE)await run(390,844,process.env.ESSAY_PLAIN_FIXTURE,false,true);}finally{await browser.close();server.close();}
