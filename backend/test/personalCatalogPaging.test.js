const {test}=require('node:test');
const assert=require('node:assert/strict');
const {findPersonalCatalogPage}=require('../src/services/SimulationService');
test('personal catalog queries bounded pages, preserves personal scope and returns counts',async()=>{
 const requests=[];
 const db={asaasPayment:{count:async()=>0},attempt:{count:async()=>0},simulation:{findMany:async args=>{requests.push(args);return [{id:'s',publicId:'p',requiredPlan:'FREE',ownerInstitutionId:null,_count:{questions:12,attempts:0}}];},count:async()=>70}};
 const page=await findPersonalCatalogPage(db,{id:'student',planActive:'FREE'}, {page:'2',pageSize:'50',search:'MATEMÁTICA',status:'available'});
 assert.equal(requests[0].skip,50);assert.equal(requests[0].take,50);
 assert.equal(requests[0].where.AND[0].ownerInstitutionId,null);
 assert.equal(requests[0].select._count.select.attempts.where.institutionId,null);
 assert.equal(page.items[0].questionCount,12);assert.equal(page.total,70);assert.equal(page.pageSize,50);assert.equal(page.items[0].canStart,true);
});
