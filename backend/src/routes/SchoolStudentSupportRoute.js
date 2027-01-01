const router=require("express").Router();
const {rateLimit}=require("express-rate-limit");
const identity=require("../middlewares/attemptIdentity"),svc=require("../services/StudentSupportService"),messages=require("../services/SupportMessageService");
const db=()=>require("../db/prisma");
const schoolOnly=(req,res,next)=>{const s=req.user,code=req.tenantCode;if(!code||!s?.institutionCode||s.institutionCode.toLowerCase()!==String(code).toLowerCase()||s.studentType!=="INSTITUTIONAL"||s.schoolProfilePending===true)return res.status(403).json({message:"Acesso indisponível no ambiente escolar."});next();};
const limit=rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user.id,message:{message:"Muitas solicitações. Aguarde alguns minutos."}});
const replyLimit=rateLimit({windowMs:15*60*1000,limit:60,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user.id,message:{message:"Muitas respostas. Aguarde alguns minutos."}});
const run=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{await fn(req,res)}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e)}};
router.use(identity,schoolOnly);
router.get("/",run(async(req,res)=>res.json(await svc.listOwnSchoolSupport(db(),req.user.id,req.query))));
router.post("/",limit,run(async(req,res)=>res.status(201).json({item:await svc.createOwnSchoolTicket(db(),req.user.id,req.body)})));
router.get("/:id/messages",run(async(req,res)=>{await svc.assertOwnSchoolSupportTicket(db(),req.user.id,req.params.id);res.json(await messages.listOwnMessages(db(),req.user.id,req.params.id));}));
router.post("/:id/messages",replyLimit,run(async(req,res)=>{await svc.assertOwnSchoolSupportTicket(db(),req.user.id,req.params.id);res.status(201).json({item:await messages.createOwnMessage(db(),req.user.id,req.params.id,req.body)});}));
// No refunds, checkout or personal-attempt operations in the school context.
module.exports=router;
