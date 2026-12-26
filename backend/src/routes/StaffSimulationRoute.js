const express=require("express");
const {requireStaffRole}=require("../middlewares/staffIdentity");
const service=require("../services/StaffSimulationService");
const tri=require("../services/enemTri");
const db=require("../db/prisma");

function createStaffSimulationRouter(database=db, roleMiddleware=requireStaffRole) {
  const router=express.Router();
  router.use("/simulations",roleMiddleware("ADMIN","CONTENT"));
  const handle=(fn)=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(err=>{
    if(err.statusCode)return res.status(err.statusCode).json({error:err.message,message:err.message});
    next(err);
  });
  router.get("/simulations",handle(async(req,res)=>res.json(await service.listSimulations(database,req.query,req.staff))));
  router.get("/simulations/enem/catalog",handle(async(req,res)=>res.json({years:tri.years,...(req.query.year?{proofs:tri.proofOptions(req.query.year)}:{}),...(req.query.year&&req.query.proof?{items:tri.proofItems(req.query.year,req.query.proof)}:{})})));
  router.get("/simulations/:id",handle(async(req,res)=>res.json(await service.getSimulation(database,req.params.id))));
  router.post("/simulations",handle(async(req,res)=>res.status(201).json(await service.createSimulation(database,req.body,req.staff))));
  router.patch("/simulations/:id",handle(async(req,res)=>res.json(await service.updateSimulation(database,req.params.id,req.body,req.staff))));
  router.post("/simulations/:id/submit",handle(async(req,res)=>res.json(await service.submitSimulation(database,req.params.id,req.staff))));
  router.post("/simulations/:id/approve",roleMiddleware("ADMIN"),handle(async(req,res)=>res.json(await service.approveSimulation(database,req.params.id,req.staff))));
  router.post("/simulations/:id/reject",roleMiddleware("ADMIN"),handle(async(req,res)=>res.json(await service.rejectSimulation(database,req.params.id,req.body,req.staff))));
  router.delete("/simulations/:id",roleMiddleware("ADMIN"),handle(async(req,res)=>res.json(await service.archiveSimulation(database,req.params.id,req.staff))));
  router.post("/simulations/:id/restore",roleMiddleware("ADMIN"),handle(async(req,res)=>res.json(await service.restoreSimulation(database,req.params.id,req.staff))));
  router.delete("/simulations/:id/permanent",roleMiddleware("ADMIN"),handle(async(req,res)=>res.json(await service.purgeSimulation(database,req.params.id,req.staff))));
  return router;
}
module.exports=createStaffSimulationRouter();
module.exports.createStaffSimulationRouter=createStaffSimulationRouter;
