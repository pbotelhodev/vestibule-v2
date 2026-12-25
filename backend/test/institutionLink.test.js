const test=require("node:test");
const assert=require("node:assert/strict");
const {institutionSlugCandidates,allocateInstitutionSlug,normalizeInstitutionSlug}=require("../src/services/institutionSlug");
const {requestInstitution,membershipState,reviewMembershipRequest,cancelInstitutionRequest}=require("../src/services/InstitutionMembershipService");
const admin={studentId:"admin",active:true,roles:["ADMIN"]};
const school={id:"school",name:"Colégio Sólido",institutionCode:"colegiosolido"};
const student={id:"student",role:"STUDENT",status:"ACTIVE",institutionCode:null,studentType:"INDIVIDUAL"};
test("readable DNS slug strips accents and uses reversed words then numeric suffix on collisions",async()=>{
 assert.deepEqual(institutionSlugCandidates("Colégio Sólido"),["colegiosolido","solidocolegio"]);
 assert.equal(institutionSlugCandidates("Escola Estadual Elpídio Fonseca")[0],"elpidiofonseca");
 assert.deepEqual(institutionSlugCandidates("Doutor Bento Magalhães"),["bentomagalhaes","magalhaesbento"]);
 assert.equal(institutionSlugCandidates("Escola Estadual Doutor Bento Magalhães")[0],"bentomagalhaes");
 const taken=new Set(["colegiosolido"]);
 const tx={student:{findFirst:async({where})=>taken.has(where.institutionCode.equals)?{id:"existing"}:null}};
 assert.equal(await allocateInstitutionSlug(tx,"Colégio Sólido"),"solidocolegio");
 taken.add("solidocolegio");
 assert.equal(await allocateInstitutionSlug(tx,"Colégio Sólido"),"colegiosolido2");
 assert.equal(normalizeInstitutionSlug(" ColegioFoco "),"colegiofoco");
 for(const code of ["api","A B","-bad","a_foo","a".repeat(64)])assert.throws(()=>normalizeInstitutionSlug(code),{status:400});
 await assert.rejects(allocateInstitutionSlug(tx,"Colégio Sólido","colegiosolido"),{status:409});
});
function mockDB(){
 let member={...student},row=null;const calls=[];
 const tx={
 student:{findMany:async q=>{calls.push(["lookup",q.where]);return q.where.institutionCode.equals==="colegiosolido"?[school]:[]},findFirst:async q=>q.where.id===school.id?school:null,findUnique:async()=>({...member}),count:async q=>q.where.role==="INSTITUTION"?1:0,updateMany:async q=>{calls.push(["link",q.data]);if(member.institutionCode)return {count:0};member={...member,...q.data};return {count:1}}},
 institutionMembershipRequest:{findFirst:async q=>row&&(q.where.status==null||row.status===q.where.status)?{...row,institution:school}:null,create:async q=>{row={id:"req",...q.data,createdAt:new Date()};return {...row,institution:school}},updateMany:async q=>{if(!row||row.status!=="PENDING"||q.where.id!==row.id)return {count:0};if(q.where.studentId&&q.where.studentId!==row.studentId)return {count:0};if(q.where.institutionId&&q.where.institutionId!==row.institutionId)return {count:0};row={...row,...q.data};return {count:1}}},
 institutionProfile:{findUnique:async()=>({seatLimit:10})},staffAudit:{create:async()=>{}}
 };
 return {...tx,$transaction:fn=>fn(tx),calls,member:()=>member,row:()=>row};
}
test("new membership request waits for review and cannot grant access before admin approval",async()=>{
 const db=mockDB();
 const first=await requestInstitution(db,student.id," COLEGIOSOLIDO ");
 assert.equal(first.status,"PENDING");assert.equal(db.member().institutionCode,null);assert.equal(db.calls.some(x=>x[0]==="link"),false);
 assert.equal((await requestInstitution(db,student.id,"colegiosolido")).id,first.id);
 assert.equal((await membershipState(db,db.member())).status,"PENDING");
 await assert.rejects(reviewMembershipRequest(db,{...admin,roles:["SALES"]},school.id,first.id,{decision:"APPROVED"}),{status:403});
 await assert.rejects(reviewMembershipRequest(db,admin,"wrong",first.id,{decision:"APPROVED"}),{status:404});
 await reviewMembershipRequest(db,admin,school.id,first.id,{decision:"APPROVED"});
 assert.equal(db.member().institutionCode,school.institutionCode);assert.equal(db.member().studentType,"INSTITUTIONAL");
 assert.equal((await membershipState(db,db.member())).status,"APPROVED");
 await assert.rejects(requestInstitution(db,student.id,school.institutionCode),{status:409});
});
test("reject or cancel preserves individual membership and permits another request",async()=>{
 const db=mockDB();
 await assert.rejects(requestInstitution(db,student.id,"unknown"),{status:404});
 const req=await requestInstitution(db,student.id,school.institutionCode);
 await assert.rejects(cancelInstitutionRequest(db,"other",req.id),{status:409});
 await cancelInstitutionRequest(db,student.id,req.id);
 assert.equal(db.member().institutionCode,null);assert.equal(db.row().status,"CANCELED");
 await requestInstitution(db,student.id,school.institutionCode);
 await reviewMembershipRequest(db,admin,school.id,req.id,{decision:"REJECTED",reason:"Verify details"});
 assert.equal(db.row().status,"REJECTED");assert.equal(db.member().institutionCode,null);
});
