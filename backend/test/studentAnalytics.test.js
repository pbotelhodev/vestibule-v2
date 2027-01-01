const assert = require("node:assert/strict");
const { test } = require("node:test");
const { summarize, summarizeMonthly, recommendations, subjectsPerformance } = require("../src/services/studentAnalytics");
const { calculateRanking, getStudentRanking } = require("../src/services/studentRanking");

const ans = (id, correct, topic="Álgebra", subject="MATEMATICA") => ({
  question:{id, subject, topic}, alternative:correct === null ? null : {isCorrect:correct},
});
const attempt = (id, registeredAt, answers) => ({
  id, registeredAt:new Date(registeredAt), startedAt:new Date("2026-12-23T12:00:00Z"), finishedAt:new Date("2026-12-23T12:02:00Z"), answers,
});

test("Brasilia month boundaries and weighted rates; unknown delta stays null", () => {
  const previous = attempt("a","2026-12-01T02:59:59.999Z",[ans("1",true)]);
  const current = attempt("b","2026-12-01T03:00:00Z",[ans("2",false),ans("3",true),ans("4",null)]);
  const outside = attempt("c","2026-10-30T03:00:00Z",[ans("5",false)]);
  const result = summarizeMonthly([previous,current,outside],new Date("2026-12-23"));
  assert.deepEqual(result.delta,{attempts:0,averageHitRate:-66.7,durationSeconds:0});
  assert.equal(result.current.totalQuestions,3);
  assert.equal(result.current.totalCorrect,1);
  assert.equal(result.current.durationSeconds,120);
  assert.equal(summarizeMonthly([current],new Date("2026-12-23")).delta.averageHitRate,null);
});

test("subject breakdown counts blanks as questions and distinct simulations", () => {
  const a = attempt("a","2026-12-03",[ans("1",true),ans("2",null),ans("3",false,"Gramática","PORTUGUES")]);
  const b = attempt("b","2026-12-05",[ans("4",true)]);
  const results = subjectsPerformance([a,b]);
  assert.deepEqual(results[0],{name:"Matemática",percent:66.7,totalSimulations:2,totalQuestions:3,totalCorrect:2,blankAnswers:1});
  assert.equal(results[1].percent,0);
});

test("recommendations are personalized and recent success clears an old mistake", () => {
  const a = attempt("a","2026-12-03",[ans("1",false),ans("2",false),ans("3",null)]);
  const b = attempt("b","2026-12-05",[ans("1",true),ans("4",false)]);
  const recs = recommendations([a,b]);
  assert.equal(recs.length,1);
  assert.equal(recs[0].percentage,25);
  assert.equal(recs[0].affectedQuestions,3);
  assert.equal(recs[0].priority,"high");
  assert.equal(recs[0].sampleSize,"adequate");
  assert.deepEqual(recommendations([attempt("c","2026-12-06",[ans("1",true)])]),[]);
  assert.equal(recommendations([attempt("d","2026-12-07",[ans("1",false)])])[0].sampleSize,"limited");
});

test("ranking uses best distinct simulation, anonymized name, no student id, no orphan", () => {
  const student = [{id:"1",name:"Ana Exemplo"},{id:"2",name:"Bruno Teste"},{id:"3",name:"Carol"}];
  const row = (studentId,simulationId,answers)=>({studentId,simulationId,answers:answers.map((a,i)=>ans(i,a))});
  const result = calculateRanking(student,[
    row("1","x",[true,false]),
    row("1","x",[true,true]),
    row("1","x",[true,true]),
    row("2","x",[true,true]),
    row("2","y",[true,false,false,false]),
    row("no-user","x",[true,true,true,true]),
  ],"1");
  assert.equal(result.myRank,1);
  assert.equal(result.ranking[0].displayName,"Ana E.");
  assert.equal(result.ranking[0].totalCorrect,2);
  assert.equal(result.ranking[0].accuracy,100);
  assert.equal(result.ranking[0].attempts,1);
  assert.equal(result.ranking[0].isCurrentStudent,true);
  assert.equal(result.ranking[0].studentId,undefined);
  assert.equal(result.ranking[1].accuracy,62.5);
  assert.equal(result.ranking[1].totalCorrect,3);
  assert.equal(result.ranking.length,2);
});

