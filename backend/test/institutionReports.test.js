const {test}=require("node:test");
const assert=require("node:assert/strict");
const svc=require("../src/services/InstitutionReportsService");
const files=require("../src/services/InstitutionReportFiles");
const now=new Date("2027-01-12T12:00:00Z");
const student={id:"s1",name:"João <&> =TEST"};
const attempt={id:"a1",studentId:"s1",simulationId:"exam",answers:[
 {question:{id:"q1",simulationId:"exam",subject:"MATEMATICA"},alternative:{questionId:"q1",isCorrect:true}},
 {question:{id:"q2",simulationId:"exam",subject:"MATEMATICA"},alternative:null},
 {question:{id:"q3",simulationId:"exam",subject:"FISICA"},alternative:{questionId:"q3",isCorrect:false}},
]};
const makeReport=()=>({institution:"Escola fictícia",period:{start:"2027-01-01",end:"2027-01-12"},scope:"Gestão",generatedAt:now.toISOString(),...svc.summarizeRows([attempt],[student],new Map([["s1",["Turma A"]]]))});
test("São Paulo period validates dates and allows inclusive end",()=>{
 const f=svc.parseFilters({},now);assert.equal(f.start,"2027-01-01");assert.equal(f.end,"2027-01-12");assert.equal(f.from.toISOString(),"2027-01-01T03:00:00.000Z");assert.equal(f.until.toISOString(),"2027-01-13T03:00:00.000Z");
 for(const q of [{start:"2027-02-30"},{start:"2027-01-31",end:"2027-01-01"},{start:"2024-01-01"},{subject:"unknown"}])assert.throws(()=>svc.parseFilters(q,now),{status:400});
});
test("aggregate real answers by student and subject, exclude invalid orphan/cross-exam",()=>{
 const r=svc.summarizeRows([attempt,{...attempt,id:"x",studentId:"outside"},{...attempt,id:"y",answers:[{question:{id:"q",simulationId:"other",subject:"MATEMATICA"},alternative:{questionId:"q",isCorrect:true}}]}],[student],new Map([["s1",["Turma A"]]]));
 assert.deepEqual(r.summary,{attempts:1,participants:1,questions:3,correct:1,blank:1,accuracy:33.3});
 assert.equal(r.rows.length,2);assert.equal(r.rows.find(x=>x.subject==="MATEMATICA").accuracy,50);
 assert.equal(svc.summarizeRows([attempt],[student],new Map(),"FISICA").summary.questions,1);
});
function fixture(role="TEACHER",modules=["relatorios"]){
 const calls={};const school={id:"school-a",name:"Test School",role:"INSTITUTION",status:"ACTIVE",institutionCode:"alpha"};
 const member={id:"teacher",institutionId:"school-a",role,active:true,email:"fake@example.invalid",passwordHash:"fake-hash",subjects:["MATEMATICA"]};
 const db={
  $transaction:fn=>fn(db),
  institutionTeamMember:{findFirst:async q=>q.where.id===member.id&&q.where.institutionId===school.id?member:null},
  institutionProfile:{findUnique:async()=>({institutionId:school.id,planStatus:"ACTIVE",planStartsAt:"2026-01-01",planEndsAt:"2028-01-01",moduleIds:modules})},
  student:{findFirst:async()=>school,findMany:async q=>{if(q.where.role==="INSTITUTION")return [{id:school.id}];calls.student=q.where;return [student];}},
  institutionClass:{findFirst:async q=>{calls.class=q.where;return q.where.id==="class-a"?{id:"class-a"}:null;},findMany:async()=>[{id:"class-a",name:"Turma A"}]},
  institutionClassEnrollment:{findMany:async q=>{calls.enrollment=q.where;return [{studentId:"s1",institutionClass:{name:"Turma A"}}];}},
  attempt:{groupBy:async q=>{calls.group=q.where;return [{studentId:"s1"}];},findMany:async q=>{calls.attempt=q.where;assert.deepEqual(q.select.answers.where.question,{subject:"MATEMATICA"});return [{...attempt,answers:attempt.answers.slice(0,2)}];}},
 };
 return {db,calls,actor:{id:member.id,institutionId:school.id}};
}
test("teacher queries explicitly scoped to tenant, active school approval, own exams, class and subject",async()=>{
 const {db,calls,actor}=fixture();const result=await svc.report(db,actor,{classId:"class-a",subject:"MATEMATICA"},now);
 assert.equal(result.summary.questions,2);
 assert.equal(calls.student.accountScope,"SCHOOL:school-a");
 assert.equal(calls.student.membershipApplications.some.institutionId,"school-a");
 assert.deepEqual(calls.student.AND,[{id:{in:["s1"]}},{id:{in:["s1"]}}]);
 assert.equal(calls.class.institutionId,"school-a");
 assert.equal(calls.attempt.institutionId,"school-a");
 assert.equal(calls.attempt.simulation.createdByInstitutionMemberId,"teacher");
 assert.deepEqual(calls.attempt.simulation.questions.every.subject.in,["MATEMATICA"]);
 assert.deepEqual(calls.attempt.studentId.in,["s1"]);
 await assert.rejects(()=>svc.report(db,actor,{subject:"FISICA"},now),{status:403});
 await assert.rejects(()=>svc.report(db,actor,{classId:"foreign",subject:"MATEMATICA"},now),{status:404});
 await assert.rejects(()=>svc.report(db,{id:"teacher",institutionId:"other"},{subject:"MATEMATICA"},now),{status:403});
});
test("reports contract is enforced",async()=>{
 const {db,actor}=fixture("ADMIN",[]);
 await assert.rejects(()=>svc.report(db,actor,{},now),{status:403});
 await assert.rejects(()=>svc.options(db,actor,{},now),{status:403});
});
test("valid PDF cross-reference points to page objects and xlsx ZIP uses safe strings",()=>{
 const report=makeReport(),pdf=files.pdf(report),xlsx=files.xlsx(report);
 const body=pdf.toString("ascii");assert(body.startsWith("%PDF-1.4"));assert(body.endsWith("%%EOF\n"));
 const start=Number(body.match(/startxref\n(\d+)/)[1]);assert.equal(body.slice(start,start+4),"xref");
 assert.equal(xlsx.readUInt32LE(0),0x04034b50);assert.equal(xlsx.readUInt32LE(xlsx.length-22),0x06054b50);
 assert.match(xlsx.toString("utf8"),/João &lt;&amp;&gt; =TEST/);assert(!xlsx.toString().includes("<f>"));
 assert.match(xlsx.toString(),/xl\/worksheets\/sheet1.xml/);
});

