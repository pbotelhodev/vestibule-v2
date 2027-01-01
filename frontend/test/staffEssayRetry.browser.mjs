import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import os from 'node:os';
const {chromium}=await import(process.env.STAFF_MODAL_PLAYWRIGHT?pathToFileURL(process.env.STAFF_MODAL_PLAYWRIGHT).href:'playwright-core');
const build=path.resolve('dist'),main='https://vestibule.com.br',token='x.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.x';
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'vest-essay-retry-ui-'));
const browser=await chromium.launch({executablePath:process.env.STAFF_MODAL_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
async function run(w,h,role){
 const ctx=await browser.newContext({viewport:{width:w,height:h}}),writes=[],errors=[];let state=role==='ADMIN'?'REQUESTED':null;
 await ctx.addInitScript(t=>{document.cookie='vestibule_consent=1.essential; path=/';sessionStorage.setItem('vestibule.staff-session',t);},token);
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url()),method=route.request().method();if(u.pathname.startsWith('/api/')){
  let data={items:[],total:0,stats:{},counts:{},summary:{}};
  if(u.pathname==='/api/staff/me')data={staff:{id:'staff-qa',studentId:'staff-qa',role,roles:[role],active:true,username:'qa'}};
  else if(u.pathname==='/api/staff/support')data={items:[{id:'ticket-qa',subjectId:'student-qa',subject:{id:'student-qa',role:'STUDENT',name:'Aluno QA',email:'qa@example.invalid'},title:'Reda\u00e7\u00e3o e revis\u00e3o',description:'Pedido de outra tentativa',status:'IN_PROGRESS',source:'STUDENT',priority:'NORMAL',assigneeId:'staff-qa',canEdit:role==='SALES',essayRetryState:state,createdAt:new Date().toISOString()}],total:1,canReviewRefunds:role==='ADMIN',summary:{open:0,mine:1,others:0}};
  else if(u.pathname.endsWith('/messages'))data={messages:[],canReply:true,status:'IN_PROGRESS'};
  else if(u.pathname.endsWith('/essay-retry')&&method==='GET')data={state:state?{status:state,essayId:'essay-qa'}:null,candidate:{id:'essay-qa',themeTitle:'Tema sint\u00e9tico',attempt:2},canRequest:role==='SALES'&&!state,canApprove:role==='ADMIN'&&state==='REQUESTED',canReject:role==='ADMIN'&&state==='REQUESTED'};
  else if(u.pathname.endsWith('/essay-retry')&&method==='POST'){writes.push(route.request().postDataJSON());state=role==='ADMIN'?'APPROVED':'REQUESTED';data={status:state,attempt:role==='ADMIN'?2:null};}
  else if(!['GET','OPTIONS'].includes(method)){writes.push({unexpected:u.pathname});return route.fulfill({status:400});}
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 }
 if(u.origin!==main)return route.abort();let file=path.resolve(build,'.'+decodeURIComponent(u.pathname));if(file!==build&&!file.startsWith(build+path.sep))return route.fulfill({status:403});if(!path.extname(file))file=path.join(build,'app-shell.html');try{return route.fulfill({status:200,path:file});}catch{return route.fulfill({status:404});}});
 const page=await ctx.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));await page.goto(main+'/staff?view=support');
 if(role==='ADMIN'){await page.getByRole('button',{name:'Solicita\u00e7\u00f5es',exact:true}).click();await page.getByRole('button',{name:'Reda\u00e7\u00e3o: novas tentativas',exact:true}).click();}
 else await page.getByRole('button',{name:'Reda\u00e7\u00e3o',exact:true}).click();
 try{await page.getByRole('row',{name:/Abrir detalhes: Reda/}).click();await page.getByRole('button',{name:role==='SALES'?'Editar':'Ver',exact:true}).click();}catch(e){console.log("UI",(await page.locator("body").innerText()).slice(0,3500));console.log("ERRORS",errors);throw e;}const panel=page.getByRole('region',{name:'Nova tentativa de reda\u00e7\u00e3o'});await panel.getByText('Tema sint\u00e9tico').waitFor();
 if(role==='SALES')assert.equal(await panel.getByRole('button',{name:'Liberar nova tentativa'}).count(),0);else assert.equal(await panel.getByRole('button',{name:'Solicitar nova tentativa'}).count(),0);
 const dialog=page.getByRole('dialog');const dimensions=await dialog.evaluate(el=>({w:el.clientWidth,scroll:el.scrollWidth,rect:el.getBoundingClientRect().toJSON()}));assert.ok(dimensions.scroll<=dimensions.w+1);assert.ok(dimensions.rect.right<=w+1&&dimensions.rect.bottom<=h+1);
 await panel.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(tmp,role+'-'+w+'.png')});await panel.getByRole('button',{name:role==='ADMIN'?'Liberar nova tentativa':'Solicitar nova tentativa'}).click();await panel.getByRole('button',{name:'Confirmar',exact:true}).waitFor();assert.equal(writes.length,0);await panel.getByRole('button',{name:'Confirmar',exact:true}).click();await dialog.waitFor({state:'hidden'});assert.deepEqual(writes,[{action:role==='ADMIN'?'approve':'request',essayId:'essay-qa',confirm:true}]);assert.deepEqual(errors,[]);console.log('PASS',role,w);await ctx.close();
}
try{for(const [w,h] of [[1440,900],[390,844]])for(const role of ['SALES','ADMIN'])await run(w,h,role);console.log('QA screenshots',tmp);}finally{await browser.close();}
