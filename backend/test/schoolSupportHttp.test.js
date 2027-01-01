const test=require("node:test"),assert=require("node:assert/strict");
const express=require("express"),Module=require("node:module");

test("school support HTTP route isolates tenant and rejects personal refunds",async t=>{
 let ticket=null;const profile={id:"school-student",role:"STUDENT",status:"ACTIVE",accountScope:"SCHOOL:school-id",institutionCode:"escola-a",studentType:"INSTITUTIONAL",schoolProfilePending:false};
 const db={student:{findMany:async q=>q.where.institutionCode?.equals==="escola-a"?[{id:"school-id",institutionCode:"escola-a",status:"ACTIVE",deletedAt:null}]:[],findFirst:async q=>q.where.id===profile.id?{id:profile.id}:null},institutionMembershipRequest:{findFirst:async q=>q.where.studentId===profile.id&&q.where.institutionId==="school-id"&&q.where.status==="APPROVED"?{id:"membership"}:null},supportTicket:{findMany:async q=>{assert.equal(q.where.subjectId,profile.id);assert.equal(q.where.createdBy,profile.id);assert.equal(q.where.source,"STUDENT");return ticket?[ticket]:[];},count:async()=>ticket?1:0,create:async q=>{ticket={id:"test-ticket",...q.data};return ticket;}},staffAudit:{create:async()=>{}},$transaction:async fn=>fn(db)};
 const prismaPath=require.resolve("../src/db/prisma"),userPath=require.resolve("../src/services/UserService");
 const old=new Map([prismaPath,userPath].map(p=>[p,require.cache[p]]));
 function replace(p,exports){const entry=new Module(p);entry.filename=p;entry.loaded=true;entry.exports=exports;require.cache[p]=entry;}
 replace(prismaPath,db);replace(userPath,{getSession:async token=>token==="school.valid.session"?{id:"session",student:profile}:token==="personal.valid.session"?{id:"other",student:{...profile,accountScope:"PERSONAL",institutionCode:null,studentType:"PERSONAL"}}:null});
 const app=express();app.use(express.json());app.use((req,res,next)=>{req.tenantCode=req.get("x-test-tenant")||null;next();});app.use("/api/student/school/support",require("../src/routes/SchoolStudentSupportRoute"));
 const server=app.listen(0,"127.0.0.1");
 try{
  await new Promise(r=>server.once("listening",r));const endpoint="http://127.0.0.1:"+server.address().port+"/api/student/school/support";
  const headers={Authorization:"Bearer school.valid.session","x-test-tenant":"escola-a","Content-Type":"application/json"};
  let unauth;try{unauth=await fetch(endpoint);}catch(e){if(e.cause?.code==="EACCES"){t.skip("Loopback denied by sandbox.");return;}throw e;}assert.equal(unauth.status,401);
  assert.equal((await fetch(endpoint,{headers:{...headers,"x-test-tenant":"escola-b"}})).status,401);
  assert.equal((await fetch(endpoint,{headers:{...headers,Authorization:"Bearer personal.valid.session"}})).status,401);
  const response=await fetch(endpoint,{headers});assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");assert.equal((await response.json()).eligibleInvoices,undefined);
  const post=(body)=>fetch(endpoint,{method:"POST",headers,body:JSON.stringify(body)});
  assert.equal((await post({title:"Análise de estorno",description:"Dúvida"})).status,400);
  const created=await post({title:"REDACAO",description:"Avaliação escolar fictícia"});assert.equal(created.status,201);assert.equal((await created.json()).item.title,"Redação e revisão");
  assert.equal((await fetch(endpoint+"/refund",{method:"POST",headers,body:"{}"})).status,404);
  assert.equal((await (await fetch(endpoint,{headers})).json()).items.length,1);
 }finally{await new Promise(r=>server.close(r));for(const [p,m] of old){if(m)require.cache[p]=m;else delete require.cache[p];}}
});
