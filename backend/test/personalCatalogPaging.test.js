const {test}=require('node:test');
const assert=require('node:assert/strict');
const {findPersonalCatalogPage}=require('../src/services/SimulationService');
test('personal catalog queries bounded pages, preserves personal scope and returns counts',async()=>{
 const requests=[];
 const db={asaasPayment:{count:async()=>0},attempt:{count:async()=>0},simulation:{findMany:async args=>{requests.push(args);return [{id:'s',publicId:'p',requiredPlan:'FREE',ownerInstitutionId:null,_count:{questions:12,attempts:0}}];},count:async()=>70}};
 const page=await findPersonalCatalogPage(db,{id:'student',planActive:'FREE'}, {page:'2',pageSize:'50',search:'MATEMÁTICA',status:'available',sort:'recent',subject:'MATEMATICA'});
 assert.equal(requests[0].skip,50);assert.equal(requests[0].take,50);
 assert.equal(requests[0].where.AND[0].ownerInstitutionId,null);
 assert.deepEqual(requests[0].where.AND[2],{subject:"MATEMATICA",enemYear:null});
 assert.deepEqual(requests[0].orderBy,[{reviewedAt:{sort:"desc",nulls:"last"}},{createdAt:"desc"},{id:"asc"}]);
 assert.equal(requests[0].select._count.select.attempts.where.institutionId,null);
 assert.equal(page.items[0].questionCount,12);assert.equal(page.total,70);assert.equal(page.pageSize,50);assert.equal(page.items[0].canStart,true);
});

const {mixedPageSlots,subjectWhere}=require('../src/services/personalCatalogOrder');
test('mixed catalog distributes ENEM and subject buckets across all pages without repeats',()=>{
 const groups=[
  {subject:'GERAL',enemYear:2025,_count:{_all:11}},
  {subject:'GERAL',enemYear:2024,_count:{_all:9}},
  {subject:'MATEMATICA',enemYear:null,_count:{_all:30}},
  {subject:'HISTORIA',enemYear:null,_count:{_all:17}},
  {subject:'GERAL',enemYear:null,_count:{_all:7}},
 ];
 const full=mixedPageSlots(groups,0,100);
 const page1=mixedPageSlots(groups,0,30),page2=mixedPageSlots(groups,30,30),page3=mixedPageSlots(groups,60,30);
 assert.equal(full.total,74);
 assert.deepEqual([...page1.slots,...page2.slots,...page3.slots],full.slots);
 assert.deepEqual(mixedPageSlots([...groups].reverse(),0,100),full);
 assert.equal(new Set(full.slots.map(s=>s.key+':'+s.index)).size,74);
 assert.equal(full.slots.filter(s=>s.key==='ENEM').length,20);
 for (let i=1;i<full.slots.length;i++) assert.ok(!(full.slots[i-1].key==='ENEM'&&full.slots[i].key==='ENEM'));
 assert.deepEqual(mixedPageSlots(groups,100,30).slots,[]);
 assert.deepEqual(subjectWhere('ENEM'),{enemYear:{not:null}});
 assert.deepEqual(subjectWhere('GERAL'),{subject:'GERAL',enemYear:null});
 assert.equal(subjectWhere('invalid'),null);
});
test('mixed page fetches only requested slices, preserving scope and attempt filters',async()=>{
 const queries=[];
 const groups=[
  {subject:'GERAL',enemYear:2026,_count:{_all:15}},
  {subject:'MATEMATICA',enemYear:null,_count:{_all:25}},
  {subject:'HISTORIA',enemYear:null,_count:{_all:25}},
 ];
 const stub={asaasPayment:{count:async()=>0},attempt:{count:async()=>0},simulation:{
  groupBy:async args=>{assert.equal(args.where.AND[0].ownerInstitutionId,null);assert.deepEqual(args.where.AND.at(-1).AND[1],{requiredPlan:{in:['FREE']}});return groups;},
  findMany:async args=>{queries.push(args);const filter=args.where.AND[1],key=filter.enemYear===null?filter.subject:'ENEM';return Array.from({length:args.take},(_,i)=>({id:key+':'+(args.skip+i),subject:filter.subject||'GERAL',enemYear:key==='ENEM'?2026:null,requiredPlan:'FREE',ownerInstitutionId:null,_count:{questions:10,attempts:0}}));},
  count:async()=>65,
 }};
 const result=await findPersonalCatalogPage(stub,{id:'student',planActive:'FREE'},{page:2,pageSize:30,status:'available',search:'teste'});
 assert.equal(result.items.length,30);
 assert.equal(result.total,65);
 assert.equal(result.items.every(x=>x.canStart&&x.questionCount===10),true);
 assert.equal(queries.reduce((sum,x)=>sum+x.take,0),30);
 assert.deepEqual(result.items.map(x=>x.id),mixedPageSlots(groups,30,30).slots.map(x=>x.key+':'+x.index));
});