test("ranking service queries actual monthly window and returns honest empty state", async () => {
  const db = {staffAudit:{findMany:async()=>[]},attempt:{findMany:async q=>{
    assert.equal(q.where.registeredAt.gte.toISOString(),"2026-12-01T03:00:00.000Z");
    assert.equal(q.where.registeredAt.lt.toISOString(),"2027-01-01T03:00:00.000Z");
    return [];
  }},student:{findMany:async ()=>{ throw new Error("No reason to query students"); }}};
  const result = await getStudentRanking(db,{id:"1"},new Date("2026-12-23"));
  assert.deepEqual(result.ranking,[]);
  assert.equal(result.myRank,null);
  assert.match(result.period.label,/dezembro/);
});

test("Express route handlers require a valid session and respect plan analytics gates", async () => {
  const crypto = require("node:crypto");
  process.env.JWT_SECRET = "test-only-analytics-fixture-secret-32bytes";
  process.env.JWT_EXPIRES_IN = "1h";
  const { issueSessionToken } = require("../src/services/sessionJwt");
  const { token } = issueSessionToken("student");
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const prismaPath = require.resolve("../src/db/prisma");
  const fixture = {
    ...attempt("1",new Date().toISOString(),[ans("1",false)]),
    studentId:"student",simulationId:"sim",simulation:{publicId:"public-sim",title:"Simulado"},
  };
  let planActive = "FREE";
  // Intercept only the Prisma singleton; real route, middleware and session
  // lookup code execute against a disposable in-memory fixture.
  require.cache[prismaPath] = { id:prismaPath, filename:prismaPath, loaded:true, exports:{
    staffAudit:{findMany:async()=>[]},
    studentSession:{findUnique:async q => q.where.tokenHash === hash ? {id:"session",expiresAt:new Date(Date.now()+60000),student:{id:"student",name:"Ana Exemplo",status:"ACTIVE",role:"STUDENT",planActive}} : null},
    asaasPayment:{count:async()=>0},
    attempt:{findMany:async () => [fixture],count:async ()=>1,groupBy:async ()=>[{simulationId:"sim"}]},
    student:{findMany:async () => [{id:"student",name:"Ana Exemplo"}]},
    simulation:{
      findMany:async q => { assert.deepEqual(q.select.questions,{select:{id:true}}); assert.equal(q.where.reviewStatus,"APPROVED"); assert.equal(q.select.reviewedBy,undefined); return [{id:"sim",questions:[{id:"q1"}]}]; },
      findFirst:async q => q.where.published ? {id:"sim",publicId:"public-sim",requiredPlan:"PREMIUM"} : null,
      findUnique:async () => ({id:"sim",questions:[{id:"q1",statement:"Question"}]}),
    },
  }};
  const app = require("../src/app");
  // Invoke the registered Express route stack directly; no listening socket
  // or network access is required for this integration test.
  const invoke = async(path, authorized) => {
    const layer = app.router.stack.find(l=>l.route?.path === path);
    assert.ok(layer, "Expected registered route " + path);
    const req = {get:name => name === "authorization" && authorized ? "Bearer " + token : ""};
    let status = 200, body;
    const res = {status:value=>{status=value;return res;},json:value=>{body=value;return res;}};
    let i = 0, failure;
    const next = async error => {
      if (error) { failure=error; return; }
      const handler=layer.route.stack[i++]?.handle;
      if (handler) await handler(req,res,next);
    };
    await next(); if (failure) throw failure;
    return {status,body};
  };
  try {
    assert.equal((await invoke("/api/student/results",false)).status,401);
    assert.equal((await invoke("/api/student/ranking",false)).status,401);
    const get = async(path)=> {
      const response = await invoke(path,true);
      assert.equal(response.status,200);
      return response.body;
    };
    const { findSimulationCatalog, findSimulationExam } = require("../src/services/SimulationService");
    assert.deepEqual((await findSimulationCatalog())[0].questions,[{id:"q1"}]);
    assert.deepEqual((await findSimulationExam("public-sim",{id:"student",planActive:"FREE"})).questions,[]);
    assert.deepEqual((await findSimulationExam("public-sim",{id:"student",planActive:"PRO"})).questions,[]);
    assert.equal((await findSimulationExam("public-sim",{id:"student",planActive:"PREMIUM"})).questions[0].statement,"Question");
    const free = (await get("/api/student/results")).results;
    assert.equal(free.plan,"free");
    assert.equal(free.quota.remaining,1);
    assert.deepEqual(free.triByArea,[]);
    assert.equal(free.simulationsHistory[0].totalCorrect,0);
    assert.equal(free.simulationsHistory[0].totalQuestions,1);
    assert.equal(free.simulationsHistory[0].durationSeconds,120);
    assert.equal(free.simulationsHistory[0].score,undefined);
    assert.equal(free.monthly,null);
    assert.deepEqual(free.subjectsPerformance,[]);
    planActive="PRO";
    const pro = (await get("/api/student/results")).results;
    assert.equal(pro.plan,"pro");
    assert.equal(pro.monthly.current.attempts,1);
    assert.equal(pro.subjectsPerformance[0].name,"Matemática");
    assert.deepEqual(pro.recommendations,[]);
    planActive="PREMIUM";
    const premium = (await get("/api/student/results")).results;
    assert.equal(premium.plan,"premium");
    assert.equal(premium.recommendations.length,1);
    const rank = await get("/api/student/ranking");
    assert.equal(rank.myRank,1);
    assert.equal(rank.bestRank,1);
    assert.equal(rank.ranking[0].displayName,"Ana E.");
    assert.equal(rank.ranking[0].email,undefined);
  } finally {


    delete require.cache[prismaPath];
  }
});

