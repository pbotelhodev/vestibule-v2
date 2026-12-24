const {test}=require("node:test"),assert=require("node:assert/strict");
const {normalizeSimulation,updateSimulation}=require("../src/services/StaffSimulationService");
const {rasterDataUrl}=require("../src/services/simulationReferences");
const question=()=>({statement:"Enunciado",subject:"MATEMATICA",topic:"Referência",alternatives:[{text:"A",isCorrect:true},{text:"B",isCorrect:false}]});
const fixture=()=>({title:"Caderno",subject:"MATEMATICA",requiredPlan:"FREE",timePerQuestionsSecond:120,questions:[question(),question(),question()]});
const note=(patch={})=>({from:1,to:3,title:"Convenções",text:"N = números naturais",imageUrl:null,imageAlt:null,...patch});
const png="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3QAAAABJRU5ErkJggg==";
test("a simulation supports scoped, ordered text and raster notes without extra questions",()=>{
 const data=normalizeSimulation({...fixture(),references:[note({from:2,to:null,text:null,imageUrl:png}),note()]});
 assert.equal(data.questions.length,3);assert.equal(data.references.length,2);
 assert.equal(data.references[0].from,1);assert.equal(data.references[1].imageUrl,png);
 assert.equal(data.references[1].to,null);
 assert.ok(rasterDataUrl(png,"Nota").size>0);
});
test("reference ranges and media are validated and empty notes rejected",()=>{
 for(const patch of [{from:0},{from:4},{to:4},{from:2,to:1},{text:" ",imageUrl:null},{imageUrl:"javascript:alert(1)"},{imageUrl:"https://127.0.0.1/a.png"},{imageUrl:"data:image/svg+xml;base64,PHN2Zz4="},{imageUrl:"data:image/png;base64,AAAA"}]){
  assert.throws(()=>normalizeSimulation({...fixture(),references:[note(patch)]}),{statusCode:400});
 }
 assert.equal(normalizeSimulation({...fixture(),references:[note({imageUrl:"https://example.org/a.png"})]}).references[0].imageUrl,"https://example.org/a.png");
});
test("references cannot be edited after attempts and old ranges cannot be silently orphaned",async()=>{
 const admin={studentId:"reviewer",active:true,role:"ADMIN",roles:["ADMIN"]};
 const current={...fixture(),id:"sim",published:false,reviewStatus:"DRAFT",references:[note()],_count:{attempts:1}};
 const tx={$queryRaw:async()=>{},simulation:{findUnique:async()=>current}};
 const db={$transaction:async fn=>fn(tx)};
 await assert.rejects(()=>updateSimulation(db,"sim",{references:[note({title:"Other"})]},admin),{statusCode:409});
 current._count.attempts=0;
 await assert.rejects(()=>updateSimulation(db,"sim",{questions:[question()]},admin),{statusCode:400});
});
