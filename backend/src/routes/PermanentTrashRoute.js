const router=require("express").Router();
const {requireStaffRole}=require("../middlewares/staffIdentity");
const {purge}=require("../services/PermanentTrashService");
router.post("/trash/:kind/:id/purge",requireStaffRole("ADMIN"),async(req,res,next)=>{
 res.set("Cache-Control","no-store");
 try{res.json(await purge(require("../db/prisma"),req.staff,req.params.kind,req.params.id,req.body));}
 catch(e){if(e.status)return res.status(e.status).json({message:e.message});next(e);}
});
module.exports=router;
