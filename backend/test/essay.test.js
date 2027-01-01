// The fixture deliberately exercises both legacy and enforced-auto modes, independent of live .env.
process.env.ESSAY_AI_REQUIRE_AUTO="false";
const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/EssayService");
const profile={id:"p",role:"STUDENT",status:"ACTIVE",accountScope:"PERSONAL",planActive:"PREMIUM",planExpiresAt:new Date("2200-01-01")};
function fake(student=profile){
 const rows=[];const matches=(row,where)=>Object.entries(where).every(([k,v])=>k==="OR"?v.some(z=>matches(row,z)):v&&typeof v==="object"&&"lte" in v?row[k]!=null&&row[k]<=v.lte:v&&typeof v==="object"&&"lt" in v?row[k]<v.lt:v&&typeof v==="object"&&"not" in v?(row[k]??null)!==v.not:(row[k]??null)===v);
 const tx={
 student:{findUnique:async()=>student},
 essaySubmission:{
 findUnique:async({where})=>rows.find(row=>row.id===where.id||(where.studentId_clientKey?.clientKey===row.clientKey&&where.studentId_clientKey?.studentId===row.studentId))||null,
 findFirst:async({where})=>rows.find(row=>matches(row,where))||null,
 findMany:async({where,skip=0,take=Infinity})=>rows.filter(row=>matches(row,where)).reverse().slice(skip,skip+take),
 count:async({where})=>rows.filter(row=>matches(row,where)).length,
 create:async({data})=>{const row={id:"row"+(rows.length||""),archivedAt:null,aiConsentAt:null,aiConsentProvider:null,aiNextAttemptAt:null,aiAttemptCount:0,createdAt:new Date(),updatedAt:new Date(),...data};rows.push(row);return row;},
 updateMany:async({where,data})=>{const row=rows.find(row=>matches(row,where));if(!row)return {count:0};Object.assign(row,data);return {count:1};},
 }};
 return {...tx,rows,$transaction:async fn=>typeof fn==="function"?fn(tx):Promise.all(fn)};
}
async function todayInput(db){
 const {daily}=await svc.list(db,profile,null,false,{});
 return {clientKey:daily.clientKey,themeId:daily.theme.id,body:"Texto original de teste.",submit:false};
}
test("personal scope requires premium and rejects institutional account or tenant",async()=>{
 assert.deepEqual(await svc.studentScope(fake(),profile,null,false),{studentId:"p",institutionId:null});
 for(const plan of ["FREE","PRO"])await assert.rejects(()=>svc.studentScope(fake({...profile,planActive:plan}),profile,null,false),{status:403});
 await assert.rejects(()=>svc.studentScope(fake({...profile,accountScope:"SCHOOL:a"}),profile,null,false),{status:403});
 await assert.rejects(()=>svc.studentScope(fake(),profile,"school",false),{status:403});
});
test("draft saved, submission immutable and retry idempotent without fabricated score",async()=>{
 const db=fake();const input=await todayInput(db);let r=await svc.save(db,profile,null,false,input);assert.equal(r.item.status,"DRAFT");
 r=await svc.save(db,profile,null,false,{...input,submit:true});assert.equal(r.item.status,"PENDING");
 assert.equal(r.item.score,undefined);
 assert.equal((await svc.save(db,profile,null,false,{...input,submit:true})).item.id,"row");
 await assert.rejects(()=>svc.save(db,profile,null,false,{...input,body:"Other",submit:true}),{status:409});
});
test("rubric accepts five competencies and sums only validated scores",()=>{
 const input={summary:"Parecer",competencies:[0,40,80,160,200].map(score=>({score,comment:"comentario"}))};
 assert.equal(svc.normalizedFeedback(input).score,480);
 assert.throws(()=>svc.normalizedFeedback({...input,competencies:[{score:900,comment:"bad"}]}),{status:400});
 assert.throws(()=>svc.normalizedFeedback({...input,competencies:input.competencies.map(x=>({...x,score:1}))}),{status:400});
});
test("AI disabled or consent absent refuses to call provider",async()=>{
 let called=0;const db=fake();const input=await todayInput(db);await svc.save(db,profile,null,false,{...input,submit:true});
 await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row",{},()=>called++),{status:400});
 const old=process.env.ESSAY_AI_ENABLED;process.env.ESSAY_AI_ENABLED="false";
 try{await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row",{consent:true},()=>called++),{status:503});}finally{if(old==null)delete process.env.ESSAY_AI_ENABLED;else process.env.ESSAY_AI_ENABLED=old;}
 assert.equal(called,0);
});

test("school scope requires approved membership, active essay module and correct tenant",async()=>{
 const school={id:"school-a",name:"School",role:"INSTITUTION",institutionCode:"school-a",status:"ACTIVE",deletedAt:null};
 const student={...profile,studentType:"INSTITUTIONAL",institutionCode:"school-a",accountScope:"SCHOOL:school-a"};
 const db={student:{findUnique:async()=>student,findMany:async()=>[school]},institutionMembershipRequest:{findFirst:async()=>({id:"approved"})},institutionProfile:{findUnique:async()=>({planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:["redacao"]})}};
 assert.deepEqual(await svc.studentScope(db,student,"school-a",true),{studentId:"p",institutionId:"school-a"});
 let called=0;
 await assert.rejects(()=>svc.correctAI(db,student,"school-a",true,"row",{consent:true},()=>called++),{status:403});
 assert.equal(called,0);
 db.institutionProfile.findUnique=async()=>({planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:["redacao_ia"]});
 assert.deepEqual(await svc.studentScope(db,student,"school-a",true,true),{studentId:"p",institutionId:"school-a"});
 await assert.rejects(()=>svc.studentScope(db,student,"school-b",true),{status:403});
 db.institutionProfile.findUnique=async()=>({planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:[]});
 await assert.rejects(()=>svc.studentScope(db,student,"school-a",true),{status:403});
});


test("245 distinct original themes and Brazil midnight conversion",()=>{
 assert.equal(svc.themes.length,245);
 assert.equal(new Set(svc.themes.map(t=>t.id)).size,245);
 assert.equal(new Set(svc.themes.map(t=>t.title)).size,245);
 assert.equal(svc.dayKey(new Date("2027-01-02T02:59:59Z")),"2027-01-01");
 assert.equal(svc.dayKey(new Date("2027-01-02T03:00:00Z")),"2027-01-02");
});
test("daily assignment persists, cannot reroll or submit a second essay",async()=>{
 const db=fake(),a=await svc.list(db,profile,null,false,{}),b=await svc.list(db,profile,null,false,{});
 assert.deepEqual(a.daily,b.daily);assert.equal(db.rows.length,1);assert.equal(a.themes.length,1);assert.equal(a.themeCount,245);assert.equal(a.total,0);
 const input=await todayInput(db);
 await assert.rejects(()=>svc.save(db,profile,null,false,{...input,clientKey:"arbitrary",submit:true}),{status:409});
 const other=svc.themes.find(t=>t.id!==input.themeId);
 await assert.rejects(()=>svc.save(db,profile,null,false,{...input,themeId:other.id}),{status:409});
 await svc.save(db,profile,null,false,input);
 const read=await svc.read(db,profile,null,false,a.daily.itemId);
 assert.equal(read.item.body,input.body);assert.equal(read.isToday,true);
 await svc.save(db,profile,null,false,{...input,submit:true});
 assert.equal((await svc.list(db,profile,null,false,{})).daily.status,"PENDING");
 assert.equal(db.rows.length,1);
});
test("draw never repeats until all themes are used, then starts a new cycle",()=>{
 const scope={studentId:"abc",institutionId:null},history=[];
 for(let n=0;n<svc.themes.length*2;n++){
  const theme=svc.selectTheme(scope,"2027-"+n,history);
  if(n>=svc.themes.length)assert.ok(!history.slice(0,n-svc.themes.length).some(x=>x.themeId===theme.id));
  else assert.ok(!history.some(x=>x.themeId===theme.id));
  if(n===svc.themes.length)assert.notEqual(theme.id,history[0].themeId);
  history.unshift({themeId:theme.id});
 }
});
test("legacy submission today occupies the daily slot",async()=>{
 const db=fake();
 await db.essaySubmission.create({data:{studentId:"p",institutionId:null,themeId:svc.themes[0].id,themeTitle:svc.themes[0].title,status:"PENDING",clientKey:"legacy",body:"Teste",submittedAt:new Date()}});
 const list=await svc.list(db,profile,null,false,{});
 assert.equal(list.daily.clientKey,"legacy");assert.equal(db.rows.length,1);
 await assert.rejects(()=>svc.save(db,profile,null,false,{clientKey:"legacy",themeId:list.daily.theme.id,body:"Outro"}),{status:409});
});
test("local AI rejects non-loopback, credentials, cloud models, and validates synthetic provider response",async()=>{
 const env={...process.env},original=global.fetch;
 try{
  process.env.ESSAY_AI_ENABLED="true";process.env.ESSAY_AI_PROVIDER="local";process.env.ESSAY_AI_LOCAL_VALIDATED="true";process.env.ESSAY_AI_LOCAL_MODEL="local-model";
  for(const url of ["https://example.com/v1","http://192.168.1.3/v1","http://user:pass@127.0.0.1:1234/v1","http://127.0.0.1:1234/wrong"]){process.env.ESSAY_AI_LOCAL_URL=url;assert.equal(svc.aiReady(),false);}
  process.env.ESSAY_AI_LOCAL_URL="http://127.0.0.1:1234/v1";assert.equal(svc.aiReady(),true);
  process.env.ESSAY_AI_LOCAL_MODEL="model:cloud";assert.equal(svc.aiReady(),false);process.env.ESSAY_AI_LOCAL_MODEL="local-model";
  let called=0;
  global.fetch=async(url,options)=>{called++;assert.match(url,/^http:\/\/127\.0\.0\.1:1234\/v1\//);assert.equal(options.redirect,"error");
   if(url.endsWith("/models"))return {ok:true,json:async()=>({data:[{id:"local-model"}]})};
   assert.equal(JSON.parse(options.body).model,"local-model");
   return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({summary:"Teste sintético",competencies:[0,40,80,120,160].map(score=>({score,comment:"Teste"}))})}}]})};
  };
  assert.equal(await svc.localAvailable(),true);
  const db=fake(),input=await todayInput(db);
  const submitted=await svc.save(db,profile,null,false,{...input,submit:true});
  const result=await svc.correctAI(db,profile,null,false,submitted.item.id,{consent:true});
  assert.equal(result.item.status,"REVIEWED");assert.equal(result.item.score,400);assert.ok(called>=3);
 }finally{global.fetch=original;for(const k of ["ESSAY_AI_ENABLED","ESSAY_AI_PROVIDER","ESSAY_AI_LOCAL_VALIDATED","ESSAY_AI_LOCAL_MODEL","ESSAY_AI_LOCAL_URL"]){if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k];}}
});


