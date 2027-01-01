const router=require("express").Router();
const {rateLimit}=require("express-rate-limit");
const {institutionIdentity,requireInstitutionRole}=require("../middlewares/institutionIdentity"),svc=require("../services/InstitutionSupportService");
const db=()=>require("../db/prisma");
const tenantOnly=(req,res,next)=>{if(!req.tenantCode||req.institution?.institutionCode?.toLowerCase()!==String(req.tenantCode).toLowerCase())return res.status(403).json({message:"Acesse o ambiente da sua instituição."});next();};
router.use(institutionIdentity,requireInstitutionRole("ADMIN","MANAGER","TEACHER"),tenantOnly);
const actor=req=>({scope:"institution",id:req.member.id,tenantId:req.institution.id,member:req.member});
const keyGenerator=req=>req.member.id;
const limit=rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator,message:{message:"Muitas solicitações. Aguarde alguns minutos."}});
const replyLimit=rateLimit({windowMs:15*60*1000,limit:60,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator,message:{message:"Muitas respostas. Aguarde alguns minutos."}});
const run=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{await fn(req,res);}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
router.get("/",run(async(req,res)=>res.json(await svc.listOwnSupport(db(),actor(req),req.query))));
router.post("/",limit,run(async(req,res)=>{
 try{res.status(201).json({item:await svc.createOwnTicket(db(),actor(req),req.body)});}
 catch(error){
  if(error.status)throw error;
  // Do not disclose SQL, submitted text or private attachment data.
  console.error("Falha ao registrar chamado institucional:",error.code||error.name||"Error");
  return res.status(503).json({message:"Não foi possível confirmar o protocolo agora. Tente novamente sem modificar o chamado."});
 }
}));
router.get("/:id/messages",run(async(req,res)=>res.json(await svc.listOwnMessages(db(),actor(req),req.params.id))));
router.post("/:id/messages",replyLimit,run(async(req,res)=>res.status(201).json({item:await svc.createOwnMessage(db(),actor(req),req.params.id,req.body)})));
module.exports=router;
