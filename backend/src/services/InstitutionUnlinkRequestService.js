const {fail,pick,contextFor}=require("./InstitutionPortalAuthService");
const allowed=["ADMIN","MANAGER"];
const codeOf=value=>String(value||"").toLowerCase();
const safeReason=value=>{
 if(value==null||value==="")return null;
 if(typeof value!=="string"||value.length>500||/[<>\p{Cc}\p{Cf}]/u.test(value))throw fail("Confira o motivo informado.");
 return value.trim()||null;
};
const select={id:true,status:true,reason:true,createdAt:true,reviewedAt:true,reviewReason:true,membershipId:true};
const membershipSelect={id:true,studentId:true,institutionId:true,status:true,student:{select:{id:true,name:true,email:true,status:true,deletedAt:true,role:true,studentType:true,institutionCode:true}}};
async function txRun(db,fn){
 for(let i=0;i<3;i++){try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}catch(error){if(error.code==="P2034"&&i<2)continue;if(["P2002","P2034","P2025"].includes(error.code))throw fail("Solicitação já registrada ou vínculo alterado. Atualize a página.",409);throw error;}}
}
async function studentLink(tx,actor,tenantCode){
 if(!actor?.id||actor.role!=="STUDENT")throw fail("Acesso não autorizado.",403);
 const student=await tx.student.findFirst({where:{id:actor.id,role:"STUDENT",status:"ACTIVE",deletedAt:null,studentType:"INSTITUTIONAL"},select:{id:true,institutionCode:true}});
 if(!student?.institutionCode||tenantCode&&codeOf(student.institutionCode)!==codeOf(tenantCode))throw fail("Vínculo institucional indisponível.",409);
 const schools=await tx.student.findMany({where:{role:"INSTITUTION",institutionCode:{equals:student.institutionCode,mode:"insensitive"}},select:{id:true,name:true,status:true,deletedAt:true,institutionCode:true},take:2});
 if(schools.length!==1||schools[0].status!=="ACTIVE"||schools[0].deletedAt)throw fail("Instituição indisponível.",409);
 const school=schools[0];
 const links=await tx.institutionMembershipRequest.findMany({where:{studentId:student.id,institutionId:school.id,status:"APPROVED"},select:{id:true},take:2});
 if(links.length!==1)throw fail("Não há um vínculo institucional aprovado e único.",409);
 return {student,school,membershipId:links[0].id};
}
async function managerContext(tx,actor){
 if(!actor?.id||!actor?.institutionId)throw fail("Acesso não autorizado.",403);
 const ctx=await contextFor(tx,actor.id,actor.institutionId);
 if(!ctx||!allowed.includes(ctx.member.role))throw fail("Acesso exclusivo da gestão da instituição.",403);
 return ctx;
}
async function studentState(db,actor,tenantCode){
 return db.$transaction(async tx=>{
  const context=await studentLink(tx,actor,tenantCode);
  const item=await tx.institutionUnlinkRequest.findFirst({where:{membershipId:context.membershipId},select,orderBy:[{createdAt:"desc"},{id:"desc"}]});
  return {item,school:{id:context.school.id,name:context.school.name,code:context.school.institutionCode}};
 },{isolationLevel:"RepeatableRead"});
}
async function requestUnlink(db,actor,tenantCode,input){
 const body=pick(input,["reason","confirmation"],{requireFields:true});
 if(body.confirmation!=="SOLICITAR")throw fail("Confirme o pedido de desvínculo.");
 const reason=safeReason(body.reason);
 return txRun(db,async tx=>{
  const {student,school,membershipId}=await studentLink(tx,actor,tenantCode);
  if(await tx.institutionUnlinkRequest.findFirst({where:{membershipId,status:"PENDING"},select:{id:true}}))throw fail("Já existe uma solicitação de desvínculo pendente.",409);
  const item=await tx.institutionUnlinkRequest.create({data:{membershipId,reason},select});
  await tx.staffAudit.create({data:{actorStudentId:student.id,action:"REQUEST_PORTAL_UNLINK",targetType:"INSTITUTION_UNLINK_REQUEST",targetId:item.id,details:{institutionId:school.id,membershipId}}});
  return {item};
 });
}
const currentMember=(member,school)=>member.status==="APPROVED"&&member.student?.role==="STUDENT"&&member.student.status!=="DELETED"&&!member.student.deletedAt&&member.student.studentType==="INSTITUTIONAL"&&codeOf(member.student.institutionCode)===codeOf(school.institutionCode);
const safeId=value=>typeof value==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
async function listRequests(db,actor,query={}){
 const status=query.status||"PENDING";
 if(!["PENDING","APPROVED","REJECTED","CANCELED"].includes(status))throw fail("Situação inválida.");
 const page=Number(query.page||1),pageSize=Number(query.pageSize||20);
 if(!Number.isInteger(page)||page<1||page>100000||!Number.isInteger(pageSize)||pageSize<1||pageSize>100||query.search!=null&&typeof query.search!=="string")throw fail("Filtros inválidos.");
 return db.$transaction(async tx=>{
  const ctx=await managerContext(tx,actor),search=String(query.search||"").trim().slice(0,100);
  const active={status:"APPROVED",student:{is:{role:"STUDENT",status:{not:"DELETED"},deletedAt:null,studentType:"INSTITUTIONAL",institutionCode:{equals:ctx.institution.institutionCode,mode:"insensitive"}}}};
  const scoped={membership:{is:{institutionId:ctx.institution.id,...(search?{student:{is:{OR:[{name:{contains:search,mode:"insensitive"}},{email:{contains:search,mode:"insensitive"}}]}}}:{})}}};
  const filter=status==="PENDING"?{status,membership:{is:active}}:status==="CANCELED"?{OR:[{status:"CANCELED"},{status:"PENDING",membership:{is:{NOT:active}}}]}:{status};
  const where={AND:[scoped,filter]};
  const [rows,total]=await Promise.all([tx.institutionUnlinkRequest.findMany({where,select:{...select,membership:{select:membershipSelect}},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*pageSize,take:pageSize}),tx.institutionUnlinkRequest.count({where})]);
  const items=rows.map(({membership,...row})=>({...row,status:row.status==="PENDING"&&!currentMember(membership,ctx.institution)?"CANCELED":row.status,student:{id:membership.student.id,name:membership.student.name,email:membership.student.email}}));
  return {items,total,page,pageSize};
 },{isolationLevel:"RepeatableRead"});
}
async function reviewRequest(db,actor,id,input){
 if(!safeId(id))throw fail("Identificador inválido.");
 const body=pick(input,["decision","reason"],{requireFields:true});if(!["APPROVED","REJECTED"].includes(body.decision))throw fail("Decisão inválida.");
 const reason=safeReason(body.reason);
 return txRun(db,async tx=>{
  const ctx=await managerContext(tx,actor);
  const row=await tx.institutionUnlinkRequest.findFirst({where:{id,membership:{is:{institutionId:ctx.institution.id}}},select:{...select,membership:{select:membershipSelect}}});
  if(!row)throw fail("Solicitação não encontrada nesta instituição.",404);
  if(row.status!=="PENDING"||!currentMember(row.membership,ctx.institution))throw fail("O vínculo foi alterado ou a solicitação já foi analisada.",409);
  const student=row.membership.student;
  if(ctx.member.id===student.id||codeOf(ctx.member.email)===codeOf(student.email))throw fail("Não é permitido aprovar ou recusar a própria solicitação.",403);
  const links=await tx.institutionMembershipRequest.findMany({where:{studentId:student.id,institutionId:ctx.institution.id,status:"APPROVED"},select:{id:true},take:2});
  if(links.length!==1||links[0].id!==row.membershipId)throw fail("O vínculo foi alterado. Atualize a página.",409);
  const now=new Date();
  const updated=await tx.institutionUnlinkRequest.updateMany({where:{id,status:"PENDING",membershipId:row.membershipId},data:{status:body.decision,reviewedAt:now,reviewedBy:ctx.member.id,reviewReason:reason}});
  if(updated.count!==1)throw fail("A solicitação já foi analisada.",409);
  if(body.decision==="APPROVED"){
   const result=await tx.student.updateMany({where:{id:student.id,role:"STUDENT",status:{not:"DELETED"},deletedAt:null,studentType:"INSTITUTIONAL",institutionCode:student.institutionCode,membershipApplications:{some:{id:row.membershipId,institutionId:ctx.institution.id,status:"APPROVED"}}},data:{studentType:"INDIVIDUAL",institutionCode:null}});
   if(result.count!==1)throw fail("O vínculo foi alterado. Atualize a página.",409);
   const previous=await tx.institutionMembershipRequest.findMany({where:{studentId:student.id,institutionId:ctx.institution.id,status:{in:["APPROVED","PENDING"]}},select:{id:true,status:true,reviewedBy:true,reviewedAt:true,reason:true}});
   const canceled=await tx.institutionMembershipRequest.updateMany({where:{studentId:student.id,institutionId:ctx.institution.id,status:{in:["APPROVED","PENDING"]}},data:{status:"CANCELED",reviewedBy:ctx.member.id,reviewedAt:now,reason:"Desvínculo solicitado pelo estudante e aprovado pela instituição."}});
   if(canceled.count!==previous.length||!previous.some(item=>item.id===row.membershipId))throw fail("O vínculo foi alterado. Atualize a página.",409);
   await tx.staffAudit.create({data:{actorStudentId:ctx.institution.id,action:"UNLINK_PORTAL_STUDENT",targetType:"STUDENT",targetId:student.id,details:{institutionId:ctx.institution.id,actorInstitutionMemberId:ctx.member.id,unlinkRequestId:id,previousMembershipRequests:previous.map(item=>({...item,reviewedAt:item.reviewedAt?new Date(item.reviewedAt).toISOString():null}))}}});
  }
  await tx.staffAudit.create({data:{actorStudentId:ctx.institution.id,action:body.decision==="APPROVED"?"APPROVE_PORTAL_UNLINK":"REJECT_PORTAL_UNLINK",targetType:"INSTITUTION_UNLINK_REQUEST",targetId:id,details:{institutionId:ctx.institution.id,actorInstitutionMemberId:ctx.member.id,studentId:student.id,membershipId:row.membershipId}}});
  return {id,status:body.decision,unlinked:body.decision==="APPROVED"};
 });
}
module.exports={studentState,requestUnlink,listRequests,reviewRequest};
