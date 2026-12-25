const {effectivePlan}=require("./subscriptionPeriod");
const {institutionSimulationPolicy,schoolOnlyPolicy,personalOnlyPolicy,simulationScopeWhere,simulationEntitlement}=require("./institutionContract");
const {getQuota,simulationAttemptAccess}=require("./attemptQuota");
const db=require("../db/prisma");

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
 const simulations=await database.simulation.findMany({
   where:scopeFor(policy),
   orderBy:[{reviewedAt:{sort:"desc",nulls:"last"}},{createdAt:"desc"},{id:"asc"}],
   select:{
     id:true,publicId:true,title:true,description:true,published:true,ownerInstitutionId:true,
     createdAt:true,updatedAt:true,timePerQuestionsSecond:true,totalTimeSeconds:true,requiredPlan:true,subject:true,
     questions:{select:{id:true}},...linkageSelect(policy)
   }
 });
 return Promise.all(simulations.map(row=>publicExam(database,policy,row)));
};
const findSimulationExam=async(publicId,student,database=db,options={})=>{
 const policy=await (options.schoolOnly?schoolOnlyPolicy:options.personalOnly?personalOnlyPolicy:institutionSimulationPolicy)(database,student),scope=scopeFor(policy);
 const metadata=await database.simulation.findFirst({
  where:{publicId,...scope},
  select:{id:true,publicId:true,title:true,description:true,subject:true,timePerQuestionsSecond:true,totalTimeSeconds:true,requiredPlan:true,ownerInstitutionId:true,...linkageSelect(policy)}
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
     alternatives:{orderBy:{letter:"asc"},select:{id:true,text:true,imageUrl:true,imageCaption:true}}
    }
   }
  }
 });
 return exam?{...info,...exam}:null;
};
module.exports={findSimulationCatalog,findSimulationExam,scopeFor,linkageSelect};
