const router = require("express").Router();
const {rateLimit}=require("express-rate-limit");
const {updateProfile,updateSecurity}=require("../services/StaffProfileService");
const { requireStaffRole } = require("../middlewares/staffIdentity");

router.get("/me", (req, res) => res.json({staff:req.staff}));
const settingsLimit=rateLimit({windowMs:15*60*1000,limit:15,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.staff.studentId,message:{message:"Muitas tentativas. Aguarde alguns minutos."}});
const ownSettings=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json({staff:await fn(require("../db/prisma"),req)});}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
router.patch("/me/profile",requireStaffRole("ADMIN","SALES","AFFILIATE","CONTENT"),ownSettings((db,req)=>updateProfile(db,req.staff,req.body)));
router.patch("/me/security",requireStaffRole("ADMIN","SALES","AFFILIATE","CONTENT"),settingsLimit,ownSettings((db,req)=>updateSecurity(db,req.staff,req.staffSessionId,req.body)));


router.get("/audit", requireStaffRole("ADMIN"), async (req,res,next) => {
  try {
    const db = require("../db/prisma");
    const rawQuery = req.query.search ?? req.query.query;
    const query = typeof rawQuery==="string" ? rawQuery.trim().slice(0,120) : "";
    const pageSize = Math.min(100,Math.max(1, Number.parseInt(req.query.pageSize,10)||20));
    const page = Math.min(10000,Math.max(1,Number.parseInt(req.query.page,10)||1));
    const where = query ? { OR:[{action:{contains:query,mode:"insensitive"}},{targetType:{contains:query,mode:"insensitive"}},{targetId:{equals:query}}] }: {};
    const [items,total]=await Promise.all([db.staffAudit.findMany({where, orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*pageSize,take:pageSize}),db.staffAudit.count({where})]);
    const actorIds=[...new Set(items.map(item=>item.actorStudentId))];
    const actors=await db.student.findMany({where:{id:{in:actorIds}},select:{id:true,name:true}});
    const names=new Map(actors.map(actor=>[actor.id,actor.name]));
    return res.json({items:items.map(item=>({...item,actorName:names.get(item.actorStudentId)||null})),total,page,pageSize});
  } catch(error) {next(error);}
});

module.exports = router;