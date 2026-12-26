const express=require("express");
const {rateLimit}=require("express-rate-limit");
const service=require("../services/AdvertisingService");
const {requireStaffRole}=require("../middlewares/staffIdentity");

const db=()=>require("../db/prisma");
const publicRoute=express.Router(),student=express.Router(),staff=express.Router();
const limiter=(limit,windowMs=15*60*1000)=>rateLimit({windowMs,limit,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas solicitações. Aguarde alguns minutos."}});
const run=fn=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res);}catch(error){if(error.status)return res.status(error.status).json({message:error.message});next(error);}
};
publicRoute.use((req,res,next)=>req.tenantCode?res.status(403).json({message:"Utilize o domínio principal da Vestibule."}):next());
publicRoute.post("/",limiter(6),express.json({limit:"17mb",strict:true}),run(async(req,res)=>res.status(201).json(await service.submit(db(),req.body))));
publicRoute.post("/consulta",limiter(40),express.json({limit:"8kb",strict:true}),run(async(req,res)=>res.json({item:await service.lookup(db(),req.body)})));

function sendCreative(req,res,{mime,buffer}){
  res.set({"Content-Type":mime,"Content-Disposition":"inline","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"cross-origin","Cache-Control":"no-store","Accept-Ranges":"bytes"});
  const range=req.get("range");
  if(range){
    const m=/^bytes=(\d*)-(\d*)$/.exec(range);
    const size=buffer.length;
    let start=0,end=size-1;
    if(m&&(m[1]||m[2])){
      if(m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
      else start=Math.max(0,size-Number(m[2]));
    }else start=size;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start<0||end<start){
      res.set("Content-Range","bytes */"+size);return res.sendStatus(416);
    }
    res.set("Content-Range", "bytes "+start+"-"+end+"/"+size);
    res.status(206);
    buffer=buffer.subarray(start,end+1);
  }
  res.set("Content-Length",String(buffer.length));
  return res.end(req.method==="HEAD"?undefined:buffer);
}
// The media is intentionally visible only after approval and within its period.
publicRoute.get("/media/:id",limiter(240,60*1000),run(async(req,res)=>sendCreative(req,res,await service.creative(db(),req.params.id))));
student.get("/current",require("../middlewares/attemptIdentity"),limiter(120,60*1000),run(async(req,res)=>res.json({ad:await service.pick(db(),req.user)})));
staff.get("/advertising",requireStaffRole("ADMIN"),run(async(req,res)=>res.json(await service.list(db(),req.staff,req.query))));
staff.patch("/advertising/:id",requireStaffRole("ADMIN"),run(async(req,res)=>res.json({item:await service.review(db(),req.staff,req.params.id,req.body)})));
staff.get("/advertising/:id/media",requireStaffRole("ADMIN"),run(async(req,res)=>sendCreative(req,res,await service.creative(db(),req.params.id,{staff:req.staff}))));
module.exports={publicRoute,student,staff,sendCreative};
