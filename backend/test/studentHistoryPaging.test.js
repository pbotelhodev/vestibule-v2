const test=require('node:test');
const assert=require('node:assert/strict');
const {getSimulationAttempts}=require('../src/services/AttemptService');
const {getStudentHistoryPage}=require('../src/services/StudentResultsService');
const {listOwnSupport}=require('../src/services/StudentSupportService');
test('per-exam history only retrieves selected personal batch and returns retry access',async()=>{
 const db={student:{findUnique:async()=>({id:'student',role:'STUDENT',status:'ACTIVE',planActive:'PREMIUM',planExpiresAt:new Date('2099-01-01')})},simulation:{findUnique:async()=>({id:'exam',ownerInstitutionId:null,published:true,reviewStatus:'APPROVED',requiredPlan:'FREE',_count:{questions:1}})},attempt:{findMany:async q=>{assert.equal(q.skip,30);assert.equal(q.take,30);assert.equal(q.where.institutionId,null);return [{id:'a',answers:[{alternative:{isCorrect:true}}]}];},count:async()=>72}};
 const page=await getSimulationAttempts('exam',{id:'student'},db,{personalOnly:true,query:{page:2,pageSize:30}});
 assert.equal(page.total,72);assert.equal(page.items[0].percentage,100);assert.equal(page.attemptAccess.canRetry,true);
});
test('performance history retrieves only requested page separately from aggregate',async()=>{
 const db={attempt:{findMany:async q=>{assert.equal(q.skip,100);assert.equal(q.take,50);assert.deepEqual(q.where,{studentId:'student',deletedAt:null,institutionId:null,simulation:{ownerInstitutionId:null}});return [{id:'a',simulation:{publicId:'exam',title:'Exam'},answers:[]}];},count:async q=>{assert.deepEqual(q.where,{studentId:'student',deletedAt:null,institutionId:null,simulation:{ownerInstitutionId:null}});return 200;}}};
 const page=await getStudentHistoryPage({id:'student'},{page:3,pageSize:50},db);assert.equal(page.total,200);assert.equal(page.items[0].publicId,'exam');
});
test('support list pages own ticket history while preserving eligible invoices',async()=>{
 const db={student:{findFirst:async()=>({id:'student'})},supportTicket:{findMany:async q=>{assert.equal(q.skip,100);assert.equal(q.take,100);assert.equal(q.where.subjectId,'student');assert.equal(q.where.createdBy,'student');return [{id:'ticket'}];},count:async()=>140},billingInvoice:{findMany:async()=>[]}};
 const page=await listOwnSupport(db,'student',new Date(),{page:2,pageSize:100});assert.equal(page.total,140);assert.deepEqual(page.items,[{id:'ticket'}]);assert.deepEqual(page.eligibleInvoices,[]);
});
