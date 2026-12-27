const subjects=['GERAL','MATEMATICA','PORTUGUES','FISICA','QUIMICA','BIOLOGIA','FILOSOFIA','SOCIOLOGIA','TECNOLOGIA','INGLES','ESPANHOL','HISTORIA','GEOGRAFIA'];
const recentOrder=[{reviewedAt:{sort:'desc',nulls:'last'}},{createdAt:'desc'},{id:'asc'}];
const virtualSubjects=Object.freeze({
 ARTE:'Arte:',EDUCACAO_FISICA:'Educação Física:',ENSINO_RELIGIOSO:'Ensino Religioso:',PROJETO_DE_VIDA:'Projeto de vida:',
});
const virtualTitle=key=>({title:{startsWith:virtualSubjects[key],mode:'insensitive'}});
function subjectWhere(value){
 const key=typeof value==='string'?value.toUpperCase():'';
 if(key==='ENEM')return {enemYear:{not:null}};
 if(Object.hasOwn(virtualSubjects,key))return {subject:'GERAL',enemYear:null,...virtualTitle(key)};
 if(key==='GERAL')return {subject:key,enemYear:null,NOT:{OR:Object.keys(virtualSubjects).map(virtualTitle)}};
 if(subjects.includes(key))return {subject:key,enemYear:null};
 return null;
}
function catalogSubject(row){
 if(row.enemYear!=null)return 'ENEM';
 if(row.subject==='GERAL'){
  const title=String(row.title||'').toLocaleLowerCase('pt-BR');
  return Object.keys(virtualSubjects).find(key=>title.startsWith(virtualSubjects[key].toLocaleLowerCase('pt-BR'))) || 'GERAL';
 }
 return row.subject;
}
function category(row){return row.categoryKey||catalogSubject(row);}

const plans=['FREE','PRO','PREMIUM'];
function planWhere(value){
 const key=typeof value==='string'?value.toUpperCase():'';
 return plans.includes(key)?{requiredPlan:key}:null;
}
const bucketId=(key,plan)=>key+':'+(plan||'');

// Only non-ENEM GERAL needs extra counts. Treat independently named areas as
// virtual categories without changing any stored Subject enum or exam.
async function splitGeneralGroup(simulation,where,groups){
 const generals=groups.filter(row=>row.subject==='GERAL'&&row.enemYear==null&&row._count._all);
 if(!generals.length)return groups;
 const resolved=await Promise.all(generals.map(async general=>{
  const plan=planWhere(general.requiredPlan);
  const counts=await Promise.all(Object.keys(virtualSubjects).map(async key=>({
   categoryKey:key,requiredPlan:general.requiredPlan,_count:{_all:await simulation.count({where:{AND:[where,subjectWhere(key),...(plan?[plan]:[])]}})}
  })));
  const remaining=Math.max(0,general._count._all-counts.reduce((sum,row)=>sum+row._count._all,0));
  return [{...general,_count:{_all:remaining}},...counts];
 }));
 return [...groups.filter(row=>!generals.includes(row)),...resolved.flat()];
}

// Spread category/plan buckets proportionately across the entire catalog.
// Prefer a different subject on each card, then a different plan if its
// weighted position is close. This distributes scarce plans instead of
// exhausting them at the beginning; dates only order rows within a bucket.
const score=b=>(2*b.next+1)/(2*b.count);
const before=(a,b)=>(2*a.next+1)*b.count<(2*b.next+1)*a.count;
function mixedPageSlots(groups,skip,take){
 const totals=new Map();
 for(const row of groups){
  const key=category(row),plan=row.requiredPlan||null,count=Number(row._count._all),id=bucketId(key,plan);
  if(count<=0)continue;
  const bucket=totals.get(id)||{key,plan,count:0,next:0};bucket.count+=count;totals.set(id,bucket);
 }
 const buckets=[...totals.values()].sort((a,b)=>bucketId(a.key,a.plan).localeCompare(bucketId(b.key,b.plan),'en'));
 const size=buckets.reduce((sum,b)=>sum+b.count,0),slots=[];
 const unseenPlans=new Set(buckets.map(b=>b.plan).filter(Boolean));
 let lastKey,lastPlan,planStreak=0;
 for(let position=0;position<Math.min(size,skip+take);position++){
  const remaining=buckets.filter(b=>b.next<b.count);
  const hasAlternative=remaining.some(b=>b.key!==lastKey);
  let pick,alternatePlan,unseen;
  for(const b of remaining){
   if(hasAlternative&&b.key===lastKey)continue;
   if(!pick||before(b,pick))pick=b;
   if(unseenPlans.has(b.plan)&&(!unseen||before(b,unseen)))unseen=b;
   if(b.plan&&b.plan!==lastPlan&&(!alternatePlan||before(b,alternatePlan)))alternatePlan=b;
  }
  // Give each plan a visible representative early, then return to weighted
  // distribution; subject alternation still wins over plan priority.
  if(unseen)pick=unseen;
  else if(pick.plan&&pick.plan===lastPlan&&alternatePlan&&score(alternatePlan)-score(pick)<=(planStreak>=3?4:2)/size)pick=alternatePlan;
  if(position>=skip)slots.push({key:pick.key,...(pick.plan?{plan:pick.plan}:{}),index:pick.next});
  pick.next++;lastKey=pick.key;unseenPlans.delete(pick.plan);
  planStreak=pick.plan===lastPlan?planStreak+1:1;lastPlan=pick.plan;
 }
 return {slots,total:size};
}
async function mixedCatalogRows(simulation,where,select,skip,take){
 const groups=await splitGeneralGroup(simulation,where,await simulation.groupBy({by:['subject','enemYear','requiredPlan'],where,_count:{_all:true}}));
 const {slots,total}=mixedPageSlots(groups,skip,take);
 const slices=new Map();
 for(const {key,plan,index} of slots){
  const id=bucketId(key,plan);
  let slice=slices.get(id);
  if(!slice)slices.set(id,slice={key,plan,start:index,size:0,rows:[]});
  slice.size++;
 }
 // Counts determine which slices we actually need, so no extra exam rows or
 // question content are loaded even for a very large catalog.
 await Promise.all([...slices.values()].map(async slice=>{
  const filter=planWhere(slice.plan);
  slice.rows=await simulation.findMany({where:{AND:[where,subjectWhere(slice.key),...(filter?[filter]:[])]},skip:slice.start,take:slice.size,orderBy:recentOrder,select});
 }));
 return {rows:slots.map(({key,plan,index})=>{const slice=slices.get(bucketId(key,plan));return slice.rows[index-slice.start]}).filter(Boolean),total};
}

// Compatibility for old clients requesting the complete array. They already
// request all rows; apply precisely the same mixed order without another query.
function mixedRowsInMemory(rows){
 const buckets=new Map();
 for(const row of rows){
  const key=catalogSubject(row),plan=row.requiredPlan||null,id=bucketId(key,plan);
  let bucket=buckets.get(id);
  if(!bucket)buckets.set(id,bucket={categoryKey:key,requiredPlan:plan,rows:[],_count:{_all:0}});
  bucket.rows.push(row);bucket._count._all++;
 }
 return mixedPageSlots([...buckets.values()],0,rows.length).slots.map(({key,plan,index})=>buckets.get(bucketId(key,plan)).rows[index]);
}

module.exports={subjects,virtualSubjects,subjectWhere,planWhere,catalogSubject,recentOrder,mixedPageSlots,mixedCatalogRows,mixedRowsInMemory};