const test = require("node:test");
const assert = require("node:assert/strict");
const {normalizeLead,createLead}=require("../src/services/EnterpriseLeadService");
const fixture={
  institutionName:"  Escola   Fictícia  ",cnpj:"12.345.678/0001-00",city:"  Montes Claros ",
  studentCount:"100",representativeName:"  Responsável de Teste ",role:"Direção",
  email:" TESTE@EXAMPLE.INVALID ",institutionEmail:" DIRECAO@EXAMPLE.INVALID ",whatsapp:"(38) 99999-0000",
  moduleIds:["redacao","simulados"],billingCycle:"annual",
};

test("lead normalizes inputs and prices annual quote in integer cents", () => {
  const lead=normalizeLead({...fixture,total:0,pricePerStudent:0,status:"CLOSED"});
  assert.equal(lead.institutionName,"Escola Fictícia");
  assert.equal(lead.cnpj,"12345678000100");
  assert.equal(lead.email,"teste@example.invalid");
  assert.equal(lead.institutionEmail,"direcao@example.invalid");
  assert.equal(lead.whatsapp,"+5538999990000");
  assert.equal(lead.studentCount,100);
  assert.deepEqual(lead.moduleIds,["simulados","redacao"]);
  assert.equal(lead.monthlyTotalCents,90000);
  assert.equal(lead.totalCents,972000);
  assert.equal(lead.annualDiscountPercent,10);
  assert.equal(lead.status,undefined);
});

test("base only monthly quote allows omitted optional fields",()=>{
  const lead=normalizeLead({...fixture,billingCycle:"monthly",moduleIds:["provas"],city:"",role:"",cnpj:"  "});
  assert.equal(lead.monthlyTotalCents,70000);
  assert.equal(lead.totalCents,70000);
  assert.equal(lead.annualDiscountPercent,0);
  assert.equal(lead.cnpj,null);
  assert.equal(lead.city,"");
  assert.equal(lead.role,"");
});

test("all five module prices are authoritative and integer safe for maximum",()=>{
  const lead=normalizeLead({...fixture,studentCount:100000,moduleIds:["simulados","provas","relatorios","questoes","redacao"]});
  assert.equal(lead.pricePerStudentCents,1600);
  assert.equal(lead.totalCents,1728000000);
});

test("invalid contact, quantities, cycles, unknown or repeated modules are rejected before persistence",async()=>{
  for(const patch of [
    {whatsapp:""}, {whatsapp:"+1 212 555 0000"}, {whatsapp:"foo 38 99999 0000"},
    {cnpj:"123"}, {studentCount:0}, {studentCount:19}, {studentCount:1.2}, {studentCount:100001}, {studentCount:"1e2"},
    {email:"nope"}, {institutionEmail:"nope"}, {institutionEmail:undefined}, {institutionEmail:"teste@example.invalid",role:"Supervisor(a)"}, {billingCycle:"weekly"}, {moduleIds:["unknown"]}, {moduleIds:["provas","provas"]},
    {moduleIds:"provas"},{moduleIds:[]},{moduleIds:["redacao"]}, {institutionName:" "}, {representativeName:" "},
  ]){
    await assert.rejects(()=>createLead({enterpriseLead:{create:()=>{throw Error("Unexpected DB write");}}},{...fixture,...patch}),{status:400});
  }
});

test("normalizes Brazilian numbers with or without country code",()=>{
  for(const whatsapp of ["+55 (38) 99999-0000","5538999990000","38999990000"]){
    assert.equal(normalizeLead({...fixture,whatsapp}).whatsapp,"+5538999990000");
  }
  assert.equal(normalizeLead({...fixture,whatsapp:"3833330000"}).whatsapp,"+553833330000");
});

test("valid lead is persisted only once and receipt exposes only own contact and authoritative price",async()=>{
  let calls=0;
  const result=await createLead({enterpriseLead:{create:async q=>{
    calls++;
    assert.deepEqual(q.select,{id:true});
    assert.equal(q.data.city,"Montes Claros");
    assert.equal(q.data.totalCents,972000);
    return {id:"fixture-receipt"};
  }}},fixture);
  assert.equal(calls,1);
  assert.equal(result.receiptId,"fixture-receipt");
  assert.deepEqual(result.contact,{representativeName:"Responsável de Teste",email:"teste@example.invalid",institutionEmail:"direcao@example.invalid",whatsapp:"+5538999990000"});
  assert.equal(result.pricing.total,9720);
  assert.equal(result.pricing.monthlyTotal,900);
  assert.deepEqual(Object.keys(result),["receiptId","contact","pricing"]);
});

