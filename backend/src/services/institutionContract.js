const {effectivePlan}=require("./subscriptionPeriod");
const {canAccessPlan}=require("./attemptQuota");
const BASE_MODULES=Object.freeze(["simulados","provas","relatorios","questoes","redacao","redacao_ia"]);
const SIMULATION_SOURCES=Object.freeze(["simulados_vestibule","simulados_proprios"]);
const MODULES=Object.freeze([...BASE_MODULES,...SIMULATION_SOURCES]);
const TRIAL_SELECT=Object.freeze({trialStartsAt:true,trialEndsAt:true,trialSelectedModuleIds:true,trialRequestedAt:true});
const TRIAL_MODULES=Object.freeze(MODULES.filter(id=>id!=="redacao_ia"));
// Do not enable AI here: the existing global readiness gate is authoritative.
function trialModules(){return require("./EssayService").aiReady()?MODULES:TRIAL_MODULES;}
function trialInfo(profile,now=new Date()){
 const startsAt=profile?.trialStartsAt??profile?.trial?.startsAt??null,endsAt=profile?.trialEndsAt??profile?.trial?.endsAt??null;
 const start=+new Date(startsAt),end=+new Date(endsAt),time=+new Date(now);
 const valid=Boolean(startsAt&&endsAt)&&[start,end,time].every(Number.isFinite)&&start<end;
 const status=!valid?"NONE":time>=end?"EXPIRED":time>=start?"ACTIVE":"SCHEDULED";
 return {status,startsAt:valid?startsAt:null,endsAt:valid?endsAt:null,remainingDays:status==="ACTIVE"?Math.ceil((end-time)/86400000):0,selectedModuleIds:profile?.trialSelectedModuleIds??profile?.trial?.selectedModuleIds??[],requestedAt:profile?.trialRequestedAt??profile?.trial?.requestedAt??null};
}
const activeInstitutionAccess=(profile,now=new Date())=>activeInstitutionContract(profile,now)||trialInfo(profile,now).status==="ACTIVE";
function effectiveInstitutionModules(profile,now=new Date()){
 const paid=Array.isArray(profile?.paidModuleIds)?profile.paidModuleIds:Array.isArray(profile?.moduleIds)?profile.moduleIds:[];
 return trialInfo(profile,now).status==="ACTIVE"?MODULES.filter(id=>trialModules().includes(id)||activeInstitutionContract(profile,now)&&paid.includes(id)):paid;
}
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
 // Older contracts with the base module had no restriction.
 if(platform===own)return "BOTH";
 return platform?"PLATFORM":"OWN";
}
function activeInstitutionContract(profile,now=new Date()){
 if(!profile||profile.planStatus!=="ACTIVE"||!profile.planStartsAt||!profile.planEndsAt)return false;
 const start=+new Date(profile.planStartsAt),end=+new Date(profile.planEndsAt),time=+new Date(now);
 return [start,end,time].every(Number.isFinite)&&start<=time&&end>time;
}
// Every institutional access resolves a paid scheduled renewal at the exact
// term boundary. A no-op is read-only; the renewal service independently
// checks source term, payment reconciliation and serializes activation.
async function institutionProfileWithRenewal(db,institutionId,select,now=new Date()){
 const lookup=()=>db.institutionProfile.findUnique({where:{institutionId},select});
 const profile=await lookup();
 if(!profile||!db.institutionRenewal||activeInstitutionAccess(profile,now))return profile;
 const ended=profile.planEndsAt&&+new Date(profile.planEndsAt)<=+now||trialInfo(profile,now).status==="EXPIRED";
 if(!ended)return profile;
 const activated=await require("./InstitutionRenewalService").activateDueRenewal(db,institutionId,now);
 return activated?lookup():profile;
}
const ownMode=policy=>Boolean(policy?.institutionId&&["OWN","BOTH"].includes(policy.mode));
async function institutionSimulationPolicy(db,student,now=new Date()){
 const personalPlan=effectivePlan(student,now);
 const personal={mode:"PERSONAL",institutionId:null,personalPlan};
 // A paid plan is independent of the school, but it does not give the student
 // access to private school exams. Always resolve the approved membership.
 if(!student?.id||student.role!=="STUDENT"||student.status!=="ACTIVE"||student.studentType!=="INSTITUTIONAL"||!student.institutionCode)return personal;
 const memberships=await db.institutionMembershipRequest.findMany({where:{studentId:student.id,status:"APPROVED",institution:{role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:{equals:student.institutionCode,mode:"insensitive"}}},select:{institutionId:true},take:2});
 if(memberships.length!==1)return personal;
 const institutionId=memberships[0].institutionId;
 const profile=await institutionProfileWithRenewal(db,institutionId,{...TRIAL_SELECT,moduleIds:true,planStatus:true,planStartsAt:true,planEndsAt:true},now);
 if(!activeInstitutionAccess(profile,now))return personal;
 return {mode:simulationSource(effectiveInstitutionModules(profile,now)),institutionId,personalPlan};
}
const personalOnlyPolicy=(_db,student)=>({mode:"PERSONAL",institutionId:null,personalPlan:effectivePlan(student)});
async function schoolOnlyPolicy(db,student,now=new Date()){const policy=await institutionSimulationPolicy(db,student,now);return {...policy,mode:policy.institutionId?policy.mode:"NONE",personalPlan:"free",schoolOnly:true};}
const personalPaid=policy=>!policy?.schoolOnly&&["pro","premium"].includes(policy?.personalPlan);
function simulationScopeWhere(policy){
 // An owner ID is always a privacy boundary, never an indication of plan level.
 const global={ownerInstitutionId:null};
 if(policy?.schoolOnly&&!policy.institutionId)return {id:{in:[]}};
 if(policy?.mode==="NONE")return personalPaid(policy)?global:{id:{in:[]}};
 if(policy?.mode==="OWN"&&ownMode(policy))return {OR:[
   {ownerInstitutionId:policy.institutionId},
   personalPaid(policy)?global:{...global,institutions:{some:{institutionId:policy.institutionId}}}
 ]};
 if(policy?.mode==="BOTH"&&ownMode(policy))return {OR:[global,{ownerInstitutionId:policy.institutionId}]};
 return global;
}
// Public content can be authorized by either a personal plan or the exact
// current institutional contract. Prefer the independently paid personal
// entitlement when that tier covers the exam. School-funded submissions never
// consume personal credits, and are not public prize-eligible.
async function simulationEntitlement(db,policy,simulation){
 if(!simulation||typeof simulation!=="object"||!simulation.id)return {allowed:false,institutionId:null};
 if(simulation.ownerInstitutionId){
  const permitted=ownMode(policy)&&policy.institutionId===simulation.ownerInstitutionId;
  return {allowed:permitted,institutionId:permitted?policy.institutionId:null};
 }
 const personal=personalPaid(policy)&&canAccessPlan(policy.personalPlan,simulation.requiredPlan);
 if(personal)return {allowed:true,institutionId:null};
 let covered=Boolean(policy?.institutionId&&["PLATFORM","BOTH"].includes(policy.mode));
 if(ownMode(policy)&&policy.mode==="OWN"){
  // A filtered join from our own catalog query avoids N+1 association lookups.
  covered=Array.isArray(simulation.institutions)?simulation.institutions.some(row=>row.institutionId===policy.institutionId):
   Boolean(await db.institutionSimulation.findUnique({where:{institutionId_simulationId:{institutionId:policy.institutionId,simulationId:simulation.id}},select:{simulationId:true}}));
 }
 if(covered)return {allowed:true,institutionId:policy.institutionId};
 return {allowed:!policy?.schoolOnly&&(policy?.mode==="PERSONAL"||personalPaid(policy)),institutionId:null};
}
async function canUseInstitutionSimulation(db,policy,simulation){
 return (await simulationEntitlement(db,policy,simulation)).allowed;
}
module.exports={institutionProfileWithRenewal,TRIAL_SELECT,TRIAL_MODULES,trialModules,trialInfo,activeInstitutionAccess,effectiveInstitutionModules,BASE_MODULES,SIMULATION_SOURCES,MODULES,normalizeContractModules,simulationSource,activeInstitutionContract,ownMode,institutionSimulationPolicy,schoolOnlyPolicy,personalOnlyPolicy,simulationScopeWhere,simulationEntitlement,canUseInstitutionSimulation};