test("student HTTP entrypoint uses authenticated identity, persists today's draw and denies second theme",async t=>{
 const db=fake(),express=require("express");
 const prismaPath=require.resolve("../src/db/prisma"),userPath=require.resolve("../src/services/UserService"),routePath=require.resolve("../src/routes/EssayRoute"),identityPath=require.resolve("../src/middlewares/attemptIdentity");
 const old=new Map([prismaPath,userPath,routePath,identityPath].map(p=>[p,require.cache[p]]));
 const Module=require("node:module");
 function replace(path,exports){const entry=new Module(path);entry.filename=path;entry.loaded=true;entry.exports=exports;require.cache[path]=entry;}
 replace(prismaPath,db);replace(userPath,{getSession:async token=>token?{id:"synthetic-session",student:profile}:null});
 delete require.cache[routePath];delete require.cache[identityPath];
 const app=express();app.use(express.json());app.use("/api/student/essays",require(routePath).student);
 const server=app.listen(0,"127.0.0.1");
 try{
  await new Promise(resolve=>server.once("listening",resolve));const endpoint="http://127.0.0.1:"+server.address().port+"/api/student/essays";
  const headers={Authorization:"Bearer a.b.c","Content-Type":"application/json"};
  let unauthenticated;try{unauthenticated=await fetch(endpoint);}catch(e){if(e.cause?.code==="EACCES"){t.skip("Loopback denied by sandbox; run with local network permission.");return;}throw e;}
  assert.equal(unauthenticated.status,401);
  const response=await fetch(endpoint,{headers});assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");
  const {daily}=await response.json();assert.equal(daily.status,"DRAFT");
  const input={clientKey:daily.clientKey,themeId:daily.theme.id,body:"Redação sintética para teste HTTP."};
  const post=(body)=>fetch(endpoint,{method:"POST",headers,body:JSON.stringify(body)});
  assert.equal((await post(input)).status,200);
  assert.equal((await post({...input,submit:true})).status,200);
  assert.equal((await post({...input,body:"Segundo texto",submit:true})).status,409);
  assert.equal((await post({...input,clientKey:"fake-new-key",submit:true})).status,409);
  const item=await (await fetch(endpoint+"/"+daily.itemId,{headers})).json();
  assert.equal(item.item.body,input.body);assert.equal(item.item.status,"PENDING");
 }finally{await new Promise(resolve=>server.close(resolve));for(const [p,entry] of old){if(entry)require.cache[p]=entry;else delete require.cache[p];}}
});


