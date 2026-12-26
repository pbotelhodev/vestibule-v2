const {defaultStore,LIMITS}=require("./LocalMediaService");
const {avatarProfileEligible,syncStudentAvatar}=require("./StudentAvatarSyncService");

// Import only the verified Google's avatar CDN, never arbitrary remote URLs.
function googlePicture(value){
 if(typeof value!=="string"||value.length>2048)return null;
 try{
  const url=new URL(value);
  if(url.protocol!=="https:"||!/^lh[3-6]\.googleusercontent\.com$/.test(url.hostname)||url.port||url.username||url.password||url.hash)return null;
  return url.href;
 }catch{return null;}
}

async function importGoogleAvatar(db,student,identity,fetcher=fetch,store=defaultStore){
 const picture=googlePicture(identity?.picture);
 if(!picture||!student?.id||student.avatarUrl!==null||student.googleId!==identity.sub||student.email?.toLowerCase()!==identity.email||student.role!=="STUDENT"||student.status!=="ACTIVE"||student.deletedAt)return false;
 try{
  if(!await avatarProfileEligible(db,student))return false;
  const response=await fetcher(picture,{redirect:"error",signal:AbortSignal.timeout(5000),headers:{accept:"image/jpeg,image/png,image/webp"}});
  if(!response.ok)return false;
  const type=response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if(!["image/jpeg","image/png","image/webp"].includes(type)||Number(response.headers.get("content-length"))>LIMITS.avatar||!response.body){await response.body?.cancel();return false;}
  const reader=response.body.getReader(),chunks=[];
  let size=0;
  try{
   while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>LIMITS.avatar){await reader.cancel();return false;}
    chunks.push(Buffer.from(value));
   }
  }finally{reader.releaseLock();}
  const image=Buffer.concat(chunks);
  const saved=await store.write("data:"+type+";base64,"+image.toString("base64"),{kind:"avatar",scope:"student",ownerId:student.id});
  // A simultaneous manual photo upload always wins. Preserve account isolation.
  const where={id:student.id,email:student.email,googleId:identity.sub,role:"STUDENT",accountScope:student.accountScope,status:"ACTIVE",deletedAt:null,avatarUrl:null};
  const write=tx=>tx.student.updateMany({where,data:{avatarUrl:saved.url}});
  const result=student.accountScope.startsWith("SCHOOL:")?await db.$transaction(async tx=>{
   const fresh=await tx.student.findUnique({where:{id:student.id}});
   if(fresh?.googleId!==identity.sub||fresh?.email!==student.email||fresh?.accountScope!==student.accountScope||!await avatarProfileEligible(tx,fresh))return {count:0};
   return write(tx);
  },{isolationLevel:"Serializable"}):await write(db);
  if(result.count===0)await store.discard(saved);
  if(result.count===1)await syncStudentAvatar(db,student.id,{store}).catch(()=>{});
  return result.count===1;
 }catch{
  // The Google login itself must not depend on a functioning image CDN or storage.
  return false;
 }
}
module.exports={googlePicture,importGoogleAvatar};
