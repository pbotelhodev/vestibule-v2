const bcrypt=require("bcrypt");
const {hasStaffRole}=require("./staffRoles");
const {SUBJECTS,fail,pick,normalizeEmail,assertPassword,memberSelect,publicMember,contextFor,resolveSchool}=require("./InstitutionPortalAuthService");
const {roleFields}=require("./institutionJobTitle");
const MANAGERS=["ADMIN","MANAGER"];
const studentSelect={id:true,name:true,nickname:true,email:true,phone:true,status:true,avatarUrl:true,createdAt:true};
const membershipSelect={id:true,status:true,createdAt:true,reviewedAt:true,reason:true,student:{select:{id:true,name:true,nickname:true,email:true,status:true,avatarUrl:true}}};
const validId=value=>typeof value==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
const assertId=value=>{if(!validId(value))throw fail("Identificador inválido.");return value;};
function pageQuery(query={}){
 if(!query||typeof query!=="object"||Array.isArray(query))throw fail("Filtros inválidos.");
 const integer=(raw,fallback,max)=>raw==null||raw===""?fallback:(typeof raw==="string"||typeof raw==="number")&&/^\d+$/.test(String(raw))&&Number(raw)>=1&&Number(raw)<=max?Number(raw):null;
 const page=integer(query.page,1,100000),pageSize=integer(query.pageSize,20,100);
 if(!page||!pageSize||query.search!=null&&typeof query.search!=="string")throw fail("Filtros inválidos.");
 return {page,pageSize,skip:(page-1)*pageSize,take:pageSize,search:(query.search||"").trim().slice(0,100)};
}
const contains=value=>({contains:value,mode:"insensitive"});
const paginate=(items,total,p)=>({items,total,page:p.page,pageSize:p.pageSize});
const manager=ctx=>MANAGERS.includes(ctx?.member?.role);
function assertManager(ctx){if(!manager(ctx))throw fail("Acesso exclusivo da gestão da instituição.",403);}
function assertEnrollmentAllowed(ctx){if(!ctx.permissions.canEnrollStudents)throw fail("As matrículas estão indisponíveis para esta situação do contrato.",403);}
function assertViewingStudents(ctx){if(!manager(ctx)&&!ctx.contract.active)throw fail("O acesso aos estudantes está indisponível no momento.",403);}
async function live(db,actor){
 if(!actor?.id||!actor?.institutionId)throw fail("Acesso não autorizado.",403);
 const ctx=await contextFor(db,actor.id,actor.institutionId);
 if(!ctx)throw fail("Acesso não autorizado.",403);
 return ctx;
}
async function transaction(db,fn){
 for(let i=0;i<3;i++){
  try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}
  catch(error){if(error.code==="P2034"&&i<2)continue;if(["P2002","P2034","P2025"].includes(error.code))throw fail("Registro duplicado ou alteração simultânea. Atualize e tente novamente.",409);throw error;}
 }
}
const readTx=(db,fn)=>db.$transaction(fn,{isolationLevel:"RepeatableRead"});
function audit(db,ctx,action,targetType,targetId,details={}){
 return db.staffAudit.create({data:{actorStudentId:ctx.institution.id,action,targetType,targetId,details:{...details,institutionId:ctx.institution.id,actorInstitutionMemberId:ctx.member.id}}});
}
function textValue(value,label,max,required=false){
 if(value==null||value===""){if(required)throw fail("Informe "+label+".");return null;}
 if(typeof value!=="string"||/[<>\p{Cc}\p{Cf}]/u.test(value))throw fail("Confira "+label+".");
 const text=value.trim().replace(/\s+/g," ");
 if(!text&&!required)return null;
 if(text.length<2||text.length>max)throw fail("Confira "+label+".");
 return text;
}
function phoneValue(value){
 if(value==null||value==="")return null;
 if(typeof value!=="string"||!/^[+().\s\d-]+$/.test(value))throw fail("Informe um telefone válido.");
 const digits=value.replace(/\D/g,"");if(digits.length<10||digits.length>15)throw fail("Informe um telefone válido.");return digits;
}
function nicknameValue(value){
 if(value==null||value==="")return null;
 if(typeof value!=="string"||value.length>60||/[@<>\p{Cc}\p{Cf}]/u.test(value))throw fail("Informe um apelido válido de até 60 caracteres.");
 return value.trim().replace(/\s+/g," ")||null;
}
function subjectsValue(value,role){
 if(!Array.isArray(value)||value.length>SUBJECTS.length||value.some(s=>!SUBJECTS.includes(s))||new Set(value).size!==value.length)throw fail("Selecione matérias válidas.");
 if(role!=="TEACHER"){if(value.length)throw fail("Somente professores podem receber matérias.");return [];}
 return SUBJECTS.filter(s=>value.includes(s));
}
function boolValue(value){if(typeof value!=="boolean")throw fail("Situação inválida.");return value;}
function mayManageRole(ctx,role){
 assertManager(ctx);return ctx.member.role==="ADMIN"&&ctx.member.isMaster===true&&["TEACHER","MANAGER"].includes(role);
}
const institutionStudentWhere=ctx=>({role:"STUDENT",accountScope:"SCHOOL:"+ctx.institution.id,status:{not:"DELETED"},deletedAt:null,studentType:"INSTITUTIONAL",institutionCode:{equals:ctx.institution.institutionCode,mode:"insensitive"},membershipApplications:{some:{institutionId:ctx.institution.id,status:"APPROVED"}}});
const {billableStudentWhere,billingProjection}=require("./institutionBilling");
function visibleStudent(row,isManager){
 if(isManager)return row;
 const {email,phone,...rest}=row;return rest;
}
function subjectScope(ctx){
 return ctx.member.role==="TEACHER"?{subject:{in:ctx.member.subjects||[]}}:{};
}
function reportsEnabled(ctx){return ctx.contract.active&&ctx.contract.moduleIds.includes("relatorios");}
async function overview(db,actor){
 return readTx(db,async tx=>{
  const ctx=await live(tx,actor);
  const isManager=manager(ctx),canView=ctx.permissions.canViewStudents;
  const [students,teachers,team,pendingMemberships,billableStudents,simulations,attempts]=await Promise.all([
   canView?tx.student.count({where:{...institutionStudentWhere(ctx),...(!isManager?{status:"ACTIVE"}:{})}}):0,
   isManager?tx.institutionTeamMember.count({where:{institutionId:ctx.institution.id,active:true,role:"TEACHER"}}):null,
   isManager?tx.institutionTeamMember.count({where:{institutionId:ctx.institution.id,active:true}}):null,
   isManager?tx.institutionMembershipRequest.count({where:{institutionId:ctx.institution.id,status:"PENDING"}}):null,
   isManager?tx.student.count({where:billableStudentWhere(ctx.institution)}):null,
   ctx.permissions.canManageSimulations?tx.simulation.count({where:{ownerInstitutionId:ctx.institution.id,deletedAt:null,...subjectScope(ctx)}}):0,
   reportsEnabled(ctx)?tx.attempt.count({where:{institutionId:ctx.institution.id,deletedAt:null,simulation:subjectScope(ctx)}}):null,
  ]);
  return {...ctx,stats:{students,totalStudents:students,teachers,team,pendingMemberships,billableStudents,seatLimit:ctx.contract.seatLimit,simulations,attempts},billing:isManager?billingProjection(ctx.contract,billableStudents):null};
 });
}
async function listTeam(db,actor,query={}){
 const p=pageQuery(query);
 return readTx(db,async tx=>{
  const ctx=await live(tx,actor);assertManager(ctx);
  const where={institutionId:ctx.institution.id,...(p.search?{OR:[{name:contains(p.search)},{email:contains(p.search)}]}:{})};
  const [rows,total]=await Promise.all([tx.institutionTeamMember.findMany({where,select:memberSelect,skip:p.skip,take:p.take,orderBy:[{isMaster:"desc"},{active:"desc"},{name:"asc"},{id:"asc"}]}),tx.institutionTeamMember.count({where})]);
  return paginate(rows.map(row=>publicMember(row,ctx.institution.logoUrl)),total,p);
 });
}
async function teamMemberDetail(db,actor,id){
 assertId(id);return readTx(db,async tx=>{const ctx=await live(tx,actor);assertManager(ctx);const row=await tx.institutionTeamMember.findFirst({where:{id,institutionId:ctx.institution.id},select:memberSelect});if(!row||row.institutionId!==ctx.institution.id)throw fail("Integrante não encontrado.",404);const address=await tx.institutionMemberAddress.findUnique({where:{ownerId:id},select:{data:true}});return {item:{...publicMember(row,ctx.institution.logoUrl),address:address?.data??null}};});
}
async function duplicateTeamEmail(tx,institutionId,email,exceptId){
 if(await tx.institutionTeamMember.findFirst({where:{institutionId,email:{equals:email,mode:"insensitive"},...(exceptId?{id:{not:exceptId}}:{})},select:{id:true}}))throw fail("Já existe uma pessoa com este e-mail nesta instituição.",409);
}
async function createTeamMember(db,actor,input){
 const body=pick(input,["name","email","phone","role","jobTitle","subjects","password","active"],{requireFields:true});
 const {role,jobTitle}=roleFields(body,{create:true}),name=textValue(body.name,"o nome",180,true),email=normalizeEmail(body.email),phone=phoneValue(body.phone);
 const subjects=subjectsValue(body.subjects??[],role),active=Object.hasOwn(body,"active")?boolValue(body.active):true;
 if(role==="TEACHER"&&!subjects.length)throw fail("Vincule o professor a pelo menos uma matéria.");
 assertPassword(body.password);
 // Reject before expensive bcrypt where possible; recheck actor and target role inside the write transaction.
 if(!mayManageRole({member:actor},role))throw fail("Você não pode criar esta função.",403);
 const passwordHash=await bcrypt.hash(body.password,12);
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor);if(!mayManageRole(ctx,role))throw fail("Você não pode criar esta função.",403);
  await duplicateTeamEmail(tx,ctx.institution.id,email);
  const item=await tx.institutionTeamMember.create({data:{institutionId:ctx.institution.id,name,email,phone,role,jobTitle,subjects,active,passwordHash},select:memberSelect});
  await audit(tx,ctx,"CREATE_PORTAL_TEAM_MEMBER","INSTITUTION_TEAM_MEMBER",item.id,{role,jobTitle,subjects,active});return {item:publicMember(item)};
 });
}
async function updateTeamMember(db,actor,id,input){
 assertId(id);const body=pick(input,["name","email","phone","role","jobTitle","subjects","password","active"],{requireFields:true});
 assertManager({member:actor});
 if(actor.isMaster!==true||actor.role!=="ADMIN")throw fail("Apenas o master pode delegar funções.",403);
 const data={};
 if(Object.hasOwn(body,"name"))data.name=textValue(body.name,"o nome",180,true);
 if(Object.hasOwn(body,"email"))data.email=normalizeEmail(body.email);
 if(Object.hasOwn(body,"phone"))data.phone=phoneValue(body.phone);
 if(Object.hasOwn(body,"active"))data.active=boolValue(body.active);
 if(Object.hasOwn(body,"password"))data.passwordHash=await bcrypt.hash(assertPassword(body.password),12);
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor);assertManager(ctx);if(ctx.member.isMaster!==true||ctx.member.role!=="ADMIN")throw fail("Apenas o master pode delegar funções.",403);
  const old=await tx.institutionTeamMember.findFirst({where:{id,institutionId:ctx.institution.id},select:memberSelect});
  if(!old)throw fail("Pessoa não encontrada nesta instituição.",404);
  const nextFields=roleFields(body,{oldRole:old.role,oldTitle:old.jobTitle});
  const nextRole=nextFields.role??old.role;
  if(old.isMaster||id===ctx.member.id||!mayManageRole(ctx,old.role)||!mayManageRole(ctx,nextRole))throw fail("Esta função não pode ser alterada pelo seu acesso.",403);
  const changes={...data,...nextFields};
  if(Object.hasOwn(changes,"phone"))await require("./PhoneVerificationService").preventDirectChange(tx,"INSTITUTION_MEMBER",id,old.phone,changes.phone);
  if(Object.hasOwn(body,"subjects"))changes.subjects=subjectsValue(body.subjects,nextRole);
  else if(nextRole!=="TEACHER")changes.subjects=[];
  if(nextRole==="TEACHER"&&(changes.active??old.active)&&!(changes.subjects??old.subjects)?.length)throw fail("Vincule o professor ativo a pelo menos uma matéria.");
  if(changes.email&&changes.email!==old.email?.toLowerCase()){
   await duplicateTeamEmail(tx,ctx.institution.id,changes.email,id);
   if(old.passwordHash&&!changes.passwordHash)throw fail("Defina uma nova senha ao alterar o e-mail de acesso.");
  }
  if((changes.active??old.active)&&!(changes.email??old.email))throw fail("Informe o e-mail da pessoa ativa.");
  const accessChanged=["email","passwordHash","role","active","subjects"].some(key=>Object.hasOwn(changes,key)&&JSON.stringify(changes[key])!==JSON.stringify(old[key]));
  const item=await tx.institutionTeamMember.update({where:{id,institutionId:ctx.institution.id},data:changes,select:memberSelect});
  if(accessChanged)await tx.institutionSession.deleteMany({where:{memberId:id}});
  await audit(tx,ctx,"UPDATE_PORTAL_TEAM_MEMBER","INSTITUTION_TEAM_MEMBER",id,{fields:Object.keys(changes).map(k=>k==="passwordHash"?"password":k),role:item.role,jobTitle:item.jobTitle??null,active:item.active,revokedSessions:accessChanged});
  return {item:publicMember(item)};
 });
}
async function updateOwnProfile(db,actor,input){
 const body=pick(input,["name","phone"],{requireFields:true}),data={};
 if(Object.hasOwn(body,"name"))data.name=textValue(body.name,"o nome",180,true);
 if(Object.hasOwn(body,"phone"))data.phone=phoneValue(body.phone);
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor);
  if(ctx.member.isMaster===true&&Object.hasOwn(data,"name"))throw fail("O nome do master é institucional e não pode ser alterado neste perfil.",403);
  if(Object.hasOwn(data,"phone"))await require("./PhoneVerificationService").preventDirectChange(tx,"INSTITUTION_MEMBER",ctx.member.id,ctx.member.phone,data.phone);
  const changed=await tx.institutionTeamMember.updateMany({where:{id:ctx.member.id,institutionId:ctx.institution.id,active:true,isMaster:ctx.member.isMaster===true},data});
  if(changed.count!==1)throw fail("Perfil indisponível.",409);
  const saved=await tx.institutionTeamMember.findFirst({where:{id:ctx.member.id,institutionId:ctx.institution.id},select:memberSelect});
  await audit(tx,ctx,"UPDATE_OWN_INSTITUTION_PROFILE","INSTITUTION_TEAM_MEMBER",ctx.member.id,{fields:Object.keys(data)});
  return {item:publicMember(saved)};
 });
}
async function listStudents(db,actor,query={}){
 const p=pageQuery(query);
 return readTx(db,async tx=>{
  const ctx=await live(tx,actor);assertViewingStudents(ctx);const isManager=manager(ctx);
  const where={...institutionStudentWhere(ctx),...(!isManager?{status:"ACTIVE"}:{}),...(p.search?{OR:[{name:contains(p.search)},{nickname:contains(p.search)},...(isManager?[{email:contains(p.search)}]:[])]}:{})};
  const [rows,total]=await Promise.all([tx.student.findMany({where,select:studentSelect,skip:p.skip,take:p.take,orderBy:[{name:"asc"},{id:"asc"}]}),tx.student.count({where})]);
  const ids=rows.map(s=>s.id),counts=reportsEnabled(ctx)&&ids.length?await tx.attempt.groupBy({by:["studentId"],where:{studentId:{in:ids},institutionId:ctx.institution.id,deletedAt:null,simulation:subjectScope(ctx)},_count:{_all:true}}):[];
  const countById=new Map(counts.map(x=>[x.studentId,x._count._all]));
  return paginate(rows.map(row=>({...visibleStudent(row,isManager),...(reportsEnabled(ctx)?{attemptCount:countById.get(row.id)||0}:{})})),total,p);
 });
}
async function createStudent(db,actor,input){
 const body=pick(input,["name","nickname","email","phone","password"],{requireFields:true});
 assertManager({member:actor});
 const name=textValue(body.name,"o nome",120,true),nickname=nicknameValue(body.nickname),email=normalizeEmail(body.email),phone=phoneValue(body.phone);
 const passwordHash=await bcrypt.hash(assertPassword(body.password),12);
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor);assertManager(ctx);assertEnrollmentAllowed(ctx);
  const duplicate=await tx.student.findFirst({where:{email:{equals:email,mode:"insensitive"},accountScope:"SCHOOL:"+ctx.institution.id},select:{id:true}});
  if(duplicate)throw fail("Não é possível cadastrar este e-mail. Se o aluno já tem uma conta, peça que solicite o vínculo pelo próprio perfil.",409);
  const item=await tx.student.create({data:{name,nickname,email,phone,passwordHash,role:"STUDENT",status:"ACTIVE",accountScope:"SCHOOL:"+ctx.institution.id,authProvider:"LOCAL",studentType:"INSTITUTIONAL",institutionCode:ctx.institution.institutionCode,planActive:"FREE"},select:studentSelect});
  const membership=await tx.institutionMembershipRequest.create({data:{studentId:item.id,institutionId:ctx.institution.id,status:"APPROVED",reviewedAt:new Date(),reviewedBy:ctx.member.id,reason:"Cadastro inicial pela instituição."},select:{id:true,status:true}});
  await audit(tx,ctx,"CREATE_PORTAL_STUDENT","STUDENT",item.id,{membershipId:membership.id});
  return {item,membership};
 });
}
async function listMemberships(db,actor,query={}){
 const p=pageQuery(query),status=query.status??"PENDING";
 if(!["ALL","PENDING","APPROVED","REJECTED","CANCELED"].includes(status))throw fail("Situação inválida.");
 return readTx(db,async tx=>{
  const ctx=await live(tx,actor);assertManager(ctx);
  const where={institutionId:ctx.institution.id,...(status==="ALL"?{}:{status}),...(p.search?{student:{is:{OR:[{name:contains(p.search)},{nickname:contains(p.search)},{email:contains(p.search)}]}}}:{})};
  const [rows,total]=await Promise.all([tx.institutionMembershipRequest.findMany({where,select:membershipSelect,orderBy:[{createdAt:"desc"},{id:"asc"}],skip:p.skip,take:p.take}),tx.institutionMembershipRequest.count({where})]);
  return paginate(rows,total,p);
 });
}
async function reviewMembership(db,actor,id,input){
 assertId(id);const body=pick(input,["decision","reason"],{requireFields:true});
 if(!["APPROVED","REJECTED"].includes(body.decision))throw fail("Decisão inválida.");
 const reason=body.reason==null||body.reason===""?null:textValue(body.reason,"o motivo",500);
 let approvedStudentId=null;
 const result=await transaction(db,async tx=>{
  const ctx=await live(tx,actor);assertManager(ctx);
  const row=await tx.institutionMembershipRequest.findFirst({where:{id,institutionId:ctx.institution.id,status:"PENDING"},select:{id:true,studentId:true}});
  if(!row)throw fail("Solicitação não encontrada nesta instituição ou já analisada.",404);
  if(body.decision==="APPROVED"){
   assertEnrollmentAllowed(ctx);
   const updated=await tx.student.updateMany({where:{id:row.studentId,role:"STUDENT",status:"ACTIVE",deletedAt:null,studentType:"INDIVIDUAL",accountScope:"SCHOOL:"+ctx.institution.id,institutionCode:null,membershipApplications:{none:{status:"APPROVED"}}},data:{institutionCode:ctx.institution.institutionCode,studentType:"INSTITUTIONAL"}});
   if(updated.count!==1)throw fail("O aluno não está disponível para este vínculo. Peça que verifique sua conta com o suporte.",409);
   approvedStudentId=row.studentId;
  }
  const changed=await tx.institutionMembershipRequest.updateMany({where:{id,institutionId:ctx.institution.id,status:"PENDING"},data:{status:body.decision,reviewedAt:new Date(),reviewedBy:ctx.member.id,reason:body.decision==="REJECTED"?reason:null}});
  if(changed.count!==1)throw fail("A solicitação já foi analisada.",409);
  await audit(tx,ctx,body.decision==="APPROVED"?"APPROVE_PORTAL_MEMBERSHIP":"REJECT_PORTAL_MEMBERSHIP","INSTITUTION_MEMBERSHIP",id,{studentId:row.studentId});
  return {id,status:body.decision};
 });
 if(approvedStudentId)await require("./SharedStudentProfileService").syncApprovedStudentProfile(db,approvedStudentId);
 return result;
}
async function unlinkStudent(db,actor,id,input){
 assertId(id);const body=pick(input,["confirmation"],{requireFields:true});
 if(body.confirmation!=="DESVINCULAR")throw fail("Confirme a remoção do vínculo digitando DESVINCULAR.");
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor);assertManager(ctx);
  const where={id,...institutionStudentWhere(ctx)};
  const row=await tx.student.findFirst({where,select:{id:true,institutionCode:true}});
  if(!row)throw fail("Aluno não encontrado nesta instituição.",404);
  const links=await tx.institutionMembershipRequest.findMany({where:{studentId:id,institutionId:ctx.institution.id,status:"APPROVED"},select:{id:true}});
  if(!links.length)throw fail("Vínculo institucional não encontrado.",409);
  const result=await tx.student.updateMany({where,data:{studentType:"INDIVIDUAL",institutionCode:null}});
  if(result.count!==1)throw fail("O vínculo foi alterado. Atualize a página.",409);
  const canceled=await tx.institutionMembershipRequest.updateMany({where:{studentId:id,institutionId:ctx.institution.id,status:{in:["APPROVED","PENDING"]}},data:{status:"CANCELED",reviewedBy:ctx.member.id,reviewedAt:new Date(),reason:"Vínculo removido pela própria instituição."}});
  if(canceled.count<links.length)throw fail("O vínculo foi alterado. Atualize a página.",409);
  await audit(tx,ctx,"UNLINK_PORTAL_STUDENT","STUDENT",id,{membershipIds:links.map(x=>x.id)});
  return {unlinked:true,studentId:id};
 });
}
const mayChangeStudentStatus=row=>row.status==="ACTIVE"||row.status==="SUSPENDED"&&[null,undefined,"INSTITUTION"].includes(row.statusReason);
async function changeStudentStatus(db,actor,id,input){
 assertId(id);const body=pick(input,["status","expectedStatus"],{requireFields:true});
 if(!["ACTIVE","SUSPENDED"].includes(body.status)||!["ACTIVE","SUSPENDED"].includes(body.expectedStatus)||body.status===body.expectedStatus)throw fail("Situação inválida.");
 return transaction(db,async tx=>{
  const ctx=await live(tx,actor);assertManager(ctx);
  const where={id,...institutionStudentWhere(ctx)};
  const row=await tx.student.findFirst({where,select:{id:true,status:true,statusReason:true,accountScope:true}});
  if(!row)throw fail("Aluno não encontrado nesta instituição.",404);
  if(!mayChangeStudentStatus(row))throw fail("Esta situação deve ser analisada pelo suporte Vestibule.",403);
  if(row.status!==body.expectedStatus)throw fail("A situação do estudante mudou. Atualize e tente novamente.",409);
  const statusReason=body.status==="SUSPENDED"?"INSTITUTION":null;
  const result=await tx.student.updateMany({where:{...where,status:body.expectedStatus,statusReason:row.statusReason??null},data:{status:body.status,statusReason}});
  if(result.count!==1)throw fail("A situação do estudante mudou. Atualize e tente novamente.",409);
  await tx.studentSession.deleteMany({where:{studentId:id}});
  await tx.studentLoginGrant.deleteMany({where:{studentId:id}});
  await audit(tx,ctx,body.status==="ACTIVE"?"REACTIVATE_PORTAL_STUDENT":"DEACTIVATE_PORTAL_STUDENT","STUDENT",id,{previousStatus:row.status,status:body.status,statusReason});
  return {id,status:body.status,canChangeStatus:true};
 });
}
async function studentDetail(db,actor,id,query={}){
 assertId(id);const p=pageQuery(query);
 return readTx(db,async tx=>{
  const ctx=await live(tx,actor);assertViewingStudents(ctx);const isManager=manager(ctx);
  const row=await tx.student.findFirst({where:{id,...institutionStudentWhere(ctx),...(!isManager?{status:"ACTIVE"}:{})},select:{...studentSelect,...(isManager?{statusReason:true,personalAddress:{select:{data:true}}}:{})}});
  if(!row)throw fail("Aluno não encontrado nesta instituição.",404);
  const item={...visibleStudent(row,isManager),...(isManager?{address:row.personalAddress?.data&&Object.keys(row.personalAddress.data).length?row.personalAddress.data:null,canChangeStatus:mayChangeStudentStatus(row)}:{})};
  const hasReports=reportsEnabled(ctx),where={studentId:id,institutionId:ctx.institution.id,deletedAt:null,simulation:subjectScope(ctx)};
  if(!hasReports)return {item,reportsAvailable:false,attempts:paginate([],0,p)};
  const [rows,total]=await Promise.all([
   tx.attempt.findMany({where,select:{id:true,startedAt:true,finishedAt:true,finishedReason:true,simulation:{select:{title:true,publicId:true,subject:true,_count:{select:{questions:true}}}},answers:{select:{alternative:{select:{isCorrect:true}}}}},orderBy:[{finishedAt:"desc"},{id:"desc"}],skip:p.skip,take:p.take}),
   tx.attempt.count({where}),
  ]);
  const attempts=rows.map(a=>{const questions=a.simulation._count.questions,correct=a.answers.filter(x=>x.alternative?.isCorrect===true).length;return {id:a.id,startedAt:a.startedAt,finishedAt:a.finishedAt,finishedReason:a.finishedReason,simulationTitle:a.simulation.title,simulationPublicId:a.simulation.publicId,subject:a.simulation.subject,correctAnswers:correct,totalQuestions:questions,percentage:questions?Number((correct/questions*100).toFixed(2)):0};});
  return {item,reportsAvailable:true,attempts:paginate(attempts,total,p)};
 });
}
function assertPlatformAdmin(staff){if(!staff?.studentId||staff.active!==true||staff.removedAt||!hasStaffRole(staff,"ADMIN"))throw fail("Acesso exclusivo do administrador da plataforma.",403);}
async function getPlatformMemberCredentials(db,staff,institutionId,id){
 assertPlatformAdmin(staff);assertId(institutionId);assertId(id);
 const school=await resolveSchool(db,institutionId);if(!school)throw fail("Instituição indisponível.",404);
 const member=await db.institutionTeamMember.findFirst({where:{institutionId,id},select:memberSelect});
 if(!member)throw fail("Pessoa não encontrada nesta instituição.",404);
 return {item:publicMember(member)};
}
async function setPlatformMemberCredentials(db,staff,institutionId,id,input){
 assertPlatformAdmin(staff);assertId(institutionId);assertId(id);const body=pick(input,["password","subjects","temporary"],{requireFields:true});
 if(Object.hasOwn(body,"temporary")&&(body.temporary!==true||Object.hasOwn(body,"password")||Object.hasOwn(body,"subjects")))throw fail("Solicitacao de senha temporaria invalida."); const temporary=body.temporary===true?await require("./InstitutionTemporaryPassword").createTemporaryPassword():null; const passwordHash=temporary?null:await bcrypt.hash(assertPassword(body.password),12);
 return transaction(db,async tx=>{
  const liveStaff=await tx.staffAccess.findUnique({where:{studentId:staff.studentId},select:{studentId:true,role:true,roles:true,active:true,removedAt:true,student:{select:{status:true}}}});
  assertPlatformAdmin(liveStaff);if(liveStaff.student?.status!=="ACTIVE")throw fail("Acesso não autorizado.",403);
  const school=await resolveSchool(tx,institutionId);if(!school)throw fail("Instituição indisponível.",404);
  const old=await tx.institutionTeamMember.findFirst({where:{institutionId,id},select:memberSelect});
  if(!old)throw fail("Pessoa não encontrada nesta instituição.",404);
  if(temporary&&(!old.isMaster||old.role!=="ADMIN"||!old.active))throw fail("A senha temporaria destina-se a conta master ativa.",403); if(!temporary&&old.mustChangePassword===true)throw fail("Gere uma nova senha temporaria para esta conta.",409); if(!old.email)throw fail("Cadastre um e-mail para esta pessoa antes de habilitar o acesso.");
  const email=normalizeEmail(old.email);await duplicateTeamEmail(tx,institutionId,email,id);
  const subjects=subjectsValue(body.subjects??old.subjects??[],old.role);
  if(old.role==="TEACHER"&&!subjects.length)throw fail("Vincule o professor a pelo menos uma matéria.");
  const item=await tx.institutionTeamMember.update({where:{id,institutionId},data:{email,subjects,...(temporary?temporary.data:{passwordHash})},select:memberSelect});
  await tx.institutionSession.deleteMany({where:{memberId:id}});
  await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"SET_INSTITUTION_MEMBER_CREDENTIAL",targetType:"INSTITUTION_TEAM_MEMBER",targetId:id,details:{institutionId,role:item.role,subjects:item.subjects,hasCredentials:true,temporary:!!temporary}}});
  return {item:publicMember(item),...(temporary?temporary.secret:{})};
 });
}
module.exports={overview,listTeam,teamMemberDetail,updateOwnProfile,createTeamMember,updateTeamMember,listStudents,createStudent,listMemberships,reviewMembership,unlinkStudent,changeStudentStatus,studentDetail,getPlatformMemberCredentials,setPlatformMemberCredentials,subjectsValue,institutionStudentWhere};