test("Premium best position is recalculated only in months with real attempts", async () => {
  const users = [{id:"myself",name:"Ana Exemplo",nickname:"Aster"},{id:"1",name:"Um Exemplo"},{id:"2",name:"Dois Exemplo"}];
  const row = (studentId,simulationId,correct)=>({studentId,simulationId,answers:Array.from({length:10},(_,i)=>ans(i,i<correct))});
  const dec = [row("1","a",10),row("2","a",8),row("myself","a",4)];
  const nov = [row("1","a",10),row("myself","a",7)];
  const dates = [{registeredAt:new Date("2026-11-12T03:00:00Z")},{registeredAt:new Date("2026-11-23T03:00:00Z")}];
  let historyQueries = 0, monthQueries = 0;
  const db = {
    staffAudit:{findMany:async()=>[]},
    attempt:{findMany:async q=>{
      if(q.where.studentId) {
        historyQueries++;
        assert.equal(q.where.studentId,"myself");
        assert.equal(q.where.registeredAt.lt.toISOString(),"2026-12-01T03:00:00.000Z");
        return dates;
      }
      monthQueries++;
      return q.where.registeredAt.gte.getUTCMonth() === 11 ? dec : nov;
    }},
    student:{findMany:async q=>{assert.equal(q.select.nickname,true); return users;}},
  };
  let result=await getStudentRanking(db,{id:"myself",planActive:"PREMIUM"},new Date("2026-12-23"));
  assert.equal(result.myRank,3);
  assert.equal(result.bestRank,2);
  assert.equal(result.ranking[2].displayName,"Aster");
  assert.equal(historyQueries,1);
  assert.equal(monthQueries,2);
  result=await getStudentRanking(db,{id:"myself",planActive:"PRO"},new Date("2026-12-23"));
  assert.equal(result.myRank,3);
  assert.equal(result.bestRank,null);
  assert.equal(historyQueries,1);
});

test("best position is null with no valid recorded attempts", async () => {
  const result=await getStudentRanking({
    staffAudit:{findMany:async()=>[]},
    attempt:{findMany:async ()=>[]},
    student:{findMany:async ()=>{throw new Error("No valid candidates");}},
  },{id:"inactive",planActive:"PREMIUM"},new Date("2026-12-23"));
  assert.equal(result.myRank,null);
  assert.equal(result.bestRank,null);
});

test("ranking shares equal averages without using volume; unequal exams have equal weight", () => {
  const users = [{id:"a",name:"A One"},{id:"b",name:"B Two"},{id:"c",name:"C Three"}];
  const row=(studentId,simulationId,total,correct)=>({studentId,simulationId,answers:Array.from({length:total},(_,i)=>ans(i,i<correct))});
  const result=calculateRanking(users,[
    row("a","1",100,100),row("a","2",2,0),
    row("b","1",4,2),
    row("c","1",5,2),row("c","1",5,1),
  ],"a");
  assert.deepEqual(result.ranking.map(r=>[r.accuracy,r.rank]),[[50,1],[50,1],[40,3]]);
});


