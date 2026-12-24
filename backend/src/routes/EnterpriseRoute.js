const router=require("express").Router();
const {rateLimit}=require("express-rate-limit");
const {createLead}=require("../services/EnterpriseLeadService");

const leadLimit=rateLimit({
  windowMs:15*60*1000,limit:8,standardHeaders:"draft-7",legacyHeaders:false,
  message:{error:"Muitas solicitações. Tente novamente mais tarde.",message:"Muitas solicitações. Tente novamente mais tarde."},
});

router.post("/lead",leadLimit,async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try {
    res.status(201).json(await createLead(require("../db/prisma"),req.body));
  } catch(error) {
    if(error.status===400) return res.status(400).json({error:error.message,message:error.message});
    next(error);
  }
});

module.exports=router;