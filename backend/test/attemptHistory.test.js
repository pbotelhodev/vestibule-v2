const test=require("node:test");
const assert=require("node:assert/strict");
const {getSimulationAttempts}=require("../src/services/AttemptService");
test("attempt history calculates actual percentage and correct count without exposing answers",async()=>{
 const db={
  student:{findUnique:async()=>({id:"student",role:"STUDENT",status:"ACTIVE",planActive:"FREE"})},
  simulation:{findUnique:async q=>{assert.equal(q.where.publicId,"exam");return {id:"sim",_count:{questions:3}}}},
  attempt:{findMany:async q=>{
   assert.deepEqual(q.where,{studentId:"student",simulationId:"sim",deletedAt:null});
   assert.deepEqual(q.select.answers,{select:{alternative:{select:{isCorrect:true}}}});
   return [{id:"a",finishedReason:"MANUAL",answers:[{alternative:{isCorrect:true}},{alternative:{isCorrect:false}},{alternative:null}]}];
  }}
 };
 assert.deepEqual(await getSimulationAttempts("exam",{id:"student"},db),[{id:"a",finishedReason:"MANUAL",totalQuestions:3,correctAnswers:1,percentage:33.33}]);
});
