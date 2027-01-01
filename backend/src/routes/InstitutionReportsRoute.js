const router=require("express").Router();
const {rateLimit}=require("express-rate-limit");
const {requireInstitutionRole}=require("../middlewares/institutionIdentity");
const service=require("../services/InstitutionReportsService");
const files=require("../services/InstitutionReportFiles");
const roles=requireInstitutionRole("ADMIN","MANAGER","TEACHER");
const throttle=rateLimit({windowMs:5*60*1000,limit:30,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.member.id,message:{message:"Aguarde alguns minutos antes de exportar novamente."}});
const handle=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{await fn(req,res);}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
router.get("/options",roles,handle(async(req,res)=>res.json(await service.options(require("../db/prisma"),req.member,req.query))));
router.get("/preview",roles,throttle,handle(async(req,res)=>{const result=await service.report(require("../db/prisma"),req.member,req.query);return res.json({...result,rowCount:result.rows.length,rows:result.rows.slice(0,100)});}));
router.get("/export",roles,throttle,handle(async(req,res)=>{
 const format=req.query.format;if(!["pdf","xlsx","csv"].includes(format))return res.status(400).json({message:"Formato inválido."});
 const report=await service.report(require("../db/prisma"),req.member,req.query);
 const bytes=files[format](report);
 res.set("Content-Type",format==="pdf"?"application/pdf":format==="csv"?"text/csv; charset=utf-8":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
 res.set("Content-Disposition",'attachment; filename="vestibule-relatorio-'+report.period.start+'-'+report.period.end+'.'+format+'"');
 return res.send(bytes);
}));
module.exports=router;