const router=require("express").Router(),identity=require("../middlewares/attemptIdentity");
const service=require("../services/InstitutionUnlinkRequestService");
const {rateLimit}=require("express-rate-limit"),db=()=>require("../db/prisma");
const limit=rateLimit({windowMs:10*60*1000,limit:15,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user?.id||"student",message:{message:"Muitas solicitações. Aguarde alguns minutos."}});
router.use(identity);
const handle=(fn,status=200)=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.status(status).json(await fn(req));}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
router.get("/",handle(req=>service.studentState(db(),req.user,req.tenantCode)));
router.post("/",limit,handle(req=>service.requestUnlink(db(),req.user,req.tenantCode,req.body),201));
module.exports=router;
