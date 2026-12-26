const COLORS=Object.freeze(["teal","blue","violet","emerald","amber","indigo","cyan","navy","slate","red","orange","fuchsia","lime","sky","green","yellow"]);
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const normalize=(profile)=>({color:profile?.brandColor==="rose"?"fuchsia":COLORS.includes(profile?.brandColor)?profile.brandColor:"teal",logoUrl:profile?.logoUrl??null});
async function getBranding(db,institutionId){
 const school=await db.student.findFirst({where:{id:institutionId,role:"INSTITUTION",status:"ACTIVE",deletedAt:null},select:{id:true}});
 if(!school)throw fail("Instituição indisponível.",404);
 const profile=await db.institutionProfile.findUnique({where:{institutionId},select:{brandColor:true,logoUrl:true}});
 return normalize(profile);
}
async function updateBranding(db,institution,member,input,validateMedia){
 if(!institution?.id||member?.institutionId!==institution.id||!["ADMIN","MANAGER"].includes(member.role))throw fail("Acesso restrito à gestão da instituição.",403);
 if(!input||typeof input!=="object"||Array.isArray(input)||!Object.keys(input).length||Object.keys(input).some(k=>!["color","logoUrl"].includes(k)))throw fail("Informe uma cor ou a logo.");
 const data={};
 if(Object.hasOwn(input,"color")){if(!COLORS.includes(input.color))throw fail("Escolha uma das cores disponíveis.");data.brandColor=input.color;}
 if(Object.hasOwn(input,"logoUrl")){
  if(input.logoUrl!==null){
   if(typeof input.logoUrl!=="string")throw fail("Imagem inválida.");
   const validator=validateMedia||require("./LocalMediaService").validateMediaReference;
   if(await validator(input.logoUrl,{kind:"logo",tenantId:institution.id})===false)throw fail("Imagem indisponível ou não pertence à instituição.",403);
  }
  data.logoUrl=input.logoUrl;
 }
 try{return await db.$transaction(async tx=>{
  const live=await tx.institutionTeamMember.findFirst({where:{id:member.id,institutionId:institution.id,active:true,role:{in:["ADMIN","MANAGER"]},institution:{role:"INSTITUTION",status:"ACTIVE",deletedAt:null}},select:{id:true}});
  if(!live)throw fail("Acesso não autorizado.",403);
  const profile=await tx.institutionProfile.upsert({where:{institutionId:institution.id},create:{institutionId:institution.id,...data},update:data,select:{brandColor:true,logoUrl:true}});
  await tx.staffAudit.create({data:{actorStudentId:institution.id,action:"UPDATE_INSTITUTION_BRANDING",targetType:"INSTITUTION",targetId:institution.id,details:{memberId:member.id,fields:Object.keys(input),color:profile.brandColor}}});
  return normalize(profile);
 },{isolationLevel:"Serializable"});}catch(e){if(e.code==="P2034")throw fail("A identidade visual foi modificada. Atualize e tente novamente.",409);throw e;}
}
async function studentBranding(db,student,membership,now=new Date()){
 // Display the institution's actual visual identity only after a current approved membership and active dated contract.
 if(!student?.id||student.role!=="STUDENT"||student.status!=="ACTIVE"||student.studentType!=="INSTITUTIONAL"||!student.institutionCode||membership?.status!=="APPROVED"||!membership.institutionAvailable||!membership.institution?.id)return null;
 const institution=membership.institution;
 const link=await db.institutionMembershipRequest.findFirst({where:{studentId:student.id,institutionId:institution.id,status:"APPROVED",institution:{role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:{equals:student.institutionCode,mode:"insensitive"}}},select:{id:true}});
 if(!link)return null;
 const profile=await db.institutionProfile.findUnique({where:{institutionId:institution.id},select:{brandColor:true,logoUrl:true,planStatus:true,planStartsAt:true,planEndsAt:true,updatedAt:true}});
 if(profile?.planStatus!=="ACTIVE"||!profile.planStartsAt||!profile.planEndsAt||+new Date(profile.planStartsAt)>+now||+new Date(profile.planEndsAt)<=+now)return null;
 return {id:institution.id,name:institution.name,...normalize(profile),...(profile.updatedAt?{revision:new Date(profile.updatedAt).toISOString()}:{})};
}
module.exports={COLORS,getBranding,updateBranding,studentBranding};