test("busy or failed AI never generates a phantom grade and keeps both essays pending",async()=>{
 const keys=["ESSAY_AI_ENABLED","ESSAY_AI_PROVIDER","ESSAY_AI_LOCAL_VALIDATED","ESSAY_AI_LOCAL_MODEL","ESSAY_AI_LOCAL_URL"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
  Object.assign(process.env,{ESSAY_AI_ENABLED:"true",ESSAY_AI_PROVIDER:"local",ESSAY_AI_LOCAL_VALIDATED:"true",ESSAY_AI_LOCAL_MODEL:"synthetic-model",ESSAY_AI_LOCAL_URL:"http://127.0.0.1:1234/v1"});
  const a=fake(),b=fake(),pa=await todayInput(a),pb=await todayInput(b);
  await svc.save(a,profile,null,false,{...pa,submit:true});await svc.save(b,profile,null,false,{...pb,submit:true});
  let start,finish;const begun=new Promise(r=>start=r),wait=new Promise(r=>finish=r);
  const first=svc.correctAI(a,profile,null,false,"row",{consent:true},async()=>{start();await wait;throw Error("synthetic failure");});
  await begun;
  await assert.rejects(()=>svc.correctAI(b,profile,null,false,"row",{consent:true},async()=>{throw Error("should not run");}),{status:503});
  finish();await assert.rejects(()=>first,{status:503});
  assert.equal(a.rows[0].status,"PENDING");assert.equal(b.rows[0].status,"PENDING");assert.equal(a.rows[0].score,undefined);assert.equal(b.rows[0].score,undefined);
 }finally{for(const k of keys){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
});


test("Cloudflare primary uses dedicated fixed URL, explicit consent, validated feedback and persistent UTC quota",async()=>{
 const cf=require("../src/services/EssayCloudflareProvider"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"essay-cf-qa-"));
 const env={ESSAY_AI_ENABLED:"true",ESSAY_AI_PROVIDER:"cloudflare",ESSAY_AI_CF_ACCOUNT_ID:"a".repeat(32),ESSAY_AI_CF_API_TOKEN:"fake-token",ESSAY_AI_CF_API_TOKEN_FILE:"",ESSAY_AI_CF_VALIDATED:"true",ESSAY_AI_CF_PRACTICE_ENABLED:"false",ESSAY_AI_CF_FREE_PLAN_CONFIRMED:"true",ESSAY_AI_CF_QUOTA_DIR:dir,ESSAY_AI_CF_DAILY_NEURONS:"8000",ESSAY_AI_FALLBACK_LOCAL:"false"};
 const old=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]])),original=global.fetch;
 let calls=0,mode="ok";
 try{
  Object.assign(process.env,env);assert.equal(svc.aiReady(),true);
  assert.equal(svc.providerDisclosure().aiProvider,"cloudflare");
  process.env.ESSAY_AI_CF_FREE_PLAN_CONFIRMED="false";assert.equal(cf.config(),null);process.env.ESSAY_AI_CF_FREE_PLAN_CONFIRMED="true";
  process.env.ESSAY_AI_CF_VALIDATED="false";assert.equal(cf.config(),null);process.env.ESSAY_AI_CF_VALIDATED="true";
  process.env.ESSAY_AI_CF_ACCOUNT_ID="bad/path";assert.equal(cf.config(),null);process.env.ESSAY_AI_CF_ACCOUNT_ID=env.ESSAY_AI_CF_ACCOUNT_ID;
  global.fetch=async(url,options)=>{
   calls++;assert.equal(url,"https://api.cloudflare.com/client/v4/accounts/"+"a".repeat(32)+"/ai/v1/chat/completions");
   assert.equal(options.redirect,"error");assert.equal(options.headers.Authorization,"Bearer fake-token");assert.ok(options.signal);
   const request=JSON.parse(options.body);
   assert.equal(request.model,"@cf/openai/gpt-oss-20b");assert.equal(request.stream,false);assert.equal(request.max_tokens,2500);
   assert.deepEqual(Object.keys(JSON.parse(request.messages[1].content)).sort(),["essay","theme"]);
   if(mode==="429")return {ok:false,status:429};
   if(mode==="timeout")throw new DOMException("Synthetic timeout","TimeoutError");
   if(mode==="invalid")return {ok:true,json:async()=>({choices:[{message:{content:"not json"}}]})};
   if(mode==="bad-score")return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({summary:"Teste",competencies:[1,2,3,4,5].map(score=>({score,comment:"Teste"}))})}}]})};
   return {ok:true,json:async()=>({choices:[{finish_reason:"stop",message:{content:JSON.stringify({summary:"Teste sintético",competencies:[40,80,120,160,200].map(score=>({score,comment:"Teste"}))})}}]})};
  };
  const db=fake(),input=await todayInput(db),sent=await svc.save(db,profile,null,false,{...input,submit:true});
  assert.equal(calls,0);
  await assert.rejects(()=>svc.correctAI(db,profile,null,false,sent.item.id,{consent:true}),{status:400});assert.equal(calls,0);
  for(const m of ["429","timeout","invalid","bad-score"]){
   mode=m;await assert.rejects(()=>svc.correctAI(db,profile,null,false,sent.item.id,{consent:true,cloudConsent:true,adultConfirmed:true}),{status:503});
   assert.equal(db.rows[0].status,"PENDING");assert.equal(db.rows[0].score,undefined);
  }
  mode="ok";
  const reviewed=await svc.correctAI(db,profile,null,false,sent.item.id,{consent:true,cloudConsent:true,adultConfirmed:true});
  assert.equal(reviewed.item.score,600);assert.equal(reviewed.item.status,"REVIEWED");assert.equal(calls,5);
  const file=path.join(dir,cf.quotaDate()+".neurons"),ledger=fs.readFileSync(file,"utf8");
  assert.equal(ledger.trim().split("\n").length,5);assert.match(ledger,/^\d+\n(?:\d+\n)*$/);
  assert.equal(cf.quotaDate(new Date("2027-01-02T00:00:00Z")),"2027-01-02");
  process.env.ESSAY_AI_CF_DAILY_NEURONS="1";const d=fake(),i=await todayInput(d),pending=await svc.save(d,profile,null,false,{...i,submit:true});
  await assert.rejects(()=>svc.correctAI(d,profile,null,false,pending.item.id,{consent:true,cloudConsent:true,adultConfirmed:true}),{status:503});assert.equal(calls,5);assert.equal(d.rows[0].status,"PENDING");
 }finally{global.fetch=original;for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
 // Delete only files this test created, then its empty temp directory.
 for(const filename of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,filename));fs.rmdirSync(dir);}
});
test("Cloudflare fallback is opt-in, validated and only handles retryable failures",async()=>{
 const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"essay-cf-fallback-"));
 const env={ESSAY_AI_ENABLED:"true",ESSAY_AI_PROVIDER:"cloudflare",ESSAY_AI_CF_ACCOUNT_ID:"b".repeat(32),ESSAY_AI_CF_API_TOKEN:"fake-token",ESSAY_AI_CF_API_TOKEN_FILE:"",ESSAY_AI_CF_VALIDATED:"true",ESSAY_AI_CF_PRACTICE_ENABLED:"false",ESSAY_AI_CF_FREE_PLAN_CONFIRMED:"true",ESSAY_AI_CF_QUOTA_DIR:dir,ESSAY_AI_CF_DAILY_NEURONS:"8000",ESSAY_AI_FALLBACK_LOCAL:"true",ESSAY_AI_LOCAL_VALIDATED:"false",ESSAY_AI_LOCAL_MODEL:"synthetic-local",ESSAY_AI_LOCAL_URL:"http://127.0.0.1:1234/v1"};
 const old=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]])),original=global.fetch;
 let cloudCalls=0,localCalls=0,invalid=false;
 try{
  Object.assign(process.env,env);assert.equal(svc.localAI(),null);
  global.fetch=async(url)=>{
   if(url.startsWith("https://api.cloudflare.com/")){cloudCalls++;return invalid?{ok:true,json:async()=>({choices:[]})}:{ok:false,status:429};}
   assert.match(url,/^http:\/\/127\.0\.0\.1:1234\/v1\//);localCalls++;
   if(url.endsWith("/models"))return {ok:true,json:async()=>({data:[{id:"synthetic-local"}]})};
   return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({summary:"Teste",competencies:[40,80,120,160,200].map(score=>({score,comment:"Teste"}))})}}]})};
  };
  const item={themeTitle:"Tema sintético",body:"Texto sintético"};
  await assert.rejects(()=>svc.provider(item));assert.equal(localCalls,0);
  process.env.ESSAY_AI_LOCAL_VALIDATED="true";assert.equal((await svc.provider(item)).score,600);assert.equal(localCalls,2);
  invalid=true;await assert.rejects(()=>svc.provider(item));assert.equal(localCalls,2);assert.equal(cloudCalls,3);
 }finally{global.fetch=original;for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}for(const filename of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,filename));fs.rmdirSync(dir);}
});


