const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const service=require("../services/StudentRemovalService");
const run=fn=>async(req,res,next)=>{
 res.set("Cache-Control","no-store");
 try{await fn(require("../db/prisma"),req,res);}
 catch(error){if(error.status)return res.status(error.status).json({message:error.message});next(error);}
};
const staff=requireStaffRole("ADMIN","SALES"),admin=requireStaffRole("ADMIN");
router.post("/student-removals/:studentId",staff,run(async(db,req,res)=>{const result=await service.requestRemoval(db,req.staff,req.params.studentId,req.body);res.status(result.queued?202:200).json(result);}));
router.get("/student-removals",staff,run(async(db,req,res)=>res.json(await service.listRequests(db,req.staff,req.query))));
router.post("/student-removal-decisions/:requestId",admin,run(async(db,req,res)=>res.json(await service.reviewRemoval(db,req.staff,req.params.requestId,req.body))));
router.get("/student-trash",admin,run(async(db,req,res)=>res.json(await service.listTrash(db,req.staff,req.query))));
router.post("/student-trash/:studentId/restore",admin,run(async(db,req,res)=>res.json(await service.restoreStudent(db,req.staff,req.params.studentId))));
module.exports=router;
