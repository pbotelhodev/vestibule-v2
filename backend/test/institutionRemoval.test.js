const {test}=require("node:test");
const assert=require("node:assert/strict");
const svc=require("../src/services/InstitutionRemovalService");
const admin={active:true,studentId:"admin",roles:["ADMIN"]},sales={active:true,studentId:"sales",roles:["SALES"]};
function mockDb(){
 const rows=new Map([["learner",{id:"learner",name:"Aluno QA",email:"qa@example.invalid",role:"INSTITUTION",status:"ACTIVE",deletedAt:null,statusBeforeDeletion:null,staffAccess:null}],["staff",{id:"staff",name:"Staff",email:"staff@example.invalid",role:"STUDENT",status:"ACTIVE",deletedAt:null,statusBeforeDeletion:null,staffAccess:{}}],["school",{id:"school",name:"School",email:"school@example.invalid",role:"STUDENT",status:"ACTIVE",deletedAt:null,statusBeforeDeletion:null,staffAccess:null}]]);
 let requests=[],audits=[],sessions=[],memberships=[],changes=[],institutionSessions=[],requester={active:true,roles:["SALES"],student:{status:"ACTIVE"}};
 const clone=x=>x?structuredClone(x):null;
 const eligible=(row,where)=>row&&row.role==="INSTITUTION"&&!row.staffAccess&&!row.email.endsWith("@staff.vestibule.invalid")&&(typeof where.status==="string"?row.status===where.status:where.status.in.includes(row.status));
 const tx={
  student:{
   findFirst:async({where})=>eligible(rows.get(where.id),where)?clone(rows.get(where.id)):null,
   updateMany:async({where,data})=>{const row=rows.get(where.id);if(!eligible(row,where)||Object.hasOwn(where,"deletedAt")&&where.deletedAt!==row.deletedAt)return {count:0};Object.assign(row,data);return {count:1};},
   findMany:async()=>[],
  },
  staffAccess:{findUnique:async()=>requester},
  studentSession:{deleteMany:async({where})=>{sessions.push(where);return {count:1};}},
  institutionSession:{deleteMany:async({where})=>{institutionSessions.push(where);return {count:1};}},
  institutionChangeRequest:{updateMany:async({where,data})=>{changes.push({where,data});return {count:1};}},
  institutionMembershipRequest:{updateMany:async({where,data})=>{memberships.push({where,data});return {count:2};}},
  institutionRemovalRequest:{
   findFirst:async({where})=>clone(requests.find(r=>(where.id?r.id===where.id:r.institutionId===where.institutionId)&&r.status===where.status)),
   create:async({data})=>{const r={...data,id:"request"+(requests.length+1),status:"PENDING",createdAt:new Date()};requests.push(r);return clone(r);},
   updateMany:async({where,data})=>{const r=requests.find(x=>x.id===where.id&&x.status===where.status);if(!r)return {count:0};Object.assign(r,data);return {count:1};},
  },
  staffAudit:{create:async({data})=>{audits.push(data);return data;}},
 };
 const db={...tx,$transaction:async fn=>fn(tx),rows,requests,audits,sessions,institutionSessions,memberships,changes,setRequester:v=>{requester=v;}};
 return db;
}
test("commercial only submits and admin approves, preserving history and revoking sessions in trash",async()=>{
 const db=mockDb();
 const {queued,request}=await svc.requestRemoval(db,sales,"learner",{reason:"Solicitação QA"});
 assert.equal(queued,true);assert.equal(db.rows.get("learner").status,"ACTIVE");assert.equal(db.sessions.length,0);
 await assert.rejects(svc.requestRemoval(db,sales,"learner",{reason:"Outra"}),{status:409});
 await assert.rejects(svc.reviewRemoval(db,sales,request.id,{decision:"APPROVED"}),{status:403});
 const result=await svc.reviewRemoval(db,admin,request.id,{decision:"APPROVED"});
 assert.equal(result.status,"APPROVED");
 const student=db.rows.get("learner");
 assert.equal(student.status,"DELETED");assert.ok(student.deletedAt);assert.equal(student.statusBeforeDeletion,"ACTIVE");
 assert.deepEqual(db.sessions,[{studentId:"learner"}]);
 assert.deepEqual(db.institutionSessions,[{member:{institutionId:"learner"}}]);
 assert.equal(db.memberships[0].data.status,"CANCELED"); assert.deepEqual(db.memberships[0].where,{institutionId:"learner",status:"PENDING"});assert.deepEqual(db.changes[0].where,{institutionId:"learner",status:"PENDING"});assert.equal(db.changes[0].data.status,"REJECTED");
 assert.deepEqual(db.audits.map(x=>x.action),["REQUEST_INSTITUTION_REMOVAL","DELETE_INSTITUTION_TO_TRASH","APPROVE_INSTITUTION_REMOVAL"]);
 await assert.rejects(svc.reviewRemoval(db,admin,request.id,{decision:"APPROVED"}),{status:409});
 const restored=await svc.restoreInstitution(db,admin,"learner");
 assert.equal(restored.status,"ACTIVE");assert.equal(student.status,"ACTIVE");assert.equal(student.deletedAt,null);assert.equal(student.statusBeforeDeletion,null);assert.equal(db.sessions.length,2);assert.equal(db.institutionSessions.length,2);
});
test("admin handles direct soft delete and suspended users restore to suspended status",async()=>{
 const db=mockDb(),student=db.rows.get("learner");student.status="SUSPENDED";
 const direct=await svc.requestRemoval(db,admin,"learner",{});assert.deepEqual(direct,{queued:false,removed:true});assert.equal(student.status,"DELETED");
 assert.equal((await svc.restoreInstitution(db,admin,"learner")).status,"SUSPENDED");
 for(const id of ["staff","school"])await assert.rejects(svc.requestRemoval(db,admin,id,{}),{status:404});
 await assert.rejects(svc.restoreInstitution(db,sales,"learner"),{status:403});
});
test("revoked requester cannot be approved; admin may reject without changing account",async()=>{
 const db=mockDb(),{request}=await svc.requestRemoval(db,sales,"learner",{reason:"QA"});
 db.setRequester({active:false,roles:["SALES"],student:{status:"ACTIVE"}});
 await assert.rejects(svc.reviewRemoval(db,admin,request.id,{decision:"APPROVED"}),{status:409});
 await assert.rejects(svc.reviewRemoval(db,admin,request.id,{decision:"REJECTED"}),{status:400});
 await svc.reviewRemoval(db,admin,request.id,{decision:"REJECTED",reason:"Inadequado"});
 assert.equal(db.rows.get("learner").status,"ACTIVE");
 assert.equal(db.requests[0].status,"REJECTED");
});
test("non-sales and inactive staff cannot create requests or access lists",async()=>{
 const db=mockDb();
 for(const staff of [{...sales,roles:["CONTENT"]},{...sales,active:false},null]){
  await assert.rejects(svc.requestRemoval(db,staff,"learner",{reason:"QA"}),{status:403});
  await assert.rejects(svc.listRequests(db,staff,{}),{status:403});
 }
 await assert.rejects(svc.listTrash(db,sales,{}),{status:403});
});
test("routes guard commercial actions and administrator-only decisions/restoration",()=>{
 const router=require("../src/routes/InstitutionRemovalRoute");
 for(const layer of router.stack.filter(l=>l.route)){
  const allowed=layer.route.path.startsWith("/institution-removals")?["ADMIN","SALES"]:["ADMIN"];
  for(const role of ["ADMIN","SALES","CONTENT","AFFILIATE"]){
   let called=false,code;layer.route.stack[0].handle({staff:{active:true,studentId:"operator",roles:[role]}},{status(n){code=n;return this},json(){return this}},()=>{called=true});
   assert.equal(called,allowed.includes(role));if(!called)assert.equal(code,403);
  }
 }
});
