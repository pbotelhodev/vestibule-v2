const router=require("express").Router();
const service=require("../services/StaffSupportService");
const refund=require("../services/StudentSupportService");
const {hasStaffRole,operationRole}=require("../services/staffRoles");
const db=()=>require("../db/prisma");
const commercial=(req,res,next)=>{
  if(!req.staff?.active||!req.user?.id||!hasStaffRole(req.staff,"ADMIN","SALES"))return res.status(403).json({error:"Acesso não autorizado.",message:"Acesso não autorizado."});
  return next();
};
const handle=fn=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res);}
  catch(error){if(error.status)return res.status(error.status).json({error:error.message,message:error.message});next(error);}
};
router.get("/support",commercial,handle(async(req,res)=>res.json(await service.listSupport(db(),req.query,operationRole(req.staff),req.user.id))));
router.post("/support",commercial,handle(async(req,res)=>res.status(201).json({item:await service.createSupport(db(),req.user.id,req.body,operationRole(req.staff))})));
router.post("/support/:id/claim",commercial,handle(async(req,res)=>res.json({item:await service.claimSupport(db(),req.user.id,req.params.id,operationRole(req.staff))})));
router.patch("/support/:id",commercial,handle(async(req,res)=>res.json({item:await service.updateSupport(db(),req.user.id,req.params.id,req.body,operationRole(req.staff))})));
router.get("/support/:id/refund",commercial,handle(async(req,res)=>res.json({item:await refund.refundDetail(db(),req.staff,req.params.id)})));
router.post("/support/:id/refund/submit",commercial,handle(async(req,res)=>res.json({item:await refund.submitRefund(db(),req.staff,req.params.id,req.body)})));
router.post("/support/:id/refund/decision",commercial,handle(async(req,res)=>res.json({item:await refund.decideRefund(db(),req.staff,req.params.id,req.body)})));
module.exports=router;