test("dedicated token file requires absolute private non-repo/non-OneDrive path and rejects ambiguous credentials",()=>{
 const cf=require("../src/services/EssayCloudflareProvider"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"essay-cf-token-qa-")),file=path.join(dir,"synthetic-token");
 const keys=["ESSAY_AI_CF_API_TOKEN","ESSAY_AI_CF_API_TOKEN_FILE","ESSAY_AI_CF_FREE_PLAN_CONFIRMED","ESSAY_AI_CF_ACCOUNT_ID","ESSAY_AI_CF_QUOTA_DIR","ESSAY_AI_ENABLED","ESSAY_AI_CF_VALIDATED","ESSAY_AI_CF_PRACTICE_ENABLED","ESSAY_AI_CF_DAILY_NEURONS"],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
  fs.writeFileSync(file,"fake-test-token\n",{mode:0o600});
  delete process.env.ESSAY_AI_CF_API_TOKEN;
  Object.assign(process.env,{ESSAY_AI_CF_API_TOKEN_FILE:file,ESSAY_AI_CF_FREE_PLAN_CONFIRMED:"true",ESSAY_AI_CF_ACCOUNT_ID:"a".repeat(32),ESSAY_AI_CF_QUOTA_DIR:dir,ESSAY_AI_ENABLED:"false",ESSAY_AI_CF_VALIDATED:"false",ESSAY_AI_CF_PRACTICE_ENABLED:"false",ESSAY_AI_CF_DAILY_NEURONS:"8000"});
  assert.equal(cf.readToken(),"fake-test-token");assert.equal(cf.config(),null);assert.ok(cf.config({validationProbe:true}));
  process.env.ESSAY_AI_CF_API_TOKEN="other-token";assert.equal(cf.readToken(),null);assert.equal(cf.config({validationProbe:true}),null);delete process.env.ESSAY_AI_CF_API_TOKEN;
  process.env.ESSAY_AI_CF_API_TOKEN_FILE="relative-token";assert.equal(cf.readToken(),null);
  process.env.ESSAY_AI_CF_API_TOKEN_FILE=path.resolve(__dirname,"../.env");assert.equal(cf.readToken(),null);
  process.env.ESSAY_AI_CF_API_TOKEN_FILE=path.join(dir,"OneDrive - Example","token");assert.equal(cf.readToken(),null);
  process.env.ESSAY_AI_CF_API_TOKEN_FILE=file;fs.writeFileSync(file,"unsafe\nvalue");assert.equal(cf.readToken(),null);
  fs.writeFileSync(file,"fake-test-token");process.env.ESSAY_AI_CF_FREE_PLAN_CONFIRMED="false";assert.equal(cf.config({validationProbe:true}),null);
  delete process.env.ESSAY_AI_CF_API_TOKEN_FILE;process.env.ESSAY_AI_CF_API_TOKEN="inline-token";assert.equal(cf.readToken(),"inline-token");assert.equal(cf.readToken(true),null);
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}fs.unlinkSync(file);fs.rmdirSync(dir);}
});
test("synthetic smoke uses same rubric, at most three fixed cases, reports no token or texts; stops on failure",async()=>{
 const {runSmoke}=require("../scripts/essayCloudflareSmoke.cjs");
 let count=0;
 const result=await runSmoke({token:"fake-secret"},async(c,messages,format)=>{
  assert.equal(c.token,"fake-secret");assert.equal(format.type,"json_schema");assert.equal(messages.length,2);
  const content=JSON.parse(messages[1].content);assert.deepEqual(Object.keys(content).sort(),["essay","theme"]);
  const score=200-count++*80;
  return {summary:"synthetic comment not in report",competencies:Array.from({length:5},()=>({score,comment:"sensitive-test-comment"}))};
 });
 assert.equal(count,3);assert.equal(result.technicalPass,true);assert.equal(result.basicOrderPass,true);assert.equal(result.productionValidated,false);
 const serialized=JSON.stringify(result);assert.doesNotMatch(serialized,/fake-secret|sensitive-test-comment|synthetic comment|nascentes/);
 count=0;const failure=await runSmoke({},async()=>{count++;throw Object.assign(new Error("unexpected secret"),{code:"http_429"});});
 assert.equal(count,1);assert.equal(failure.technicalPass,false);assert.equal(failure.cases[0].errorCode,"http_429");assert.doesNotMatch(JSON.stringify(failure),/unexpected secret/);
});


