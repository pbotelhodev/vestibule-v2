const {defaultStore,validateMediaReference,decodeImage}=require("./LocalMediaService");
const {PERSONAL,emailWhere,sameStudentIdentity,accountTenant}=require("./StudentAccountScopes");
const eligible=row=>row?.role==="STUDENT"&&row.status==="ACTIVE"&&!row.deletedAt&&typeof row.email==="string"&&(row.accountScope===PERSONAL||row.accountScope?.startsWith("SCHOOL:"));
async function avatarProfileEligible(db,row){
 if(!eligible(row))return false;
 if(row.accountScope===PERSONAL)return true;
 return Boolean(row.studentType==="INSTITUTIONAL"&&row.institutionCode&&await accountTenant(db,row));
}
const same=(a,b)=>eligible(a)&&eligible(b)&&sameStudentIdentity(a,b);
const snapshot=row=>({id:row.id,email:row.email,accountScope:row.accountScope,role:"STUDENT",status:"ACTIVE",deletedAt:null,googleId:row.googleId??null,emailVerifiedAt:row.emailVerifiedAt??null,passwordHash:row.passwordHash,avatarUrl:row.avatarUrl});
async function raster(row,store){
 const meta=await validateMediaReference(row.avatarUrl,{kind:"avatar",scope:"student",ownerId:row.id,tenantId:null},store);
 if(meta.relatedId)return null;
 const buffer=await store.read(meta);
 const dataUrl="data:"+meta.mime+";base64,"+buffer.toString("base64");
 decodeImage(dataUrl,"avatar");
 return dataUrl;
}
// "fill" is safe at login: only empty (never explicitly removed) profiles are filled.
// "replace" is reserved for an explicit avatar upload/removal on the authenticated account.
// Each copy has its own owner and normal media ACL. No cross-tenant media references.
async function syncStudentAvatar(db,sourceId,{mode="fill",expectedAvatarUrl,store=defaultStore}={}){
 if(!["fill","replace"].includes(mode)||typeof sourceId!=="string")return 0;
 const source=await db.student.findUnique({where:{id:sourceId}});
 if(!await avatarProfileEligible(db,source)||mode==="replace"&&source.avatarUrl!==expectedAvatarUrl)return 0;
 const rows=await db.student.findMany({where:{...emailWhere(source.email),role:"STUDENT",status:"ACTIVE",deletedAt:null}});
 const peers=[];
 for(const row of rows)if(same(source,row)&&await avatarProfileEligible(db,row))peers.push(row);
 // A profile without a Google ID cannot bridge two differing Google identities.
 if(!source.googleId&&new Set(peers.map(row=>row.googleId).filter(Boolean)).size>1)return 0;
 let donor=source;
 if(mode==="fill"&&donor.avatarUrl===null){
  const sorted=peers.filter(row=>row.avatarUrl!==null).sort((a,b)=>Number(b.accountScope===PERSONAL)-Number(a.accountScope===PERSONAL));
  donor=sorted.find(row=>row.avatarUrl)||sorted.find(row=>row.avatarUrl==="")||source;
 }
 if(donor.avatarUrl===null)return 0;
 let dataUrl=null;
 if(donor.avatarUrl!==""){
  try{dataUrl=await raster(donor,store);}catch{return 0;}
  if(!dataUrl)return 0;
 }
 let changed=0;
 for(const target of peers){
  if(target.id===donor.id||mode==="fill"&&target.avatarUrl!==null||!same(donor,target))continue;
  let saved=null;
  try{
   const count=await db.$transaction(async tx=>{
    const freshDonor=await tx.student.findUnique({where:{id:donor.id}});
    const freshTarget=await tx.student.findUnique({where:{id:target.id}});
    const freshSource=source.id===donor.id?freshDonor:await tx.student.findUnique({where:{id:source.id}});
    if(!same(freshDonor,freshTarget)||!same(freshSource,freshTarget)||!same(freshSource,freshDonor)||freshDonor.avatarUrl!==donor.avatarUrl||freshTarget.avatarUrl!==target.avatarUrl||mode==="replace"&&freshSource.avatarUrl!==expectedAvatarUrl)return 0;
    if(!await avatarProfileEligible(tx,freshDonor)||!await avatarProfileEligible(tx,freshTarget)||!await avatarProfileEligible(tx,freshSource))return 0;
    if(!dataUrl&&freshTarget.avatarUrl==="")return 0;
    if(dataUrl)saved=await store.write(dataUrl,{kind:"avatar",scope:"student",ownerId:target.id});
    const result=await tx.student.updateMany({where:snapshot(freshTarget),data:{avatarUrl:saved?.url||""}});
    return result.count;
   },{isolationLevel:"Serializable"});
   if(count===1)changed++;
   else if(saved)await store.discard(saved);
  }catch(error){
   // Serialization conflict rolls back the reference, so the new file may be discarded.
   if(saved&&error?.code==="P2034")await store.discard(saved).catch(()=>{});
   // An ambiguous DB failure might have committed, so never remove that file.
  }
 }
 return changed;
}
module.exports={syncStudentAvatar,avatarProfileEligible};
