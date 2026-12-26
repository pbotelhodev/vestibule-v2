const {PERSONAL,emailWhere,sameStudentIdentity,accountTenant}=require("./StudentAccountScopes");
const profileSelect={id:true,role:true,status:true,deletedAt:true,email:true,emailVerifiedAt:true,passwordHash:true,googleId:true,accountScope:true,institutionCode:true,studentType:true,name:true,nickname:true,createdAt:true};
const validScope=row=>row?.accountScope===PERSONAL||row?.accountScope?.startsWith("SCHOOL:");
const active=row=>row?.role==="STUDENT"&&row.status==="ACTIVE"&&!row.deletedAt&&validScope(row);
const fail=(message,statusCode=403)=>Object.assign(new Error(message),{statusCode,status:statusCode});
async function canShare(tx,row){
 if(!active(row))return false;
 if(row.accountScope===PERSONAL)return true;
 // Pending or disconnected profiles must not distribute private contact data.
 return Boolean(row.institutionCode&&row.studentType==="INSTITUTIONAL"&&await accountTenant(tx,row));
}
async function relatedProfiles(tx,studentId){
 const source=await tx.student.findUnique({where:{id:studentId},select:profileSelect});
 if(!active(source))throw fail("Conta indisponível.");
 if(!await canShare(tx,source))return {source,profiles:[source]};
 const rows=await tx.student.findMany({where:{...emailWhere(source.email),role:"STUDENT",status:"ACTIVE",deletedAt:null},select:profileSelect,orderBy:[{createdAt:"asc"},{id:"asc"}]});
 const profiles=[source];
 for(const row of rows){
  if(row.id===source.id||!sameStudentIdentity(source,row)||!await canShare(tx,row))continue;
  profiles.push(row);
 }
 if(!source.googleId&&new Set(profiles.map(row=>row.googleId).filter(Boolean)).size>1)return {source,profiles:[source]};
 return {source,profiles};
}
const sameAddress=(a,b)=>JSON.stringify(a??{})===JSON.stringify(b??{});
async function writeAddress(tx,ownerId,address){
 // An empty marker remembers an intentional clear without retaining address data.
 return tx.studentAddress.upsert({where:{ownerId},create:{ownerId,data:address||{}},update:{data:address||{}},select:{data:true}});
}
async function syncName(tx,studentId,updates){
 if(!Object.hasOwn(updates,"name")&&!Object.hasOwn(updates,"nickname"))return;
 const {source,profiles}=await relatedProfiles(tx,studentId);
 for(const row of profiles){
  if(row.id===source.id)continue;
  const patch={};
  if(Object.hasOwn(updates,"name")&&row.name!==updates.name)patch.name=updates.name;
  if(Object.hasOwn(updates,"nickname")&&(row.nickname??null)!==(updates.nickname??null))patch.nickname=updates.nickname;
  if(Object.keys(patch).length)await tx.student.updateMany({where:{id:row.id,email:row.email,accountScope:row.accountScope,status:"ACTIVE",deletedAt:null},data:patch});
 }
}
async function syncAddress(tx,studentId,address){
 const {profiles}=await relatedProfiles(tx,studentId);
 for(const row of profiles)await writeAddress(tx,row.id,address);
 return {address};
}
// Repair existing links. The personal profile is the primary identity when
// available. If it has never stored an address, recover one from an approved
// verified sibling, rather than erasing the existing information.
async function reconcileProfile(tx,studentId){
 const {source,profiles}=await relatedProfiles(tx,studentId);
 if(profiles.length<2)return {profiles:1};
 const sorted=[...profiles].sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt)||a.id.localeCompare(b.id));
 const canonical=sorted.find(row=>row.accountScope===PERSONAL)||sorted[0];
 for(const row of sorted){
  if(row.id===canonical.id)continue;
  const data={};
  if(row.name!==canonical.name)data.name=canonical.name;
  if((row.nickname??null)!==(canonical.nickname??null))data.nickname=canonical.nickname??null;
  if(Object.keys(data).length)await tx.student.updateMany({where:{id:row.id,email:row.email,accountScope:row.accountScope,status:"ACTIVE",deletedAt:null},data});
 }
 const addresses=await tx.studentAddress.findMany({where:{ownerId:{in:profiles.map(p=>p.id)}},select:{ownerId:true,data:true}});
 const byOwner=new Map(addresses.map(row=>[row.ownerId,row.data]));
 const addressOwner=byOwner.has(canonical.id)?canonical.id:sorted.find(row=>byOwner.has(row.id))?.id;
 if(addressOwner){
  let address;try{address=require("./ProfileAddressService").normalizeAddress(byOwner.get(addressOwner)||{});}catch{return {profiles:profiles.length};}
  for(const row of sorted)if(!byOwner.has(row.id)||!sameAddress(byOwner.get(row.id),address))await writeAddress(tx,row.id,address);
 }
 return {profiles:profiles.length,sourceId:source.id};
}
async function syncApprovedStudentProfile(db,studentId){
 // Approval must not be rolled back by optional profile-media storage.
 // The next authenticated session also reconciles these fields.
 await db.$transaction(tx=>reconcileProfile(tx,studentId),{isolationLevel:"Serializable",timeout:30000}).catch(()=>{});
 await require("./StudentAvatarSyncService").syncStudentAvatar(db,studentId).catch(()=>{});
 await require("./PhoneVerificationService").syncStudentPhone(db,studentId).catch(()=>{});
}
module.exports={relatedProfiles,reconcileProfile,syncName,syncAddress,syncApprovedStudentProfile};
