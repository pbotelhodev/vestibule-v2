const router=require("express").Router();
const {rateLimit}=require("express-rate-limit");
const {createLead}=require("../services/EnterpriseLeadService");
// Public offering gate only: existing institutional contracts and staff management remain unchanged.
function validatePublicOffer(body,available=()=>require("../services/EssayService").aiReady()){
 if(Array.isArray(body?.moduleIds)&&body.moduleIds.includes("redacao_ia")&&!available())throw Object.assign(new Error("A proposta atual oferece redação com avaliação da equipe pedagógica. Selecione essa modalidade para continuar."),{status:400});
}

const leadLimit=rateLimit({
  windowMs:15*60*1000,limit:8,standardHeaders:"draft-7",legacyHeaders:false,
  message:{error:"Muitas solicitações. Tente novamente mais tarde.",message:"Muitas solicitações. Tente novamente mais tarde."},
});

const cepLimit=rateLimit({windowMs:60*1000,limit:12,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas consultas de CEP."}});
router.get("/cep/:cep",cepLimit,async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json({address:await require("../services/CepLookupService").lookupCep(req.params.cep)});}catch(error){if(error.status)return res.status(error.status).json({message:error.message});next(error);}});

router.post("/lead",leadLimit,async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try {
    validatePublicOffer(req.body);
    res.status(201).json(await createLead(require("../db/prisma"),req.body));
  } catch(error) {
    if(error.status===400) return res.status(400).json({error:error.message,message:error.message});
    next(error);
  }
});

module.exports=router;
module.exports.validatePublicOffer=validatePublicOffer;