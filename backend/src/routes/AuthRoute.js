const router = require("express").Router();
const { rateLimit } = require("express-rate-limit");
const auth = require("../controllers/AuthController");
const identity = require("../middlewares/attemptIdentity");
const emailTokens=require("../services/StudentEmailTokenService");
const mailLimit=rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas solicitações. Aguarde alguns minutos."}});
const emailHandle=(fn,status=200)=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{return res.status(status).json(await fn(require("../db/prisma"),req));}catch(e){if(e.status||e.statusCode)return res.status(e.status||e.statusCode).json({message:e.message});next(e);}};
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false,
  message: { message: "Muitas tentativas. Tente novamente em alguns minutos." },
});
const google=require("../services/GoogleAuthService");
const googleOnly=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{if(req.tenantCode)return res.status(403).json({message:"Use o portal individual Vestibule."});return res.json(await fn(require("../db/prisma"),req));}catch(e){if(e.status||e.statusCode)return res.status(e.status||e.statusCode).json({message:e.message,...(e.accountAccess?{accountAccess:e.accountAccess}:{})});next(e);}};
router.get("/google/status",googleOnly(async()=>({available:Boolean(google.config())})));
router.post("/google/start",authLimit,googleOnly((db,req)=>google.start(req.body)));
router.post("/google/exchange",authLimit,googleOnly((db,req)=>google.exchange(db,req.body)));
router.post("/google/complete",authLimit,googleOnly((db,req)=>google.complete(db,req.body)));
router.post("/register", authLimit, auth.register);
router.post("/login", authLimit, auth.login);
router.post("/select-account",authLimit,auth.selectAccount);
router.post("/institution-password-reset/confirm",authLimit,async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await require("../services/InstitutionPasswordResetService").confirm(require("../db/prisma"),req.tenantCode,req.body));}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}});
router.post("/password-reset/request",mailLimit,emailHandle((db,r)=>emailTokens.requestReset(db,r.tenantCode,r.body),202));
router.post("/password-reset/confirm",authLimit,emailHandle((db,r)=>emailTokens.confirmReset(db,r.tenantCode,r.body)));
router.post("/email-verification/request",identity,mailLimit,emailHandle((db,r)=>emailTokens.requestVerification(db,r.user,r.tenantCode)));
router.post("/email-verification/confirm",authLimit,emailHandle((db,r)=>emailTokens.confirmVerification(db,r.tenantCode,r.body)));
router.post("/account-support", authLimit, auth.openAccessTicket);
router.get("/me", identity, auth.me);
router.get("/institution-accounts",identity,auth.institutionAccounts);
router.post("/institution-accounts",authLimit,identity,auth.requestInstitutionAccount);
router.post("/institution-accounts/access",authLimit,identity,auth.institutionSessionGrant);
router.patch("/school-profile",authLimit,identity,auth.completeSchoolProfile);
router.patch("/me", identity, auth.update);
router.post("/institution", authLimit, identity, auth.joinInstitution);
router.delete("/institution/:id",authLimit,identity,auth.cancelInstitution);
router.post("/change-password", authLimit, identity, auth.changePassword);
router.post("/logout", identity, auth.logout);
module.exports = router;
