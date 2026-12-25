const {hasStaffRole}=require("./staffRoles");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const types=["students","institutions","collaborators","leads"];
const auditTypes={students:"STUDENT",institutions:"INSTITUTION",collaborators:"STAFF",leads:"ENTERPRISE_LEAD"};
function assertAdmin(staff){if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN"))throw fail("Acesso exclusivo do administrador.",403);}
function checkInput(kind,id,input){
 if(!types.includes(kind)||typeof id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw fail("Registro inválido.");
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["confirmation","trashedAt"].includes(k))||input.confirmation!=="EXCLUIR"||typeof input.trashedAt!=="string"||!Number.isFinite(+new Date(input.trashedAt)))throw fail("Confirme a exclusão definitiva digitando EXCLUIR e atualize o registro.");
 return new Date(input.trashedAt);
}
function sameVersion(actual,expected){if(!actual||+new Date(actual)!==+expected)throw fail("O registro mudou desde a abertura da confirmação. Atualize a lixeira.",409);}
async function audit(tx,actor,kind,id,details){await tx.staffAudit.create({data:{actorStudentId:actor,action:"PURGE_"+auditTypes[kind],targetType:auditTypes[kind],targetId:id,details}});}
async function checkFinance(tx,id,paidCents){
 const [invoices,coupons]=await Promise.all([tx.billingInvoice.count({where:{accountId:id}}),tx.couponRedemption.count({where:{buyerId:id}})]);
 if(invoices||coupons||Number(paidCents)>0)throw fail("Há histórico financeiro vinculado a esta conta. A exclusão definitiva foi bloqueada para preservar os registros financeiros.",409);
}
async function purgePhoneRecords(tx,kind,ids,signup=null){
 const scoped=[...new Set(ids.filter(id=>typeof id==="string"&&id))];
 if(!scoped.length)return;
 await tx.verifiedPhoneOwnership.deleteMany({where:{ownerKind:kind,ownerId:{in:scoped}}});
 await tx.phoneVerificationChallenge.deleteMany({where:{bindingKind:kind,bindingId:{in:scoped}}});
 if(signup?.email&&signup?.accountScope){
  // A signup proof is bound to email AND account scope, never to all accounts sharing an email.
  const binding=require("./PhoneVerificationService").signupBinding(signup.email,signup.accountScope);
  await tx.phoneVerificationChallenge.deleteMany({where:{bindingKind:binding.kind,bindingId:binding.id}});
 }
}
async function purgeStudent(tx,actor,id,version){
 const target=await tx.student.findFirst({where:{id,role:"STUDENT",status:"DELETED",staffAccess:{is:null},NOT:{email:{endsWith:"@staff.vestibule.invalid"}}},select:{id:true,deletedAt:true,planPaidCents:true,email:true,accountScope:true}});
 if(!target)throw fail("Aluno não encontrado na lixeira.",404);sameVersion(target.deletedAt,version);
 await checkFinance(tx,id,target.planPaidCents);
 await purgePhoneRecords(tx,"STUDENT",[id],target);
 const [answers,attempts,tickets,memberships,requests,runs]=await (async()=>{
  const answers=await tx.attemptAnswer.deleteMany({where:{attempt:{is:{studentId:id}}}});
  const attempts=await tx.attempt.deleteMany({where:{studentId:id}});
  const tickets=await tx.supportTicket.deleteMany({where:{subjectId:id}});
  const memberships=await tx.institutionMembershipRequest.deleteMany({where:{studentId:id}});
  const requests=await tx.studentRemovalRequest.deleteMany({where:{studentId:id}});
  const runs=await tx.institutionExamRun.deleteMany({where:{studentId:id}});
  return [answers,attempts,tickets,memberships,requests,runs];
 })();
 const deleted=await tx.student.deleteMany({where:{id,role:"STUDENT",status:"DELETED",deletedAt:version,staffAccess:{is:null}}});
 if(deleted.count!==1)throw fail("A conta foi alterada. Atualize a lixeira.",409);
 await audit(tx,actor,"students",id,{attempts:attempts.count,answers:answers.count,tickets:tickets.count,memberships:memberships.count,requests:requests.count,scheduledRuns:runs.count});
}
async function purgeInstitution(tx,actor,id,version){
 const target=await tx.student.findFirst({where:{id,role:"INSTITUTION",status:"DELETED",staffAccess:{is:null}},select:{id:true,deletedAt:true,institutionCode:true,planPaidCents:true,institutionProfile:{select:{planStatus:true}}}});
 if(!target)throw fail("Instituição não encontrada na lixeira.",404);sameVersion(target.deletedAt,version);
 await checkFinance(tx,id,target.planPaidCents);
 if(["ACTIVE","SUSPENDED","ENDED"].includes(target.institutionProfile?.planStatus))throw fail("A instituição possui histórico de contrato. Preserve a conta na lixeira para manter os registros contratuais.",409);
 const [links,approved]=await Promise.all([
  target.institutionCode?tx.student.count({where:{id:{not:id},role:"STUDENT",institutionCode:{equals:target.institutionCode,mode:"insensitive"}}}):0,
  tx.institutionMembershipRequest.count({where:{institutionId:id,status:"APPROVED"}})
 ]);
 if(links||approved)throw fail("Há alunos vinculados à instituição. Nenhum aluno será apagado. Desvincule-os antes de excluir definitivamente.",409);
 if(await tx.simulation.count({where:{ownerInstitutionId:id}})||await tx.attempt.count({where:{institutionId:id}}))throw fail("A instituição contém simulados próprios ou tentativas institucionais. Preserve-a na lixeira para manter o histórico.",409);
 const [tickets,memberships,requests,changes,team,simulations,profile,leads,classes]=await (async()=>{
  const tickets=await tx.supportTicket.deleteMany({where:{subjectId:id}});
  const memberships=await tx.institutionMembershipRequest.deleteMany({where:{institutionId:id}});
  const requests=await tx.institutionRemovalRequest.deleteMany({where:{institutionId:id}});
  const changes=await tx.institutionChangeRequest.deleteMany({where:{institutionId:id}});
  const teamIds=await tx.institutionTeamMember.findMany({where:{institutionId:id},select:{id:true}});
  await purgePhoneRecords(tx,"INSTITUTION_MEMBER",teamIds.map(row=>row.id));
  const team=await tx.institutionTeamMember.deleteMany({where:{institutionId:id}});
  const simulations=await tx.institutionSimulation.deleteMany({where:{institutionId:id}});
  const classes=await tx.institutionClass.deleteMany({where:{institutionId:id}});
  const profile=await tx.institutionProfile.deleteMany({where:{institutionId:id}});
  const leads=await tx.enterpriseLead.updateMany({where:{convertedInstitutionId:id},data:{convertedInstitutionId:null,archivedAt:new Date(),status:"CLOSED"}});
  return [tickets,memberships,requests,changes,team,simulations,profile,leads,classes];
 })();
 const deleted=await tx.student.deleteMany({where:{id,role:"INSTITUTION",status:"DELETED",deletedAt:version,staffAccess:{is:null}}});
 if(deleted.count!==1)throw fail("A instituição foi alterada. Atualize a lixeira.",409);
 await audit(tx,actor,"institutions",id,{tickets:tickets.count,memberships:memberships.count,requests:requests.count,changes:changes.count,team:team.count,simulationLinks:simulations.count,profile:profile.count,archivedLeads:leads.count,classes:classes.count});
}
async function purgeCollaborator(tx,actor,id,version){
 const target=await tx.staffAccess.findUnique({where:{studentId:id},select:{studentId:true,role:true,roles:true,active:true,removedAt:true,student:{select:{id:true,email:true,name:true,accountScope:true}}}});
 if(!target||!target.removedAt)throw fail("Colaborador não encontrado na lixeira.",404);
 if(target.active||hasStaffRole(target,"ADMIN")||target.role==="ADMIN")throw fail("Acesso administrativo ou ativo protegido.",403);
 sameVersion(target.removedAt,version);
 if(await tx.couponRedemption.count({where:{sellerId:id}}))throw fail("Há vendas ou comissões vinculadas ao colaborador. Preserve o registro na lixeira para manter o histórico financeiro.",409);
 if(await tx.supportTicket.count({where:{assigneeId:id,status:"IN_PROGRESS"}}))throw fail("Há atendimentos em andamento. Atualize a lixeira antes de excluir.",409);
 // Preserve resolved tickets, using their stored name even after the staff account disappears.
 const history=await tx.supportTicket.updateMany({where:{assigneeId:id,status:"RESOLVED"},data:{assigneeId:null,assignedAt:null,assigneeNameSnapshot:target.student?.name||"Colaborador excluído"}});
 const now=new Date(),reason="Colaborador excluído definitivamente.";
 await tx.institutionChangeRequest.updateMany({where:{requestedBy:id,status:"PENDING"},data:{status:"REJECTED",reviewedAt:now,reviewedBy:actor,reason}});
 await tx.studentRemovalRequest.updateMany({where:{requestedBy:id,status:"PENDING"},data:{status:"REJECTED",reviewedAt:now,reviewedBy:actor,reviewReason:reason}});
 await tx.institutionRemovalRequest.updateMany({where:{requestedBy:id,status:"PENDING"},data:{status:"REJECTED",reviewedAt:now,reviewedBy:actor,reviewReason:reason}});
 await tx.staffSession.deleteMany({where:{studentId:id}});
 await purgePhoneRecords(tx,"STAFF",[id]);
 const deleted=await tx.staffAccess.deleteMany({where:{studentId:id,active:false,removedAt:version,role:{not:"ADMIN"}}});
 if(deleted.count!==1)throw fail("O colaborador foi alterado. Atualize a lixeira.",409);
 // A linked real student account is never deleted as a side effect.
 let backingRemoved=false;
 if(target.student?.email?.endsWith("@staff.vestibule.invalid")){
  // Staff-only identity is not a real student; protect any unexpected linked records.
  const [attempts,tickets,memberships,requests,finance,coupons]=await Promise.all([
   tx.attempt.count({where:{studentId:id}}),tx.supportTicket.count({where:{subjectId:id}}),
   tx.institutionMembershipRequest.count({where:{OR:[{studentId:id},{institutionId:id}]}}),
   tx.studentRemovalRequest.count({where:{studentId:id}}),tx.billingInvoice.count({where:{accountId:id}}),tx.couponRedemption.count({where:{buyerId:id}})
  ]);
  if(attempts||tickets||memberships||requests||finance||coupons)throw fail("A identidade interna possui registros de aluno ou financeiros. A exclusão foi bloqueada para protegê-los.",409);
  const result=await tx.student.deleteMany({where:{id,role:"STUDENT",email:{endsWith:"@staff.vestibule.invalid"},staffAccess:{is:null}}});
  backingRemoved=result.count===1;
  if(backingRemoved)await purgePhoneRecords(tx,"STUDENT",[id],target.student);
 }
 await audit(tx,actor,"collaborators",id,{preservedResolvedTickets:history.count,backingRemoved});
}
async function purgeLead(tx,actor,id,version){
 const target=await tx.enterpriseLead.findFirst({where:{id,archivedAt:{not:null},status:"CLOSED",convertedInstitutionId:null},select:{id:true,archivedAt:true}});
 if(!target)throw fail("Solicitação excluída não encontrada ou vinculada a uma instituição.",404);sameVersion(target.archivedAt,version);
 const changes=await tx.institutionChangeRequest.deleteMany({where:{resourceId:id,action:{in:["UPDATE_LEAD","CONVERT_LEAD","ARCHIVE_LEAD"]}}});
 const deleted=await tx.enterpriseLead.deleteMany({where:{id,archivedAt:version,status:"CLOSED",convertedInstitutionId:null}});
 if(deleted.count!==1)throw fail("A solicitação foi alterada. Atualize a lixeira.",409);
 await audit(tx,actor,"leads",id,{changes:changes.count});
}
async function purge(db,staff,kind,id,input){
 assertAdmin(staff);const version=checkInput(kind,id,input);
 if(id===staff.studentId)throw fail("Sua conta administrativa é protegida.",403);
 try{return await db.$transaction(async tx=>{
  const current=await tx.staffAccess.findUnique({where:{studentId:staff.studentId},select:{studentId:true,role:true,roles:true,active:true,removedAt:true,student:{select:{status:true}}}});
  assertAdmin(current);if(current.student?.status!=="ACTIVE")throw fail("Acesso exclusivo do administrador.",403);
  await ({students:purgeStudent,institutions:purgeInstitution,collaborators:purgeCollaborator,leads:purgeLead})[kind](tx,staff.studentId,id,version);
  return {deleted:true};
 },{isolationLevel:"Serializable"});}
 catch(e){if(["P2003","P2014","P2025","P2034"].includes(e.code))throw fail("Há registros vinculados ou uma alteração concorrente. Nenhum dado foi apagado. Atualize a lixeira.",409);throw e;}
}
module.exports={purge};
