const router=require("express").Router();
const {requireInstitutionRole}=require("../middlewares/institutionIdentity");
const service=require("../services/InstitutionBrandingService");
const run=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await fn(require("../db/prisma"),req));}catch(e){if(e.status||e.statusCode)return res.status(e.status||e.statusCode).json({message:e.message});next(e);}};
router.get("/branding",requireInstitutionRole("ADMIN","MANAGER","TEACHER"),run((db,r)=>service.getBranding(db,r.institution.id)));
router.patch("/branding",requireInstitutionRole("ADMIN","MANAGER"),run((db,r)=>service.updateBranding(db,r.institution,r.member,r.body)));
module.exports=router;