test("archived essay remains today's locked assignment, excluded from student history and content",async()=>{
 const db=fake(),input=await todayInput(db);
 const sent=await svc.save(db,profile,null,false,{...input,submit:true});
 db.rows[0].archivedAt=new Date();
 const result=await svc.list(db,profile,null,false,{});
 assert.equal(result.daily.status,"ARCHIVED");assert.equal(result.daily.itemId,null);assert.equal(result.total,0);assert.equal(db.rows.length,1);
 await assert.rejects(()=>svc.read(db,profile,null,false,sent.item.id),{status:404});
 await assert.rejects(()=>svc.save(db,profile,null,false,input),{status:409});
});
test("explicit same-day retry keeps original immutable and exposes only latest draft",async()=>{
 const db=fake(),input=await todayInput(db),old=await svc.save(db,profile,null,false,{...input,submit:true});
 const scope={studentId:"p",institutionId:null};
 const retry=await db.essaySubmission.create({data:{...scope,clientKey:svc.dailyKey(scope,svc.dayKey(),2),themeId:input.themeId,themeTitle:old.item.themeTitle,status:"DRAFT",body:""}});
 const list=await svc.list(db,profile,null,false,{});
 assert.equal(list.daily.itemId,retry.id);assert.equal(list.daily.theme.id,input.themeId);assert.equal(list.total,1);
 await assert.rejects(()=>svc.save(db,profile,null,false,{...input,body:"Alterado"}),{status:409});
 const current=await svc.save(db,profile,null,false,{...input,clientKey:retry.clientKey,body:"Segunda tentativa",submit:true});
 assert.equal(current.item.status,"PENDING");assert.equal(db.rows[0].body,input.body);
 assert.equal((await svc.read(db,profile,null,false,old.item.id)).isToday,false);
});


