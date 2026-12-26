const crypto=require("node:crypto");
const jwt=require("jsonwebtoken");
const bcrypt=require("bcrypt");
const {legalAcceptance}=require("./legalAcceptance");
const {blockedAccountError}=require("./AccountAccessSupportService");
const phone=require("./PhoneVerificationService");
const {googlePicture,importGoogleAvatar}=require("./GoogleAvatarService");
const {PERSONAL,emailWhere}=require("./StudentAccountScopes");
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
 const nonce=random(),state=sign({challenge:input.challenge,nonce},c,"state");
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
const active=row=>row&&row.role==="STUDENT"&&row.accountScope===PERSONAL&&!row.deletedAt&&row.status==="ACTIVE";
async function find(db,identity){
 const linked=await db.student.findUnique({where:{googleId:identity.sub}});
 if(linked){
  if(linked.email.toLowerCase()!==identity.email||linked.accountScope!==PERSONAL||linked.role!=="STUDENT")throw fail("Não foi possível acessar essa conta Google. Use o atendimento.",403);
  if(linked.deletedAt||linked.status==="DELETED")throw deletedAccountError();
  if(!active(linked))throw blockedAccountError(linked);
  return {linked};
 }
 const existing=await db.student.findFirst({where:{...emailWhere(identity.email),accountScope:PERSONAL,role:"STUDENT"}});
 if(existing){if(existing.deletedAt||existing.status==="DELETED")throw deletedAccountError();if(!active(existing))throw blockedAccountError(existing);if(existing.googleId)throw fail("Esta conta está vinculada a outro Google. Utilize a senha.",409);return {existing};}
 const school=await db.student.findFirst({where:{...emailWhere(identity.email),role:"STUDENT",accountScope:{startsWith:"SCHOOL:"}}});
 if(school)throw fail("Já existe uma conta escolar com esse e-mail. Crie primeiro sua conta individual pelo cadastro normal.",409);
 return {};
}
async function exchange(db,input,c=config(),fetcher=fetch){
 if(!c)throw fail("O login com Google não está disponível.",503);
 if(!verifierValid(input?.verifier)||typeof input?.code!=="string"||input.code.length>3000||!input.code)throw fail("Solicitação inválida.");
 const state=read(input.state,c,"state");
 if(state.challenge!==challenge(input.verifier))throw fail("A autenticação Google não corresponde ao navegador.",401);
 const response=await fetcher("https://oauth2.googleapis.com/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:input.code,client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:c.redirect,grant_type:"authorization_code",code_verifier:input.verifier}),signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw fail("O Google não confirmou a autenticação. Tente novamente.",401);
 const data=await response.json(),identity=await verifyIdToken(data.id_token,c,state.nonce,fetcher);
 const account=await find(db,identity);
 if(account.linked){await importGoogleAvatar(db,account.linked,identity,fetcher);return require("./UserService").createStudentSession(account.linked);}
 return {flow:account.existing?"link":"signup",email:identity.email,name:identity.name,proof:sign({identity,challenge:state.challenge,flow:account.existing?"link":"signup"},c,"proof")};
}
async function complete(db,input,c=config()){
 if(!c)throw fail("O login com Google não está disponível.",503);
 if(!verifierValid(input?.verifier))throw fail("Solicitação inválida.");
 const p=read(input.proof,c,"proof");
 if(p.challenge!==challenge(input.verifier))throw fail("Solicitação inválida.",401);
 const identity=p.identity;let row,displaced=null;
 try{
  row=await db.$transaction(async tx=>{
   const account=await find(tx,identity);
   if(account.linked)throw fail("A conta já foi vinculada. Entre novamente com Google.",409);
   if(p.flow==="link"&&account.existing){
    const password=input.password;
    if(typeof password!=="string"||!password||Buffer.byteLength(password)>72||!account.existing.passwordHash||!await bcrypt.compare(password,account.existing.passwordHash))throw fail("Senha inválida. Confirme a senha atual da sua conta.",401);
    const result=await tx.student.updateMany({where:{id:account.existing.id,googleId:null,email:account.existing.email,passwordHash:account.existing.passwordHash,status:"ACTIVE",accountScope:PERSONAL,role:"STUDENT",deletedAt:null},data:{googleId:identity.sub,emailVerifiedAt:account.existing.emailVerifiedAt||new Date()}});
    if(result.count!==1)throw fail("A conta mudou. Entre novamente.",409);
    return tx.student.findUnique({where:{id:account.existing.id}});
   }
   if(p.flow!=="signup"||account.existing)throw fail("A conta mudou. Entre novamente.",409);
   const legal=legalAcceptance(input),name=typeof input.name==="string"?input.name.trim().replace(/\s+/g," "):"";
   if(name.length<2||name.length>120||/[\p{Cc}\p{Cf}]/u.test(name))throw fail("Informe um nome válido.");
   const verified=(phone.smsReady()||input.phoneProof)?await phone.redeemProof(tx,phone.signupBinding(identity.email,PERSONAL),input.phoneProof):null;
   // A random unknown password avoids local auth until the student sets one via verified recovery.
   const passwordHash=await bcrypt.hash(random(),12);
   const created=await tx.student.create({data:{name,email:identity.email,emailVerifiedAt:new Date(),googleId:identity.sub,authProvider:"GOOGLE",passwordHash,accountScope:PERSONAL,...legal}});
   if(verified){displaced=await phone.claim(tx,phone.owner("STUDENT",created.id),verified);return tx.student.findUnique({where:{id:created.id}});}
   return created;
  },{isolationLevel:"Serializable"});
 }catch(e){if(["P2002","P2034"].includes(e.code))throw fail("A conta mudou. Entre novamente.",409);throw e;}
 await phone.revokeNotification(displaced);
 await importGoogleAvatar(db,row,identity);
 return require("./UserService").createStudentSession(row);
}
module.exports={config,start,exchange,complete,verifyIdToken,challenge,find};
