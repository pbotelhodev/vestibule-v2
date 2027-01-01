const {test}=require('node:test');
const assert=require('node:assert/strict');
const { PUBLIC_SCOPE, summarizePublicCatalog, readPublicCatalogSummary } = require('../src/services/PublicCatalogService');
const row=(title,questions,enemYear=null)=>({title,enemYear,_count:{questions}});
test('public landing counts only public personal approved active catalog rows', async()=>{
  const db={simulation:{findMany:async query=>{
    assert.deepEqual(query.where,{published:true,reviewStatus:'APPROVED',deletedAt:null,ownerInstitutionId:null});
    assert.deepEqual(query.select,{title:true,enemYear:true,_count:{select:{questions:true}}});
    return [row('ENEM 2025 — 1º dia',90,2025),row('Matemática — Trigonometria',10),row('FUVEST 2025',90),row('Banco do Brasil 2023',70),row('Rascunho sem questões',0)];
  }}};
  const summary=await readPublicCatalogSummary(db);
  assert.equal(summary.simulations,4);assert.equal(summary.questions,260);assert.equal(summary.enemSimulations,1);
  assert.deepEqual(summary.availableBrands,['bb','enem','fuvest']);
  assert.equal('titles' in summary,false);assert.equal('rows' in summary,false);
  assert.deepEqual(PUBLIC_SCOPE, {published:true,reviewStatus:'APPROVED',deletedAt:null,ownerInstitutionId:null});
});
test('does not infer a planned institution from unrelated names',()=>{
  const summary=summarizePublicCatalog([row('Banco de dados',10),row('Caixa de papelão - geometria',10),row('Matemática',10)]);
  assert.deepEqual(summary.availableBrands,[]);
  assert.equal(summary.enemSimulations,0);
});

test('draft lifecycle leaves public totals unchanged until publication and removes exactly once',async()=>{
  const base={...row('ENEM 2025',90,2025),...PUBLIC_SCOPE};
  const planned={...row('FUVEST 2026',90),...PUBLIC_SCOPE,published:false,reviewStatus:'DRAFT'};
  const records=[base,planned];
  const db={simulation:{findMany:async ({where})=>records.filter(r=>Object.entries(where).every(([k,v])=>r[k]===v))}};
  const counts=async()=>{const {simulations,questions,availableBrands}=await readPublicCatalogSummary(db);return [simulations,questions,availableBrands]};
  assert.deepEqual(await counts(),[1,90,['enem']]);
  planned.reviewStatus='APPROVED';
  assert.deepEqual(await counts(),[1,90,['enem']]);
  planned.published=true;
  assert.deepEqual(await counts(),[2,180,['enem','fuvest']]);
  assert.deepEqual(await counts(),[2,180,['enem','fuvest']]);
  planned.published=false;
  assert.deepEqual(await counts(),[1,90,['enem']]);
  assert.deepEqual(await counts(),[1,90,['enem']]);
});