test("blank assignments do not populate history; saved draft and submitted record do",async()=>{
 const db=fake(),input=await todayInput(db);
 assert.equal((await svc.list(db,profile,null,false,{})).total,0);
 const saved=await svc.save(db,profile,null,false,input);
 assert.equal(saved.isToday,true);assert.equal((await svc.list(db,profile,null,false,{})).total,1);
 await svc.save(db,profile,null,false,{...input,submit:true});
 assert.equal((await svc.list(db,profile,null,false,{})).total,1);
});
test("ineligible account receives plan rejection before AI configuration or consent is disclosed",async()=>{
 const db=fake({...profile,planActive:"PRO"});
 await assert.rejects(()=>svc.correctAI(db,profile,null,false,"unknown",{}),{status:403});
});

test("isolated AI pilot only permits exact personal student and synthetic attempt, independent from public features",async()=>{
 const cf=require("../src/services/EssayCloudflareProvider"),old={...process.env},config=cf.config,quota=cf.quotaAvailable,invoke=cf.run;
 let calls=0,available=true;
 try{
  Object.assign(process.env,{ESSAY_AI_ENABLED:"false",ESSAY_AI_PILOT_ENABLED:"true",ESSAY_AI_PILOT_VALIDATED:"true",ESSAY_AI_PILOT_STUDENT_IDS:"p",ESSAY_AI_PILOT_ESSAY_IDS:"row"});
  cf.config=({validationProbe}={})=>validationProbe?{cap:8000,token:"synthetic"}:null;
  cf.quotaAvailable=()=>available;
  cf.run=async(c,messages)=>{calls++;assert.equal(c.token,"synthetic");assert.equal(JSON.parse(messages[1].content).essay,"Texto original de teste.");return {summary:"Parecer fictício",competencies:[120,120,120,120,120].map(score=>({score,comment:"Teste"}))};};
  const db=fake(),input=await todayInput(db);await svc.save(db,profile,null,false,{...input,submit:true});
  assert.equal(svc.aiReady(),false);assert.equal((await svc.list(db,profile,null,false,{})).aiAvailable,false);
  assert.equal((await svc.read(db,profile,null,false,"row")).aiPilot,true);
  assert.equal(svc.pilotCloud({id:"other"},null,false,"row"),null);
  assert.equal(svc.pilotCloud(profile,null,false,"row2"),null);
  assert.equal(svc.pilotCloud(profile,"school",false,"row"),null);
  assert.equal(svc.pilotCloud(profile,null,true,"row"),null);
  await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row",{consent:true}),{status:400});
  await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row",{cloudConsent:true,adultConfirmed:true}),{status:400});
  const consent={consent:true,cloudConsent:true,adultConfirmed:true};
  await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row2",consent),{status:503});
  await assert.rejects(()=>svc.correctAI(db,{id:"other"},null,false,"row",consent),{status:503});
  process.env.ESSAY_AI_PILOT_VALIDATED="false";await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row",consent),{status:503});process.env.ESSAY_AI_PILOT_VALIDATED="true";
  available=false;await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row",consent),{status:503});available=true;
  assert.equal(calls,0);assert.equal(db.rows[0].status,"PENDING");
  const reviewed=await svc.correctAI(db,profile,null,false,"row",consent);assert.equal(reviewed.item.status,"REVIEWED");assert.equal(reviewed.item.score,600);assert.equal(calls,1);assert.equal(svc.aiReady(),false);
 }finally{
  cf.config=config;cf.quotaAvailable=quota;cf.run=invoke;
  for(const key of Object.keys(process.env)){if(!(key in old))delete process.env[key];}
  Object.assign(process.env,old);
 }
});