test("public ranking excludes test accounts and synthetic attempts without deleting them", async () => {
  const users=[{id:"real",name:"Real Student"},{id:"qa",name:"QA Student"},{id:"owner",name:"Owner Tester"}];
  const row=(id,studentId,correct)=>({id,studentId,simulationId:id,answers:Array.from({length:10},(_,i)=>ans(i,i<correct))});
  const attempts=[row("genuine","real",6),row("qa-attempt","qa",10),row("synthetic","owner",10),row("genuine-owner","owner",5)];
  const db={staffAudit:{findMany:async()=>[{targetType:"Student",targetId:"qa"},{targetType:"Attempt",targetId:"synthetic"}]},attempt:{findMany:async q=>{
    assert.deepEqual(q.where.studentId,{notIn:["qa"]});assert.deepEqual(q.where.id,{notIn:["synthetic"]});return attempts;
  }},student:{findMany:async q=>users.filter(u=>q.where.id.in.includes(u.id))}};
  const result=await getStudentRanking(db,{id:"owner",planActive:"FREE"},new Date("2026-12-26"));
  assert.equal(result.myRank,2);assert.deepEqual(result.ranking.map(x=>x.accuracy),[60,50]);
  const qa=await getStudentRanking(db,{id:"qa",planActive:"FREE"},new Date("2026-12-26"));
  assert.equal(qa.myRank,null);
  assert.equal(qa.eligibility,"test_account");
  assert.equal(qa.participantCount,2);
  assert.ok(qa.ranking.every(row=>!row.isCurrentStudent));
  assert.equal(result.eligibility,"eligible");
});

test("whole-period summary, subject rows and raw history reconcile every question and duration",()=>{
 const a={...attempt("old-enem","2026-12-03",Array.from({length:108},(_,i)=>ans("old"+i,i<8?true:null,"","GERAL"))),simulation:{subject:"GERAL",enemYear:2005},startedAt:new Date("2026-12-03T12:00:00Z"),finishedAt:new Date("2026-12-03T12:01:10Z")};
 const b={...attempt("math","2026-12-04",Array.from({length:12},(_,i)=>ans("math"+i,i<4?true:false,"","MATEMATICA"))),simulation:{subject:"MATEMATICA"},startedAt:new Date("2026-12-04T12:00:00Z"),finishedAt:new Date("2026-12-04T12:01:05Z")};
 const total=summarize([a,b]),groups=subjectsPerformance([a,b]);
 assert.equal(total.totalCorrect,12);assert.equal(total.totalQuestions,120);assert.equal(total.totalAnswered,20);assert.equal(total.averageHitRate,10);assert.equal(total.durationSeconds,135);
 assert.equal(groups.reduce((sum,row)=>sum+row.totalQuestions,0),total.totalQuestions);
 assert.equal(groups.reduce((sum,row)=>sum+row.totalCorrect,0),total.totalCorrect);
 const general=groups.find(row=>row.unclassified);assert.equal(general.name,"Geral");assert.equal(general.totalQuestions,108);assert.equal(general.totalCorrect,8);assert.equal(general.percent,7.4);
 const subject=groups.find(row=>row.name==="Matemática");assert.equal(subject.totalQuestions,12);assert.equal(subject.totalCorrect,4);assert.equal(subject.percent,33.3);
 const monthly=summarizeMonthly([a,b],new Date("2026-12-20"));assert.deepEqual(monthly.current,total);
 // A question tagged Geral in a specifically recorded mathematics simulation is
 // counted as mathematics, while historically unclassified general exams stay Geral.
 const known={...b,answers:[ans("q",true,"","GERAL")]};
 assert.equal(subjectsPerformance([known])[0].name,"Matemática");
});
test("normal personal students join the monthly ranking across every plan; QA exclusion still holds",async()=>{
 const rows=[{id:"free-attempt",studentId:"ordinary",simulationId:"sim",answers:[ans("q",true),ans("blank",null)]}];
 const db={staffAudit:{findMany:async()=>[]},attempt:{findMany:async q=>{assert.equal(q.where.institutionId,null);return rows;}},student:{findMany:async()=>[{id:"ordinary",name:"Pessoa Sintética"}]}};
 for(const planActive of ["FREE","PRO","PREMIUM"]){
  const response=await getStudentRanking(db,{id:"ordinary",planActive},new Date("2026-12-20"),{pageSize:30});
  assert.equal(response.eligibility,"eligible");assert.equal(response.myRank,1);assert.equal(response.myEntry.accuracy,50);assert.equal(response.myEntry.totalCorrect,1);assert.equal(response.participantCount,1);assert.equal(response.ranking.length,1);
 }
});
