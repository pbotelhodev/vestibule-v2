const {effectivePlan}=require("./subscriptionPeriod");
const BASE_MODULES=Object.freeze(["simulados","provas","relatorios","questoes","redacao"]);
const SIMULATION_SOURCES=Object.freeze(["simulados_vestibule","simulados_proprios"]);
const MODULES=Object.freeze([...BASE_MODULES,...SIMULATION_SOURCES]);
const invalid=()=>Object.assign(new Error("Selecione recursos contratuais válidos."),{status:400,statusCode:400});
function normalizeContractModules(value){
 if(!Array.isArray(value)||value.length>MODULES.length||value.some(id=>!MODULES.includes(id))||new Set(value).size!==value.length)throw invalid();
 if(value.some(id=>SIMULATION_SOURCES.includes(id))&&!value.includes("simulados"))throw invalid();
 return MODULES.filter(id=>value.includes(id));
}
function simulationSource(moduleIds){
 const ids=Array.isArray(moduleIds)?moduleIds:[];
 if(!ids.includes("simulados"))return "NONE";
 const platform=ids.includes(SIMULATION_SOURCES[0]),own=ids.includes(SIMULATION_SOURCES[1]);
 // Older records/proposals with the base module had no source restriction.
 if(platform===own)return "BOTH";
 return platform?"PLATFORM":"OWN";
}
const personal=Object.freeze({mode:"PERSONAL",institutionId:null});
async function institutionSimulationPolicy(db,student,now=new Date()){
 // Never replace a separately purchased/manual individual entitlement.
 if(!student?.id||student.role!=="STUDENT"||student.status!=="ACTIVE"||student.studentType!=="INSTITUTIONAL"||!student.institutionCode||effectivePlan(student,now)!=="free")return personal;
 // A persisted code alone is insufficient: only an actual approved, current link qualifies.
 const memberships=await db.institutionMembershipRequest.findMany({where:{studentId:student.id,status:"APPROVED",institution:{role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:{equals:student.institutionCode,mode:"insensitive"}}},select:{institutionId:true},take:2});
 if(memberships.length!==1)return personal;
 const institutionId=memberships[0].institutionId;
 const profile=await db.institutionProfile.findUnique({where:{institutionId},select:{moduleIds:true,planStatus:true,planStartsAt:true,planEndsAt:true}});
 if(!profile||profile.planStatus!=="ACTIVE"||!profile.planStartsAt||!profile.planEndsAt)return personal;
 const start=+new Date(profile.planStartsAt),end=+new Date(profile.planEndsAt),time=+new Date(now);
 if(![start,end,time].every(Number.isFinite)||start>time||end<=time)return personal;
 return {mode:simulationSource(profile.moduleIds),institutionId};
}
function simulationScopeWhere(policy){
 if(policy.mode==="NONE")return {id:{in:[]}};
 if(policy.mode==="OWN")return {institutions:{some:{institutionId:policy.institutionId}}};
 // The current platform catalog contains only globally published simulations;
 // institutional-specific ownership/authoring does not exist yet. Associations
 // define a curated collection, not exclusive ownership of a public exam.
 return {};
}
async function canUseInstitutionSimulation(db,policy,simulationId){
 if(policy.mode==="NONE")return false;
 if(policy.mode!=="OWN")return true;
 return Boolean(await db.institutionSimulation.findUnique({where:{institutionId_simulationId:{institutionId:policy.institutionId,simulationId}},select:{simulationId:true}}));
}
module.exports={BASE_MODULES,SIMULATION_SOURCES,MODULES,normalizeContractModules,simulationSource,institutionSimulationPolicy,simulationScopeWhere,canUseInstitutionSimulation};