test("automatic queue stores authorization with submission and survives refresh; no automatic grading without consent",async()=>{
 const old={...process.env};
 const keys=["ESSAY_AI_ENABLED","ESSAY_AI_PROVIDER","ESSAY_AI_LOCAL_VALIDATED","ESSAY_AI_LOCAL_MODEL","ESSAY_AI_LOCAL_URL"];
 const fetchOld=global.fetch;
 try{
  Object.assign(process.env,{ESSAY_AI_ENABLED:"true",ESSAY_AI_PROVIDER:"local",ESSAY_AI_LOCAL_VALIDATED:"true",ESSAY_AI_LOCAL_MODEL:"synthetic",ESSAY_AI_LOCAL_URL:"http://127.0.0.1:1234/v1"});
  let calls=0;
  global.fetch=async url=>url.endsWith("/models")?{ok:true,json:async()=>({data:[{id:"synthetic"}]})}:{ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({summary:"Synthetic practice",competencies:Array.from({length:5},()=>({score:120,comment:"Synthetic"}))})}}]})};
  const {tick}=require("../src/services/EssayAutoWorker");
  const no=fake(),n=await todayInput(no);
  await svc.save(no,profile,null,false,{...n,submit:true});
  assert.equal(await tick(no),false);assert.equal(no.rows[0].status,"PENDING");
  const db=fake(),input=await todayInput(db);
  await assert.rejects(()=>svc.save(db,profile,null,false,{...input,submit:true,autoCorrection:true,consent:false,provider:"local"}),{status:400});
  assert.equal(db.rows[0].status,"DRAFT");
  const result=await svc.save(db,profile,null,false,{...input,submit:true,autoCorrection:true,consent:true,provider:"local"});
  assert.ok(result.item.aiNextAttemptAt);assert.equal(result.item.status,"PENDING");assert.equal(result.item.score,undefined);
  assert.ok((await svc.read(db,profile,null,false,result.item.id)).item.aiConsentAt);
  assert.equal(await tick(db),true);assert.equal(db.rows[0].status,"REVIEWED");assert.equal(db.rows[0].score,600);assert.equal(db.rows[0].aiNextAttemptAt,null);
  assert.equal(await tick(db),false);
  const oldPending=await svc.enqueue(no,profile,null,false,no.rows[0].id,{consent:true,provider:"local"});
  assert.ok(oldPending.item.aiNextAttemptAt);
  assert.equal(await tick(no),true);assert.equal(no.rows[0].status,"REVIEWED");
 }finally{global.fetch=fetchOld;for(const k of keys){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
});
test("cloud auto queue rejects missing adult statement and common identifying text",async()=>{
 const fs=require("node:fs"),os=require("node:os"),p=require("node:path"),dir=fs.mkdtempSync(p.join(os.tmpdir(),"essay-auto-cloud-"));
 const env={ESSAY_AI_ENABLED:"true",ESSAY_AI_PROVIDER:"cloudflare",ESSAY_AI_CF_ACCOUNT_ID:"a".repeat(32),ESSAY_AI_CF_API_TOKEN:"synthetic",ESSAY_AI_CF_API_TOKEN_FILE:"",ESSAY_AI_CF_VALIDATED:"true",ESSAY_AI_CF_PRACTICE_ENABLED:"false",ESSAY_AI_CF_FREE_PLAN_CONFIRMED:"true",ESSAY_AI_CF_QUOTA_DIR:dir};
 const old=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
 try{
  Object.assign(process.env,env);
  const db=fake(),input=await todayInput(db),opts={...input,submit:true,autoCorrection:true,consent:true,cloudConsent:true,provider:"cloudflare"};
  await assert.rejects(()=>svc.save(db,profile,null,false,opts),{status:400});assert.equal(db.rows[0].status,"DRAFT");
  await assert.rejects(()=>svc.save(db,profile,null,false,{...opts,adultConfirmed:true,body:"email ficticio@example.invalid"}),{status:400});
  const sent=await svc.save(db,profile,null,false,{...opts,adultConfirmed:true});
  assert.equal(sent.item.aiConsentProvider,"cloudflare");assert.ok(sent.item.aiNextAttemptAt);
 }finally{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}fs.rmdirSync(dir);}
});

test("structured next steps validate short actionable examples without breaking historical feedback",()=>{
 const base={summary:"Um ponto forte e foco.",competencies:Array.from({length:5},()=>({score:120,comment:"Comentário com evidência"}))};
 const steps=[{title:"Revise a concordância",action:"Confira o verbo de cada sujeito plural.",example:"Os estudantes estudam."},{title:"Desenvolva o argumento",action:"Explique uma causa e sua consequência.",example:"A falta de transporte limita o acesso."}];
 assert.deepEqual(svc.normalizedFeedback({...base,nextSteps:steps}).feedback.nextSteps,steps);
 assert.equal(svc.normalizedFeedback(base).feedback.nextSteps,undefined);
 assert.throws(()=>svc.normalizedFeedback({...base,nextSteps:[steps[0]]}),{status:400});
 assert.throws(()=>svc.normalizedFeedback({...base,nextSteps:[steps[0],{...steps[1],example:""}]}),{status:400});
});

test("AI C5 score follows evidence count, and C1 never suggests identical correction",()=>{
 const body="Nem todos os municípios possui espaços. As prefeituras devem criar grupos por meio de parcerias para ampliar a participação.";
 const result={summary:"Parecer",competencies:[160,160,160,160,120].map(score=>({score,comment:"Comentário do modelo"})),interventionEvidence:{agent:"As prefeituras",action:"criar grupos",means:"por meio de parcerias",purpose:"para ampliar a participação",detail:"",respectsRights:true,onTopic:true,tangency:false},languageIssues:[{original:"os municípios possui",correction:"os municípios possuem"}]};
 const validated=svc.normalizedFeedback(result,body);
 assert.equal(validated.feedback.competencies[4].score,160);assert.equal(validated.score,800);assert.match(validated.feedback.competencies[0].comment,/municípios possuem/);
 const invalidGrammar=svc.normalizedFeedback({...result,languageIssues:[{original:"os municípios possui",correction:"os municípios possui"}]},body);assert.doesNotMatch(invalidGrammar.feedback.competencies[0].comment,/possui.*possui/);
 assert.equal(svc.normalizedFeedback({...result,interventionEvidence:{...result.interventionEvidence,detail:"em centros que não existem"}},body).feedback.competencies[4].score,160);
 assert.equal(svc.normalizedFeedback({...result,interventionEvidence:{...result.interventionEvidence,tangency:true}},body).feedback.competencies[4].score,40);
 assert.equal(svc.normalizedFeedback({...result,interventionEvidence:{...result.interventionEvidence,respectsRights:false}},body).feedback.competencies[4].score,0);
});

