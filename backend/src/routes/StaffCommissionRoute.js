const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const {listCommissions}=require("../services/StaffCommissionService");

const report=own=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{res.json(await listCommissions(require("../db/prisma"),req.staff,req.query,own));}
  catch(error){if(error.status)return res.status(error.status).json({message:error.message});next(error);}
};

router.get("/commissions/me",requireStaffRole("SALES","AFFILIATE"),report(true));
router.get("/commissions",requireStaffRole("ADMIN"),report(false));
// No write route exists; only a future authenticated payment integration can record payments.
module.exports=router;
