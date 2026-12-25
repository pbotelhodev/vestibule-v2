const express=require("express");
const {rateLimit}=require("express-rate-limit");
const service=require("../services/ProfileAddressService");
function createProfileAddressRouter(scope,database=null){
 const router=express.Router(),db=()=>database??require("../db/prisma"),actor=req=>scope==="student"?req.user:scope==="staff"?req.staff:req.member;
 const handle=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await fn(req));}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
 const limit=rateLimit({windowMs:10*60*1000,limit:30,keyGenerator:req=>actor(req)?.id||actor(req)?.studentId||"profile",standardHeaders:"draft-7",legacyHeaders:false});
 router.get("/",handle(req=>service.getOwn(db(),scope,actor(req))));
 const cepLimit=rateLimit({windowMs:60*1000,limit:12,keyGenerator:req=>actor(req)?.id||actor(req)?.studentId||"profile",standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas consultas de CEP. Aguarde um instante ou preencha manualmente."}});
 router.get("/cep/:cep",cepLimit,handle(async req=>({address:await require("../services/CepLookupService").lookupCep(req.params.cep)})));
 router.patch("/",limit,handle(req=>service.saveOwn(db(),scope,actor(req),req.body)));
 return router;
}
module.exports={createProfileAddressRouter};
