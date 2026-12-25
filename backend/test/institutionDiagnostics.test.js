const test=require("node:test"),assert=require("node:assert/strict");
const {diagnostics,normalize,filters}=require("../src/services/InstitutionDiagnosticsService");
const now=new Date("2026-12-25T15:00:00Z");
const school={id:"school-a",name:"School",email:"qa@example.invalid",institutionCode:"school-a",status:"ACTIVE",role:"INSTITUTION",deletedAt:null};
const member={id:"teacher",institutionId:school.id,name:"Teacher",email:"teacher@example.invalid",passwordHash:"hash",role:"TEACHER",subjects:["MATEMATICA"],active:true};
const profile={institutionId:school.id,planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:["relatorios","simulados","simulados_proprios"]};
function fake({m=member,p=profile,raw={validClass:true,summary:{questions:10,correct:5,participants:1,attempts:1,attention:1,contentToReview:1},students:[{id:"a",questions:10,correct:5,attempts:1}],topics:[{questions:10,correct:5,participants:1}],comparison:[{id:"class",questions:10,correct:5,participants:1,eligible:null}],classes:[{id:"class",name:"Class"}]}}={}){
 let query=null;
 const tx={
  institutionTeamMember:{findFirst:async({where})=>where.id===m.id&&where.institutionId===m.institutionId?m:null},
  student:{findFirst:async()=>school,findMany:async()=>[{id:school.id}]},
  institutionProfile:{findUnique:async()=>p},
  $queryRaw:async(strings,...params)=>{query={sql:strings.join("?"),params};return [{report:raw}];}
 };
 return {$transaction:async fn=>fn(tx),getQuery:()=>query};
}
test("validate and derive São Paulo periods and filters",()=>{
 assert.equal(filters({period:"threeMonths"},now).start,"2026-10-01");
 assert.equal(filters({period:"year"},now).start,"2026-01-01");
 assert.throws(()=>filters({period:["month"]},now),{status:400});
 assert.throws(()=>filters({subject:"invalid"},now),{status:400});
 assert.throws(()=>filters({pageSize:99},now),{status:400});
});
test("teacher scopes own exams, institution and assigned subjects in query",async()=>{
 const db=fake();
 const result=await diagnostics(db,member,{subject:"MATEMATICA",classId:"class"},now);
 assert.equal(result.summary.accuracy,50);assert.equal(result.students[0].accuracy,50);
 assert.equal(result.summary.eligible,null);assert.equal(result.comparison[0].eligible,null);
 const q=db.getQuery();assert(q.sql.includes('sm."createdByInstitutionMemberId"'));assert(q.sql.includes('a."institutionId"'));assert(q.sql.includes('InstitutionClassEnrollment'));assert(q.sql.includes("r.status='APPROVED'"));
 assert(q.params.includes("SCHOOL:school-a"));assert(q.params.includes("teacher"));assert(q.params.includes("class"));assert(q.params.some(x=>Array.isArray(x)&&x.join()==="MATEMATICA"));
 await assert.rejects(()=>diagnostics(db,member,{subject:"FISICA"},now),{status:403});
});
test("disabled contracts do not run report SQL, unauthorized class returns 404",async()=>{
 const db=fake({p:{...profile,moduleIds:["simulados"]}});
 assert.equal((await diagnostics(db,member,{},now)).available,false);assert.equal(db.getQuery(),null);
 const invalid=fake({raw:{validClass:false}});
 await assert.rejects(()=>diagnostics(invalid,member,{classId:"foreign"},now),{status:404});
});
test("management can see aggregate cohort size; no data reports null accuracy, not zero",async()=>{
 const manager={...member,role:"MANAGER"};
 const db=fake({m:manager,raw:{validClass:true,summary:{eligible:25},classes:[],comparison:[]}});
 const r=await diagnostics(db,manager,{},now);
 assert.equal(r.teacher,false);assert.equal(r.summary.eligible,25);assert.equal(r.summary.accuracy,null);assert.equal(r.total,0);assert.deepEqual(r.students,[]);
 assert.equal(normalize({summary:{questions:0,correct:0}}).summary.accuracy,null);
});
