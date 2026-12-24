const router=require("express").Router();
const service=require("../services/StaffSupportService");
const db=()=>require("../db/prisma");
const commercial=(req,res,next)=>{
  if(!req.staff?.active||!req.user?.id||!["ADMIN","SALES"].includes(req.staff.role))return res.status(403).json({error:"Acesso não autorizado.",message:"Acesso não autorizado."});
  return next();
};
const handle=fn=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res);}
  catch(error){if(error.status)return res.status(error.status).json({error:error.message,message:error.message});next(error);}
};
router.get("/support",commercial,handle(async(req,res)=>res.json(await service.listSupport(db(),req.query,req.staff.role))));
router.post("/support",commercial,handle(async(req,res)=>res.status(201).json({item:await service.createSupport(db(),req.user.id,req.body,req.staff.role)})));
router.patch("/support/:id",commercial,handle(async(req,res)=>res.json({item:await service.updateSupport(db(),req.user.id,req.params.id,req.body,req.staff.role)})));
module.exports=router;
