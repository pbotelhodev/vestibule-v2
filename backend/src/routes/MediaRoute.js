const express=require("express");
const {rateLimit}=require("express-rate-limit");
const {defaultStore}=require("../services/LocalMediaService");
const {actorFromRequest,uploadMedia,clearMedia,readMedia,readRankingAvatar}=require("../services/MediaAccessService");
function createMediaRouter(scope,{db=require("../db/prisma"),store=defaultStore,identity}={}){
 const router=express.Router();
 const auth=identity||(scope==="student"?require("../middlewares/attemptIdentity"):scope==="staff"?require("../middlewares/staffIdentity").staffIdentity:require("../middlewares/institutionIdentity").institutionIdentity);
 router.use(auth);
 const actor=req=>actorFromRequest(scope,req);
 const run=fn=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res,actor(req));}
  catch(err){if(err.status||err.statusCode)return res.status(err.status||err.statusCode).json({message:err.message,error:err.message});next(err);}
 };
 const uploadLimit=rateLimit({windowMs:15*60*1000,limit:60,keyGenerator:req=>scope+":"+actor(req).id,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas imagens enviadas. Aguarde alguns minutos."}});
 const kinds=scope==="student"?["avatar"]:scope==="staff"?["avatar","exam"]:["avatar","logo","exam"];
 for(const kind of kinds){
  router.post("/"+kind,uploadLimit,express.json({limit:"7mb",strict:true}),run(async(req,res,identity)=>{
   if(!req.body||Array.isArray(req.body)||Object.keys(req.body).length!==1||typeof req.body.dataUrl!=="string")return res.status(400).json({message:"Selecione uma única imagem."});
   return res.status(201).json(await uploadMedia(db,identity,kind,req.body.dataUrl,store));
  }));
  if(kind!=="exam")router.delete("/"+kind,uploadLimit,run(async(req,res,identity)=>res.json(await clearMedia(db,identity,kind))));
 }
 const sendImage=(res,{meta,buffer})=>{
  res.set("Content-Type",meta.mime);
  res.set("Content-Length",String(buffer.length));
  res.set("X-Content-Type-Options","nosniff");
  res.set("Content-Disposition","inline");
  res.end(buffer);
 };
 if(scope==="student")router.get("/ranking-avatar/:id",run(async(req,res,identity)=>{
  return sendImage(res,await readRankingAvatar(db,identity,req.params.id,store));
 }));
 router.get("/:id",run(async(req,res,identity)=>{
  return sendImage(res,await readMedia(db,identity,req.params.id,req.query.simulationId,store));
 }));
 // An oversized payload is rejected after authentication, before any disk write.
 router.use((err,req,res,next)=>{if(err.type==="entity.too.large")return res.status(413).json({message:"Imagem acima do limite permitido."});next(err);});
 return router;
}
module.exports={createMediaRouter};
