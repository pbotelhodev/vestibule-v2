const express=require("express");
const {requireStaffRole}=require("../middlewares/staffIdentity");
const service=require("../services/StaffSimulationService");
const db=require("../db/prisma");

function createStaffSimulationRouter(database=db, roleMiddleware=requireStaffRole) {
  const router=express.Router();
  router.use("/simulations",roleMiddleware("ADMIN","CONTENT"));
  const handle=(fn)=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(err=>{
    if(err.statusCode)return res.status(err.statusCode).json({error:err.message});
    next(err);
  });
  router.get("/simulations",handle(async(req,res)=>res.json(await service.listSimulations(database,req.query))));
  router.get("/simulations/:id",handle(async(req,res)=>res.json(await service.getSimulation(database,req.params.id))));
  router.post("/simulations",handle(async(req,res)=>res.status(201).json(await service.createSimulation(database,req.body,req.user.id))));
  router.patch("/simulations/:id",handle(async(req,res)=>res.json(await service.updateSimulation(database,req.params.id,req.body,req.user.id))));
  return router;
}
module.exports=createStaffSimulationRouter();
module.exports.createStaffSimulationRouter=createStaffSimulationRouter;
