const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const {listCommissions}=require("../services/StaffCommissionService");

const report=own=>async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  try{res.json(await listCommissions(require("../db/prisma"),req.staff,req.query,own));}
  catch(error){if(error.status)return res.status(error.status).json({message:error.message});next(error);}
};

router.get("/commissions/me",requireStaffRole("AFFILIATE"),report(true));
router.get("/commissions",requireStaffRole("ADMIN"),report(false));
const wallet=require("../services/CommissionWalletService");
const run=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await fn(require("../db/prisma"),req));}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
router.get("/commissions/me/refund-alerts",requireStaffRole("AFFILIATE"),run((db,req)=>wallet.unreadRefunds(db,req.staff)));
router.get("/commissions/me/wallet",requireStaffRole("AFFILIATE"),run((db,req)=>wallet.ownWallet(db,req.staff)));
router.post("/commissions/me/wallet/acknowledge",requireStaffRole("AFFILIATE"),run((db,req)=>wallet.acknowledgeRefunds(db,req.staff,req.body?.asOf)));
router.post("/commissions/me/wallet/request",requireStaffRole("AFFILIATE"),run((db,req)=>wallet.requestPayout(db,req.staff)));
router.get("/finance/payouts",requireStaffRole("ADMIN"),run((db,req)=>wallet.adminWallets(db,req.staff,req.query)));
router.post("/finance/payouts/:sellerId/settle",requireStaffRole("ADMIN"),run((db,req)=>wallet.settlePayout(db,req.staff,req.params.sellerId,req.body)));
module.exports=router;