test("C5 does not count whole proposal as detail and recovers explicit same-paragraph markers",()=>{
 const body="As prefeituras devem incentivar grupos de convivência, por meio de parcerias com associações, a fim de ampliar a participação dos idosos.";
 const result={summary:"Parecer",competencies:[200,160,160,160,200].map(score=>({score,comment:"Modelo"})),interventionEvidence:{agent:"As prefeituras",action:"incentivar grupos de convivência",means:"",purpose:"",detail:body,respectsRights:true,onTopic:true,tangency:false},languageIssues:[]};
 assert.equal(svc.normalizedFeedback(result,body).feedback.competencies[4].score,160);
});

test("individual submission can require correction authorization while preserving the draft",async()=>{
 const key="ESSAY_AI_REQUIRE_AUTO",old=process.env[key];
 try{process.env[key]="true";const db=fake(),input=await todayInput(db);await assert.rejects(()=>svc.save(db,profile,null,false,{...input,submit:true}),{status:400});assert.equal(db.rows[0].status,"DRAFT");}
 finally{if(old===undefined)delete process.env[key];else process.env[key]=old;}
});
test("didactic examples suppress invented statistics outside the text",()=>{
 const result={summary:"Parecer",competencies:Array.from({length:5},()=>({score:200,comment:"Comentário"})),nextSteps:[{title:"Repertório",action:"Confira fontes",example:"Segundo a OMS, 30% dos idosos estão em risco."},{title:"Argumentação",action:"Explique a ligação",example:"A falta de transporte dificulta a convivência."}]};
 const validated=svc.normalizedFeedback(result,"O transporte é necessário.");assert.doesNotMatch(validated.feedback.nextSteps[0].example,/30%|OMS/);assert.match(validated.feedback.nextSteps[0].example,/\[fonte\]/);assert.equal(validated.feedback.nextSteps[1].example,result.nextSteps[1].example);
});

test("AI C1 rejects false plural correction of singular quantifier, keeps real errors",()=>{
 const body="O número de pessoas idosas aumenta a cada ano, porém nem todas consegue viver com dignidade. Quem mora sozinho pode possuir algum problema de saide.";
 const result={summary:"Revise pessoas idosas aumentam.",competencies:[80,120,120,120,160].map(score=>({score,comment:"Modelo"})),languageIssues:[{original:"pessoas idosas aumenta",correction:"pessoas idosas aumentam"},{original:"saide",correction:"saída"},{original:"todas consegue",correction:"todas conseguem"}],nextSteps:[{title:"Concordância",action:"Revise a oração",example:"pessoas idosas aumentam"},{title:"Revisão",action:"Confira o contexto da palavra",example:"Confira o original."}]};
 const validated=svc.normalizedFeedback(result,body);
 assert.match(validated.feedback.competencies[0].comment,/todas conseguem/);
 assert.doesNotMatch(validated.feedback.competencies[0].comment,/idosas aumentam|saída/);
 assert.doesNotMatch(validated.feedback.summary,/idosas aumentam/);
 assert.doesNotMatch(validated.feedback.nextSteps[0].example,/idosas aumentam/);
 // Same phrase can be erroneous when the plural noun actually is the subject.
 const genuine=svc.normalizedFeedback({...result,summary:"Parecer",languageIssues:[{original:"pessoas idosas aumenta",correction:"pessoas idosas aumentam"}]},"As pessoas idosas aumenta a cada ano.");
 assert.match(genuine.feedback.competencies[0].comment,/idosas aumentam/);
});

test("C5 recovers explicit instrumental gerund without double-counting detail or consequence",()=>{
 const body="Portanto, as prefeituras devem organizar encontros semanais nos centros comunitários, oferecendo oficinas e atividades físicas com profissionais preparados. Com essas ações, será possível melhorar a qualidade de vida.";
 const result={summary:"Parecer",competencies:[80,120,120,120,160].map(score=>({score,comment:"Modelo"})),interventionEvidence:{agent:"as prefeituras",action:"organizar encontros semanais",means:"",purpose:"melhorar a qualidade de vida",detail:"com profissionais preparados",respectsRights:true,onTopic:true,tangency:false},languageIssues:[]};
 const validated=svc.normalizedFeedback(result,body);
 assert.equal(validated.feedback.competencies[4].score,200);
 assert.match(validated.feedback.competencies[4].comment,/Meio: [“"]oferecendo oficinas e atividades físicas[”"]/);
 assert.match(validated.feedback.competencies[4].comment,/Detalhamento: [“"]com profissionais preparados[”"]/);
 assert.equal(validated.feedback.competencies[2].score,120);
 assert.equal(validated.feedback.competencies[3].score,120);
 const noMeans="As prefeituras devem organizar encontros semanais, melhorando a qualidade de vida.";
 const missing=svc.normalizedFeedback({...result,interventionEvidence:{...result.interventionEvidence,detail:"",purpose:"melhorando a qualidade de vida"}},noMeans);
 assert.equal(missing.feedback.competencies[4].score,120);
 assert.doesNotMatch(missing.feedback.competencies[4].comment,/Meio: /);
 const duplicate=svc.normalizedFeedback({...result,interventionEvidence:{...result.interventionEvidence,detail:"oferecendo oficinas e atividades físicas"}},body);
 assert.equal(duplicate.feedback.competencies[4].score,160);
 const independent=svc.normalizedFeedback({...result,interventionEvidence:{...result.interventionEvidence,detail:""}}, "As prefeituras devem organizar encontros semanais. A escola, oferecendo oficinas e atividades físicas, pode melhorar a qualidade de vida.");
 assert.equal(independent.feedback.competencies[4].score,120);
});
