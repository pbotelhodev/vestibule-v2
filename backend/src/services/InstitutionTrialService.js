const {hasStaffRole}=require("./staffRoles");
const {trialInfo,TRIAL_SELECT,trialModules,normalizeContractModules,activeInstitutionContract}=require("./institutionContract");
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const select={...TRIAL_SELECT,moduleIds:true,planStatus:true,planStartsAt:true,planEndsAt:true};
const strict=(input,key)=>input&&typeof input==="object"&&!Array.isArray(input)&&Object.keys(input).length===1&&Object.hasOwn(input,key);
async function transaction(db,fn){
 try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
 catch(e){if(["P2002","P2034","P2025"].includes(e.code))throw fail("Registro atualizado. Recarregue e confira o período de teste.",409);throw e;}
}
function validateTrialDuration(staff,durationDays){
 if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN"))throw fail("Acesso exclusivo do administrador.",403);
 if(!Number.isInteger(durationDays)||durationDays<1||durationDays>365)throw fail("Informe de 1 a 365 dias de teste.");
 return durationDays;
}
async function grantTrial(db,staff,id,input,now=new Date()){
 if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN"))throw fail("Acesso exclusivo do administrador.",403);
 if(typeof id!=="string"||!id.trim()||id.length>120||!strict(input,"durationDays")||!Number.isInteger(input.durationDays)||input.durationDays<1||input.durationDays>365)throw fail("Informe de 1 a 365 dias de teste.");
 return transaction(db,async tx=>{
  const school=await tx.student.findFirst({where:{id,role:"INSTITUTION",status:"ACTIVE",deletedAt:null},select:{id:true}});
  if(!school)throw fail("Instituição indisponível.",404);
  const profile=await tx.institutionProfile.findUnique({where:{institutionId:id},select});
  if(profile?.trialStartsAt||profile?.trialEndsAt)throw fail("Esta instituição já recebeu um período de teste.",409);
  if(activeInstitutionContract(profile,now)||profile?.planStatus==="ACTIVE"&&profile.planEndsAt&&+new Date(profile.planEndsAt)>+now)throw fail("A instituição já possui um contrato ativo ou futuro.",409);
  const startsAt=new Date(now),endsAt=new Date(+startsAt+input.durationDays*86400000);
  const values={trialStartsAt:startsAt,trialEndsAt:endsAt};
  const saved=await tx.institutionProfile.upsert({where:{institutionId:id},create:{institutionId:id,...values},update:values,select});
  await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"INSTITUTION_TRIAL_GRANTED",targetType:"INSTITUTION",targetId:id,details:{durationDays:input.durationDays,startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString()}}});
  return {trial:trialInfo(saved,now)};
 });
}
async function selectTrialModules(db,member,input,now=new Date()){
 if(!member?.id||!member.institutionId||member.role!=="ADMIN")throw fail("Acesso exclusivo da administração da instituição.",403);
 if(!strict(input,"moduleIds"))throw fail("Selecione os recursos.");
 const modules=normalizeContractModules(input.moduleIds);
 if(!modules.length||modules.some(id=>!trialModules().includes(id)))throw fail("Selecione ao menos um recurso disponível.");
 return transaction(db,async tx=>{
  const ctx=await require("./InstitutionPortalAuthService").contextFor(tx,member.id,member.institutionId,now);
  if(!ctx||ctx.member.role!=="ADMIN"||ctx.institution.id!==member.institutionId)throw fail("Acesso não autorizado.",403);
  const id=ctx.institution.id,profile=await tx.institutionProfile.findUnique({where:{institutionId:id},select});
  if(trialInfo(profile,now).status!=="EXPIRED"||activeInstitutionContract(profile,now))throw fail("A seleção está disponível após o teste, sem contrato ativo.",409);
  if(profile.trialRequestedAt)throw fail("A seleção já foi encaminhada. Consulte a equipe comercial.",409);
  const saved=await tx.institutionProfile.update({where:{institutionId:id},data:{trialSelectedModuleIds:modules,trialRequestedAt:new Date(now)},select});
  await tx.staffAudit.create({data:{actorStudentId:id,action:"INSTITUTION_TRIAL_MODULES_REQUESTED",targetType:"INSTITUTION",targetId:id,details:{actorInstitutionMemberId:member.id,moduleIds:modules}}});
  return {trial:trialInfo(saved,now)};
 });
}
module.exports={grantTrial,selectTrialModules,validateTrialDuration};
