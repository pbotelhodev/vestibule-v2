const test=require("node:test");
const assert=require("node:assert/strict");
const {teacherDashboard}=require("../src/services/InstitutionTeacherDashboardService");
const today=new Date("2026-12-15T15:00:00.000Z");
function fixture({role="TEACHER",subjects=["MATEMATICA","FISICA"],active=true,modules=["simulados","simulados_proprios","relatorios"]}={}){
 const calls=[];
 const member={id:"teacher-a",institutionId:"school-a",role,active:true,name:"Professor A",email:"teacher@example.invalid",passwordHash:"fixture",subjects};
 const school={id:"school-a",name:"Escola A",institutionCode:"escola-a",role:"INSTITUTION",status:"ACTIVE",deletedAt:null};
 const report={monthly:[{month:"2026-10",attempts:3,participants:2,questions:12,correct:9},{month:"2026-12",attempts:4,participants:3,questions:10,correct:7}],summary:{attempts:4,participants:3,evaluations:2,questions:10,correct:7},
  subjects:[{subject:"MATEMATICA",questions:5,correct:4}],topics:[{subject:"MATEMATICA",topic:"Álgebra",questions:3,correct:3},{subject:"FISICA",topic:"Força",questions:2,correct:1}],
  leaders:[{id:"student-a",name:"Aluno A",attempts:2,questions:4,correct:3}],attention:[{id:"student-b",name:"Aluno B",attempts:1,questions:2,correct:1}],attentionCount:1,
  recent:[{id:"attempt-a",name:"Aluno A",subject:"MATEMATICA",title:"Prova",questions:4,correct:3}]};
 const db={
  $transaction:async fn=>fn(db),
  institutionTeamMember:{findFirst:async({where})=>where.id===member.id&&where.institutionId===member.institutionId?member:null},
  student:{findFirst:async()=>school,findMany:async()=>[{id:school.id}],count:async({where})=>{calls.push(["students",where]);return 8;}},
  institutionProfile:{findUnique:async()=>({institutionId:school.id,planStatus:"ACTIVE",planStartsAt:new Date("2026-01-01"),planEndsAt:new Date(active?"2027-01-01":"2026-11-15"),moduleIds:modules})},
  simulation:{groupBy:async({where})=>{calls.push(["exams",where]);return [{published:true,reviewStatus:"APPROVED",_count:{_all:5}},{published:false,reviewStatus:"DRAFT",_count:{_all:2}}];}},
  $queryRaw:async(strings,...values)=>{calls.push(["report",strings.join("?"),values]);return [{report}];}
 };return {db,member,calls};
}
test("professor receives bounded own-exam report with accurate current-period metrics and 6 real monthly slots",async()=>{
 const f=fixture(),data=await teacherDashboard(f.db,f.member,{period:"month"},today);
 assert.equal(data.activeStudents,8);
 assert.deepEqual(data.exams,{total:7,published:5,pending:0,draft:2,rejected:0});
 assert.equal(data.performance.summary.accuracy,70);
 assert.equal(data.performance.months.length,6);
 assert.equal(data.performance.months[0].month,"2026-07");
 assert.equal(data.performance.months[0].accuracy,null);
 assert.equal(data.performance.months[3].attempts,3);
 assert.equal(data.performance.months[3].accuracy,75);
 assert.equal(data.performance.leaders[0].accuracy,75);
 assert.equal(data.performance.attention[0].accuracy,50);
 assert.equal(data.performance.topics[1].accuracy,50);
 assert.equal(data.performance.recent[0].accuracy,75);
 const scope=f.calls.find(c=>c[0]==="students")[1];
 assert.equal(scope.accountScope,"SCHOOL:school-a");assert.equal(scope.status,"ACTIVE");assert.deepEqual(scope.membershipApplications,{some:{institutionId:"school-a",status:"APPROVED"}});
 const own=f.calls.find(c=>c[0]==="exams")[1];
 assert.equal(own.createdByInstitutionMemberId,"teacher-a");assert.equal(own.ownerInstitutionId,"school-a");assert.deepEqual(own.questions.every.subject.in,["MATEMATICA","FISICA"]);
 const [,sql,values]=f.calls.find(c=>c[0]==="report");
 assert.match(sql,/s\.role='STUDENT' AND s\.status='ACTIVE'/);
 assert.match(sql,/r\.status='APPROVED'/);
 assert.match(sql,/sm\."ownerInstitutionId"=\? AND sm\."createdByInstitutionMemberId"=\?/);
 assert.match(sql,/a\."institutionId"=\? AND a\."deletedAt" IS NULL/);
 assert.match(sql,/NOT EXISTS \(SELECT 1 FROM "Question" q WHERE q\."simulationId"=sm\.id AND NOT\(q\.subject::text=ANY/);
 assert.ok(values.includes("teacher-a")&&values.includes("school-a")&&values.includes("SCHOOL:school-a")&&values.includes("2026-12-01")&&values.includes("2026-07-01"));
 assert.ok(values.filter(Array.isArray).every(x=>x.join(",")==="MATEMATICA,FISICA"));
 assert.ok(!sql.includes("s.email")&&!sql.includes("s.phone")&&!sql.includes("passwordHash"));
});
test("six month selection uses the same bounded start as trend and rejects invalid period", async()=>{
 const f=fixture();await teacherDashboard(f.db,f.member,{period:"sixMonths"},today);
 const values=f.calls.find(c=>c[0]==="report")[2];assert.equal(values.filter(x=>x==="2026-07-01").length,2);
 await assert.rejects(teacherDashboard(f.db,f.member,{period:"all"},today),{status:400});
});
test("inactive contract or absent reports module never reads student performance",async()=>{
 for(const input of [{active:false},{modules:["simulados","simulados_proprios"]}]){
  const f=fixture(input),data=await teacherDashboard(f.db,f.member,{},today);
  assert.equal(data.reportsAvailable,false);assert.equal(data.performance,null);assert.equal(f.calls.some(c=>c[0]==="report"),false);
 }
});
test("unassigned teacher has real empty metrics; manager and wrong institution denied",async()=>{
 const f=fixture({subjects:[]}),data=await teacherDashboard(f.db,f.member,{},today);
 assert.equal(data.performance.summary.accuracy,null);assert.equal(data.performance.months.length,6);assert.equal(data.performance.leaders.length,0);
 assert.equal(f.calls.some(c=>c[0]==="report"),false);
 const manager=fixture({role:"MANAGER"});await assert.rejects(teacherDashboard(manager.db,manager.member,{},today),{status:403});
 await assert.rejects(teacherDashboard(f.db,{...f.member,institutionId:"school-other"},{},today),{status:403});
});
