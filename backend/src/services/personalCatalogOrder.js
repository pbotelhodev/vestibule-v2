const subjects=['GERAL','MATEMATICA','PORTUGUES','FISICA','QUIMICA','BIOLOGIA','FILOSOFIA','SOCIOLOGIA','TECNOLOGIA','INGLES','ESPANHOL','HISTORIA','GEOGRAFIA'];
const recentOrder=[{reviewedAt:{sort:'desc',nulls:'last'}},{createdAt:'desc'},{id:'asc'}];
function subjectWhere(value){
 const key=typeof value==='string'?value.toUpperCase():'';
 if(key==='ENEM')return {enemYear:{not:null}};
 if(subjects.includes(key))return {subject:key,enemYear:null};
 return null;
}
function category(row){return row.enemYear==null?row.subject:'ENEM';}

// Spread each category through the whole catalog, proportionate to its size.
// Comparing exact rational midpoints avoids unstable floating-point ties. The
// key is an additional deterministic tie-break; recency orders rows within a
// category, with ID breaking identical timestamps.
function mixedPageSlots(groups,skip,take){
 const totals=new Map();
 for(const row of groups){
  const key=category(row),count=Number(row._count._all);
  if(count>0)totals.set(key,(totals.get(key)||0)+count);
 }
 const buckets=[...totals].map(([key,count])=>({key,count,next:0})).sort((a,b)=>a.key.localeCompare(b.key,'en'));
 const size=buckets.reduce((sum,b)=>sum+b.count,0),slots=[];
 let lastKey;
 for(let position=0;position<Math.min(size,skip+take);position++){
  let pick;
  const hasAlternative=buckets.some(b=>b.key!==lastKey&&b.next<b.count);
  for(const b of buckets){
   if(b.next>=b.count||(hasAlternative&&b.key===lastKey))continue;
   if(!pick||(2*b.next+1)*pick.count<(2*pick.next+1)*b.count)pick=b;
  }
  if(position>=skip)slots.push({key:pick.key,index:pick.next});
  pick.next++;lastKey=pick.key;
 }
 return {slots,total:size};
}
async function mixedCatalogRows(simulation,where,select,skip,take){
 const groups=await simulation.groupBy({by:['subject','enemYear'],where,_count:{_all:true}});
 const {slots,total}=mixedPageSlots(groups,skip,take);
 const slices=new Map();
 for(const slot of slots){
  let slice=slices.get(slot.key);
  if(!slice)slices.set(slot.key,slice={start:slot.index,size:0,rows:[]});
  slice.size++;
 }
 // Counts determine which slices we actually need, so no extra exam rows or
 // question content are loaded even for a very large catalog.
 await Promise.all([...slices].map(async ([key,slice])=>{
  slice.rows=await simulation.findMany({where:{AND:[where,subjectWhere(key)]},skip:slice.start,take:slice.size,orderBy:recentOrder,select});
 }));
 return {rows:slots.map(({key,index})=>{const slice=slices.get(key);return slice.rows[index-slice.start]}).filter(Boolean),total};
}

module.exports={subjects,subjectWhere,recentOrder,mixedPageSlots,mixedCatalogRows};