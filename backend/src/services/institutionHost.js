const {normalizeInstitutionSlug}=require("./institutionSlug");
const {COLORS}=require("./InstitutionBrandingService");
function tenantFromOrigin(origin){
 if(typeof origin!=="string")return null;
 try{
  const url=new URL(origin);
  if(url.origin!==origin)return null;
  const suffix=url.protocol==="https:"&&!url.port?".vestibule.com.br":
    url.protocol==="http:"&&url.port==="5173"?".localhost":null;
  if(!suffix||!url.hostname.endsWith(suffix))return null;
  const label=url.hostname.slice(0,-suffix.length);
  return normalizeInstitutionSlug(label);
 }catch{return null;}
}
async function schoolForCode(db,code){
 let canonical;try{canonical=normalizeInstitutionSlug(code);}catch{return null;}
 const found=await db.student.findMany({where:{role:"INSTITUTION",institutionCode:{equals:canonical,mode:"insensitive"}},select:{id:true,name:true,institutionCode:true,status:true,deletedAt:true},take:2});
 return found.length===1&&found[0].status==="ACTIVE"&&!found[0].deletedAt?found[0]:null;
}
async function publicTenant(db,code){
 const school=await schoolForCode(db,code);
 if(!school)return null;
 const p=await db.institutionProfile.findUnique({where:{institutionId:school.id},select:{brandColor:true,logoUrl:true}});
 return {name:school.name,code:school.institutionCode,color:COLORS.includes(p?.brandColor)?p.brandColor:"teal",hasLogo:require("./LocalMediaService").isMediaReference(p?.logoUrl)};
}
// This serves only the current institutional brand logo, never profile photos or arbitrary media IDs.
async function publicTenantLogo(db,code,store=require("./LocalMediaService").defaultStore){
 const school=await schoolForCode(db,code);if(!school)return null;
 const profile=await db.institutionProfile.findUnique({where:{institutionId:school.id},select:{logoUrl:true}});
 if(!profile?.logoUrl)return null;
 try{const meta=await require("./LocalMediaService").validateMediaReference(profile.logoUrl,{kind:"logo",scope:"institution",tenantId:school.id},store);return {mime:meta.mime,buffer:await store.read(meta)};}catch(e){if(e.status===400||e.status===403||e.status===404)return null;throw e;}
}
async function studentAllowedOnTenant(db,student,code){
 if(!code)return true;
 if(!student?.id||student.role!=="STUDENT"||student.status!=="ACTIVE")return false;
 const school=await schoolForCode(db,code);if(!school)return false;
 if(student.accountScope!==undefined&&student.accountScope!=="SCHOOL:"+school.id)return false;
 if(student.institutionCode&&student.institutionCode.toLowerCase()!==code)return false;
 const status=student.institutionCode?"APPROVED":"PENDING";
 if(status==="APPROVED"&&student.studentType!=="INSTITUTIONAL")return false;
 return !!await db.institutionMembershipRequest.findFirst({where:{studentId:student.id,institutionId:school.id,status},select:{id:true}});
}
function tenantMismatch(code,bodyCode){return !!code&&String(bodyCode??"").trim().toLowerCase()!==code;}
module.exports={tenantFromOrigin,schoolForCode,publicTenant,publicTenantLogo,studentAllowedOnTenant,tenantMismatch};
