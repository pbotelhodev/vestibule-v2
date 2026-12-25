const express=require("express");
const {requireStaffRole}=require("../middlewares/staffIdentity");
const service=require("../services/StaffInstitutionApprovalService");
const db=()=>require("../db/prisma");
const router=express.Router();
const staffOnly=requireStaffRole("ADMIN","SALES");
const adminOnly=requireStaffRole("ADMIN");
const handle=fn=>async(req,res,next)=>{
 res.set("Cache-Control","no-store");
 try{await fn(req,res);}
 catch(error){if(error.status)return res.status(error.status).json({message:error.message,error:error.message});next(error);}
};
router.get("/institution-approvals",staffOnly,handle(async(req,res)=>res.json(await service.listInstitutionChanges(db(),req.staff,req.query))));
router.get("/institution-approvals/approved-addenda",adminOnly,handle(async(req,res)=>res.json(await service.listApprovedAddenda(db(),req.staff,req.query))));
router.get("/institution-approvals/:id",staffOnly,handle(async(req,res)=>res.json(await service.getInstitutionChange(db(),req.staff,req.params.id))));
router.post("/institution-approvals/:id/approve",adminOnly,handle(async(req,res)=>res.json(await service.approveInstitutionChange(db(),req.staff,req.params.id,req.body))));
router.post("/institution-approvals/:id/reject",adminOnly,handle(async(req,res)=>res.json(await service.rejectInstitutionChange(db(),req.staff,req.params.id,req.body))));
module.exports=router;
