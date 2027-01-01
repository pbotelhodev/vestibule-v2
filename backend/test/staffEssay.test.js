const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/StaffEssayService"),essays=require("../src/services/EssayService"),{normalizedFeedback}=require("../src/services/EssayFeedbackRubric");
const admin={active:true,role:"ADMIN",studentId:"staff-admin"},content={active:true,role:"CONTENT",studentId:"staff-content"};
const feedback=score=>({summary:"Avaliação sintética",competencies:Array.from({length:5},()=>({score,comment:"Evidência sintética"}))});
function fake(){
 const original=normalizedFeedback(feedback(160));
 const timestamp=new Date(),scope={studentId:"private-student",institutionId:"private-institution"},rows=[{id:"synthetic",...scope,clientKey:essays.dailyKey(scope,essays.dayKey()),themeTitle:"Tema sintético",themeId:"test",body:"Texto fictício",status:"REVIEWED",score:original.score,feedback:original.feedback,reviewSource:"AI",submittedAt:timestamp,reviewedAt:timestamp,updatedAt:timestamp,archivedAt:null},
 {id:"draft",studentId:"private-student",institutionId:null,themeTitle:"Rascunho privado",status:"DRAFT",body:"Rascunho",archivedAt:null,updatedAt:timestamp}];
 const audits=[];
 const same=(a,b)=>a instanceof Date&&b instanceof Date?a.getTime()===b.getTime():a===b;
 const matches=(row,where)=>Object.entries(where).every(([k,v])=>k==="OR"?v.some(x=>matches(row,x)):v&&typeof v==="object"&&"in" in v?v.in.includes(row[k]):v&&typeof v==="object"&&"not" in v?!same(row[k],v.not):v&&typeof v==="object"&&"contains" in v?String(row[k]||"").toLowerCase().includes(v.contains.toLowerCase()):same(row[k],v));
 const project=(r,select)=>r&&Object.fromEntries(Object.keys(select||r).filter(k=>!select||select[k]).map(k=>[k,r[k]]));
 const tx={student:{findUnique:async()=>({name:"Pessoa fictícia",status:"ACTIVE",deletedAt:null,role:"STUDENT"})},essaySubmission:{
  findMany:async({where,select,skip=0,take=Infinity})=>rows.filter(r=>matches(r,where)).slice(skip,skip+take).map(r=>project(r,select)),
  count:async({where})=>rows.filter(r=>matches(r,where)).length,
  findFirst:async({where,select})=>project(rows.find(r=>matches(r,where)),select),
  findUnique:async({where,select})=>project(rows.find(r=>where.studentId_clientKey?r.studentId===where.studentId_clientKey.studentId&&r.clientKey===where.studentId_clientKey.clientKey:matches(r,where)),select),
  create:async({data})=>{if(rows.some(r=>r.studentId===data.studentId&&r.clientKey===data.clientKey))throw Object.assign(new Error("duplicate"),{code:"P2002"});const row={id:"retry-"+rows.length,archivedAt:null,createdAt:new Date(),updatedAt:new Date(),...data};rows.push(row);return row;},
  updateMany:async({where,data})=>{const r=rows.find(r=>matches(r,where));if(!r)return {count:0};Object.assign(r,data,{updatedAt:new Date()});return {count:1};}
 },staffAudit:{create:async({data})=>{audits.push(data);return data;}}};
 return {...tx,rows,audits,$transaction:async fn=>typeof fn==="function"?fn(tx):Promise.all(fn)};
}
test("staff essays are restricted to active admin, lists exclude drafts and omit identity/body",async()=>{
 const db=fake();
 for(const actor of [content,{...admin,active:false},{...admin,removedAt:new Date()},null])await assert.rejects(()=>svc.list(db,actor,{}),{statusCode:403});
 const result=await svc.list(db,admin,{scope:"SCHOOL",search:"Tema",source:"AI"});
 assert.equal(result.total,1);assert.equal(result.items[0].scope,"SCHOOL");assert.equal(result.items[0].studentId,undefined);assert.equal(result.items[0].institutionId,undefined);assert.equal(result.items[0].body,undefined);
 await assert.rejects(()=>svc.read(db,admin,"draft"),{statusCode:404});
 const detail=await svc.read(db,admin,"synthetic");assert.equal(detail.item.body,"Texto fictício");assert.equal(detail.item.studentId,undefined);assert.equal(db.audits[0].action,"ESSAY_VIEW");
});
test("retry is explicit, same-day, preserves prior text/score, authorizes one draft and audits",async()=>{
 const db=fake();
 await assert.rejects(()=>svc.permitRetry(db,content,"synthetic",{confirm:true,reason:"SUPPORT_REQUEST"}),{statusCode:403});
 await assert.rejects(()=>svc.permitRetry(db,admin,"synthetic",{confirm:false,reason:"SUPPORT_REQUEST"}),{statusCode:400});
 const result=await svc.permitRetry(db,admin,"synthetic",{confirm:true,reason:"SUPPORT_REQUEST"});
 assert.equal(result.attempt,2);assert.equal(db.rows[0].score,800);assert.equal(db.rows[0].body,"Texto fictício");
 const next=db.rows.at(-1);assert.equal(next.id,result.newEssayId);assert.equal(next.status,"DRAFT");assert.equal(next.themeId,db.rows[0].themeId);assert.equal(next.institutionId,db.rows[0].institutionId);assert.equal(next.body,"");
 await assert.rejects(()=>svc.permitRetry(db,admin,"synthetic",{confirm:true,reason:"SUPPORT_REQUEST"}),{statusCode:409});
 assert.equal(db.audits[0].action,"ESSAY_RETRY_ALLOWED");assert.equal(db.audits[0].details.newEssayId,next.id);assert.doesNotMatch(JSON.stringify(db.audits),/Texto fictício/);
 for(let attempt=3;attempt<=5;attempt++){
  const current=db.rows.at(-1);current.status="PENDING";current.submittedAt=new Date();
  assert.equal((await svc.permitRetry(db,admin,current.id,{confirm:true,reason:"OTHER"})).attempt,attempt);
 }
 const last=db.rows.at(-1);last.status="PENDING";last.submittedAt=new Date();await assert.rejects(()=>svc.permitRetry(db,admin,last.id,{confirm:true,reason:"OTHER"}),{statusCode:409});
 const other=fake();other.rows[0].submittedAt=new Date(Date.now()-86400000);await assert.rejects(()=>svc.permitRetry(other,admin,"synthetic",{confirm:true,reason:"OTHER"}),{statusCode:409});
});
test("archive requires confirmation and reason, keeps content and original review, restores with administrator audit",async()=>{
 const db=fake();
 await assert.rejects(()=>svc.archive(db,admin,"synthetic",{confirm:false,reason:"SUPPORT_REQUEST"}),{statusCode:400});
 await assert.rejects(()=>svc.archive(db,content,"synthetic",{confirm:true,reason:"SUPPORT_REQUEST"}),{statusCode:403});
 await svc.archive(db,admin,"synthetic",{confirm:true,reason:"SUPPORT_REQUEST"});assert.ok(db.rows[0].archivedAt);assert.equal(db.rows[0].score,800);assert.equal(db.rows[0].body,"Texto fictício");
 assert.equal((await svc.list(db,admin,{})).total,0);assert.equal((await svc.list(db,admin,{archived:"true"})).total,1);
 assert.equal(db.rows.length,2,"archive does not create a retry");
 await svc.restore(db,admin,"synthetic",{confirm:true});assert.equal(db.rows[0].archivedAt,null);assert.equal(db.audits[1].action,"ESSAY_RESTORE");
});
test("staff HTTP entrypoint enforces role and serves private detail only to admin",async t=>{
 const express=require("express"),{createStaffEssayRouter}=require("../src/routes/StaffEssayRoute"),db=fake(),app=express();
 app.use(express.json());app.use((req,res,next)=>{req.staff=req.headers["x-test-role"]==="admin"?admin:content;next();});app.use("/api/staff",createStaffEssayRouter(db));
 const server=app.listen(0,"127.0.0.1");try{await new Promise(r=>server.once("listening",r));const url="http://127.0.0.1:"+server.address().port+"/api/staff/essays";let response;
 try{response=await fetch(url);}catch(e){if(e.cause?.code==="EACCES"){t.skip("Loopback blocked by sandbox");return;}throw e;}
 assert.equal(response.status,403);
 const headers={"x-test-role":"admin","Content-Type":"application/json"};response=await fetch(url,{headers});assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");
 response=await fetch(url+"/synthetic",{headers});assert.equal(response.status,200);assert.equal((await response.json()).item.body,"Texto fictício");
 response=await fetch(url+"/synthetic/archive",{method:"POST",headers,body:JSON.stringify({confirm:true,reason:"SUPPORT_REQUEST"})});assert.equal(response.status,200);assert.ok(db.rows[0].archivedAt);assert.equal(db.rows.length,2);
 response=await fetch(url+"/synthetic/retry",{method:"POST",headers,body:JSON.stringify({confirm:true,reason:"SUPPORT_REQUEST"})});assert.equal(response.status,200);assert.equal((await response.json()).attempt,2);
 response=await fetch(url+"/synthetic/retry",{method:"POST",headers,body:JSON.stringify({confirm:true,reason:"SUPPORT_REQUEST"})});assert.equal(response.status,409);assert.equal(db.rows.length,3);
 }finally{await new Promise(r=>server.close(r));}
});
