const router=require("express").Router(),identity=require("../middlewares/attemptIdentity");
const {rateLimit}=require("express-rate-limit"),service=require("../services/StudentBillingDocumentService");
const limit=rateLimit({windowMs:10*60*1000,limit:12,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user.id});
const run=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await fn(require("../db/prisma"),req));}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
router.get("/",identity,run((db,req)=>service.getOwn(db,req.user)));
router.put("/",identity,limit,run((db,req)=>service.saveOwn(db,req.user,req.body)));
router.delete("/",identity,limit,run((db,req)=>service.removeOwn(db,req.user)));
module.exports=router;