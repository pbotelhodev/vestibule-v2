const test=require("node:test"),assert=require("node:assert/strict");
const t=require("../src/services/enemTri");
const staff=require("../src/services/StaffSimulationService");
test("official INEP data contains all verified years and correctly separates foreign-language variants",()=>{
 assert.deepEqual(t.years,[2017,2018,2019,2020,2021,2022,2023,2024,2025]);
 const en=t.findItem("2024:1395:1:0"),es=t.findItem("2024:1395:1:1");
 assert.equal(en.id,"61929");assert.equal(en.a,5.00865);assert.equal(en.correct,"C");assert.equal(en.language,"Inglês");
 assert.equal(es.language,"Espanhol");assert.notEqual(es.id,en.id);
 assert.equal(t.findItem("2024:1395:1:-"),null);assert.equal(t.findItem("../manifest"),null);
 assert.ok(t.proofOptions(2025).length>100);assert.ok(t.proofItems(2024,"1395").length>=45);
 assert.throws(()=>t.proofOptions(2016),{statusCode:400});
});
const mt=t.proofOptions(2024).find(p=>p.area==="MT"),items=t.proofItems(2024,mt.code);
const row=(item,correct)=>({ref:item.ref,correct,correctLetter:item.correct});
test("TRI estimates reflect item response patterns and require calibrated sample",()=>{
 const ten=items.slice(0,10);
 const none=t.estimateTri(2024,ten.map(i=>row(i,false)),true);
 const all=t.estimateTri(2024,ten.map(i=>row(i,true)),true);
 assert.ok(all.areas[0].score>none.areas[0].score);assert.ok(all.areas[0].uncertainty>0);
 assert.equal(all.areas[0].questions,10);assert.equal(all.areas[0].partial,true);
 assert.equal(t.estimateTri(2024,ten.slice(0,9).map(i=>row(i,true))).areas.length,0);
 assert.equal(t.estimateTri(null,ten.map(i=>row(i,true))),null);
 const distinct=t.estimateTri(2024,[...ten.map(i=>row(i,true)),row(ten[0],true)],false);
 assert.equal(distinct.areas[0].questions,10);assert.equal(distinct.areas[0].difficulty,undefined);
 assert.equal(t.estimateTri(2024,ten.map(i=>({...row(i,true),correctLetter:"Z"}))).areas.length,0);
});
test("official gabarito, edition, caderno and duplicates validated",()=>{
 const item=items[0],alternatives="ABCDE".split("").map(letter=>({letter,text:letter,isCorrect:letter===item.correct}));
 assert.equal(t.normalizeRef(item.ref,alternatives,"Questão"),item.ref);
 assert.throws(()=>t.normalizeRef(item.ref,alternatives.map(a=>({...a,isCorrect:a.letter!==item.correct})),"Questão"),{statusCode:400});
 const q=i=>({enemItemRef:i.ref,alternatives:"ABCDE".split("").map(letter=>({letter,isCorrect:letter===i.correct}))});
 assert.throws(()=>t.validateTriExam(2023,[q(item)],"PRO"),{statusCode:400});
 assert.throws(()=>t.validateTriExam(2024,[q(item),q(item)],"PRO"),{statusCode:400});
 assert.doesNotThrow(()=>t.validateTriExam(2024,items.slice(0,2).map(q),"PRO"));
 const normalized=staff.normalizeSimulation({title:"ENEM",subject:"GERAL",requiredPlan:"PRO",timePerQuestionsSecond:100,enemYear:2024,questions:[{statement:"Questão de teste",subject:"MATEMATICA",topic:"Funções",enemItemRef:item.ref,alternatives}]});
 assert.equal(normalized.questions[0].enemItemRef,item.ref);assert.equal(normalized.enemYear,2024);
});
test("history excludes Free and only eligible all-five official exams show paid TRI",()=>{
 const make=(id,correct)=>({id,finishedAt:new Date(),simulation:{enemYear:2024,requiredPlan:"PRO",questions:items.slice(0,10).map(i=>({enemItemRef:i.ref,_count:{alternatives:5}}))},answers:items.slice(0,10).map(i=>({question:{enemItemRef:i.ref},alternative:{isCorrect:correct}}))});
 const basic=t.summarizeTri([make("latest",true),make("earlier",false)],false);
 assert.deepEqual(basic,[]);
 const paid=t.summarizeTri([make("latest",true),make("earlier",false)],true);
 assert.equal(paid[0].history.length,2);assert.equal(paid[0].latest.attemptId,"latest");
 assert.equal(paid[0].history[0].attemptId,"earlier");
});
 
test("TRI refuses Free, non-ENEM and mixed alternative counts",()=>{
 const item=items[0],question={enemItemRef:item.ref,alternatives:"ABCDE".split("").map(letter=>({letter,isCorrect:letter===item.correct}))};
 for(const plan of ["FREE",undefined])assert.throws(()=>t.validateTriExam(2024,[question],plan),{statusCode:400});
 assert.throws(()=>t.validateTriExam(null,[question],"PRO"),{statusCode:400});
 assert.throws(()=>t.validateTriExam(2024,[question,{alternatives:question.alternatives.slice(0,4)}],"PREMIUM"),{statusCode:400});
 assert.equal(t.canUseTriForSimulation({enemYear:2024,requiredPlan:"FREE",questions:[question]}),false);
 assert.equal(t.canUseTriForSimulation({enemYear:null,requiredPlan:"PRO",questions:[question]}),false);
 assert.equal(t.canUseTriForSimulation({enemYear:2024,requiredPlan:"PRO",questions:[question,{alternatives:question.alternatives.slice(0,4)}]}),false);
 assert.equal(t.canUseTriForSimulation({enemYear:2024,requiredPlan:"PREMIUM",questions:[question]}),true);
});