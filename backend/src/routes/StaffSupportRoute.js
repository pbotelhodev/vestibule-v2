const router=require("express").Router();
const {rateLimit}=require("express-rate-limit");
const messages=require("../services/SupportMessageService");
const {supportDashboard}=require("../services/SupportDashboardService");
const service=require("../services/StaffSupportService");
const essayRetry=require("../services/StaffEssaySupportService");
const refund=require("../services/StudentSupportService");
const {hasStaffRole,operationRole}=require("../services/staffRoles");
const db=()=>require("../db/prisma");
const commercial=(req,res,next)=>{
  if(!req.staff?.active||!req.user?.id||!hasStaffRole(req.staff,"ADMIN","SALES"))return res.status(403).json({error:"Acesso não autorizado.",message:"Acesso não autorizado."});
  return next();
};
const replyLimit=rateLimit({windowMs:15*60*1000,limit:120,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user.id,message:{message:"Muitas respostas. Aguarde alguns minutos."}});
const handle=fn=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res);}
  catch(error){if(error.status)return res.status(error.status).json({error:error.message,message:error.message});next(error);}
};
router.get("/support/dashboard",commercial,handle(async(req,res)=>res.json(await supportDashboard(db(),operationRole(req.staff),req.user.id))));
router.get("/support",commercial,handle(async(req,res)=>res.json(await service.listSupport(db(),req.query,operationRole(req.staff),req.user.id))));
router.post("/support",commercial,handle(async(req,res)=>res.status(201).json({item:await service.createSupport(db(),req.user.id,req.body,operationRole(req.staff))})));
router.post("/support/:id/claim",commercial,handle(async(req,res)=>res.json({item:await service.claimSupport(db(),req.user.id,req.params.id,operationRole(req.staff))})));
router.patch("/support/:id",commercial,handle(async(req,res)=>res.json({item:await service.updateSupport(db(),req.user.id,req.params.id,req.body,operationRole(req.staff))})));
router.get("/support/:id/essay-retry",commercial,handle(async(req,res)=>res.json(await essayRetry.get(db(),req.user.id,operationRole(req.staff),req.params.id))));
router.post("/support/:id/essay-retry",commercial,handle(async(req,res)=>res.json(await essayRetry.change(db(),req.user.id,operationRole(req.staff),req.params.id,req.body))));
router.get("/support/:id/refund",commercial,handle(async(req,res)=>res.json({item:await refund.refundDetail(db(),req.staff,req.params.id)})));
router.post("/support/:id/refund/submit",commercial,handle(async(req,res)=>res.json({item:await refund.submitRefund(db(),req.staff,req.params.id,req.body)})));
router.post("/support/:id/refund/decision",commercial,handle(async(req,res)=>res.json(await refund.decideAndDispatchRefund(db(),req.staff,req.params.id,req.body))));
router.get("/support/:id/messages",commercial,handle(async(req,res)=>res.json(await messages.listStaffMessages(db(),req.user.id,operationRole(req.staff),req.params.id))));
router.post("/support/:id/messages",commercial,replyLimit,handle(async(req,res)=>res.status(201).json({item:await messages.createStaffMessage(db(),req.user.id,operationRole(req.staff),req.params.id,req.body)})));
module.exports=router;
