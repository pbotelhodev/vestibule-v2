const {contextFor}=require("./InstitutionPortalAuthService");
const fail=(message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
const validId=v=>typeof v==="string"&&v.length>0&&v.length<=120;
const canManage=a=>["ADMIN","MANAGER"].includes(a?.member?.role);
function guard(actor,write=false){
 if(!actor?.institution?.id||actor.institution.status!=="ACTIVE"||actor.member?.institutionId!==actor.institution.id||!actor.member.active||!["ADMIN","MANAGER","TEACHER"].includes(actor.member.role)||write&&!canManage(actor))throw fail("Acesso não autorizado.",403);
}
async function liveWrite(db,actor,work){
 guard(actor,true);
 try{return await db.$transaction(async tx=>{const live=await contextFor(tx,actor.member.id,actor.institution.id);guard(live,true);return work(tx,live.institution.id);},{isolationLevel:"Serializable"});}
 catch(e){if(["P2002","P2034"].includes(e.code))throw fail("Já existe uma turma com este nome ou houve uma alteração simultânea. Atualize e tente novamente.",409);throw e;}
}
const classSelect=institutionId=>({id:true,name:true,archivedAt:true,_count:{select:{enrollments:{where:{student:{role:"STUDENT",status:"ACTIVE",deletedAt:null,accountScope:"SCHOOL:"+institutionId,studentType:"INSTITUTIONAL",membershipApplications:{some:{institutionId,status:"APPROVED"}}}}}}}});
async function listClasses(db,actor){
 guard(actor);
 return {items:await db.institutionClass.findMany({where:{institutionId:actor.institution.id,archivedAt:null},select:classSelect(actor.institution.id),orderBy:[{name:"asc"},{id:"asc"}],take:500})};
}
async function createClass(db,actor,body){
 const name=typeof body?.name==="string"?body.name.trim().replace(/\s+/g," "):"";
 if(name.length<2||name.length>100)throw fail("Informe o nome da turma (2 a 100 caracteres).");
 return liveWrite(db,actor,async(tx,institutionId)=>{
  if(await tx.institutionClass.findFirst({where:{institutionId,name:{equals:name,mode:"insensitive"}}}))throw fail("Já existe uma turma com este nome.",409);
  if(await tx.institutionClass.count({where:{institutionId,archivedAt:null}})>=500)throw fail("Limite de turmas alcançado.");
  return {item:await tx.institutionClass.create({data:{institutionId,name},select:classSelect(institutionId)})};
 });
}
const approvedWhere=(institutionId,studentId)=>({id:studentId,role:"STUDENT",status:"ACTIVE",deletedAt:null,accountScope:"SCHOOL:"+institutionId,membershipApplications:{some:{institutionId,status:"APPROVED"}}});
async function studentClasses(db,actor,studentId){
 guard(actor,true);if(!validId(studentId)||!await db.student.findFirst({where:approvedWhere(actor.institution.id,studentId),select:{id:true}}))throw fail("Estudante não encontrado.",404);
 return {items:await db.institutionClassEnrollment.findMany({where:{studentId,institutionClass:{institutionId:actor.institution.id,archivedAt:null}},select:{classId:true}})};
}
async function setStudentClasses(db,actor,studentId,body){
 const ids=body?.classIds;
 if(!validId(studentId)||!Array.isArray(ids)||ids.length>500||ids.some(v=>!validId(v))||new Set(ids).size!==ids.length)throw fail("Turmas inválidas.");
 return liveWrite(db,actor,async(tx,institutionId)=>{
  if(!await tx.student.findFirst({where:approvedWhere(institutionId,studentId),select:{id:true}}))throw fail("Estudante não encontrado.",404);
  const classes=await tx.institutionClass.findMany({where:{institutionId,archivedAt:null,id:{in:ids}},select:{id:true}});
  if(classes.length!==ids.length)throw fail("Selecione apenas turmas desta instituição.",403);
  await tx.institutionClassEnrollment.deleteMany({where:{studentId,institutionClass:{institutionId},classId:{notIn:ids}}});
  if(ids.length)await tx.institutionClassEnrollment.createMany({data:ids.map(classId=>({classId,studentId})),skipDuplicates:true});
  return {classIds:ids};
 });
}
module.exports={listClasses,createClass,studentClasses,setStudentClasses};
