const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const {financeReport,settleCommission}=require("../services/StaffFinanceService");
const run=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await fn(require("../db/prisma"),req));}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
router.get("/finance",requireStaffRole("ADMIN"),run((db,req)=>financeReport(db,req.staff,req.query)));
router.post("/finance/commissions/:id/settle",requireStaffRole("ADMIN"),run((db,req)=>settleCommission(db,req.staff,req.params.id,req.body?.reference)));
module.exports=router;
