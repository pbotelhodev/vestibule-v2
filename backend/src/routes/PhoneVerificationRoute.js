const express=require("express");
const {rateLimit}=require("express-rate-limit");
const identity=require("../middlewares/attemptIdentity");
const {staffIdentity}=require("../middlewares/staffIdentity");
const {institutionIdentity}=require("../middlewares/institutionIdentity");
const svc=require("../services/PhoneVerificationService");
const db=()=>require("../db/prisma");
const handle=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await fn(req));}catch(e){if(e.status||e.statusCode)return res.status(e.status||e.statusCode).json({message:e.message});next(e);}};
const publicLimit=rateLimit({windowMs:15*60000,limit:30,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas tentativas. Aguarde alguns minutos."}});
const signup=express.Router();
signup.get("/status",handle(()=>({available:svc.smsReady()})));
signup.post("/start",publicLimit,handle(async req=>svc.start(db(),await svc.signupContext(db(),req.body,req.tenantCode),req.body?.phone)));
signup.post("/verify",publicLimit,handle(async req=>svc.verifyCode(db(),await svc.signupContext(db(),req.body,req.tenantCode),req.body)));
function profile(kind,middleware,actor){
 const router=express.Router();router.use(middleware);
 const binding=req=>actor(req);
 const limit=rateLimit({windowMs:15*60000,limit:30,keyGenerator:req=>binding(req).id,standardHeaders:"draft-7",legacyHeaders:false});
 router.get("/",handle(req=>svc.status(db(),binding(req))));
 router.post("/start",limit,handle(req=>svc.start(db(),binding(req),req.body?.phone)));
 router.post("/verify",limit,handle(req=>svc.verifyCode(db(),binding(req),req.body)));
 router.post("/confirm",limit,handle(req=>svc.confirmOwner(db(),binding(req),req.body?.proof)));
 return router;
}
module.exports={signup,student:profile("STUDENT",identity,req=>svc.owner("STUDENT",req.user.id)),staff:profile("STAFF",staffIdentity,req=>svc.owner("STAFF",req.staff.studentId)),institution:profile("INSTITUTION_MEMBER",institutionIdentity,req=>svc.owner("INSTITUTION_MEMBER",req.member.id,req.institution.id))};
