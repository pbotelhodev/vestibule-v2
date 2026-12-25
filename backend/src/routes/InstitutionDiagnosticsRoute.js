const router=require("express").Router();
const {requireInstitutionRole}=require("../middlewares/institutionIdentity");
const {diagnostics}=require("../services/InstitutionDiagnosticsService");
router.get("/diagnostics",requireInstitutionRole("ADMIN","MANAGER","TEACHER"),async(req,res,next)=>{
 res.set("Cache-Control","no-store");
 try{res.json(await diagnostics(require("../db/prisma"),req.member,req.query));}
 catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}
});
module.exports=router;
