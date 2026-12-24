const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const service=require("../services/StaffInstitutionService");
const db=()=>require("../db/prisma");
const staffOnly=requireStaffRole("ADMIN","SALES");
const handle=fn=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res);}
  catch(error){if(error.status)return res.status(error.status).json({message:error.message,error:error.message});next(error);}
};
const base="/institutions/:id";
router.get(base+"/detail",staffOnly,handle(async(req,res)=>res.json(await service.getDetail(db(),req.staff,req.params.id))));
router.get(base+"/students",staffOnly,handle(async(req,res)=>res.json(await service.listStudents(db(),req.staff,req.params.id,req.query))));
router.get(base+"/simulations",staffOnly,handle(async(req,res)=>res.json(await service.listSimulations(db(),req.staff,req.params.id,req.query))));
router.get(base+"/catalog",staffOnly,handle(async(req,res)=>res.json(await service.listCatalog(db(),req.staff,req.params.id,req.query))));
router.get(base+"/team",staffOnly,handle(async(req,res)=>res.json(await service.listTeam(db(),req.staff,req.params.id,req.query))));
router.patch(base+"/profile",staffOnly,handle(async(req,res)=>res.json(await service.updateProfile(db(),req.staff,req.params.id,req.body))));
router.post(base+"/team",staffOnly,handle(async(req,res)=>res.status(201).json(await service.createTeamMember(db(),req.staff,req.params.id,req.body))));
router.patch(base+"/team/:memberId",staffOnly,handle(async(req,res)=>res.json(await service.updateTeamMember(db(),req.staff,req.params.id,req.params.memberId,req.body))));
router.post(base+"/simulations",staffOnly,handle(async(req,res)=>res.status(201).json(await service.assignSimulation(db(),req.staff,req.params.id,req.body))));
router.delete(base+"/simulations/:simulationId",staffOnly,handle(async(req,res)=>res.json(await service.unassignSimulation(db(),req.staff,req.params.id,req.params.simulationId))));
module.exports=router;
