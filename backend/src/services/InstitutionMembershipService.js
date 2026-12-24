const {hasStaffRole}=require("./staffRoles");
const fail=(message,statusCode=400)=>Object.assign(new Error(message),{statusCode,status:statusCode});
const requestSelect={id:true,status:true,createdAt:true,reviewedAt:true,reason:true,institution:{select:{id:true,name:true,institutionCode:true}}};
const schoolSelect={id:true,name:true,institutionCode:true};
const reviewSelect={id:true,status:true,createdAt:true,reviewedAt:true,reason:true,student:{select:{id:true,name:true,nickname:true,email:true,status:true}}};
function lookupCode(raw){
  const code=typeof raw==="string"?raw.trim().toLowerCase():"";
  // Old issued codes may contain underscores; new codes are DNS-compatible.
  if(!/^[a-z0-9_-]{3,64}$/.test(code))throw fail("Informe um código de instituição válido.");
  return code;
}
async function lookupInstitution(tx,raw){
  const code=lookupCode(raw);
  const matches=await tx.student.findMany({where:{role:"INSTITUTION",status:"ACTIVE",institutionCode:{equals:code,mode:"insensitive"}},select:schoolSelect,take:2});
  if(matches.length!==1)throw fail("Código não encontrado ou indisponível. Confira com sua instituição.",404);
  return matches[0];
}
const transaction=async(db,fn)=>{
  for(let n=0;n<3;n++){
    try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
    catch(e){if(["P2002","P2034"].includes(e.code)){if(n<2)continue;throw fail("Solicitação concorrente. Atualize e tente novamente.",409);}throw e;}
  }
};
async function requestInstitutionWithin(tx,studentId,rawCode){
  const school=await lookupInstitution(tx,rawCode);
  const student=await tx.student.findUnique({where:{id:studentId},select:{id:true,role:true,status:true,institutionCode:true}});
  if(!student||student.role!=="STUDENT"||student.status!=="ACTIVE")throw fail("Conta inválida.",403);
  if(student.institutionCode)throw fail("Você já possui um vínculo institucional. Entre em contato com o suporte para alterá-lo.",409);
  const prior=await tx.institutionMembershipRequest.findFirst({where:{studentId,status:"PENDING"},select:requestSelect});
  if(prior){
    if(prior.institution.id===school.id)return prior;
    throw fail("Você já tem uma solicitação pendente. Cancele-a antes de solicitar outro vínculo.",409);
  }
  const row=await tx.institutionMembershipRequest.create({data:{studentId,institutionId:school.id,status:"PENDING"},select:requestSelect});
  return row;
}
async function requestInstitution(db,studentId,rawCode){return transaction(db,tx=>requestInstitutionWithin(tx,studentId,rawCode));}
async function membershipState(db,student){
  if(student.institutionCode){
    const matches=await db.student.findMany({where:{role:"INSTITUTION",institutionCode:{equals:student.institutionCode,mode:"insensitive"}},select:{...schoolSelect,status:true},take:2});
    const school=matches.length===1?matches[0]:null;
    return {status:"APPROVED",institution:school??{name:null,institutionCode:student.institutionCode},institutionAvailable:school?.status==="ACTIVE"};
  }
  return db.institutionMembershipRequest.findFirst({where:{studentId:student.id},select:requestSelect,orderBy:[{createdAt:"desc"},{id:"desc"}]});
}
async function cancelInstitutionRequest(db,studentId,id){
  return transaction(db,async tx=>{
    const result=await tx.institutionMembershipRequest.updateMany({where:{id,studentId,status:"PENDING"},data:{status:"CANCELED",reviewedAt:new Date(),reviewedBy:studentId}});
    if(result.count!==1)throw fail("Solicitação não encontrada ou já analisada.",409);
    return {canceled:true};
  });
}
function guard(staff,write=false){
  if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,...(write?["ADMIN"]:["ADMIN","SALES"])))throw fail("Acesso não autorizado.",403);
}
async function listMembershipRequests(db,staff,institutionId,query={}){
  guard(staff);
  const school=await db.student.findFirst({where:{id:institutionId,role:"INSTITUTION",status:{not:"DELETED"},deletedAt:null},select:{id:true}});
  if(!school)throw fail("Instituição não encontrada.",404);
  const page=Number(query.page??1),pageSize=Number(query.pageSize??20),status=query.status??"PENDING";
  if(!Number.isSafeInteger(page)||page<1||page>100000||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>100||!["ALL","PENDING","APPROVED","REJECTED","CANCELED"].includes(status))throw fail("Filtros inválidos.");
  const where={institutionId,...(status==="ALL"?{}:{status})};
  const [rows,total]=await Promise.all([db.institutionMembershipRequest.findMany({where,select:reviewSelect,orderBy:[{createdAt:"desc"},{id:"asc"}],skip:(page-1)*pageSize,take:pageSize}),db.institutionMembershipRequest.count({where})]);
  return {items:rows.map(row=>({...row,student:{...row.student,email:hasStaffRole(staff,"ADMIN")?row.student.email:null}})),total,page,pageSize};
}
async function reviewMembershipRequest(db,staff,institutionId,id,input){
  guard(staff,true);
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["decision","reason"].includes(k))||!["APPROVED","REJECTED"].includes(input.decision))throw fail("Decisão inválida.");
  const reason=typeof input.reason==="string"?input.reason.trim():null;
  if(reason&&reason.length>500)throw fail("Informe um motivo de até 500 caracteres.");
  return transaction(db,async tx=>{
    const school=await tx.student.findFirst({where:{id:institutionId,role:"INSTITUTION",status:"ACTIVE"},select:schoolSelect});
    if(!school||!school.institutionCode)throw fail("Instituição indisponível.",404);
    const row=await tx.institutionMembershipRequest.findFirst({where:{id,institutionId,status:"PENDING"},select:{id:true,studentId:true}});
    if(!row)throw fail("Solicitação não encontrada ou já analisada.",409);
    if(input.decision==="APPROVED"){
      if(await tx.student.count({where:{role:"INSTITUTION",institutionCode:{equals:school.institutionCode,mode:"insensitive"}}})!==1)throw fail("Código institucional ambíguo.",409);
      const profile=await tx.institutionProfile.findUnique({where:{institutionId},select:{seatLimit:true}});
      if(profile?.seatLimit!=null){
        const occupied=await tx.student.count({where:{role:"STUDENT",status:{not:"DELETED"},studentType:"INSTITUTIONAL",institutionCode:{equals:school.institutionCode,mode:"insensitive"}}});
        if(occupied>=profile.seatLimit)throw fail("A instituição atingiu o limite de alunos contratado.",409);
      }
      const updated=await tx.student.updateMany({where:{id:row.studentId,role:"STUDENT",status:"ACTIVE",institutionCode:null},data:{institutionCode:school.institutionCode,studentType:"INSTITUTIONAL"}});
      if(updated.count!==1)throw fail("O aluno não está disponível para vínculo.",409);
    }
    const result=await tx.institutionMembershipRequest.updateMany({where:{id,institutionId,status:"PENDING"},data:{status:input.decision,reviewedAt:new Date(),reviewedBy:staff.studentId,reason:input.decision==="REJECTED"?reason:null}});
    if(result.count!==1)throw fail("Solicitação já analisada.",409);
    await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:input.decision==="APPROVED"?"APPROVE_MEMBERSHIP":"REJECT_MEMBERSHIP",targetType:"INSTITUTION_MEMBERSHIP",targetId:id,details:{institutionId,studentId:row.studentId}}});
    return {id,status:input.decision};
  });
}
// Unlink is deliberately an admin-only action. It removes neither learning records nor payment state.
async function unlinkStudent(db,staff,studentId,input){
  guard(staff,true);
  if(typeof studentId!=="string"||!studentId)throw fail("Aluno inválido.",400);
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["expectedInstitutionCode","confirmation"].includes(k))||input.confirmation!=="DESVINCULAR"||typeof input.expectedInstitutionCode!=="string"||!input.expectedInstitutionCode.trim()||input.expectedInstitutionCode.length>64)throw fail("Confirme o vínculo institucional que deseja remover.");
  return transaction(db,async tx=>{
    // Same student-identity rule used by the Alunos list, including genuine students who also collaborate.
    const targetWhere={id:studentId,role:"STUDENT",status:{not:"DELETED"},deletedAt:null,AND:[{NOT:{email:{endsWith:"@staff.vestibule.invalid"}}},{OR:[{passwordHash:{not:null}},{googleId:{not:null}},{staffAccess:{is:null}}]}]};
    const student=await tx.student.findFirst({where:targetWhere,select:{id:true,institutionCode:true,studentType:true}});
    if(!student)throw fail("Aluno não encontrado ou indisponível.",404);
    if(!student.institutionCode)throw fail("O aluno não possui vínculo institucional.",409);
    if(student.institutionCode!==input.expectedInstitutionCode)throw fail("O vínculo foi alterado. Atualize a lista antes de continuar.",409);
    const requests=await tx.institutionMembershipRequest.findMany({where:{studentId,status:{in:["APPROVED","PENDING"]}},select:{id:true,institutionId:true,status:true,reviewedAt:true,reviewedBy:true}});
    const updated=await tx.student.updateMany({where:{...targetWhere,institutionCode:student.institutionCode},data:{institutionCode:null,studentType:"INDIVIDUAL"}});
    if(updated.count!==1)throw fail("O vínculo foi alterado. Atualize a lista antes de continuar.",409);
    const canceled=await tx.institutionMembershipRequest.updateMany({where:{studentId,status:{in:["APPROVED","PENDING"]}},data:{status:"CANCELED",reviewedAt:new Date(),reviewedBy:staff.studentId,reason:"Vínculo removido pela administração."}});
    if(canceled.count!==requests.length)throw fail("O histórico de vínculo foi alterado. Tente novamente.",409);
    await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"UNLINK_STUDENT_INSTITUTION",targetType:"STUDENT",targetId:studentId,details:{previousInstitutionCode:student.institutionCode,previousStudentType:student.studentType,previousMembershipRequests:requests.map(row=>({...row,reviewedAt:row.reviewedAt?new Date(row.reviewedAt).toISOString():null})),canceledCount:canceled.count}}});
    return {unlinked:true,studentId,institutionCode:null,studentType:"INDIVIDUAL"};
  });
}
module.exports={requestInstitutionWithin,requestInstitution,membershipState,cancelInstitutionRequest,listMembershipRequests,reviewMembershipRequest,unlinkStudent};