test("registered lead route sends no-store and 201, invalid request cannot create",async()=>{
  const path=require.resolve("../src/db/prisma");
  let created=0;
  require.cache[path]={id:path,filename:path,loaded:true,exports:{enterpriseLead:{create:async()=>{created++;return {id:"receipt-test"};}}}};
  try {
    const router=require("../src/routes/EnterpriseRoute");
    const layers=router.stack.filter(l=>l.route);
    assert.equal(layers.length,2);
    const leadLayer=layers.find(l=>l.route.path==="/lead");
    assert.ok(layers.some(l=>l.route.path==="/cep/:cep"&&l.route.methods.get));
    assert.deepEqual(Object.keys(leadLayer.route.methods),["post"]);
    assert.equal(leadLayer.route.stack.length,2); // rate-limit middleware plus handler
    const handler=leadLayer.route.stack.at(-1).handle;
    const invoke=async body=>{
      const output={};
      const res={set:(k,v)=>{output[k]=v;return res;},status:v=>{output.status=v;return res;},json:v=>{output.body=v;return res;}};
      await handler({body},res,error=>{throw error;});
      return output;
    };
    const valid=await invoke(fixture);
    assert.equal(valid.status,201);
    assert.equal(valid["Cache-Control"],"no-store");
    assert.equal(valid.body.receiptId,"receipt-test");
    assert.equal((await invoke({})).status,400);
    assert.equal(created,1);
  }finally {delete require.cache[path];}
});

test("one assessment modality is required and included; both add three reais",()=>{
  for(const moduleIds of [["simulados"],["provas"]]){
    const result=normalizeLead({...fixture,moduleIds,billingCycle:"monthly"});
    assert.deepEqual(result.moduleIds,moduleIds);
    assert.equal(result.modulePricePerStudentCents,0);
    assert.equal(result.pricePerStudentCents,700);
  }
  const both=normalizeLead({...fixture,moduleIds:["simulados","provas"],billingCycle:"monthly"});
  assert.equal(both.pricePerStudentCents,1000);
  assert.equal(both.modulePricePerStudentCents,300);
  for(const addon of ["redacao","questoes"]){
    const quote=normalizeLead({...fixture,moduleIds:["simulados",addon],billingCycle:"monthly"});
    assert.equal(quote.pricePerStudentCents,900);
    assert.equal(quote.modulePricePerStudentCents,200);
  }
  const ai=normalizeLead({...fixture,moduleIds:["simulados","redacao_ia"],billingCycle:"monthly"});
  assert.equal(ai.pricePerStudentCents,1100);
  assert.throws(()=>normalizeLead({...fixture,moduleIds:["simulados","redacao","redacao_ia"]}),{status:400});
  const result=normalizeLead({...fixture,moduleIds:["simulados","provas","relatorios","questoes","redacao"],billingCycle:"annual"});
  assert.equal(result.pricePerStudentCents,1600);
  assert.equal(result.monthlyTotalCents,160000);
  assert.equal(result.totalCents,1728000);
});
test("structured school address and standard representative role are saved without granting access", async()=>{
 const address={zipCode:"39400-001",street:"Rua Exemplo",number:"10",city:"Montes Claros",state:"MG"};
 const lead=normalizeLead({...fixture,address,role:"Supervisor(a)"});
 assert.equal(lead.city,"Montes Claros / MG");
 assert.deepEqual(lead.address,{...address,zipCode:"39400001"});
 assert.equal(lead.role,"Supervisor(a)");
 assert.throws(()=>normalizeLead({...fixture,address,role:"ADMIN"}),{status:400});
 assert.throws(()=>normalizeLead({...fixture,address:{...address,state:"XX"},role:"Diretor(a)"}),{status:400});
});


test("public enterprise offering hides AI while off without changing existing contract modules",()=>{
 const {validatePublicOffer}=require("../src/routes/EnterpriseRoute");
 assert.throws(()=>validatePublicOffer({moduleIds:["simulados","redacao_ia"]},()=>false),{status:400});
 assert.doesNotThrow(()=>validatePublicOffer({moduleIds:["simulados","redacao"]},()=>false));
 assert.doesNotThrow(()=>validatePublicOffer({moduleIds:["simulados","redacao_ia"]},()=>true));
});
