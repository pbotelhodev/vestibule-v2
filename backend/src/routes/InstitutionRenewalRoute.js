const express=require("express");
const {rateLimit}=require("express-rate-limit");
const {requireStaffRole}=require("../middlewares/staffIdentity");
const {requireInstitutionRole}=require("../middlewares/institutionIdentity");
const service=require("../services/InstitutionRenewalService");
function createRenewalRouters({db=()=>require("../db/prisma"),clock=()=>new Date()}={}){
 const staffRouter=express.Router(),tenantRouter=express.Router();
 const staff=requireStaffRole("ADMIN","SALES"),admin=requireStaffRole("ADMIN"),tenant=requireInstitutionRole("ADMIN","MANAGER"),tenantAdmin=requireInstitutionRole("ADMIN");
 const handle=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{await fn(req,res);}catch(error){if(error.status||error.statusCode)return res.status(error.status||error.statusCode).json({message:error.message,error:error.message});next(error);}};
 const limit=rateLimit({windowMs:15*60*1000,limit:30,keyGenerator:req=>req.staff?.studentId?"staff:"+req.staff.studentId:"institution:"+req.member.id,standardHeaders:"draft-7",legacyHeaders:false});
 const send=(req,res,bytes)=>{res.set("Content-Type","application/pdf");res.set("Content-Length",String(bytes.length));res.set("X-Content-Type-Options","nosniff");res.set("Content-Disposition",'attachment; filename="'+req.params.kind.toLowerCase()+'.pdf"');res.end(bytes);};
 staffRouter.get("/renewals",staff,handle(async(req,res)=>res.json(await service.listStaff(db(),req.staff,req.query,clock()))));
 staffRouter.post("/renewals",staff,limit,handle(async(req,res)=>res.status(201).json(await service.createRenewal(db(),req.staff,req.body,clock()))));
 staffRouter.patch("/renewals/:id/proposal",staff,limit,handle(async(req,res)=>res.json(await service.setProposal(db(),req.staff,req.params.id,req.body,clock()))));
 staffRouter.post("/renewals/:id/submit",staff,limit,handle(async(req,res)=>res.json(await service.release(db(),req.staff,req.params.id,req.body,true,clock()))));
 staffRouter.post("/renewals/:id/propose",admin,limit,handle(async(req,res)=>res.json(await service.release(db(),req.staff,req.params.id,req.body,false,clock()))));
 staffRouter.post("/renewals/:id/confirm-payment",admin,limit,handle(async(req,res)=>res.json(await service.confirmPayment(db(),req.staff,req.params.id,req.body,clock()))));
 staffRouter.put("/renewals/:id/documents/:kind",staff,limit,handle(async(req,res)=>res.json(await service.uploadDocument(db(),req.staff,req.params.id,req.params.kind,req.body,{now:clock()}))));
 staffRouter.get("/renewals/:id/documents/:kind",staff,handle(async(req,res)=>send(req,res,await service.readDocument(db(),req.staff,req.params.id,req.params.kind))));
 tenantRouter.get("/renewals",tenant,handle(async(req,res)=>res.json(await service.listTenant(db(),req.member))));
 tenantRouter.post("/renewals/:id/accept",tenantAdmin,limit,handle(async(req,res)=>res.json(await service.accept(db(),req.member,req.params.id,req.body,clock()))));
 tenantRouter.put("/renewals/:id/documents/PAYMENT_PROOF",tenantAdmin,limit,handle(async(req,res)=>res.json(await service.uploadDocument(db(),req.member,req.params.id,"PAYMENT_PROOF",req.body,{tenant:true,now:clock()}))));
 tenantRouter.get("/renewals/:id/documents/:kind",tenant,handle(async(req,res)=>send(req,res,await service.readDocument(db(),req.member,req.params.id,req.params.kind,{tenant:true,now:clock()}))));
 return {staffRouter,tenantRouter};
}
module.exports={...createRenewalRouters(),createRenewalRouters};