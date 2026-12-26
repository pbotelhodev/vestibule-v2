const {PERSONAL,schoolScope,emailWhere}=require("./StudentAccountScopes");
const {schoolForCode,studentAllowedOnTenant}=require("./institutionHost");
const {requestInstitutionWithin}=require("./InstitutionMembershipService");
const fail=(message,statusCode=400)=>Object.assign(new Error(message),{statusCode,status:statusCode});
const normalizeCode=raw=>typeof raw==="string"?raw.trim().toLowerCase():"";
const privateFields={id:true,name:true,email:true,passwordHash:true,emailVerifiedAt:true,role:true,status:true,accountScope:true,deletedAt:true};
function checkPersonal(student){
 if(!student||student.role!=="STUDENT"||student.status!=="ACTIVE"||student.accountScope!==PERSONAL||student.deletedAt||!student.passwordHash)
  throw fail("Entre na sua conta individual para solicitar um vínculo institucional.",403);
}
async function requestSchoolProfile(db,actor,input){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>k!=="code"))throw fail("Informe apenas o código institucional.");
 if(actor?.accountScope!==PERSONAL||actor.role!=="STUDENT"||actor.status!=="ACTIVE")throw fail("Acesse sua conta individual.",403);
 const code=normalizeCode(input.code);
 if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(code))throw fail("Informe um código institucional válido.");
 for(let retry=0;retry<3;retry++){
  try{return await db.$transaction(async tx=>{
   const student=await tx.student.findUnique({where:{id:actor.id},select:privateFields});
   checkPersonal(student);
   const school=await schoolForCode(tx,code);
   if(!school)throw fail("Instituição não encontrada ou indisponível. Confira o código.",404);
   const accountScope=schoolScope(school.id);
   const existing=await tx.student.findFirst({where:{...emailWhere(student.email),accountScope,role:"STUDENT"},select:{id:true,status:true,deletedAt:true,institutionCode:true}});
   if(existing){
    const membership=await tx.institutionMembershipRequest.findFirst({where:{studentId:existing.id,institutionId:school.id},select:{status:true},orderBy:[{createdAt:"desc"},{id:"desc"}]});
    const status=existing.status!=="ACTIVE"||existing.deletedAt?"UNAVAILABLE":membership?.status==="APPROVED"&&existing.institutionCode?.toLowerCase()===school.institutionCode.toLowerCase()?"APPROVED":membership?.status==="PENDING"?"PENDING":"UNAVAILABLE";
    return {created:false,item:{name:school.name,code:school.institutionCode,status}};
   }
   // Copy credential hash, name and identifier only. No personal plan, history, profile photo,
   // address, phone, nickname, payment information or user-supplied privileges.
   // A proven email belongs to the shared identity and does not grant school membership.
   const row=await tx.student.create({data:{name:student.name,email:student.email.toLowerCase(),passwordHash:student.passwordHash,...(student.emailVerifiedAt?{emailVerifiedAt:student.emailVerifiedAt}:{}),accountScope,schoolProfilePending:true,role:"STUDENT",status:"ACTIVE",studentType:"INDIVIDUAL",authProvider:"LOCAL",planActive:"FREE"},select:{id:true}});
   await requestInstitutionWithin(tx,row.id,school.institutionCode);
   return {created:true,item:{name:school.name,code:school.institutionCode,status:"PENDING"}};
  },{isolationLevel:"Serializable"});}
  catch(e){if(["P2002","P2034"].includes(e.code)){if(retry<2)continue;throw fail("O pedido foi alterado. Atualize a lista e tente novamente.",409);}throw e;}
 }
}
function normalizeProfile(data){
 if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).some(k=>!["name","nickname","phone"].includes(k)))throw fail("Informe dados válidos para o perfil.");
 const name=typeof data.name==="string"?data.name.trim().replace(/\s+/g," "):"";
 if(name.length<2||name.length>120||/[\p{Cc}\p{Cf}]/u.test(name))throw fail("Informe um nome válido.");
 const nickname=data.nickname==null?"":typeof data.nickname==="string"?data.nickname.trim().replace(/\s+/g," "):null;
 if(nickname===null||nickname.length>60||/[@\p{Cc}\p{Cf}]/u.test(nickname))throw fail("Informe um apelido válido.");
 const phone=data.phone==null?"":typeof data.phone==="string"?data.phone.replace(/\D/g,""):null;
 if(phone===null||phone&&(phone.length<10||phone.length>15))throw fail("Informe um telefone válido.");
 if(phone)throw fail("Confirme seu telefone por SMS no perfil após concluir o cadastro.",409);
 return {name,nickname:nickname||null};
}
async function completeSchoolProfile(db,actor,tenantCode,input){
 const data=normalizeProfile(input);
 if(!tenantCode||!actor?.id||!actor.accountScope?.startsWith("SCHOOL:"))throw fail("Use o portal da sua instituição.",403);
 return db.$transaction(async tx=>{
  const school=await schoolForCode(tx,tenantCode);
  const student=await tx.student.findUnique({where:{id:actor.id},select:{id:true,role:true,status:true,deletedAt:true,accountScope:true,studentType:true,institutionCode:true,schoolProfilePending:true}});
  if(!school||!student||student.accountScope!==schoolScope(school.id)||student.studentType!=="INSTITUTIONAL"||!student.institutionCode||student.deletedAt||!await studentAllowedOnTenant(tx,student,tenantCode))throw fail("Seu vínculo precisa ser aprovado antes de concluir o perfil.",403);
  if(!student.schoolProfilePending)return {completed:true};
  const updated=await tx.student.updateMany({where:{id:student.id,accountScope:schoolScope(school.id),studentType:"INSTITUTIONAL",institutionCode:school.institutionCode,status:"ACTIVE",deletedAt:null,schoolProfilePending:true},data:{...data,schoolProfilePending:false}});
  if(updated.count!==1)throw fail("O vínculo foi alterado. Atualize e tente novamente.",409);
  await require("./SharedStudentProfileService").syncName(tx,student.id,data);
  await require("./SharedStudentProfileService").reconcileProfile(tx,student.id);
  return {completed:true};
 },{isolationLevel:"Serializable"});
}
// Used on every scoped learner route, not only in the client.
function schoolProfileRouteAllowed(student,method,route){
 if(student?.institutionCode&&student.schoolProfilePending!==true)return true;
 const statusRead=method==="GET"&&/^\/api\/(?:auth\/me|student\/school)\/?$/.test(route);
 const exit=method==="POST"&&route==="/api/auth/logout";
 const finish=method==="PATCH"&&route==="/api/auth/school-profile"&&Boolean(student?.institutionCode);
 const cancel=method==="DELETE"&&/^\/api\/auth\/institution\/[^/]+$/.test(route)&&!student?.institutionCode;
 return statusRead||exit||finish||cancel;
}
module.exports={requestSchoolProfile,completeSchoolProfile,normalizeProfile,schoolProfileRouteAllowed};
