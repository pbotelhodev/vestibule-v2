const {test}=require("node:test");
const assert=require("node:assert/strict");
const {normalizeSchedule,validateSchedule,deadlineFor,scheduleStatus,startRun,submissionWindow,assertAudience,audienceWhere}=require("../src/services/InstitutionExamSchedule");
const open=new Date("2030-01-01T10:00:00Z"),close=new Date("2030-01-01T11:00:00Z");
const exam={id:"exam",ownerInstitutionId:"school",audienceClassId:"class",opensAt:open,closesAt:close,totalTimeSeconds:1800};
test("schedule validates timestamps, chronological order, institution class and closed publication",async()=>{
 assert.equal(normalizeSchedule({opensAt:open.toISOString()}).opensAt.toISOString(),open.toISOString());
 assert.throws(()=>normalizeSchedule({opensAt:"2030-01-01T10:00"}),/data/);
 const db={institutionClass:{findMany:async({where})=>where.institutionId==="school"?[{id:"class"}]:[]}};
 await validateSchedule(db,"school",exam,{publish:true,now:open});
 await assert.rejects(validateSchedule(db,"school",{...exam,closesAt:null}),/encerramento/);
 await assert.rejects(validateSchedule(db,"other",exam),/Turma/);
 await assert.rejects(validateSchedule(db,"school",exam,{publish:true,now:close}),/futuro/);
});
test("student eligibility is institution scoped; scheduled run is immutable and capped by close",async()=>{
 let row;const db={institutionClassEnrollment:{findFirst:async({where})=>where.studentId==="student"&&where.institutionClass.institutionId==="school"?{classId:"class"}:null},institutionExamRun:{findUnique:async()=>row,create:async({data})=>(row=data)}};
 assert.equal(scheduleStatus(exam,new Date(+open-1)),"UPCOMING");
 assert.equal(scheduleStatus(exam,close),"ENDED");
 assert.equal(deadlineFor(exam,new Date(+close-120000)).toISOString(),close.toISOString());
 await assert.rejects(startRun(db,exam,"intruder","school",open),/turma/);
 await assert.rejects(startRun(db,exam,"student","school",new Date(+open-1)),/período/);
 await assert.rejects(submissionWindow(db,exam,"student","school","MANUAL",open),/Inicie/);
 const started=new Date(+close-120000),run=await startRun(db,exam,"student","school",started);
 assert.equal(run.deadlineAt.toISOString(),close.toISOString());
 assert.equal((await startRun(db,exam,"student","school",new Date(+started+1000))).startedAt.toISOString(),started.toISOString());
 assert.equal((await submissionWindow(db,exam,"student","school","MANUAL",new Date(+started+1000))).startedAt.toISOString(),started.toISOString());
 await assert.rejects(submissionWindow(db,exam,"student","school","MANUAL",new Date(+close+1)),/prazo/);
 assert.equal((await submissionWindow(db,exam,"student","school","TIMEOUT",new Date(+close+2000))).finishedAt.toISOString(),close.toISOString());
 await assert.rejects(submissionWindow(db,exam,"student","school","TIMEOUT",new Date(+close+10001)),/prazo/);
 await assert.rejects(startRun(db,exam,"student","school",close),/terminou/);
 assert.equal(audienceWhere("student","school").OR[2].audienceClass.institutionId,"school");
 await assert.rejects(assertAudience(db,exam,"student","other"),/indisponível/);
});

test("multi-class audience requires valid unique selections and any exact class membership",async()=>{
 const normalized=normalizeSchedule({audienceClassIds:["class","class-b"]});assert.deepEqual(normalized,{audienceClassId:"class",audienceClassIds:["class","class-b"]});
 for(const ids of [null,"class",["class","class"],[""],Array(501).fill("x")])assert.throws(()=>normalizeSchedule({audienceClassIds:ids}),{statusCode:400});
 assert.throws(()=>normalizeSchedule({audienceClassId:"other",audienceClassIds:["class"]}),{statusCode:400});
 const db={institutionClass:{findMany:async({where})=>where.id.in.filter(id=>where.institutionId==="school"&&["class","class-b"].includes(id)).map(id=>({id}))},institutionClassEnrollment:{findFirst:async({where})=>where.studentId==="student-b"&&where.institutionClass.institutionId==="school"&&where.classId.in.includes("class-b")?{classId:"class-b"}:null}};
 await validateSchedule(db,"school",{...exam,...normalized});await assert.rejects(validateSchedule(db,"school",{...exam,audienceClassIds:["class","foreign"]}),{statusCode:403});
 const multi={...exam,audienceClasses:[{classId:"class"},{classId:"class-b"}]};await assertAudience(db,multi,"student-b","school");await assert.rejects(assertAudience(db,multi,"intruder","school"),{statusCode:404});await assert.rejects(assertAudience(db,multi,"student-b","foreign"),{statusCode:404});assert.equal(audienceWhere("student-b","school").OR[3].audienceClasses.some.institutionClass.enrollments.some.studentId,"student-b");
});