const {effectivePlan}=require("./subscriptionPeriod");
const {institutionSimulationPolicy,schoolOnlyPolicy,personalOnlyPolicy,simulationScopeWhere,simulationEntitlement}=require("./institutionContract");
const {getQuota,simulationAttemptAccess}=require("./attemptQuota");
const db=require("../db/prisma");
const {subjects,subjectWhere,planWhere,catalogSubject,mixedCatalogRows,mixedRowsInMemory,recentOrder}=require("./personalCatalogOrder");

const scopeFor=policy=>({published:true,reviewStatus:"APPROVED",deletedAt:null,...simulationScopeWhere(policy)});
const linkageSelect=policy=>policy.mode==="OWN"&&policy.institutionId?
 {institutions:{where:{institutionId:policy.institutionId},select:{institutionId:true},take:1}}:{};
const publicExam=async(database,policy,row)=>{
 const entitlement=await simulationEntitlement(database,policy,row);
 const {ownerInstitutionId,institutions,...publicFields}=row;
 return { ...publicFields, institutional:Boolean(entitlement.institutionId), privateSchoolExam:Boolean(ownerInstitutionId),
  ...(ownerInstitutionId?{originCode:"Instituição"}:entitlement.institutionId?{originCode:"Contrato institucional"}:{})
 };
};
const findSimulationCatalog=async(database=db,student,options={})=>{
 const policy=await (options.schoolOnly?schoolOnlyPolicy:options.personalOnly?personalOnlyPolicy:institutionSimulationPolicy)(database,student);
 const filters=options.personalOnly?[subjectWhere(options.subject),planWhere(options.plan)].filter(Boolean):[];
 const simulations=await database.simulation.findMany({
   where:filters.length?{AND:[scopeFor(policy),...filters]}:scopeFor(policy),
   orderBy:[{reviewedAt:{sort:"desc",nulls:"last"}},{createdAt:"desc"},{id:"asc"}],
   select:{
     id:true,publicId:true,title:true,description:true,published:true,ownerInstitutionId:true,
     createdAt:true,updatedAt:true,timePerQuestionsSecond:true,totalTimeSeconds:true,requiredPlan:true,subject:true,enemYear:true,
     ...(options.personalOnly&&options.summary ? {} : {questions:{select:{id:true}}}),...linkageSelect(policy)
   }
 });
 const ordered=options.personalOnly&&options.sort!=='recent'?mixedRowsInMemory(simulations):simulations;
 return Promise.all(ordered.map(row=>publicExam(database,policy,options.personalOnly?{...row,catalogSubject:catalogSubject(row)}:row)));
};
// Server-backed catalog: a filtered slice and aggregate counts, not an all-record response.
async function findPersonalCatalogPage(database=db,student,query={}) {
 const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1));
 const pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
 const policy=await personalOnlyPolicy(database,student),plan=effectivePlan(student),quota=await getQuota(database,{studentId:student.id,plan});
 const attemptWhere={studentId:student.id,deletedAt:null,institutionId:null};
 const done={attempts:{some:attemptWhere}},notDone={attempts:{none:attemptWhere}};
 const eligiblePlans=plan==='premium'?['FREE','PRO','PREMIUM']:plan==='pro'?['FREE','PRO']:['FREE'];
 const available=quota.remaining===0?{id:{in:[]}}:{AND:[notDone,{requiredPlan:{in:eligiblePlans}}]};
 const locked=quota.remaining===0?notDone:{AND:[notDone,{requiredPlan:{notIn:eligiblePlans}}]};
 const normalized=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 const words=String(query.search||'').trim().slice(0,120).split(/\s+/).filter(Boolean);
 const search=words.map(term=>({OR:[...['title','description','publicId'].map(field=>({[field]:{contains:term,mode:'insensitive'}})),{subject:{in:subjects.filter(v=>v.includes(normalized(term)))}}]}));
 const selectedSubject=subjectWhere(query.subject),selectedPlan=planWhere(query.plan);
 const base=scopeFor(policy),where={AND:[base,...search,...(selectedSubject?[selectedSubject]:[]),...(selectedPlan?[selectedPlan]:[]),...(query.status==='done'?[done]:query.status==='available'?[available]:query.status==='locked'?[locked]:[])]};
 const skip=(page-1)*pageSize;
 const select={id:true,publicId:true,title:true,description:true,published:true,ownerInstitutionId:true,createdAt:true,updatedAt:true,timePerQuestionsSecond:true,totalTimeSeconds:true,requiredPlan:true,subject:true,enemYear:true,_count:{select:{questions:true,attempts:{where:attemptWhere}}}};
 const sortedRows=query.sort==='recent'||(selectedSubject&&selectedPlan)
  ?Promise.all([database.simulation.findMany({where,skip,take:pageSize,orderBy:recentOrder,select}),database.simulation.count({where})]).then(([rows,total])=>({rows,total}))
  :mixedCatalogRows(database.simulation,where,select,skip,pageSize);
 const [{rows,total},all,availableCount,doneCount,lockedCount]=await Promise.all([
  sortedRows,database.simulation.count({where:base}),database.simulation.count({where:{AND:[base,available]}}),database.simulation.count({where:{AND:[base,done]}}),database.simulation.count({where:{AND:[base,locked]}})
 ]);
 const items=rows.map(({_count,ownerInstitutionId,...row})=>{const access=simulationAttemptAccess({plan,quota,count:_count.attempts,simulation:{...row,ownerInstitutionId},entitlement:{allowed:true,institutionId:null}});return {...row,catalogSubject:catalogSubject(row),...access,questionCount:_count.questions,attemptsUsed:_count.attempts,alreadyDone:_count.attempts>0,attemptPlan:plan,monthlyBlocked:access.blockedReason==='FREE_LIMIT'};});
 return {items,total,page,pageSize,counts:{all,available:availableCount,done:doneCount,locked:lockedCount},quota:{...quota,plan}};
}
const revision=require("./ContentRevisionService");
const findSimulationExam=async(publicId,student,database=db,options={})=>{
 const policy=await (options.schoolOnly?schoolOnlyPolicy:options.personalOnly?personalOnlyPolicy:institutionSimulationPolicy)(database,student),scope=scopeFor(policy);
 const metadata=await database.simulation.findFirst({
  where:{publicId,...scope},
  select:{id:true,publicId:true,title:true,description:true,subject:true,timePerQuestionsSecond:true,totalTimeSeconds:true,requiredPlan:true,ownerInstitutionId:true,createdByInstitutionMemberId:true,audienceClassId:true,enemYear:true,...linkageSelect(policy)}
 });
 if(!metadata)return null;
 const entitlement=await simulationEntitlement(database,policy,metadata);
 if(!entitlement.allowed)return null;
 const plan=effectivePlan(student),quota=await getQuota(database,{studentId:student.id,plan});
 const count=await database.attempt.count({where:{studentId:student.id,simulationId:metadata.id,deletedAt:null,...(options.schoolOnly?{institutionId:policy.institutionId}:options.personalOnly?{institutionId:null}:{})}});
 const access=simulationAttemptAccess({plan,quota,count,simulation:metadata,entitlement});
 const info={...await publicExam(database,policy,metadata),attemptAccess:access};
 if(!access.canStart)return {...info,questions:[]};
 const exam=await database.simulation.findUnique({
  where:{publicId,...scope},
  select:{
   id:true,publicId:true,title:true,description:true,subject:true,timePerQuestionsSecond:true,totalTimeSeconds:true,requiredPlan:true,references:true,
   questions:{
    orderBy:{order:"asc"},
    select:{
     id:true,subject:true,topic:true,imageUrl:true,imageCaption:true,imageAlt:true,order:true,statement:true,statementAfterImage:true,
     alternatives:{orderBy:{letter:"asc"},select:{id:true,letter:true,text:true,imageUrl:true,imageCaption:true}}
    }
   }
  }
 });
 if(!exam)return null;
 const revisionScope={userId:student.id,simulationId:metadata.id,institutionId:entitlement.institutionId??null};
 const full={...info,...exam};
 const head=await revision.getHead(database,metadata.id);
 if(head&&!revision.allowed(metadata))throw Object.assign(Error("Revisão não autorizada."),{status:403,statusCode:403});
 return head?revision.examFor(database,full,revisionScope,{token:options.contentRevisionToken,metadata}):full;
};
module.exports={findPersonalCatalogPage,findSimulationCatalog,findSimulationExam,scopeFor,linkageSelect};
