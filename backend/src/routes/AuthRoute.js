const router = require("express").Router();
const { rateLimit } = require("express-rate-limit");
const auth = require("../controllers/AuthController");
const identity = require("../middlewares/attemptIdentity");
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false,
  message: { message: "Muitas tentativas. Tente novamente em alguns minutos." },
});
router.post("/register", authLimit, auth.register);
router.post("/login", authLimit, auth.login);
router.post("/select-account",authLimit,auth.selectAccount);
router.post("/institution-password-reset/confirm",authLimit,async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await require("../services/InstitutionPasswordResetService").confirm(require("../db/prisma"),req.tenantCode,req.body));}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}});
router.post("/account-support", authLimit, auth.openAccessTicket);
router.get("/me", identity, auth.me);
router.get("/institution-accounts",identity,auth.institutionAccounts);
router.post("/institution-accounts",authLimit,identity,auth.requestInstitutionAccount);
router.patch("/school-profile",authLimit,identity,auth.completeSchoolProfile);
router.patch("/me", identity, auth.update);
router.post("/institution", authLimit, identity, auth.joinInstitution);
router.delete("/institution/:id",authLimit,identity,auth.cancelInstitution);
router.post("/change-password", authLimit, identity, auth.changePassword);
router.post("/logout", identity, auth.logout);
module.exports = router;
