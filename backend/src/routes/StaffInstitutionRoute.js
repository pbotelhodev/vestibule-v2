const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const {hasStaffRole}=require("../services/staffRoles");
const service=require("../services/StaffInstitutionService");
const membership=require("../services/InstitutionMembershipService");
const db=()=>require("../db/prisma");
const staffOnly=requireStaffRole("ADMIN","SALES");
const handle=fn=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res);}
  catch(error){if(error.status)return res.status(error.status).json({message:error.message,error:error.message});next(error);}
};
const institutionChange=(action,details,direct)=>handle(async(req,res)=>{
  if(hasStaffRole(req.staff,"ADMIN"))return direct(req,res);
  const {queueInstitutionChange}=require("../services/StaffInstitutionApprovalService");
  return res.status(202).json(await queueInstitutionChange(db(),req.staff,action,{institutionId:req.params.id,...details(req)}));
});
router.post("/students/:studentId/unlink-institution",requireStaffRole("ADMIN"),handle(async(req,res)=>res.json(await membership.unlinkStudent(db(),req.staff,req.params.studentId,req.body))));
const base="/institutions/:id";
router.patch(base+"/trial",requireStaffRole("ADMIN"),handle(async(req,res)=>res.json(await require("../services/InstitutionTrialService").grantTrial(db(),req.staff,req.params.id,req.body))));
router.get(base+"/detail",staffOnly,handle(async(req,res)=>res.json(await service.getDetail(db(),req.staff,req.params.id))));
router.get(base+"/membership-requests",staffOnly,handle(async(req,res)=>res.json(await membership.listMembershipRequests(db(),req.staff,req.params.id,req.query))));
router.post(base+"/membership-requests/:requestId",requireStaffRole("ADMIN"),handle(async(req,res)=>res.json(await membership.reviewMembershipRequest(db(),req.staff,req.params.id,req.params.requestId,req.body))));
router.get(base+"/students",staffOnly,handle(async(req,res)=>res.json(await service.listStudents(db(),req.staff,req.params.id,req.query))));
const schoolResetLimit=require("express-rate-limit").rateLimit({windowMs:15*60*1000,limit:15,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.staff.studentId,message:{message:"Muitas solicitações. Aguarde alguns minutos."}});
router.post(base+"/students/:studentId/password-reset",staffOnly,schoolResetLimit,handle(async(req,res)=>{
  const client=db();
  const institution=await client.student.findFirst({where:{id:req.params.id,role:"INSTITUTION",status:"ACTIVE",deletedAt:null},select:{id:true,institutionCode:true}});
  if(!institution?.institutionCode) return res.status(404).json({message:"Instituição indisponível."});
  res.status(202).json(await require("../services/StudentEmailTokenService").requestStaffReset(client,req.staff,req.params.studentId,institution.institutionCode));
}));
router.patch(base+"/students/:studentId/status",requireStaffRole("ADMIN"),handle(async(req,res)=>res.json(await service.setStudentStatus(db(),req.staff,req.params.id,req.params.studentId,req.body))));
router.get(base+"/simulations",staffOnly,handle(async(req,res)=>res.json(await service.listSimulations(db(),req.staff,req.params.id,req.query))));
router.get(base+"/catalog",staffOnly,handle(async(req,res)=>res.json(await service.listCatalog(db(),req.staff,req.params.id,req.query))));
router.get(base+"/team",staffOnly,handle(async(req,res)=>res.json(await service.listTeam(db(),req.staff,req.params.id,req.query))));
router.patch(base+"/profile",staffOnly,institutionChange("UPDATE_PROFILE",req=>({resourceId:null,payload:req.body}),async(req,res)=>res.json(await service.updateProfile(db(),req.staff,req.params.id,req.body))));
router.post(base+"/team",staffOnly,institutionChange("CREATE_TEAM",req=>({resourceId:null,payload:req.body}),async(req,res)=>res.status(201).json(await service.createTeamMember(db(),req.staff,req.params.id,req.body))));
router.patch(base+"/team/:memberId",staffOnly,institutionChange("UPDATE_TEAM",req=>({resourceId:req.params.memberId,payload:req.body}),async(req,res)=>res.json(await service.updateTeamMember(db(),req.staff,req.params.id,req.params.memberId,req.body))));
router.post(base+"/simulations",staffOnly,institutionChange("ASSIGN_SIMULATION",req=>({resourceId:null,payload:req.body}),async(req,res)=>res.status(201).json(await service.assignSimulation(db(),req.staff,req.params.id,req.body))));
router.delete(base+"/simulations/:simulationId",staffOnly,institutionChange("UNASSIGN_SIMULATION",req=>({resourceId:req.params.simulationId,payload:{}}),async(req,res)=>res.json(await service.unassignSimulation(db(),req.staff,req.params.id,req.params.simulationId))));
module.exports=router;
