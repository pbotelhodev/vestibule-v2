const {randomInt,randomBytes,randomUUID,createHmac,createHash,timingSafeEqual}=require("node:crypto");
const {schoolForCode}=require("./institutionHost");
const {PERSONAL,emailWhere,sameStudentIdentity,accountTenant}=require("./StudentAccountScopes");
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const sha=x=>createHash("sha256").update(x).digest("hex");
const secret=()=>{const v=process.env.PHONE_OTP_SECRET;if(typeof v!=="string"||v.length<32)throw fail("A verificação por SMS ainda não está disponível.",503);return v;};
const trialMode=()=>process.env.TWILIO_VERIFY_TRIAL_MODE==="true";
const smsReady=()=>Boolean(!trialMode()&&process.env.PHONE_OTP_SECRET?.length>=32&&process.env.TWILIO_ACCOUNT_SID&&process.env.TWILIO_AUTH_TOKEN&&process.env.TWILIO_FROM_NUMBER);
const trialBinding=binding=>Boolean(trialMode()&&binding.kind==="STUDENT"&&process.env.PHONE_OTP_SECRET?.length>=32&&/^AC[a-f0-9]{32}$/i.test(process.env.TWILIO_ACCOUNT_SID||"")&&process.env.TWILIO_AUTH_TOKEN&&/^VA[a-f0-9]{32}$/i.test(process.env.TWILIO_VERIFY_SERVICE_SID||"")&&String(process.env.TWILIO_VERIFY_TRIAL_STUDENT_IDS||"").split(",").map(x=>x.trim()).includes(binding.id));
const trialPhone=phone=>String(process.env.TWILIO_VERIFY_TRIAL_NUMBERS||"").split(",").map(x=>x.trim()).includes(phone);
const providerSid=s=>typeof s==="string"&&/^VE[a-f0-9]{32}$/i.test(s);
const trialHash=sid=>"twilio-verify:"+sid;
async function verifyProvider(action,params){
 const sid=process.env.TWILIO_VERIFY_SERVICE_SID,auth=Buffer.from(process.env.TWILIO_ACCOUNT_SID+":"+process.env.TWILIO_AUTH_TOKEN).toString("base64");
 const response=await fetch("https://verify.twilio.com/v2/Services/"+encodeURIComponent(sid)+"/"+action,{method:"POST",headers:{Authorization:"Basic "+auth,"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(params),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw fail("Nao foi possivel confirmar o SMS.",503);
 return response.json();
}
const trialSend=async phone=>{const r=await verifyProvider("Verifications",{To:phone,Channel:"sms"});if(!providerSid(r.sid)||r.status!=="pending"||r.to!==phone||r.service_sid!==process.env.TWILIO_VERIFY_SERVICE_SID)throw fail("Falha ao iniciar SMS.",503);return r.sid;};
const trialCheck=async (phone,sid,code)=>{try{const r=await verifyProvider("VerificationCheck",{VerificationSid:sid,Code:code});return r.status==="approved"&&r.valid===true&&r.to===phone&&r.sid===sid&&r.service_sid===process.env.TWILIO_VERIFY_SERVICE_SID;}catch{return false;}};
const invalid=()=>fail("Código inválido, expirado ou já utilizado. Solicite outro código.",400);
function normalizePhone(value){
 if(typeof value!=="string"||!/^\+?[-(). 0-9]+$/.test(value.trim()))throw fail("Informe um número de telefone válido com DDD.");
 const input=value.trim(),digits=input.replace(/\D/g,"");
 const phone=input.startsWith("+")?"+"+digits:digits.length===10||digits.length===11?"+55"+digits:digits.startsWith("55")&&(digits.length===12||digits.length===13)?"+"+digits:"";
 if(!/^\+[1-9]\d{7,14}$/.test(phone))throw fail("Informe o telefone com DDD ou código internacional (+).");
 return phone;
}
const storagePhone=phone=>phone.startsWith("+55")?phone.slice(3):phone;
const mask=phone=>phone?"•••• "+phone.slice(-4):null;
const codeHash=(row,code,key)=>createHmac("sha256",key).update([row.id,row.bindingKind,row.bindingId,row.phone,code].join("|")).digest("hex");
const constantEqual=(a,b)=>typeof a==="string"&&typeof b==="string"&&a.length===64&&b.length===64&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
function signupBinding(email,scope){
 const e=typeof email==="string"?email.trim().toLowerCase():"";
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)||e.length>254||typeof scope!=="string")throw fail("Informe o e-mail do cadastro.");
 return {kind:"SIGNUP",id:sha(e+"|"+scope)};
}
async function signupContext(db,input={},tenantCode){
 const code=tenantCode||(typeof input.institutionCode==="string"?input.institutionCode.trim().toLowerCase():"");
 const school=code?await schoolForCode(db,code):null;
 if(code&&!school)throw fail("Instituição indisponível.",404);
 return signupBinding(input.email,school?"SCHOOL:"+school.id:"PERSONAL");
}
function owner(kind,id,institutionId=null){if(!["STUDENT","STAFF","INSTITUTION_MEMBER"].includes(kind)||!id)throw fail("Acesso não autorizado.",403);return {kind,id,institutionId};}
async function liveOwner(tx,actor){
 if(actor.kind==="STUDENT"){
  const row=await tx.student.findFirst({where:{id:actor.id,role:"STUDENT",status:"ACTIVE",deletedAt:null},select:{id:true,phone:true,email:true,emailVerifiedAt:true,role:true,status:true,deletedAt:true,accountScope:true,googleId:true,passwordHash:true,studentType:true,institutionCode:true}});
  if(!row)throw fail("Acesso não autorizado.",403);return row;
 }
 if(actor.kind==="STAFF"){
  const row=await tx.staffAccess.findFirst({where:{studentId:actor.id,active:true,removedAt:null,student:{status:"ACTIVE",deletedAt:null}},select:{studentId:true,contactPhone:true}});
  if(!row)throw fail("Acesso não autorizado.",403);return {...row,phone:row.contactPhone};
 }
 if(actor.kind==="INSTITUTION_MEMBER"){
  const row=await tx.institutionTeamMember.findFirst({where:{id:actor.id,institutionId:actor.institutionId,active:true,institution:{status:"ACTIVE",deletedAt:null}},select:{id:true,phone:true,isMaster:true}});
  if(!row)throw fail("Acesso não autorizado.",403);
  // Master and members may verify their personal contact; official InstitutionProfile.phone stays a separate shared business field.
  return row;
 }
 throw fail("Acesso não autorizado.",403);
}
async function twilioSend(to,code){
 if(!smsReady())throw fail("A verificação por SMS ainda não está disponível.",503);
 const sid=process.env.TWILIO_ACCOUNT_SID,auth=Buffer.from(sid+":"+process.env.TWILIO_AUTH_TOKEN).toString("base64");
 try{
  const response=await fetch("https://api.twilio.com/2010-04-01/Accounts/"+encodeURIComponent(sid)+"/Messages.json",{method:"POST",headers:{Authorization:"Basic "+auth,"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({To:to,From:process.env.TWILIO_FROM_NUMBER,Body:"Vestibule: seu código de verificação é "+code+". Expira em 5 minutos. Não compartilhe."}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("provider rejected");
 }catch{throw fail("Não foi possível enviar o SMS. Tente novamente mais tarde.",503);}
}
async function transact(db,work){try{return await db.$transaction(work,{isolationLevel:"Serializable"});}catch(e){if(["P2034","P2002"].includes(e.code))throw fail("Solicitação simultânea. Tente novamente.",409);throw e;}}
async function start(db,binding,number,{send=twilioSend,key=secret(),now=new Date()}={}){
 if(send===twilioSend&&!smsReady()&&!trialBinding(binding))throw fail("A verificação por SMS ainda não está disponível.",503);
 const phone=normalizePhone(number),trial=send===twilioSend&&trialBinding(binding)&&trialPhone(phone),code=String(randomInt(0,1000000)).padStart(6,"0");
 if(send===twilioSend&&!smsReady()&&!trial)throw fail("Numero nao autorizado para o teste de SMS.",403);
 const row={id:randomUUID(),bindingKind:binding.kind,bindingId:binding.id,phone,expiresAt:new Date(+now+300000),createdAt:now};
 const saved=await transact(db,async tx=>{
  if(binding.kind!=="SIGNUP"){
   const current=await liveOwner(tx,binding);
   if(binding.kind==="STUDENT"&&(await ownedPhone(tx,current))?.phone===phone)throw fail("Este telefone já está verificado em seu perfil.",409);
  }
  const since=new Date(+now-3600000),minute=new Date(+now-60000);
  const [perPhone,perOwner,recent]=await Promise.all([
   tx.phoneVerificationChallenge.count({where:{phone,createdAt:{gte:since}}}),
   tx.phoneVerificationChallenge.count({where:{bindingKind:binding.kind,bindingId:binding.id,createdAt:{gte:since}}}),
   tx.phoneVerificationChallenge.findFirst({where:{OR:[{phone},{bindingKind:binding.kind,bindingId:binding.id}],createdAt:{gte:minute}},select:{id:true}})
  ]);
  if(perPhone>=3||perOwner>=5||recent)throw fail("Aguarde antes de solicitar outro SMS.",429);
  await tx.phoneVerificationChallenge.updateMany({where:{bindingKind:binding.kind,bindingId:binding.id,consumedAt:null,expiresAt:{gt:now}},data:{expiresAt:now}});
  return tx.phoneVerificationChallenge.create({data:{...row,codeHash:trial?"twilio-pending":codeHash(row,code,key)}});
 });
 try{if(trial){const sid=await trialSend(phone);const r=await db.phoneVerificationChallenge.updateMany({where:{id:saved.id,codeHash:"twilio-pending",expiresAt:{gt:now}},data:{codeHash:trialHash(sid)}});if(r.count!==1)throw Error("stale");}else await send(phone,code);}catch(e){await db.phoneVerificationChallenge.updateMany({where:{id:saved.id},data:{expiresAt:now}});throw fail("Não foi possível enviar o SMS. Tente novamente mais tarde.",503);}
 return {challengeId:saved.id,expiresAt:saved.expiresAt,maskedPhone:mask(phone),resendAfterSeconds:60};
}
async function verifyCode(db,binding,input={}, {key=secret(),now=new Date()}={}){
 if(typeof input.challengeId!=="string"||input.challengeId.length>120||typeof input.code!=="string"||!/^\d{6}$/.test(input.code))throw invalid();
 const proof=randomBytes(32).toString("hex");
 const outcome=await transact(db,async tx=>{
  if(binding.kind!=="SIGNUP")await liveOwner(tx,binding);
  const row=await tx.phoneVerificationChallenge.findFirst({where:{id:input.challengeId,bindingKind:binding.kind,bindingId:binding.id,consumedAt:null,verifiedAt:null,expiresAt:{gt:now},attempts:{lt:5}}});
  if(!row)return {ok:false};
  const changed=await tx.phoneVerificationChallenge.updateMany({where:{id:row.id,bindingKind:binding.kind,bindingId:binding.id,verifiedAt:null,consumedAt:null,expiresAt:{gt:now},attempts:row.attempts},data:{attempts:{increment:1}}});
  if(!changed.count)return {ok:false};
  if(row.codeHash.startsWith("twilio-verify:"))return {trialRow:row};
  if(!constantEqual(row.codeHash,codeHash(row,input.code,key)))return {ok:false};
  await tx.phoneVerificationChallenge.update({where:{id:row.id},data:{verifiedAt:now,proofHash:sha(proof),expiresAt:new Date(+now+600000)}});
  return {ok:true,phone:row.phone};
 });
 // Failed guesses must commit their attempt count; do not throw inside the transaction.
 if(outcome.trialRow){const row=outcome.trialRow,sid=row.codeHash.slice("twilio-verify:".length);if(!trialBinding(binding)||!trialPhone(row.phone)||!providerSid(sid)||!await trialCheck(row.phone,sid,input.code))throw invalid();const applied=await db.phoneVerificationChallenge.updateMany({where:{id:row.id,bindingKind:binding.kind,bindingId:binding.id,codeHash:row.codeHash,verifiedAt:null,consumedAt:null,expiresAt:{gt:new Date()}},data:{verifiedAt:new Date(),proofHash:sha(proof),expiresAt:new Date(Date.now()+600000)}});if(applied.count!==1)throw invalid();return {proof,phone:row.phone,expiresInSeconds:600};}
 if(!outcome.ok)throw invalid();
 return {proof,phone:outcome.phone,expiresInSeconds:600};
}
async function redeemProof(tx,binding,proof,now=new Date()){
 if(typeof proof!=="string"||!/^[a-f0-9]{64}$/.test(proof))throw fail("Confirme o telefone por SMS antes de continuar.");
 const row=await tx.phoneVerificationChallenge.findUnique({where:{proofHash:sha(proof)}});
 if(!row||row.bindingKind!==binding.kind||row.bindingId!==binding.id||!row.verifiedAt||row.consumedAt||row.expiresAt<=now)throw invalid();
 const locked=await tx.phoneVerificationChallenge.updateMany({where:{id:row.id,proofHash:sha(proof),consumedAt:null,expiresAt:{gt:now}},data:{consumedAt:now,proofHash:null}});
 if(locked.count!==1)throw invalid();
 return row.phone;
}
const sameNumber=(value,phone)=>{try{return normalizePhone(value)===phone;}catch{return false;}};
async function eligiblePhoneProfile(db,row){
 if(row?.role!=="STUDENT"||row.status!=="ACTIVE"||row.deletedAt||typeof row.email!=="string")return false;
 if(row.accountScope===PERSONAL)return true;
 return Boolean(row.accountScope?.startsWith("SCHOOL:")&&row.studentType==="INSTITUTIONAL"&&row.institutionCode&&await accountTenant(db,row));
}
async function studentPhoneGroup(db,row){
 if(!await eligiblePhoneProfile(db,row))return row?[row]:[];
 const candidates=await db.student.findMany({where:{...emailWhere(row.email),role:"STUDENT",status:"ACTIVE",deletedAt:null}});
 const peers=[row];
 for(const candidate of candidates)if(candidate.id!==row.id&&sameStudentIdentity(row,candidate)&&await eligiblePhoneProfile(db,candidate))peers.push(candidate);
 if(!row.googleId&&new Set(peers.map(p=>p.googleId).filter(Boolean)).size>1)return [row];
 return peers;
}
async function ownedPhone(db,row){
 const group=await studentPhoneGroup(db,row);
 const records=[];
 for(const member of group){
  const record=await db.verifiedPhoneOwnership.findUnique({where:{ownerKind_ownerId:{ownerKind:"STUDENT",ownerId:member.id}}});
  if(record&&sameNumber(member.phone,record.phone))records.push(record);
 }
 // Conflicting old verified numbers must be explicitly resolved by a new OTP.
 return records.length&&new Set(records.map(r=>r.phone)).size===1?records[0]:null;
}
// Backfill contact fields only from a currently verified, unambiguous owner.
// Call outside a transaction; it may normalize ownership to the same, already-proven personal profile.
async function syncStudentPhone(db,studentId){
 return transact(db,async tx=>{
  const row=await liveOwner(tx,owner("STUDENT",studentId));
  const verified=await ownedPhone(tx,row);
  if(!verified)return {verified:false,phone:row.phone??""};
  const group=await studentPhoneGroup(tx,row);
  const personal=group.find(member=>member.accountScope===PERSONAL);
  if(personal&&personal.id!==verified.ownerId){
   const conflicting=await tx.verifiedPhoneOwnership.findUnique({where:{ownerKind_ownerId:{ownerKind:"STUDENT",ownerId:personal.id}}});
   if(!conflicting)await tx.verifiedPhoneOwnership.upsert({where:{phone:verified.phone},create:verified,update:{ownerId:personal.id}});
  }
  for(const member of group){
   if(!sameNumber(member.phone,verified.phone))await tx.student.updateMany({where:{id:member.id,phone:member.phone??null},data:{phone:storagePhone(verified.phone)}});
  }
  return {verified:true,phone:storagePhone(verified.phone)};
 });
}
async function verifiedStudentPhone(db,studentId){const row=await liveOwner(db,owner("STUDENT",studentId));const verified=await ownedPhone(db,row);return verified?.phone||null;}
async function claim(tx,actor,phone,now=new Date()){
 const group=actor.kind==="STUDENT"?await studentPhoneGroup(tx,await liveOwner(tx,actor)):[];
 const canonicalId=group.find(member=>member.accountScope===PERSONAL)?.id||actor.id;
 const previous=await tx.verifiedPhoneOwnership.findUnique({where:{phone}});
 let notice=null;
 if(previous&&(previous.ownerKind!==actor.kind||previous.ownerId!==canonicalId)){
  // Phone possession cannot transfer identity, credentials, login sessions or account data.

  if(previous.ownerKind==="STUDENT"){
   const old=await tx.student.findFirst({where:{id:previous.ownerId,deletedAt:null},select:{id:true,email:true,emailVerifiedAt:true,phone:true,role:true,status:true,deletedAt:true,accountScope:true,googleId:true,passwordHash:true,studentType:true,institutionCode:true}});
   if(old&&!group.some(p=>p.id===old.id)){
    if(old.emailVerifiedAt&&old.email)notice=old.email;
    for(const member of await studentPhoneGroup(tx,old))if(sameNumber(member.phone,phone))await tx.student.updateMany({where:{id:member.id,phone:member.phone},data:{phone:null}});
   }
  }else if(previous.ownerKind==="STAFF"){
   const old=await tx.staffAccess.findUnique({where:{studentId:previous.ownerId},select:{contactPhone:true}});
   if(old&&sameNumber(old.contactPhone,phone))await tx.staffAccess.updateMany({where:{studentId:previous.ownerId,contactPhone:old.contactPhone},data:{contactPhone:null}});
  }else if(previous.ownerKind==="INSTITUTION_MEMBER"){
   const old=await tx.institutionTeamMember.findUnique({where:{id:previous.ownerId},select:{phone:true}});
   if(old&&sameNumber(old.phone,phone))await tx.institutionTeamMember.updateMany({where:{id:previous.ownerId,phone:old.phone},data:{phone:null}});
  }
  await tx.verifiedPhoneOwnership.deleteMany({where:{phone,ownerKind:previous.ownerKind,ownerId:previous.ownerId}});
 }
 if(actor.kind==="STUDENT"){
  for(const member of group)await tx.verifiedPhoneOwnership.deleteMany({where:{ownerKind:"STUDENT",ownerId:member.id,phone:{not:phone}}});
 }else await tx.verifiedPhoneOwnership.deleteMany({where:{ownerKind:actor.kind,ownerId:actor.id,phone:{not:phone}}});
 await tx.verifiedPhoneOwnership.upsert({where:{phone},create:{phone,ownerKind:actor.kind,ownerId:canonicalId,verifiedAt:now},update:{ownerKind:actor.kind,ownerId:canonicalId,verifiedAt:now}});
 if(actor.kind==="STUDENT"){for(const member of group)await tx.student.update({where:{id:member.id},data:{phone:storagePhone(phone)}});}
 else if(actor.kind==="STAFF")await tx.staffAccess.update({where:{studentId:actor.id},data:{contactPhone:storagePhone(phone)}});
 else await tx.institutionTeamMember.update({where:{id:actor.id},data:{phone:storagePhone(phone)}});
 return notice;
}
async function revokeNotification(email){
 if(!email||!process.env.RESEND_API_KEY||!process.env.EMAIL_FROM)return;
 try{await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.EMAIL_FROM,to:[email],subject:"Vestibule | Telefone deixou de estar verificado",text:"O telefone associado à sua conta deixou de estar verificado após uma nova confirmação de posse. Sua conta, login e senha permanecem intactos. Se quiser, acesse seu perfil e confirme um telefone atualizado."}),signal:AbortSignal.timeout(10000)});}catch{/* No account access is affected by an unavailable notifier. */}
}
async function confirmOwner(db,actor,proof,{notify=revokeNotification,now=new Date()}={}){
 const result=await transact(db,async tx=>{await liveOwner(tx,actor);const phone=await redeemProof(tx,actor,proof,now);const email=await claim(tx,actor,phone,now);return {phone,email};});
 await notify(result.email);return {verified:true,phone:storagePhone(result.phone),maskedPhone:mask(result.phone)};
}
async function status(db,actor){
 const row=await liveOwner(db,actor),ownership=actor.kind==="STUDENT"?await ownedPhone(db,row):await db.verifiedPhoneOwnership.findUnique({where:{ownerKind_ownerId:{ownerKind:actor.kind,ownerId:actor.id}}});
 let matching=false;try{matching=!!ownership&&(actor.kind==="STUDENT"||normalizePhone(row.phone)===ownership.phone);}catch{}
 return {phone:matching?storagePhone(ownership.phone):row.phone??"",verified:matching,maskedPhone:matching?mask(ownership.phone):null,available:smsReady()||trialBinding(actor)};
}
async function preventDirectChange(tx,kind,id,current,next){
 const same=String(current??"").replace(/\D/g,"")===String(next??"").replace(/\D/g,"");
 if(same)return;
 // Existing unverified numbers may be removed but cannot be changed without possession proof.
 if(next)throw fail("Confirme o novo telefone por SMS no seu perfil.",409);
 if(kind==="STUDENT"){
  const row=await tx.student.findFirst({where:{id,role:"STUDENT",deletedAt:null}});
  const group=await studentPhoneGroup(tx,row);
  if(!group.length)await tx.verifiedPhoneOwnership.deleteMany({where:{ownerKind:kind,ownerId:id}});
  for(const member of group){await tx.verifiedPhoneOwnership.deleteMany({where:{ownerKind:kind,ownerId:member.id}});if(member.id!==id)await tx.student.updateMany({where:{id:member.id,phone:member.phone??null},data:{phone:null}});}
 }else await tx.verifiedPhoneOwnership.deleteMany({where:{ownerKind:kind,ownerId:id}});
}
module.exports={normalizePhone,storagePhone,signupBinding,signupContext,owner,start,verifyCode,redeemProof,claim,revokeNotification,confirmOwner,status,preventDirectChange,smsReady,syncStudentPhone,verifiedStudentPhone};
