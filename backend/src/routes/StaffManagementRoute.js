const router=require("express").Router();
const service=require("../services/StaffManagementService");
const {hasStaffRole,operationRole}=require("../services/staffRoles");
const db=()=>require("../db/prisma");
const guard=(...roles)=>(req,res,next)=>{
  if(!req.staff?.active || !req.user?.id || !hasStaffRole(req.staff,...roles))return res.status(403).json({error:"Acesso não autorizado."});
  return next();
};
const admin=guard("ADMIN");
const commercial=guard("ADMIN","SALES");
const handle=fn=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res);}
  catch(error){if(error.status)return res.status(error.status).json({error:error.message,message:error.message});next(error);}
};
const institutionChange=(action,details,direct)=>handle(async(req,res)=>{
  if(hasStaffRole(req.staff,"ADMIN"))return direct(req,res);
  const {queueInstitutionChange}=require("../services/StaffInstitutionApprovalService");
  return res.status(202).json(await queueInstitutionChange(db(),req.staff,action,details(req)));
});
router.get("/overview",guard("ADMIN","SALES","AFFILIATE","CONTENT"),handle(async(req,res)=>res.json(await service.overview(db(),req.staff))));
router.get("/users",commercial,handle(async(req,res)=>res.json(await service.users(db(),req.query))));
router.post("/users",commercial,handle(async(req,res)=>res.status(201).json({item:await service.createUser(db(),req.user.id,req.body,operationRole(req.staff))})));
router.patch("/users/:id",commercial,handle(async(req,res)=>res.json({item:await service.updateUser(db(),req.user.id,req.params.id,req.body,operationRole(req.staff))})));
const staffResetLimit=require("express-rate-limit").rateLimit({windowMs:15*60*1000,limit:15,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.staff.studentId,message:{message:"Muitas solicitações. Aguarde alguns minutos."}});
router.post("/users/:id/password-reset",commercial,staffResetLimit,handle(async(req,res)=>res.status(202).json(await require("../services/StudentEmailTokenService").requestStaffReset(db(),req.staff,req.params.id))));
router.get("/institutions",commercial,handle(async(req,res)=>res.json(await service.institutions(db(),req.query))));
router.post("/institutions",commercial,institutionChange("CREATE_INSTITUTION",req=>({institutionId:null,resourceId:null,payload:req.body}),async(req,res)=>res.status(201).json({item:await service.createInstitution(db(),req.user.id,req.body,{trialAdmin:req.staff})})));
router.patch("/institutions/:id",commercial,institutionChange("UPDATE_INSTITUTION",req=>({institutionId:req.params.id,resourceId:null,payload:req.body}),async(req,res)=>res.json({item:await service.updateInstitution(db(),req.user.id,req.params.id,req.body)})));
router.patch("/leads/:id",commercial,institutionChange("UPDATE_LEAD",req=>({institutionId:null,resourceId:req.params.id,payload:req.body}),async(req,res)=>res.json({item:await service.updateLead(db(),req.user.id,req.params.id,req.body)})));
router.post("/leads/:id/convert",commercial,institutionChange("CONVERT_LEAD",req=>({institutionId:null,resourceId:req.params.id,payload:req.body}),async(req,res)=>res.status(201).json({item:await service.convertLead(db(),req.user.id,req.params.id,req.body,{trialAdmin:req.staff})})));
router.post("/leads/:id/archive",commercial,institutionChange("ARCHIVE_LEAD",req=>({institutionId:null,resourceId:req.params.id,payload:{}}),async(req,res)=>res.json({item:await service.archiveLead(db(),req.user.id,req.params.id)})));
router.get("/attempts",admin,handle(async(req,res)=>res.json(await service.attempts(db(),req.query))));
router.get("/collaborators",admin,handle(async(req,res)=>res.json(await service.collaborators(db(),req.query))));
router.post("/collaborators",admin,handle(async(req,res)=>res.status(201).json({item:await service.grantCollaborator(db(),req.user.id,req.body)})));
router.patch("/collaborators/:studentId",admin,handle(async(req,res)=>res.json({item:await service.updateCollaborator(db(),req.user.id,req.params.studentId,req.body)})));
router.delete("/collaborators/:studentId",admin,handle(async(req,res)=>res.json({item:await service.removeCollaborator(db(),req.user.id,req.params.studentId)})));
router.get("/sales",guard("AFFILIATE"),handle(async(req,res)=>res.json(service.sales(req.staff))));
module.exports=router;
