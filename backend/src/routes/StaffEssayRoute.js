const express=require("express");
const {requireStaffRole}=require("../middlewares/staffIdentity");
const service=require("../services/StaffEssayService");
function createStaffEssayRouter(database,roleMiddleware=requireStaffRole){
 const router=express.Router();
 router.use("/essays",roleMiddleware("ADMIN"));
 const handle=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await fn(req));}catch(err){if(err.statusCode||err.status)return res.status(err.statusCode||err.status).json({message:err.message});if(["P2002","P2034"].includes(err.code))return res.status(409).json({message:"A redação mudou. Atualize e tente novamente."});next(err);}};
 router.get("/essays",handle(req=>service.list(database,req.staff,req.query)));
 router.get("/essays/:id",handle(req=>service.read(database,req.staff,req.params.id)));
 router.post("/essays/:id/retry",handle(req=>service.permitRetry(database,req.staff,req.params.id,req.body)));
 router.post("/essays/:id/archive",handle(req=>service.archive(database,req.staff,req.params.id,req.body)));
 router.post("/essays/:id/restore",handle(req=>service.restore(database,req.staff,req.params.id,req.body)));
 return router;
}
module.exports=createStaffEssayRouter(require("../db/prisma"));
module.exports.createStaffEssayRouter=createStaffEssayRouter;
