const {randomBytes}=require("node:crypto");
const bcrypt=require("bcrypt");
const TTL=72*60*60*1000;
const temporaryAllowed=(member,now=new Date())=>member?.mustChangePassword!==true||Boolean(member.temporaryPasswordExpiresAt&&Number.isFinite(+new Date(member.temporaryPasswordExpiresAt))&&+new Date(member.temporaryPasswordExpiresAt)>+now);
async function createTemporaryPassword(now=new Date()){
 const temporaryPassword=randomBytes(24).toString("base64url");
 const temporaryPasswordExpiresAt=new Date(+now+TTL);
 const passwordHash=await bcrypt.hash(temporaryPassword,12);
 return {secret:{temporaryPassword,temporaryPasswordExpiresAt},data:{passwordHash,mustChangePassword:true,temporaryPasswordExpiresAt}};
}
module.exports={createTemporaryPassword,temporaryAllowed};