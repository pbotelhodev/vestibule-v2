const router=require("express").Router();
const {rateLimit}=require("express-rate-limit");
const {createLead}=require("../services/EnterpriseLeadService");

const leadLimit=rateLimit({
  windowMs:15*60*1000,limit:8,standardHeaders:"draft-7",legacyHeaders:false,
  message:{error:"Muitas solicitações. Tente novamente mais tarde.",message:"Muitas solicitações. Tente novamente mais tarde."},
});

const cepLimit=rateLimit({windowMs:60*1000,limit:12,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas consultas de CEP."}});
router.get("/cep/:cep",cepLimit,async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json({address:await require("../services/CepLookupService").lookupCep(req.params.cep)});}catch(error){if(error.status)return res.status(error.status).json({message:error.message});next(error);}});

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