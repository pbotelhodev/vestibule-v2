const {test}=require('node:test');
const assert=require('node:assert/strict');
const {findPersonalCatalogPage,findSimulationCatalog}=require('../src/services/SimulationService');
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

const {mixedPageSlots,subjectWhere,planWhere,catalogSubject,virtualSubjects,mixedRowsInMemory}=require('../src/services/personalCatalogOrder');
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
 assert.deepEqual(subjectWhere('GERAL'),{subject:'GERAL',enemYear:null,NOT:{OR:Object.values(virtualSubjects).map(prefix=>({title:{startsWith:prefix,mode:'insensitive'}}))}});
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
test('virtual subjects classify only non-ENEM GERAL by exact title prefix',()=>{
 const row={subject:'GERAL',enemYear:null};
 for(const [key,prefix] of Object.entries(virtualSubjects)){
  assert.equal(catalogSubject({...row,title:prefix.toLocaleUpperCase('pt-BR')+' tema'}),key);
  assert.equal(catalogSubject({...row,title:'Introdução à '+prefix+' tema'}),'GERAL');
  assert.equal(catalogSubject({...row,enemYear:2026,title:prefix+' tema'}),'ENEM');
  assert.equal(catalogSubject({...row,subject:'HISTORIA',title:prefix+' tema'}),'HISTORIA');
  assert.deepEqual(subjectWhere(key),{subject:'GERAL',enemYear:null,title:{startsWith:prefix,mode:'insensitive'}});
 }
 assert.equal(catalogSubject({...row,title:'Atualidades'}),'GERAL');
});
test('mixed catalog separates virtual GERAL topics and retains unprefixed GERAL and ENEM',async()=>{
 const records=[
  ...Object.entries(virtualSubjects).flatMap(([key,prefix])=>Array.from({length:2},(_,i)=>({id:key+':'+i,subject:'GERAL',enemYear:null,title:prefix+' tema '+i}))),
  {id:'generic',subject:'GERAL',enemYear:null,title:'Atualidades'},
  {id:'exam',subject:'GERAL',enemYear:2026,title:'ENEM'},
  {id:'history',subject:'HISTORIA',enemYear:null,title:'História'},
 ].map(row=>({...row,requiredPlan:'FREE',ownerInstitutionId:null,_count:{questions:10,attempts:0}}));
 const findKey=where=>{
  if(where?.title?.startsWith)return Object.keys(virtualSubjects).find(key=>virtualSubjects[key]===where.title.startsWith);
  if(where?.enemYear?.not===null)return 'ENEM';
  if(where?.subject)return where.subject;
 };
 const scopes=[];
 const stub={asaasPayment:{count:async()=>0},attempt:{count:async()=>0},simulation:{
  groupBy:async()=>[{subject:'GERAL',enemYear:null,_count:{_all:9}},{subject:'GERAL',enemYear:2026,_count:{_all:1}},{subject:'HISTORIA',enemYear:null,_count:{_all:1}}],
  count:async({where})=>{const key=findKey(where?.AND?.[1]);return key?records.filter(row=>catalogSubject(row)===key).length:records.length;},
  findMany:async({where,skip,take})=>{
   const key=findKey(where.AND[1]);scopes.push(key);
   return records.filter(row=>catalogSubject(row)===key).slice(skip,skip+take);
  },
 }};
 const student={id:'student',planActive:'FREE'};
 const result=await findPersonalCatalogPage(stub,student,{pageSize:30});
 assert.equal(result.total,records.length);
 assert.equal(result.items.length,records.length);
 assert.deepEqual(new Set(result.items.map(row=>row.id)),new Set(records.map(row=>row.id)));
 assert.equal(result.items.filter(row=>row.catalogSubject==='GERAL').length,1);
 assert.equal(result.items.filter(row=>row.catalogSubject==='ENEM').length,1);
 for(const key of Object.keys(virtualSubjects)){
  assert.ok(scopes.includes(key));assert.equal(result.items.filter(row=>row.catalogSubject===key).length,2);
  const filtered=await findPersonalCatalogPage(stub,student,{subject:key,pageSize:30,sort:'recent'});
  assert.equal(filtered.total,2);assert.ok(filtered.items.every(row=>row.subject==='GERAL'&&row.catalogSubject===key));
 }
});
test('mixed category and plan buckets are interleaved over pages; legacy array shares the same ordering',()=>{
 const rows=[];
 for(const [subject,enemYear,requiredPlan,n] of [
  ['GERAL',2026,'PRO',6],['GERAL',2024,'PREMIUM',39],['MATEMATICA',null,'FREE',30],
  ['HISTORIA',null,'FREE',25],['PORTUGUES',null,'FREE',20],['BIOLOGIA',null,'FREE',15],['FISICA',null,'FREE',14],
 ])for(let i=0;i<n;i++)rows.push({id:[subject,enemYear,requiredPlan,i].join(':'),subject,enemYear,requiredPlan,title:'Simulado '+i});
 const groups=[...new Set(rows.map(row=>[row.subject,row.enemYear,row.requiredPlan].join(':')))].map(bucket=>{
  const matching=rows.filter(row=>[row.subject,row.enemYear,row.requiredPlan].join(':')===bucket);
  return {...matching[0],_count:{_all:matching.length}};
 });
 const mixed=mixedRowsInMemory(rows);
 const slots=mixedPageSlots(groups,0,rows.length);
 assert.equal(new Set(mixed.map(row=>row.id)).size,rows.length);
 assert.deepEqual(mixed.map(row=>[catalogSubject(row),row.requiredPlan]),slots.slots.map(slot=>[slot.key,slot.plan]));
 assert.deepEqual(mixedPageSlots(groups,30,30).slots,slots.slots.slice(30,60));
 assert.deepEqual(new Set(mixed.slice(0,30).map(row=>row.requiredPlan)),new Set(['FREE','PRO','PREMIUM']));
 assert.ok(mixed.slice(0,30).some(row=>row.enemYear));
 assert.ok(mixed.slice(0,30).some(row=>!row.enemYear));
 assert.ok(mixed.slice(1).every((row,i)=>catalogSubject(row)!==catalogSubject(mixed[i])));
});
test('subject and plan filters combine in the database and preserve access; legacy catalog mixes by default',async()=>{
 const rows=[
  {id:'x',subject:'GERAL',title:'Arte: pintura',enemYear:null,requiredPlan:'FREE'},
  {id:'y',subject:'GERAL',title:'Arte: fotografia',enemYear:null,requiredPlan:'PRO'},
  {id:'z',subject:'GERAL',title:'ENEM 2026',enemYear:2026,requiredPlan:'PRO'},
  {id:'a',subject:'HISTORIA',title:'História',enemYear:null,requiredPlan:'PREMIUM'},
 ].map(row=>({...row,ownerInstitutionId:null,questions:[{id:row.id}],_count:{questions:10,attempts:0}}));
 const calls=[];
 const db={asaasPayment:{count:async()=>0},attempt:{count:async()=>0},simulation:{
  findMany:async args=>{calls.push(args);return args.where.AND?[rows[1]]:rows},
  count:async()=>1,
 }};
 const student={id:'student',planActive:'FREE'};
 const filtered=await findPersonalCatalogPage(db,student,{subject:'ARTE',plan:'PRO',pageSize:30,status:'locked'});
 assert.equal(filtered.items[0].requiredPlan,'PRO');assert.equal(filtered.items[0].catalogSubject,'ARTE');
 assert.equal(filtered.items[0].canStart,false);
 assert.deepEqual(calls[0].where.AND.slice(1,3),[subjectWhere('ARTE'),planWhere('PRO')]);
 assert.equal(planWhere('invalid'),null);
 const legacy=await findSimulationCatalog(db,student,{personalOnly:true});
 assert.deepEqual(legacy.map(row=>row.id),mixedRowsInMemory(rows).map(row=>row.id));
 assert.equal(legacy.find(row=>row.id==='x').catalogSubject,'ARTE');
 const recentLegacy=await findSimulationCatalog(db,student,{personalOnly:true,sort:'recent'});
 assert.deepEqual(recentLegacy.map(row=>row.id),rows.map(row=>row.id));
});
test('large catalog exposes all three plans in the first six cards without consecutive ENEM',()=>{
 const groups=[
  {subject:'GERAL',enemYear:2026,requiredPlan:'PRO',_count:{_all:6}},
  {subject:'GERAL',enemYear:2024,requiredPlan:'PREMIUM',_count:{_all:39}},
  {subject:'MATEMATICA',enemYear:null,requiredPlan:'FREE',_count:{_all:500}},
  {subject:'HISTORIA',enemYear:null,requiredPlan:'FREE',_count:{_all:400}},
  {subject:'BIOLOGIA',enemYear:null,requiredPlan:'FREE',_count:{_all:300}},
  {subject:'PORTUGUES',enemYear:null,requiredPlan:'FREE',_count:{_all:300}},
 ];
 const first=mixedPageSlots(groups,0,30);
 assert.deepEqual(new Set(first.slots.slice(0,6).map(row=>row.plan)),new Set(['FREE','PRO','PREMIUM']));
 assert.ok(first.slots.slice(1).every((slot,i)=>slot.key!==first.slots[i].key));
 const whole=mixedPageSlots(groups,0,1545);
 assert.equal(whole.total,1545);
 assert.equal(whole.slots.filter(slot=>slot.plan==='PRO').length,6);
 assert.ok(whole.slots.slice(30).some(slot=>slot.plan==='PRO'));
 assert.ok(whole.slots.slice(30).some(slot=>slot.plan==='PREMIUM'));
 assert.deepEqual(mixedPageSlots(groups,30,30).slots,whole.slots.slice(30,60));
});
test("dashboard summary avoids all question ID arrays, keeps legacy response and mixed ordering",async()=>{
 const {findSimulationCatalog}=require("../src/services/SimulationService");
 const rows=[{id:"a",publicId:"a",title:"A",subject:"MATEMATICA",requiredPlan:"FREE",ownerInstitutionId:null,enemYear:null,questions:[{id:"q"}]},{id:"b",publicId:"b",title:"B",subject:"GERAL",requiredPlan:"PRO",ownerInstitutionId:null,enemYear:2024,questions:[{id:"r"}]}];
 const selects=[];
 const db={simulation:{findMany:async({select})=>{selects.push(select);return rows.map(r=>Object.fromEntries(Object.entries(r).filter(([key])=>select[key])));}}};
 const student={id:"qa",planActive:"FREE"};
 const legacy=await findSimulationCatalog(db,student,{personalOnly:true});
 const summary=await findSimulationCatalog(db,student,{personalOnly:true,summary:true});
 assert.equal(selects[0].questions.select.id,true);
 assert.equal(selects[1].questions,undefined);
 assert.deepEqual(summary,legacy.map(({questions,...row})=>row));
});test('exam type is server-scoped for rows, count and mixed pagination, with explicit contest labels only',async()=>{
 const {examTypeWhere}=require('../src/services/personalCatalogType');
 const contest=examTypeWhere('concursos'),prep=examTypeWhere('vestibulares');
 assert.equal(examTypeWhere('all'),null);assert.equal(examTypeWhere('unknown'),null);
 assert.equal(contest.enemYear,null);assert.deepEqual(prep,{NOT:contest});
 const rows=[
  {id:'enem',title:'ENEM 2026',subject:'GERAL',enemYear:2026},
  {id:'study',title:'Matemática financeira',subject:'MATEMATICA',enemYear:null},
  {id:'vest',title:'FUVEST 2026',subject:'GERAL',enemYear:null},
  {id:'public',title:'Concurso: Banco do Brasil',subject:'GERAL',enemYear:null},
  {id:'second',title:'Concurso público: prefeitura',subject:'GERAL',enemYear:null},
  {id:'archive',publicId:'a6cbce8d-be96-5605-a526-c947b6ee0d8d',title:'Câmara 2002',subject:'GERAL',enemYear:null},
 ].map(r=>({...r,requiredPlan:'FREE',ownerInstitutionId:null,_count:{questions:10,attempts:0}}));
 function matchType(r,w){
  if(w===contest)return r.enemYear===null&&contest.OR.some(rule=>rule.publicId?rule.publicId.in.includes(r.publicId):r.title.toLowerCase().startsWith(rule.title.startsWith.toLowerCase()));
  if(w?.NOT===contest)return !matchType(r,contest);
  return w?.AND?.every(x=>matchType(r,x))??true;
 }
 const calls=[];const mock={asaasPayment:{count:async()=>0},attempt:{count:async()=>0},simulation:{
  findMany:async q=>{calls.push(q);return rows.filter(r=>matchType(r,q.where)).slice(q.skip,q.skip+q.take);},
  count:async q=>{calls.push(q);return rows.filter(r=>matchType(r,q.where)).length;},
 }};
 const student={id:'student',planActive:'FREE'};
 for(const [type,ids] of [['all',['enem','study','vest','public','second','archive']],['concursos',['public','second','archive']],['vestibulares',['enem','study','vest']]]){
  const result=await findPersonalCatalogPage(mock,student,{examType:type,pageSize:30,sort:'recent'});
  assert.equal(result.total,ids.length);assert.equal(result.counts.all,ids.length);assert.deepEqual(result.items.map(r=>r.id),ids);
 }
 // Verify mixed aggregation inherits the category scope (not client-side filtering).
 mock.simulation.groupBy=async({where})=>{assert.deepEqual(where.AND[0].AND[1],contest);return [{subject:'MATEMATICA',enemYear:null,requiredPlan:'FREE',_count:{_all:2}}]};
 mock.simulation.findMany=async({where,skip,take})=>{assert.deepEqual(where.AND[0].AND[0].AND[1],contest);return rows.slice(3,5).slice(skip,skip+take)};
 mock.simulation.count=async()=>2;
 const mixed=await findPersonalCatalogPage(mock,student,{examType:'concursos',pageSize:30});
 assert.equal(mixed.total,2);assert.deepEqual(mixed.items.map(r=>r.id),['public','second']);
});
