const {hasStaffRole}=require("./staffRoles");
const {simulationImageUrls,defaultStore}=require("./LocalMediaService");
const {simulationSource}=require("./institutionContract");
const {PERSONAL}=require("./StudentAccountScopes");
const fail=(message,status=403)=>Object.assign(new Error(message),{status,statusCode:status});
const hidden=()=>fail("Imagem não encontrada.",404);
const currentRef=(row,key,url)=>row?.[key]===url;
async function approvedStudentTenant(db,student,tenantId){
 if(student?.role!=="STUDENT"||student.status!=="ACTIVE"||student.studentType!=="INSTITUTIONAL"||!student.institutionCode)return false;
 const membership=await db.institutionMembershipRequest.findFirst({where:{studentId:student.id,institutionId:tenantId,status:"APPROVED",institution:{role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:{equals:student.institutionCode,mode:"insensitive"}}},select:{id:true}});
 return Boolean(membership);
}
function activeContract(profile,now=Date.now()){
 const start=+new Date(profile?.planStartsAt),end=+new Date(profile?.planEndsAt);
 return profile?.planStatus==="ACTIVE"&&Boolean(profile.planStartsAt&&profile.planEndsAt)&&Number.isFinite(start)&&Number.isFinite(end)&&start<=now&&end>now;
}
async function assertInstitutionExamUpload(db,tenantId){
 const profile=await db.institutionProfile.findUnique({where:{institutionId:tenantId},select:{planStatus:true,planStartsAt:true,planEndsAt:true,moduleIds:true}});
 const now=Date.now();
 if(!activeContract(profile,now)||!["OWN","BOTH"].includes(simulationSource(profile.moduleIds)))throw fail("O contrato não inclui a criação de simulados próprios.");
}
function actorFromRequest(scope,req){
 if(scope==="student"&&req.user?.id&&req.user.role==="STUDENT"&&req.user.status==="ACTIVE")return {scope,id:req.user.id,student:req.user};
 if(scope==="staff"&&req.staff?.studentId&&req.staff.active===true&&!req.staff.removedAt&&hasStaffRole(req.staff,"ADMIN","SALES","AFFILIATE","CONTENT"))return {scope,id:req.staff.studentId,staff:req.staff};
 if(scope==="institution"&&req.member?.id&&req.member.active===true&&req.institution?.id&&req.institution.status==="ACTIVE"&&req.member.institutionId===req.institution.id&&["ADMIN","MANAGER","TEACHER"].includes(req.member.role))return {scope,id:req.member.id,tenantId:req.institution.id,member:req.member};
 throw fail("Sessão inválida.",401);
}
async function uploadMedia(db,actor,kind,dataUrl,store=defaultStore){
 if(!actor?.id)throw fail("Sessão inválida.",401);
 const scope=actor.scope,tenantId=scope==="institution"?actor.tenantId:null;
 if(kind==="exam"){
  if(scope==="staff"){if(!hasStaffRole(actor.staff,"ADMIN","CONTENT"))throw fail("Sem permissão para enviar imagens de simulados.");}
  else if(scope==="institution"){
   if(!["ADMIN","MANAGER","TEACHER"].includes(actor.member?.role))throw fail("Sem permissão para enviar imagens de simulados.");
   await assertInstitutionExamUpload(db,tenantId);
   if(actor.member.role==="TEACHER"&&!actor.member.subjects?.length)throw fail("Nenhuma matéria vinculada ao professor.");
  }else throw fail("Sem permissão para enviar imagens de simulados.");
 }
 if(kind==="logo"&&(scope!=="institution"||!["ADMIN","MANAGER"].includes(actor.member?.role)))throw fail("Apenas a gestão da instituição pode alterar o logotipo.");
 if(kind==="avatar"&&scope==="institution"&&actor.member?.isMaster===true)throw fail("A foto do master é a logo da instituição. Edite em Identidade visual.");
 if(kind==="avatar"&&!["student","staff","institution"].includes(scope))throw fail("Sem permissão para enviar foto.");
 const saved=await store.write(dataUrl,{kind,scope,ownerId:actor.id,tenantId});
 const url=saved.url;
 if(kind==="avatar"){
  if(scope==="student"){
   await db.student.update({where:{id:actor.id},data:{avatarUrl:url},select:{id:true}});
   await require("./StudentAvatarSyncService").syncStudentAvatar(db,actor.id,{mode:"replace",expectedAvatarUrl:url,store}).catch(()=>{});
  }
  else if(scope==="staff")await db.staffAccess.update({where:{studentId:actor.id},data:{avatarUrl:url},select:{studentId:true}});
  else {
   const result=await db.institutionTeamMember.updateMany({where:{id:actor.id,institutionId:tenantId,active:true},data:{avatarUrl:url}});
   if(result.count!==1)throw fail("Perfil indisponível.",404);
  }
 }
 if(kind==="logo"){
  await db.institutionProfile.upsert({where:{institutionId:tenantId},create:{institutionId:tenantId,logoUrl:url},update:{logoUrl:url},select:{institutionId:true}});
 }
 return {url,width:saved.meta.width,height:saved.meta.height,size:saved.meta.size,mime:saved.meta.mime};
}
async function clearMedia(db,actor,kind){
 if(kind==="logo"){
  if(actor.scope!=="institution"||!["ADMIN","MANAGER"].includes(actor.member?.role))throw fail("Apenas a gestão da instituição pode alterar o logotipo.");
  await db.institutionProfile.updateMany({where:{institutionId:actor.tenantId},data:{logoUrl:null}});
 }else if(kind==="avatar"){
  if(actor.scope==="institution"&&actor.member?.isMaster===true)throw fail("A foto do master é a logo da instituição. Edite em Identidade visual.");
  // Empty string records an explicit opt-out in scoped student profiles.
  if(actor.scope==="student"){
   const avatarUrl=actor.student?.accountScope===PERSONAL||actor.student?.accountScope?.startsWith("SCHOOL:")?"":null;
   await db.student.update({where:{id:actor.id},data:{avatarUrl},select:{id:true}});
   if(avatarUrl==="")await require("./StudentAvatarSyncService").syncStudentAvatar(db,actor.id,{mode:"replace",expectedAvatarUrl:avatarUrl}).catch(()=>{});
  }
  else if(actor.scope==="staff")await db.staffAccess.update({where:{studentId:actor.id},data:{avatarUrl:null},select:{studentId:true}});
  else if(actor.scope==="institution")await db.institutionTeamMember.updateMany({where:{id:actor.id,institutionId:actor.tenantId},data:{avatarUrl:null}});
  else throw fail("Sem permissão.");
 }else throw fail("Tipo inválido.");
 return {url:null};
}
async function canReadMedia(db,actor,meta,simulationId){
 if(!actor?.id||!meta)return false;
 const url="/api/media/"+meta.id;
 if(meta.kind==="avatar"){
  if(meta.scope==="student"){
   const student=await db.student.findUnique({where:{id:meta.ownerId},select:{id:true,role:true,status:true,studentType:true,institutionCode:true,avatarUrl:true}});
   if(!currentRef(student,"avatarUrl",url))return false;
   if(actor.scope==="student")return actor.id===meta.ownerId;
   if(actor.scope==="staff")return hasStaffRole(actor.staff,"ADMIN");
   if(actor.scope==="institution"&&await approvedStudentTenant(db,student,actor.tenantId)){
    if(["ADMIN","MANAGER"].includes(actor.member.role))return true;
    const profile=await db.institutionProfile.findUnique({where:{institutionId:actor.tenantId},select:{planStatus:true,planStartsAt:true,planEndsAt:true}});
    return actor.member.role==="TEACHER"&&activeContract(profile);
   }
   return false;
  }
  if(meta.scope==="staff"){
   if(actor.scope!=="staff"||actor.id!==meta.ownerId&&!hasStaffRole(actor.staff,"ADMIN"))return false;
   return currentRef(await db.staffAccess.findUnique({where:{studentId:meta.ownerId},select:{avatarUrl:true}}),"avatarUrl",url);
  }
  if(actor.scope==="student"&&await approvedStudentTenant(db,actor.student,meta.tenantId)){
   const profile=await db.institutionProfile.findUnique({where:{institutionId:meta.tenantId},select:{planStatus:true,planStartsAt:true,planEndsAt:true,moduleIds:true}});
   if(!activeContract(profile)||!["OWN","BOTH"].includes(simulationSource(profile.moduleIds)))return false;
   const member=await db.institutionTeamMember.findFirst({where:{id:meta.ownerId,institutionId:meta.tenantId,active:true,isMaster:false},select:{id:true,avatarUrl:true}});
   if(!currentRef(member,"avatarUrl",url))return false;
   return Boolean(await db.simulation.findFirst({where:{ownerInstitutionId:meta.tenantId,createdByInstitutionMemberId:meta.ownerId,published:true,reviewStatus:"APPROVED",deletedAt:null},select:{id:true}}));
  }
  if(actor.scope!=="institution"||actor.tenantId!==meta.tenantId)return false;
  return currentRef(await db.institutionTeamMember.findFirst({where:{id:meta.ownerId,institutionId:meta.tenantId,active:true},select:{avatarUrl:true}}),"avatarUrl",url);
 }
 if(meta.kind==="logo"){
  const permitted=actor.scope==="institution"&&actor.tenantId===meta.tenantId
   ||actor.scope==="staff"&&hasStaffRole(actor.staff,"ADMIN","SALES")
   ||actor.scope==="student"&&await approvedStudentTenant(db,actor.student,meta.tenantId);
  if(!permitted)return false;
  const profile=await db.institutionProfile.findUnique({where:{institutionId:meta.tenantId},select:{logoUrl:true,planStatus:true,planStartsAt:true,planEndsAt:true}});
  return currentRef(profile,"logoUrl",url)&&(actor.scope!=="student"||activeContract(profile));
 }
 if(meta.kind==="support-evidence")return require("./SupportMessageService").canReadSupportEvidence(db,actor,meta);
 if(meta.kind==="evidence"){
  if(actor.scope!=="staff"||!hasStaffRole(actor.staff,"ADMIN","SALES"))return false;
  const row=await db.refundRequest.findUnique({where:{ticketId:meta.relatedId},select:{evidence:true,previousReview:true,ticket:{select:{assigneeId:true,status:true}}}});
  if(!row||!hasStaffRole(actor.staff,"ADMIN")&&(row.ticket?.assigneeId!==actor.id||row.ticket?.status!=="IN_PROGRESS"))return false;
  return [...(Array.isArray(row.evidence)?row.evidence:[]),...(Array.isArray(row.previousReview?.evidence)?row.previousReview.evidence:[])].some(image=>image?.url===url);
 }
 if(meta.kind!=="exam")return false;
 // The upload owner's entire authorized content team can preview draft images.
 if(actor.scope==="staff"){
  if(meta.scope==="staff")return hasStaffRole(actor.staff,"ADMIN","CONTENT");
  if(!hasStaffRole(actor.staff,"ADMIN")||typeof simulationId!=="string"||!simulationId||simulationId.length>120)return false;
  const exam=await db.simulation.findFirst({where:{OR:[{id:simulationId},{publicId:simulationId}],ownerInstitutionId:meta.tenantId},select:{ownerInstitutionId:true,references:true,questions:{select:{imageUrl:true,alternatives:{select:{imageUrl:true}}}}}});
  return Boolean(exam&&exam.ownerInstitutionId===meta.tenantId&&simulationImageUrls(exam).includes(url));
 }
 if(actor.scope==="institution"){
  if(meta.scope!=="institution"||actor.tenantId!==meta.tenantId)return false;
  if(["ADMIN","MANAGER"].includes(actor.member.role)||actor.id===meta.ownerId)return true;
  if(actor.member.role!=="TEACHER"||typeof simulationId!=="string"||!simulationId||simulationId.length>120)return false;
  const own=await db.simulation.findFirst({where:{OR:[{id:simulationId},{publicId:simulationId}],ownerInstitutionId:actor.tenantId,createdByInstitutionMemberId:actor.id,subject:{in:actor.member.subjects||[]},questions:{every:{subject:{in:actor.member.subjects||[]}}},deletedAt:null},select:{references:true,questions:{select:{imageUrl:true,alternatives:{select:{imageUrl:true}}}}}});
  if(own&&simulationImageUrls(own).includes(url))return true;
  // A contracted question bank allows authorized teachers to preview only images
  // of questions in their assigned subjects from published exams in this school.
  const profile=await db.institutionProfile.findUnique({where:{institutionId:actor.tenantId},select:{moduleIds:true,planStatus:true,planStartsAt:true,planEndsAt:true}});
  if(!activeContract(profile)||!profile.moduleIds?.includes("questoes")||!["OWN","BOTH"].includes(simulationSource(profile.moduleIds))||!actor.member.subjects?.length)return false;
  const shared=await db.simulation.findFirst({where:{OR:[{id:simulationId},{publicId:simulationId}],ownerInstitutionId:actor.tenantId,published:true,reviewStatus:"APPROVED",deletedAt:null},select:{references:true,questions:{where:{subject:{in:actor.member.subjects}},select:{order:true,imageUrl:true,alternatives:{select:{imageUrl:true}}}}}});
  if(!shared)return false;
  const references=(Array.isArray(shared.references)?shared.references:[]).filter(note=>shared.questions.some(q=>note.from<=q.order&&(note.to==null||note.to>=q.order)));
  return simulationImageUrls({questions:shared.questions,references}).includes(url);
 }
 if(actor.scope!=="student"||typeof simulationId!=="string"||!simulationId||simulationId.length>120)return false;
 const sim=await db.simulation.findFirst({where:{OR:[{id:simulationId},{publicId:simulationId}]},select:{id:true,publicId:true,ownerInstitutionId:true,references:true,questions:{select:{imageUrl:true,alternatives:{select:{imageUrl:true}}}}}});
 // Content revisions may reposition existing media only; their invariant preserves the
 // exact per-question URL set of the frozen canonical rows. Never grant a new URL
 // from a revision payload or a token; the existing tenant/entitlement filters remain.
 if(!sim||(sim.ownerInstitutionId||null)!==meta.tenantId||!simulationImageUrls(sim).includes(url))return false;
 // A student's own accessible result stays readable even when the institution
 // unlinks them or the exam is unpublished; no other person's result grants access.
 const ownAttempt=await db.attempt.findFirst({where:{studentId:actor.id,simulationId:sim.id,deletedAt:null},select:{id:true}});
 if(ownAttempt)return true;
 const {findSimulationExam}=require("./SimulationService");
 const exam=await findSimulationExam(sim.publicId,actor.student,db);
 return Boolean(exam?.questions?.length);
}
async function readMedia(db,actor,id,simulationId,store=defaultStore){
 let meta,selectedStore=store;try{meta=await store.lookup(id);}catch(err){
  if(err.status!==404)throw err;
  if(store!==defaultStore)throw hidden();
  selectedStore=require("./SupportEvidenceService").getSupportEvidenceStore();
  try{meta=await selectedStore.lookup(id);}catch(e){if(e.status===404)throw hidden();throw e;}
  if(!["support-evidence","evidence"].includes(meta.kind))throw hidden();
 }
 if(!await canReadMedia(db,actor,meta,simulationId))throw hidden();
 return {meta,buffer:await selectedStore.read(meta)};
}
// Dedicated endpoint: general avatar reads do not acquire this permission.
async function readRankingAvatar(db,actor,id,store=defaultStore){
 if(actor?.scope!=="student"||actor.student?.role!=="STUDENT"||actor.student.status!=="ACTIVE")throw hidden();
 let meta;try{meta=await store.lookup(id);}catch(err){if(err.status===404)throw hidden();throw err;}
 if(meta.kind!=="avatar"||meta.scope!=="student"||meta.tenantId||meta.relatedId)throw hidden();
 const {isRankingAvatarVisible}=require("./studentRanking");
 if(!await isRankingAvatarVisible(db,actor.id,meta.ownerId,"/api/media/"+meta.id))throw hidden();
 return {meta,buffer:await store.read(meta)};
}
module.exports={readRankingAvatar,actorFromRequest,uploadMedia,clearMedia,canReadMedia,readMedia,approvedStudentTenant,assertInstitutionExamUpload};
