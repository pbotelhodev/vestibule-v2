const test = require("node:test");
const assert = require("node:assert/strict");
const { listReviewQueue, markReviewed } = require("../src/services/reviewQueue");
const premium = { id:"owner", planActive:"PREMIUM" };
test("queue shows only original pending flags on finished owner attempts and never exposes correctness",async()=>{
 let where;
 const fixture={id:"answer",attempt:{id:"attempt",finishedAt:new Date(0),simulation:{publicId:"sim",title:"Simulado"}},question:{id:"q",order:1,subject:"MATEMATICA",topic:"Funções",statement:"Pergunta"}};
 const db={attemptAnswer:{findMany:async args=>{where=args.where;assert.equal(args.select.alternative,undefined);return [fixture]}}};
 const rows=await listReviewQueue(db,premium);
 assert.equal(where.attempt.studentId,"owner");assert.equal(where.markedForReview,true);assert.equal(where.reviewedAt,null);assert(where.attempt.finishedAt.lte instanceof Date);
 assert.equal(rows[0].attemptId,"attempt");assert.equal(rows[0].excerpt,"Pergunta");assert.equal(rows[0].correctAnswer,undefined);
});
test("review mutation is scoped to owner and updates only reviewedAt, preserving original flag",async()=>{
 const db={attemptAnswer:{updateMany:async args=>{assert.equal(args.where.id,"answer");assert.equal(args.where.attempt.studentId,"owner");assert.equal(args.where.markedForReview,true);assert.equal(args.where.reviewedAt,null);assert.deepEqual(Object.keys(args.data),["reviewedAt"]);return {count:1}}}};
 await markReviewed(db,premium,"answer");
});
test("cannot view or update queue unless authenticated Premium",async()=>{
 for(const plan of ["free","pro",undefined]){
  await assert.rejects(listReviewQueue({}, {id:"owner",planActive:plan}),{status:403});
  await assert.rejects(markReviewed({}, {id:"owner",planActive:plan},"answer"),{status:403});
 }
 await assert.rejects(listReviewQueue({},null),{status:401});
});
test("foreign or unmarked answers inaccessible; repeated completed review idempotent",async()=>{
 let scope;
 const db={attemptAnswer:{updateMany:async()=>({count:0}),findFirst:async args=>{scope=args.where;return null}}};
 await assert.rejects(markReviewed(db,premium,"foreign"),{status:404});
 assert.equal(scope.attempt.studentId,"owner");assert.equal(scope.markedForReview,true);
 db.attemptAnswer.findFirst=async()=>({reviewedAt:new Date()});
 await markReviewed(db,premium,"already-reviewed");
});

test("authenticated Express queue endpoints persist review and enforce current plan and ownership",async()=>{
  const {createHash}=require("node:crypto");
  process.env.JWT_SECRET="review-test-only-secret-strong-32bytes";process.env.JWT_EXPIRES_IN="1h";
  const {token}=require("../src/services/sessionJwt").issueSessionToken("owner");
  const hash=createHash("sha256").update(token).digest("hex");
  let planActive="PREMIUM",reviewedAt=null;
  const prismaPath=require.resolve("../src/db/prisma");
  const fixture={id:"answer",attempt:{id:"attempt",finishedAt:new Date(0),simulation:{publicId:"sim",title:"Simulado"}},question:{id:"q",order:1,subject:"MATEMATICA",topic:"Funções",statement:"Questão"}};
  require.cache[prismaPath]={id:prismaPath,filename:prismaPath,loaded:true,exports:{
    studentSession:{findUnique:async q=>q.where.tokenHash===hash?{id:"session",expiresAt:new Date(Date.now()+60000),student:{id:"owner",name:"Test",status:"ACTIVE",role:"STUDENT",planActive}}:null},
    attempt:{count:async()=>0},
    attemptAnswer:{findMany:async q=>q.where.attempt.studentId==="owner"&&!reviewedAt?[fixture]:[],updateMany:async q=>{if(q.where.id!=="answer"||q.where.attempt.studentId!=="owner"||reviewedAt)return {count:0};reviewedAt=q.data.reviewedAt;return {count:1}},findFirst:async q=>q.where.id==="answer"&&q.where.attempt.studentId==="owner"?{reviewedAt}:null}
  }};
  try {
    const app=require("../src/app");
    const invoke=async(method,id,authorized=true)=>{
      const path=method==="GET"?"/api/student/review-queue":"/api/student/review-queue/:id";
      const layer=app.router.stack.find(l=>l.route?.path===path);assert(layer);
      const req={get:name=>name==="authorization"&&authorized?"Bearer "+token:"",params:{id}};
      let status=200,body,proceed=false;
      const res={status(code){status=code;return this},json(data){body=data;return this},sendStatus(code){status=code;return this}};
      await layer.route.stack[0].handle(req,res,error=>{if(error)throw error;proceed=true});
      if(proceed)await layer.route.stack[1].handle(req,res,error=>{if(error)throw error});
      return {status,body};
    };
    assert.equal((await invoke("GET",null,false)).status,401);
    assert.equal((await invoke("GET")).body.questions.length,1);
    assert.equal((await invoke("PATCH","foreign")).status,404);
    assert.equal((await invoke("GET")).body.questions.length,1);
    assert.equal((await invoke("PATCH","answer")).status,204);
    assert.equal((await invoke("GET")).body.questions.length,0);
    assert.equal((await invoke("PATCH","answer")).status,204);
    planActive="PRO";assert.equal((await invoke("GET")).status,403);assert.equal((await invoke("PATCH","answer")).status,403);
  } finally {delete require.cache[prismaPath]}
});