test("report options retain only teacher subjects and scoped students",async()=>{
 const {db,actor}=fixture();
 db.institutionClass.findMany=async q=>{assert.deepEqual(q.where.enrollments.some.studentId.in,["s1"]);return [{id:"class-a",name:"Turma A"}];};
 db.institutionClassEnrollment.findMany=async()=>[{studentId:"s1",classId:"class-a"}];
 const result=await svc.options(db,actor,{},now);
 assert.deepEqual(result.students,[{...student,classIds:["class-a"]}]);
 assert.deepEqual(result.subjects,[{id:"MATEMATICA",name:"Matemática"}]);
});
test("export route returns actual file bytes and denies unauthorized role",async()=>{
 const {db,actor}=fixture();
 const path=require.resolve("../src/db/prisma");
 require.cache[path]={id:path,filename:path,loaded:true,exports:db};
 try{
  const route=require("../src/routes/InstitutionReportsRoute").stack.find(l=>l.route?.path==="/export").route;
  const guard=route.stack[0].handle;
  let denied;guard({member:{...actor,role:"UNKNOWN",active:true},institution:{id:"school-a",status:"ACTIVE"}},{status:v=>{denied=v;return{json(){}};}},()=>assert.fail("unauthorized"));
  assert.equal(denied,403);
  const invoke=async format=>{
   let status=200;const headers={};let body;
   const res={set:(k,v)=>{headers[k]=v;return res;},send:v=>{body=v;return res;},status:v=>{status=v;return res;},json:v=>{body=v;return res;}};
   await route.stack.at(-1).handle({member:actor,query:{format,subject:"MATEMATICA",start:"2027-01-01",end:"2027-01-02"}},res,e=>{throw e;});
   return {status,headers,body};
  };
  // Contract is active both in fixture's controlled time and current runtime.
  const result=await invoke("xlsx");
  assert.equal(result.status,200);assert.equal(result.headers["Cache-Control"],"no-store");assert.match(result.headers["Content-Disposition"],/\.xlsx"/);assert(Buffer.isBuffer(result.body));assert.equal(result.body.readUInt32LE(0),0x04034b50);
  const csv=await invoke("csv");assert.equal(csv.status,200);assert.equal(csv.headers["Cache-Control"],"no-store");
  assert.equal(csv.headers["Content-Type"],"text/csv; charset=utf-8");assert.match(csv.headers["Content-Disposition"],/\.csv"/);
  assert.ok(Buffer.isBuffer(csv.body));assert.deepEqual([...csv.body.subarray(0,3)],[239,187,191]);
  assert.match(csv.body.toString("utf8"),/Matemática/);assert.doesNotMatch(csv.body.toString("utf8"),/Física/);
  assert.equal((await invoke("json")).status,400);
 }finally {delete require.cache[path];}
});
test("CSV is UTF-8 BOM, semicolon-delimited, decimal-comma, rectangular and safe against spreadsheet formulas",()=>{
 const report=makeReport(),row=report.rows[0];
 const payload=files.csv({...report,rows:[
  {...row,student:'João; "Nome"\r\nSobrenome',classNames:' =HYPERLINK("evil")',accuracy:33.3},
  {...row,student:"\t@SUM(A1)",classNames:"＋1+2",accuracy:0},
  {...row,student:"  -1+2",classNames:"\u200b=1+2",accuracy:null},
  {...row,student:"normal",classNames:'x";=1+1',accuracy:100},
 ]});
 assert.deepEqual([...payload.subarray(0,3)],[239,187,191]);
 const body=payload.toString("utf8");
 assert.ok(body.startsWith('\ufeff"Aluno";"Turma(s) atual(is)";"Matéria";"Avaliações";"Questões";"Acertos";"Em branco";"Aproveitamento (%)"\r\n'));
 assert.ok(body.includes("\"João; \"\"Nome\"\"\r\nSobrenome\";\"' =HYPERLINK(\"\"evil\"\")\""));
 assert.ok(body.includes("\"'\t@SUM(A1)\";\"'＋1+2\""));
 assert.ok(body.includes("\"'  -1+2\";\"'​=1+2\""));
 assert.ok(body.includes('"normal";"x"";=1+1"'));
 assert.match(body,/;33,3\r\n/);
 assert.match(body,/;0\r\n/);
 assert.match(body,/;""\r\n/);
 assert.match(body,/;100\r\n/);
 const empty=files.csv({...report,rows:[]}).toString("utf8");
 assert.equal(empty.split("\r\n").length,2);assert.equal(empty,body.slice(0,body.indexOf("\r\n")+2));
});
