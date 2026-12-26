const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const {financeReport,reconcileInvoice,recoverCommission,movementDetails}=require("../services/StaffFinanceService");
const {checkRefund,requestRefund}=require("../services/StaffGatewayRefundService");
const run=fn=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.json(await fn(require("../db/prisma"),req));}catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}};
router.get("/finance",requireStaffRole("ADMIN"),run((db,req)=>financeReport(db,req.staff,req.query)));
// Individual settlement is disabled; payments are consolidated in monthly payouts.
router.post("/finance/invoices/:id/gateway-refund",requireStaffRole("ADMIN"),run((db,req)=>requestRefund(db,req.staff,req.params.id,req.body)));
router.post("/finance/invoices/:id/gateway-refund/check",requireStaffRole("ADMIN"),run((db,req)=>checkRefund(db,req.staff,req.params.id)));
router.post("/finance/invoices/:id/reconcile",requireStaffRole("ADMIN"),run((db,req)=>reconcileInvoice(db,req.staff,req.params.id,req.body)));
router.post("/finance/commissions/:id/recover",requireStaffRole("ADMIN"),run((db,req)=>recoverCommission(db,req.staff,req.params.id,req.body)));
router.get("/finance/movements/:type/:id",requireStaffRole("ADMIN"),run((db,req)=>movementDetails(db,req.staff,req.params.type,req.params.id)));
module.exports=router;
