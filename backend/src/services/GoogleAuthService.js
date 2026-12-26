const crypto=require("node:crypto");
const jwt=require("jsonwebtoken");
const bcrypt=require("bcrypt");
const {legalAcceptance}=require("./legalAcceptance");
const {blockedAccountError}=require("./AccountAccessSupportService");
const phone=require("./PhoneVerificationService");
const {googlePicture,importGoogleAvatar}=require("./GoogleAvatarService");
const scopes=require("./StudentAccountScopes");
const {PERSONAL,emailWhere}=scopes;
const {schoolForCode}=require("./institutionHost");
const {requestInstitutionWithin}=require("./InstitutionMembershipService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const random=()=>crypto.randomBytes(32).toString("base64url");
const challenge=v=>crypto.createHash("sha256").update(v).digest("base64url");
const audience="vestibule-google-auth";
const verifierValid=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{43}$/.test(v);
function config(){
 const clientId=process.env.GOOGLE_CLIENT_ID,clientSecret=process.env.GOOGLE_CLIENT_SECRET,secret=process.env.JWT_SECRET;
 const redirect=process.env.GOOGLE_REDIRECT_URI||"https://vestibule.com.br/login";
 if(!clientId?.endsWith(".apps.googleusercontent.com")||!clientSecret||!secret||Buffer.byteLength(secret)<32||!["https://vestibule.com.br/login","http://localhost:5173/login"].includes(redirect))return null;
 return {clientId,clientSecret,secret,redirect};
}
function sign(data,c,kind){return jwt.sign({...data,kind},c.secret,{algorithm:"HS256",issuer:"vestibule",audience,expiresIn:"5m"});}
function read(token,c,kind){
 try{const value=jwt.verify(token,c.secret,{algorithms:["HS256"],issuer:"vestibule",audience});if(value.kind!==kind)throw Error();return value;}
 catch{throw fail("A autenticação Google expirou. Comece novamente.",401);}
}
function start(input,c=config()){
 if(!c)throw fail("O login com Google não está disponível.",503);
 if(!verifierValid(input?.challenge))throw fail("Solicitação inválida.");
 const intent=googleIntent(input);
 const nonce=random(),state=sign({challenge:input.challenge,nonce,intent},c,"state");
 const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
 url.search=new URLSearchParams({client_id:c.clientId,redirect_uri:c.redirect,response_type:"code",scope:"openid email profile",state,nonce,code_challenge:input.challenge,code_challenge_method:"S256",access_type:"online",prompt:"select_account"});
 return {url:url.href,state};
}
let cachedKeys=null;
async function googleKeys(fetcher=fetch,force=false){
 if(!force&&cachedKeys&&cachedKeys.until>Date.now())return cachedKeys.keys;
 const response=await fetcher("https://www.googleapis.com/oauth2/v3/certs",{signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw fail("Não foi possível verificar o Google.",503);
 const data=await response.json();if(!Array.isArray(data.keys))throw fail("Não foi possível verificar o Google.",503);
 cachedKeys={keys:data.keys,until:Date.now()+Math.min(3600,Number(response.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1]||300))*1000};
 return cachedKeys.keys;
}
async function verifyIdToken(idToken,c,nonce,fetcher=fetch){
 if(typeof idToken!=="string"||idToken.length>16000)throw fail("Identidade Google inválida.",401);
 try{
  const decoded=jwt.decode(idToken,{complete:true});
  if(decoded?.header?.alg!=="RS256"||typeof decoded.header.kid!=="string")throw Error();
  let keys=await googleKeys(fetcher),key=keys.find(k=>k.kid===decoded.header.kid&&k.kty==="RSA");
  if(!key){keys=await googleKeys(fetcher,true);key=keys.find(k=>k.kid===decoded.header.kid&&k.kty==="RSA");}
  if(!key)throw Error();
  const payload=jwt.verify(idToken,crypto.createPublicKey({key,format:"jwk"}),{algorithms:["RS256"],issuer:["https://accounts.google.com","accounts.google.com"],audience:c.clientId,clockTolerance:5});
  if(payload.azp&&payload.azp!==c.clientId)throw Error();
  if(!Number.isFinite(payload.exp)||!Number.isFinite(payload.iat)||payload.iat>Date.now()/1000+5||payload.nonce!==nonce||payload.email_verified!==true||typeof payload.sub!=="string"||!payload.sub||payload.sub.length>255)throw Error();
  const email=String(payload.email||"").trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||email.endsWith("@staff.vestibule.invalid")||(!email.endsWith("@gmail.com")&&!payload.hd))throw fail("Use uma conta Gmail ou Google Workspace com e-mail confirmado.",403);
  return {sub:payload.sub,email,picture:googlePicture(payload.picture),name:String(payload.name||email.split("@")[0]).replace(/[\p{Cc}\p{Cf}]/gu,"").trim().slice(0,120)};
 }catch(e){if(e.status)throw e;throw fail("Identidade Google inválida.",401);}
}
const deletedAccountError=()=>fail("Sua conta Vestibule associada a este e-mail foi excluída. Entre em contato com o suporte para solicitar a restauração ou use outro e-mail para criar uma nova conta.",403);
const learner=row=>row?.role==="STUDENT"&&(row.accountScope===PERSONAL||row.accountScope?.startsWith("SCHOOL:"));
const active=row=>learner(row)&&!row.deletedAt&&row.status==="ACTIVE";
function checkAccount(row){
 if(!learner(row))throw fail("Não foi possível acessar essa conta Google. Use o atendimento.",403);
 if(row.deletedAt||row.status==="DELETED")throw deletedAccountError();
 if(!active(row))throw blockedAccountError(row);
}
function googleIntent(input){
 const code=typeof input?.schoolCode==="string"?input.schoolCode.trim().toLowerCase():"";
 if(code&&!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(code))throw fail("Instituição inválida.");
 const institutionStaff=input?.institutionStaff===true,institutionAuto=input?.institutionAuto===true;
 if((institutionStaff||institutionAuto)&&(!code||input?.signup===true)||institutionStaff&&institutionAuto)throw fail("Acesso institucional inválido.");
 return {schoolCode:code||null,signup:input?.signup===true,personalOnly:!code&&input?.personalOnly===true,...(institutionStaff?{institutionStaff:true}:{}),...(institutionAuto?{institutionAuto:true}:{})};
}
async function targetScope(db,intent){
 if(intent.schoolCode){const school=await schoolForCode(db,intent.schoolCode);if(!school)throw fail("Instituição indisponível.",404);return {scope:scopes.schoolScope(school.id),school};}
 if(intent.signup||intent.personalOnly)return {scope:PERSONAL,school:null};
 return {scope:null,school:null};
}
async function find(db,identity){
 const linked=await db.student.findUnique({where:{googleId:identity.sub}});
 if(linked){
  if(linked.email.toLowerCase()!==identity.email||!learner(linked))throw fail("Não foi possível acessar essa conta Google. Use o atendimento.",403);
  // School access is independently managed. The verified Google identity can still
  // reach another proven active profile, but never the disabled school profile.
  if(!(linked.accountScope.startsWith("SCHOOL:")&&linked.status==="SUSPENDED"&&linked.statusReason==="INSTITUTION"&&!linked.deletedAt))checkAccount(linked);
  return {linked};
 }
 const existing=await db.student.findFirst({where:{...emailWhere(identity.email),accountScope:PERSONAL,role:"STUDENT"}});
 if(existing){checkAccount(existing);if(existing.googleId)throw fail("Esta conta está vinculada a outro Google. Utilize a senha.",409);return {existing};}
 const school=await db.student.findFirst({where:{...emailWhere(identity.email),role:"STUDENT",accountScope:{startsWith:"SCHOOL:"},status:"ACTIVE",deletedAt:null},orderBy:[{emailVerifiedAt:{sort:"desc",nulls:"last"}},{createdAt:"asc"}]});
 if(school){checkAccount(school);if(school.googleId)throw fail("Esta conta está vinculada a outro Google. Utilize a senha.",409);return {existing:school};}
 return {};
}
// Profiles remain independent. Access to another profile requires prior proof
// of its email, or the same credential already proven on the linked profile.
function trustedProfiles(rows,owner,identity){
 return rows.filter(row=>active(row)&&row.email.toLowerCase()===identity.email&&(!row.googleId||row.googleId===identity.sub)&&(row.id===owner.id||Boolean(row.emailVerifiedAt)||Boolean(owner.passwordHash&&row.passwordHash===owner.passwordHash)));
}
function proofResponse(flow,identity,browserChallenge,intent,c,extra={}){
 return {flow,email:identity.email,name:identity.name,schoolCode:intent.schoolCode,proof:sign({identity,challenge:browserChallenge,flow,intent,...extra},c,"proof")};
}
async function linkIdentity(tx,identity,row,password){
 checkAccount(row);
 if(row.googleId&&row.googleId!==identity.sub)throw fail("Esta conta está vinculada a outro Google. Utilize a senha.",409);
 if(!row.googleId&&!row.emailVerifiedAt){
  if(typeof password!=="string"||!password||Buffer.byteLength(password)>72||!row.passwordHash||!await bcrypt.compare(password,row.passwordHash))throw fail("Confirme a senha atual da sua conta.",401);
 }
 const changed=await tx.student.updateMany({where:{id:row.id,googleId:row.googleId??null,email:row.email,passwordHash:row.passwordHash,emailVerifiedAt:row.emailVerifiedAt??null,status:"ACTIVE",accountScope:row.accountScope,role:"STUDENT",deletedAt:null},data:{googleId:identity.sub,emailVerifiedAt:row.emailVerifiedAt||new Date()}});
 if(changed.count!==1)throw fail("A conta mudou. Entre novamente.",409);
 // The same verified password is also proof of ownership of existing sibling
 // profiles; never grant access to an unrelated unverified password.
 if(typeof password==="string"&&password&&Buffer.byteLength(password)<=72){
  const rows=await tx.student.findMany({where:{...emailWhere(identity.email),role:"STUDENT",accountScope:{not:scopes.NON_STUDENT},status:"ACTIVE",deletedAt:null,emailVerifiedAt:null}});
  for(const candidate of rows){
   if(!learner(candidate)||candidate.googleId&&candidate.googleId!==identity.sub||!candidate.passwordHash||!await bcrypt.compare(password,candidate.passwordHash))continue;
   await tx.student.updateMany({where:{id:candidate.id,email:candidate.email,passwordHash:candidate.passwordHash,googleId:candidate.googleId??null,accountScope:candidate.accountScope,status:"ACTIVE",deletedAt:null,emailVerifiedAt:null},data:{emailVerifiedAt:new Date()}});
  }
 }
 return tx.student.findUnique({where:{id:row.id}});
}
async function access(db,identity,owner,browserChallenge,intent,c,fetcher=fetch){
 const target=await targetScope(db,intent);
 const rows=await db.student.findMany({where:{...emailWhere(identity.email),role:"STUDENT",accountScope:{not:scopes.NON_STUDENT}}});
 const trusted=trustedProfiles(rows,owner,identity);
 if(target.scope){
  const selected=rows.find(row=>row.accountScope===target.scope);
  if(!selected){
   if(!intent.signup&&!intent.personalOnly)throw fail("Você ainda não possui acesso a este ambiente. Crie seu perfil usando a mesma conta Google.",404);
   return proofResponse("profile",identity,browserChallenge,intent,c,{ownerId:owner.id});
  }
  checkAccount(selected);
  if(!trusted.some(row=>row.id===selected.id)){
   if(selected.googleId&&selected.googleId!==identity.sub)throw fail("Este perfil está vinculado a outro Google.",409);
   return proofResponse("profile-link",identity,browserChallenge,intent,c,{ownerId:owner.id,targetId:selected.id});
  }
  if(target.scope===PERSONAL){
   await importGoogleAvatar(db,owner,identity,fetcher);
   return require("./UserService").createStudentSession(selected);
  }
  const choices=await scopes.issueChoiceGrants(db,[selected]);
  if(!choices.length)throw fail("Seu acesso a esta instituição está indisponível.",403);
  await importGoogleAvatar(db,owner,identity,fetcher);
  return {choices,canCreateIndividual:false,selectedSchool:target.school.institutionCode};
 }
 const personal=trusted.find(row=>row.accountScope===PERSONAL);
 if(personal&&trusted.length===1){await importGoogleAvatar(db,owner,identity,fetcher);return require("./UserService").createStudentSession(personal);}
 await importGoogleAvatar(db,owner,identity,fetcher);
 const choices=await scopes.issueChoiceGrants(db,trusted);
 if(!choices.length)throw fail("Seu acesso está indisponível.",403);
 if(choices.length===1&&choices[0].type==="individual")return require("./UserService").createStudentSession(personal);
 return {choices,canCreateIndividual:!personal};
}
async function exchange(db,input,c=config(),fetcher=fetch){
 if(!c)throw fail("O login com Google não está disponível.",503);
 if(!verifierValid(input?.verifier)||typeof input?.code!=="string"||input.code.length>3000||!input.code)throw fail("Solicitação inválida.");
 const state=read(input.state,c,"state");
 if(state.challenge!==challenge(input.verifier))throw fail("A autenticação Google não corresponde ao navegador.",401);
 const intent=googleIntent(state.intent||{});
 const response=await fetcher("https://oauth2.googleapis.com/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:input.code,client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:c.redirect,grant_type:"authorization_code",code_verifier:input.verifier}),signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw fail("O Google não confirmou a autenticação. Tente novamente.",401);
 const data=await response.json(),identity=await verifyIdToken(data.id_token,c,state.nonce,fetcher);
 if(intent.institutionAuto){
  const roles=await require("./InstitutionUnifiedAuthService").googleRoles(db,intent.schoolCode,identity.email);
  if(roles.student&&roles.staff)return {...proofResponse("institution-role-choice",identity,state.challenge,intent,c),roleChoices:["student","staff"]};
  if(roles.staff)return oauthForIdentity(db,identity,state.challenge,{schoolCode:intent.schoolCode,institutionStaff:true},c,fetcher);
  if(roles.hasStaff&&!roles.hasStudent)throw fail("Seu acesso institucional está indisponível. Procure a escola.",403);
  return oauthForIdentity(db,identity,state.challenge,{schoolCode:intent.schoolCode},c,fetcher);
 }
 return oauthForIdentity(db,identity,state.challenge,intent,c,fetcher);
}
async function oauthForIdentity(db,identity,browserChallenge,intent,c,fetcher=fetch){
 if(intent.institutionStaff){
  const result=await require("./InstitutionGoogleAuthService").begin(db,identity,intent.schoolCode);
  if(result.needsLink)return proofResponse("institution-staff-link",identity,browserChallenge,intent,c,{memberId:result.memberId,fingerprint:result.fingerprint});
  return result;
 }
 await targetScope(db,intent);
 const account=await find(db,identity);
 if(account.linked)return access(db,identity,account.linked,browserChallenge,intent,c,fetcher);
 if(account.existing){
  if(!account.existing.emailVerifiedAt)return proofResponse("link",identity,browserChallenge,intent,c);
  let owner;try{owner=await db.$transaction(tx=>linkIdentity(tx,identity,account.existing),{isolationLevel:"Serializable",timeout:30000});}catch(e){if(["P2002","P2034"].includes(e.code))throw fail("A conta mudou. Entre novamente.",409);throw e;}
  return access(db,identity,owner,browserChallenge,intent,c,fetcher);
 }
 return proofResponse("signup",identity,browserChallenge,intent,c);
}
async function complete(db,input,c=config()){
 if(!c)throw fail("O login com Google não está disponível.",503);
 if(!verifierValid(input?.verifier))throw fail("Solicitação inválida.");
 const p=read(input.proof,c,"proof");
 if(p.challenge!==challenge(input.verifier))throw fail("Solicitação inválida.",401);
 const identity=p.identity,intent=googleIntent(p.intent||{});
 if(intent.institutionAuto){
  if(p.flow!=="institution-role-choice"||!["student","staff"].includes(input.accountType))throw fail("Selecione um acesso válido.",401);
  const roles=await require("./InstitutionUnifiedAuthService").googleRoles(db,intent.schoolCode,identity.email);
  if(!roles[input.accountType])throw fail("O acesso foi alterado. Entre novamente.",403);
  return oauthForIdentity(db,identity,p.challenge,{schoolCode:intent.schoolCode,...(input.accountType==="staff"?{institutionStaff:true}:{})},c);
 }
 if(intent.institutionStaff){
  if(p.flow!=="institution-staff-link")throw fail("A autenticação Google expirou. Comece novamente.",401);
  return require("./InstitutionGoogleAuthService").complete(db,identity,intent.schoolCode,p,input.password);
 }
 let owner,displaced=null;
 try{
  owner=await db.$transaction(async tx=>{
   const target=await targetScope(tx,intent),account=await find(tx,identity);
   if(p.flow==="link"){
    if(account.linked||!account.existing)throw fail("A conta mudou. Entre novamente.",409);
    return linkIdentity(tx,identity,account.existing,input.password);
   }
   if(p.flow==="profile-link"){
    if(!account.linked||account.linked.id!==p.ownerId||!target.scope)throw fail("A conta mudou. Entre novamente.",409);
    const row=await tx.student.findFirst({where:{id:p.targetId,...emailWhere(identity.email),role:"STUDENT",accountScope:target.scope}});
    checkAccount(row);
    if(row.googleId&&row.googleId!==identity.sub)throw fail("Este perfil está vinculado a outro Google.",409);
    if(typeof input.password!=="string"||!input.password||Buffer.byteLength(input.password)>72||!row.passwordHash||!await bcrypt.compare(input.password,row.passwordHash))throw fail("Confirme a senha deste perfil.",401);
    const changed=await tx.student.updateMany({where:{id:row.id,email:row.email,passwordHash:row.passwordHash,googleId:row.googleId??null,status:"ACTIVE",accountScope:row.accountScope,deletedAt:null},data:{emailVerifiedAt:row.emailVerifiedAt||new Date()}});
    if(changed.count!==1)throw fail("A conta mudou. Entre novamente.",409);
    return account.linked;
   }
   if(p.flow==="signup"&&(account.linked||account.existing)||p.flow==="profile"&&(!account.linked||account.linked.id!==p.ownerId||!target.scope)||!["signup","profile"].includes(p.flow))throw fail("A conta mudou. Entre novamente.",409);
   const legal=legalAcceptance(input),name=typeof input.name==="string"?input.name.trim().replace(/\s+/g," "):"";
   if(name.length<2||name.length>120||/[\p{Cc}\p{Cf}]/u.test(name))throw fail("Informe um nome válido.");
   const scope=target.scope||PERSONAL;
   const prior=await tx.student.findFirst({where:{...emailWhere(identity.email),accountScope:scope,role:"STUDENT"}});
   if(prior)throw fail("Já existe um perfil neste ambiente. Entre novamente.",409);
   const verified=p.flow==="signup"&&(phone.smsReady()||input.phoneProof)?await phone.redeemProof(tx,phone.signupBinding(identity.email,scope),input.phoneProof):null;
   const passwordHash=account.linked?.passwordHash||await bcrypt.hash(random(),12);
   const moveToPersonal=scope===PERSONAL&&account.linked&&account.linked.accountScope!==PERSONAL;
   if(moveToPersonal){const result=await tx.student.updateMany({where:{id:account.linked.id,googleId:identity.sub,email:identity.email,status:account.linked.status,statusReason:account.linked.statusReason??null,deletedAt:null},data:{googleId:null}});if(result.count!==1)throw fail("A conta mudou. Entre novamente.",409);}
   const created=await tx.student.create({data:{name,email:identity.email,emailVerifiedAt:new Date(),googleId:p.flow==="signup"||moveToPersonal?identity.sub:null,authProvider:"GOOGLE",passwordHash,accountScope:scope,...legal}});
   if(target.school)await requestInstitutionWithin(tx,created.id,target.school.institutionCode);
   if(verified){displaced=await phone.claim(tx,phone.owner("STUDENT",created.id),verified);}
   return moveToPersonal||!account.linked?await tx.student.findUnique({where:{id:created.id}}):account.linked;
  },{isolationLevel:"Serializable"});
 }catch(e){if(["P2002","P2034"].includes(e.code))throw fail("A conta mudou. Entre novamente.",409);throw e;}
 await phone.revokeNotification(displaced);
 return access(db,identity,owner,p.challenge,intent,c);
}
module.exports={config,start,exchange,complete,verifyIdToken,challenge,find,trustedProfiles,googleIntent};
