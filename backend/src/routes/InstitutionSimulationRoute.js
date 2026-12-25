const express=require("express");
const {rateLimit}=require("express-rate-limit");
const {requireInstitutionRole}=require("../middlewares/institutionIdentity");
const service=require("../services/InstitutionSimulationService");
const classes=require("../services/InstitutionClassService");
const corrections=require("../services/InstitutionAnswerKeyCorrectionService");
const defaultDb=()=>require("../db/prisma");

function createInstitutionSimulationRouter(database=null,roleMiddleware=requireInstitutionRole){
 const router=express.Router();
 const db=()=>database??defaultDb();
 const roles=roleMiddleware("ADMIN","MANAGER","TEACHER"),manager=roleMiddleware("ADMIN","MANAGER");
 const limit=rateLimit({windowMs:10*60*1000,limit:80,keyGenerator:req=>req.member?.id||"institution",standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas alterações. Aguarde alguns minutos."}});
 const actor=req=>({member:req.member,institution:req.institution,contract:req.institutionContract,permissions:req.institutionPermissions});
 const handle=(fn,status=200)=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{res.status(status).json(await fn(req));}
  catch(error){if(error.status||error.statusCode)return res.status(error.status||error.statusCode).json({message:error.message,error:error.message});next(error);}
 };
 router.get("/answer-key-corrections",roles,handle(req=>corrections.list(db(),actor(req),req.query)));
 router.get("/answer-key-corrections/:id/results",manager,handle(req=>corrections.listResults(db(),actor(req),req.params.id,req.query)));
 router.post("/answer-key-corrections/:id/decision",manager,limit,handle(req=>corrections.decide(db(),actor(req),req.params.id,req.body)));
 router.post("/simulations/:id/answer-key-corrections",roles,limit,handle(req=>corrections.request(db(),actor(req),req.params.id,req.body),201));
 router.get("/classes",roles,handle(req=>classes.listClasses(db(),actor(req))));
 router.post("/classes",manager,limit,handle(req=>classes.createClass(db(),actor(req),req.body),201));
 router.get("/students/:id/classes",manager,handle(req=>classes.studentClasses(db(),actor(req),req.params.id)));
 router.put("/students/:id/classes",manager,limit,handle(req=>classes.setStudentClasses(db(),actor(req),req.params.id,req.body)));
 router.get("/question-bank",roles,handle(req=>service.listQuestionBank(db(),actor(req),req.query)));
 router.get("/simulations",roles,handle(req=>service.listSimulations(db(),actor(req),req.query)));
 router.post("/simulations",roles,limit,handle(req=>service.createSimulation(db(),actor(req),req.body),201));
 router.get("/simulations/:id",roles,handle(req=>service.getSimulation(db(),actor(req),req.params.id)));
 router.patch("/simulations/:id",roles,limit,handle(req=>service.updateSimulation(db(),actor(req),req.params.id,req.body)));
 router.post("/simulations/:id/submit",roles,limit,handle(req=>service.submitSimulation(db(),actor(req),req.params.id)));
 router.post("/simulations/:id/approve",manager,limit,handle(req=>service.approveSimulation(db(),actor(req),req.params.id)));
 router.post("/simulations/:id/reject",manager,limit,handle(req=>service.rejectSimulation(db(),actor(req),req.params.id,req.body)));
 router.post("/simulations/:id/archive",manager,limit,handle(req=>service.archiveSimulation(db(),actor(req),req.params.id)));
 router.delete("/simulations/:id",manager,limit,handle(req=>service.archiveSimulation(db(),actor(req),req.params.id)));
 router.post("/simulations/:id/restore",manager,limit,handle(req=>service.restoreSimulation(db(),actor(req),req.params.id)));
 router.get("/simulations/:id/results",roles,handle(req=>service.listResults(db(),actor(req),req.params.id,req.query)));
 return router;
}
module.exports=createInstitutionSimulationRouter();
module.exports.createInstitutionSimulationRouter=createInstitutionSimulationRouter;
