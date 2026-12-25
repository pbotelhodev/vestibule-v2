const {test}=require("node:test"),assert=require("node:assert/strict"),svc=require("../src/services/InstitutionUnlinkRequestService");
function fixture(){
 const schools=[{id:"school-a",name:"Alpha",role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:"alpha"},{id:"school-b",name:"Beta",role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:"beta"}];
 const student={id:"student-a",name:"Aluno",email:"student@example.invalid",role:"STUDENT",status:"ACTIVE",deletedAt:null,studentType:"INSTITUTIONAL",institutionCode:"alpha",planActive:"PREMIUM"};
 const members=[{id:"manager-a",institutionId:"school-a",role:"MANAGER",email:"manager@example.invalid",active:true,passwordHash:"test"},{id:"manager-b",institutionId:"school-b",role:"ADMIN",email:"manager-b@example.invalid",active:true,passwordHash:"test"},{id:"teacher-a",institutionId:"school-a",role:"TEACHER",email:"teacher@example.invalid",active:true,passwordHash:"test"},{id:"self",institutionId:"school-a",role:"MANAGER",email:student.email,active:true,passwordHash:"test"}];
 const memberships=[{id:"link-a",institutionId:"school-a",studentId:student.id,status:"APPROVED",reviewedAt:new Date("2026-01-01"),reviewedBy:"old-member",reason:"admission"}],requests=[],audits=[];
 const match=(obj,where)=>Object.entries(where).every(([key,value])=>{
   if(key==="AND")return value.every(v=>match(obj,v));
   if(key==="OR")return value.some(v=>match(obj,v));
   if(key==="NOT")return !match(obj,value);
   if(key==="membershipApplications")return memberships.some(m=>match(m,value.some));
   const actual=obj[key];
   if(!value||typeof value!=="object")return actual===value;
   if("equals" in value)return String(actual).toLowerCase()===String(value.equals).toLowerCase();
   if("contains" in value)return String(actual).toLowerCase().includes(value.contains.toLowerCase());
   if("not" in value)return actual!==value.not;
   if("in" in value)return value.in.includes(actual);
   if("is" in value)return actual&&match(actual,value.is);
   return false;
 });
 const decorated=req=>({...req,membership:{...memberships.find(m=>m.id===req.membershipId),student}});
 const db={
  $transaction:async (fn,opts)=>{assert.ok(["Serializable","RepeatableRead"].includes(opts.isolationLevel));const before=structuredClone({student,memberships,requests,audits});try{return await fn(db);}catch(e){Object.assign(student,before.student);memberships.splice(0,memberships.length,...before.memberships);requests.splice(0,requests.length,...before.requests);audits.splice(0,audits.length,...before.audits);throw e;}},
  student:{findFirst:async({where})=>[student,...schools].find(x=>match(x,where))||null,findMany:async({where})=>[student,...schools].filter(x=>match(x,where)),updateMany:async({where,data})=>{assert.deepEqual(data,{studentType:"INDIVIDUAL",institutionCode:null});if(!match(student,where))return {count:0};Object.assign(student,data);return {count:1};}},
  institutionTeamMember:{findFirst:async({where})=>members.find(x=>match(x,where))||null},
  institutionProfile:{findUnique:async()=>null},
  institutionMembershipRequest:{findMany:async({where})=>memberships.filter(x=>match(x,where)).map(x=>({...x})),updateMany:async({where,data})=>{const items=memberships.filter(x=>match(x,where));items.forEach(x=>Object.assign(x,data));return {count:items.length};}},
  institutionUnlinkRequest:{findFirst:async({where})=>requests.map(decorated).find(x=>match(x,where))||null,create:async({data})=>{const item={id:"req-"+(requests.length+1),status:"PENDING",createdAt:new Date(),...data};requests.push(item);return item;},updateMany:async({where,data})=>{const items=requests.filter(x=>match(x,where));items.forEach(x=>Object.assign(x,data));return {count:items.length};},findMany:async({where})=>requests.map(decorated).filter(x=>match(x,where)),count:async({where})=>requests.map(decorated).filter(x=>match(x,where)).length},
  staffAudit:{create:async({data})=>audits.push(data)}
 };
 return {db,student,members,memberships,requests,audits};
}
const send=f=>svc.requestUnlink(f.db,f.student,"alpha",{confirmation:"SOLICITAR",reason:"Mudei de escola."});
test("student creates a pending request without changing account, and duplicates or wrong tenant are denied",async()=>{
 const f=fixture();const {item}=await send(f);assert.equal(item.status,"PENDING");assert.equal(f.student.institutionCode,"alpha");assert.equal(f.student.planActive,"PREMIUM");assert.equal(f.memberships[0].status,"APPROVED");assert.equal(f.audits[0].actorStudentId,f.student.id);
 assert.equal((await svc.studentState(f.db,f.student,"alpha")).item.id,item.id);
 await assert.rejects(send(f),{status:409});await assert.rejects(svc.requestUnlink(f.db,f.student,"beta",{confirmation:"SOLICITAR"}),{status:409});
});
test("only school manager sees and approves, keeps account and plans, writes audit and cancels exact membership",async()=>{
 const f=fixture();const {item}=await send(f);
 assert.equal((await svc.listRequests(f.db,f.members[0],{})).total,1);
 assert.equal((await svc.listRequests(f.db,f.members[1],{})).total,0);
 await assert.rejects(svc.reviewRequest(f.db,f.members[1],item.id,{decision:"APPROVED"}),{status:404});
 await assert.rejects(svc.reviewRequest(f.db,f.members[2],item.id,{decision:"APPROVED"}),{status:403});
 await assert.rejects(svc.reviewRequest(f.db,f.members[3],item.id,{decision:"APPROVED"}),{status:403});
 const result=await svc.reviewRequest(f.db,f.members[0],item.id,{decision:"APPROVED"});
 assert.equal(result.unlinked,true);assert.equal(f.student.institutionCode,null);assert.equal(f.student.studentType,"INDIVIDUAL");assert.equal(f.student.planActive,"PREMIUM");assert.equal(f.memberships[0].status,"CANCELED");assert.equal(f.requests[0].status,"APPROVED");assert.equal(f.audits.filter(a=>a.action==="UNLINK_PORTAL_STUDENT").length,1);
 assert.equal((await svc.listRequests(f.db,f.members[0],{status:"APPROVED"})).total,1);
 await assert.rejects(svc.reviewRequest(f.db,f.members[0],item.id,{decision:"APPROVED"}),{status:409});
});
test("school may reject without unlinking; student can submit another request",async()=>{
 const f=fixture();const {item}=await send(f);await svc.reviewRequest(f.db,f.members[0],item.id,{decision:"REJECTED",reason:"Em análise acadêmica."});assert.equal(f.student.institutionCode,"alpha");assert.equal(f.requests[0].status,"REJECTED");assert.equal(f.requests[0].reviewReason,"Em análise acadêmica.");assert.equal((await send(f)).item.status,"PENDING");assert.equal(f.requests.length,2);
});
test("stale request cannot affect a new membership or cross-school account",async()=>{
 const f=fixture();const {item}=await send(f);f.memberships[0].status="CANCELED";f.student.institutionCode="beta";f.memberships.push({id:"link-b",studentId:f.student.id,institutionId:"school-b",status:"APPROVED"});
 await assert.rejects(svc.reviewRequest(f.db,f.members[0],item.id,{decision:"APPROVED"}),{status:409});
 assert.equal(f.student.institutionCode,"beta");assert.equal(f.memberships[1].status,"APPROVED");
 assert.equal((await svc.listRequests(f.db,f.members[0],{})).total,0);assert.equal((await svc.listRequests(f.db,f.members[0],{status:"CANCELED"})).items[0].status,"CANCELED");
});
