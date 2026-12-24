const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const service=require("../services/InstitutionRemovalService");
const run=fn=>async(req,res,next)=>{
 res.set("Cache-Control","no-store");
 try{await fn(require("../db/prisma"),req,res);}
 catch(error){if(error.status)return res.status(error.status).json({message:error.message});next(error);}
};
const staff=requireStaffRole("ADMIN","SALES"),admin=requireStaffRole("ADMIN");
router.post("/institution-removals/:institutionId",staff,run(async(db,req,res)=>{const result=await service.requestRemoval(db,req.staff,req.params.institutionId,req.body);res.status(result.queued?202:200).json(result);}));
router.get("/institution-removals",staff,run(async(db,req,res)=>res.json(await service.listRequests(db,req.staff,req.query))));
router.post("/institution-removal-decisions/:requestId",admin,run(async(db,req,res)=>res.json(await service.reviewRemoval(db,req.staff,req.params.requestId,req.body))));
router.get("/institution-trash",admin,run(async(db,req,res)=>res.json(await service.listTrash(db,req.staff,req.query))));
router.post("/institution-trash/:institutionId/restore",admin,run(async(db,req,res)=>res.json(await service.restoreInstitution(db,req.staff,req.params.institutionId))));
module.exports=router;
