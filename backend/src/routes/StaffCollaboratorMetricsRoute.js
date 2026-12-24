const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const {getCollaboratorMetrics}=require("../services/StaffCollaboratorMetricsService");
router.get("/collaborators/:studentId/metrics",requireStaffRole("ADMIN"),async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{res.json(await getCollaboratorMetrics(require("../db/prisma"),req.staff,req.params.studentId,req.query.area));}
  catch(error){if(error.status)return res.status(error.status).json({message:error.message,error:error.message});next(error);}
});
module.exports=router;
