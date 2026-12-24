const router = require("express").Router();
const { rateLimit } = require("express-rate-limit");
const { staffLogin } = require("../services/StaffAuthService");
const { staffIdentity } = require("../middlewares/staffIdentity");
const db = () => require("../db/prisma");
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false,
  message: { message: "Muitas tentativas. Aguarde alguns minutos." }
});
router.use((req,res,next)=>{res.set("Cache-Control","no-store");next();});
router.post("/login", authLimit, async (req,res,next) => {
  try { res.json(await staffLogin(db(), req.body)); }
  catch (error) { if (error.status) return res.status(error.status).json({message:error.message}); next(error); }
});
router.get("/me", staffIdentity, (req,res) => res.json({staff:req.staff}));
router.post("/logout", staffIdentity, async (req,res,next)=>{
  try { await db().staffSession.deleteMany({where:{id:req.staffSessionId}});res.sendStatus(204); }
  catch (error) { next(error); }
});
module.exports = router;