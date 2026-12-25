const {test}=require("node:test");
const assert=require("node:assert/strict");
const bcrypt=require("bcrypt");
const {createHash}=require("node:crypto");
const service=require("../src/services/EmailChangeService");
const hash=v=>createHash("sha256").update(v).digest("hex");
function fixture(){
 const student={id:"student-1",email:"current@example.invalid",accountScope:"PERSONAL",passwordHash:bcrypt.hashSync("TestPassword123",4)};
 let pending=null,deleted=0,audits=[];
 const occupied="occupied@example.invalid";
 const match=(where,row)=>Object.entries(where).every(([key,value])=>key==="expiresAt"?row.expiresAt>value.gt:row[key]===value);
 const db={
  $transaction:async fn=>fn(db),
  student:{findFirst:async({where})=>where.id===student.id?student:where.accountScope==="PERSONAL"&&(where.email?.equals===occupied||where.email?.equals===student.email)?{id:"existing"}:null,
   updateMany:async({where,data})=>{if(where.id!==student.id||where.email!==student.email)return {count:0};Object.assign(student,data);return {count:1};}},
  studentSession:{deleteMany:async()=>{deleted++;return {count:1};}},
  staffAudit:{create:async({data})=>{audits.push(data);return data;}},
  emailChangeRequest:{
   findUnique:async({where})=>pending&&(where.studentId===pending.studentId||where.tokenHash===pending.tokenHash)?pending:null,
   upsert:async({create,update})=>(pending={id:"request-1",...(pending?{...pending,...update}:create),updatedAt:new Date()}),
   updateMany:async({where,data})=>{if(!pending||!match(where,pending))return {count:0};pending={...pending,...data,updatedAt:new Date()};return {count:1};},
  }
 };
 const sales={studentId:"sales",active:true,roles:["SALES"]};
 const sent=[];const mailer=async message=>{sent.push(message);};
 return {db,student,sales,sent,mailer, get pending(){return pending;},get deleted(){return deleted;},get audits(){return audits;}};
}
test("commercial only initiates, student validates both addresses and sessions are revoked",async()=>{
 const f=fixture();
 assert.deepEqual(await service.start(f.db,f.student.id,f.sales,f.mailer),{sent:true});
 assert.equal(f.sent[0].to,"current@example.invalid");
 assert.equal(f.pending.tokenHash,hash(f.sent[0].token));
 assert.notEqual(f.pending.tokenHash,f.sent[0].token);
 await assert.rejects(service.confirm(f.db,{token:f.sent[0].token}),/inválido/);
 await assert.rejects(service.choose(f.db,{token:f.sent[0].token,newEmail:"new@example.invalid",password:"wrong"},f.mailer),/Senha atual incorreta/);
 await assert.rejects(service.choose(f.db,{token:f.sent[0].token,newEmail:"occupied@example.invalid",password:"TestPassword123"},f.mailer),/não está disponível/);
 await service.choose(f.db,{token:f.sent[0].token,newEmail:" NEW@example.invalid ",password:"TestPassword123"},f.mailer);
 assert.equal(f.student.email,"current@example.invalid");
 assert.equal(f.sent[1].to,"new@example.invalid");
 assert.equal(f.pending.stage,"NEW");
 await assert.rejects(service.choose(f.db,{token:f.sent[0].token,newEmail:"other@example.invalid",password:"TestPassword123"},f.mailer),/inválido/);
 await service.confirm(f.db,{token:f.sent[1].token});
 assert.equal(f.student.email,"new@example.invalid");
 assert.ok(f.student.emailVerifiedAt instanceof Date);
 assert.equal(f.deleted,1);
 assert.equal(f.pending.stage,"COMPLETED");
 await assert.rejects(service.confirm(f.db,{token:f.sent[1].token}),/inválido/);
});
test("denies unauthorized, invalid or expired links and throttles repeat sends",async()=>{
 const f=fixture();
 await assert.rejects(service.start(f.db,f.student.id,{studentId:"affiliate",active:true,roles:["AFFILIATE"]},f.mailer),{status:403});
 await assert.rejects(service.start(f.db,f.student.id,{id:"other"},f.mailer),{status:403});
 await service.start(f.db,f.student.id,{id:f.student.id},f.mailer);
 await assert.rejects(service.start(f.db,f.student.id,f.sales,f.mailer),{status:429});
 await f.db.emailChangeRequest.updateMany({where:{id:f.pending.id},data:{expiresAt:new Date(0)}});
 await assert.rejects(service.choose(f.db,{token:f.sent[0].token,newEmail:"new@example.invalid",password:"TestPassword123"},f.mailer),/expirado/);
 assert.throws(()=>service.normalizeEmail("user@staff.vestibule.invalid"),/válido/);
 assert.equal(f.student.email,"current@example.invalid");
});
test("delivery failure does not change login or pretend delivery",async()=>{
 const f=fixture();
 const reject=async()=>{throw Error("delivery failure");};
 await assert.rejects(service.start(f.db,f.student.id,f.sales,reject),/delivery failure/);
 assert.ok(f.pending.expiresAt<=new Date());
 assert.equal(f.student.email,"current@example.invalid");
 const g=fixture();await service.start(g.db,g.student.id,g.sales,g.mailer);
 await assert.rejects(service.choose(g.db,{token:g.sent[0].token,newEmail:"new@example.invalid",password:"TestPassword123"},reject),/delivery failure/);
 assert.equal(g.pending.stage,"CURRENT");
 assert.equal(g.pending.tokenHash,hash(g.sent[0].token));
 assert.equal(g.student.email,"current@example.invalid");
});

test("school change-email proof stays in the school realm",async()=>{
 const f=fixture();
 Object.assign(f.student,{accountScope:"SCHOOL:school-id",role:"STUDENT",status:"ACTIVE",studentType:"INSTITUTIONAL",institutionCode:"schoolcode"});
 const institution={id:"school-id",name:"School",institutionCode:"schoolcode",status:"ACTIVE",deletedAt:null};
 const original=f.db.student.findFirst;
 f.db.student.findFirst=async args=>args.where.id===institution.id?institution:original(args);
 f.db.student.findMany=async()=>[institution];
 f.db.institutionMembershipRequest={findFirst:async()=>({id:"membership"})};
 await service.start(f.db,f.student.id,f.sales,f.mailer);
 assert.equal(f.sent[0].code,"schoolcode");
 const input={token:f.sent[0].token,newEmail:"new@example.invalid",password:"TestPassword123"};
 await assert.rejects(service.choose(f.db,input,f.mailer,null),{status:400});
 await service.choose(f.db,input,f.mailer,"schoolcode");
 assert.equal(f.sent[1].code,"schoolcode");
 await assert.rejects(service.confirm(f.db,{token:f.sent[1].token},null),{status:400});
 await service.confirm(f.db,{token:f.sent[1].token},"schoolcode");
 assert.equal(f.student.email,"new@example.invalid");
});