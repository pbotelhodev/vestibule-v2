const router=require("express").Router();
const {rateLimit}=require("express-rate-limit");
const identity=require("../middlewares/attemptIdentity");
const {checkoutQuote}=require("../services/CheckoutQuoteService");
const quoteLimit=rateLimit({windowMs:15*60*1000,limit:60,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitas tentativas. Aguarde alguns minutos."}});
router.post("/quote",quoteLimit,identity,async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  if(req.user?.accountScope!=="PERSONAL"||req.user?.role!=="STUDENT")return res.status(403).json({message:"Use sua conta individual para contratar esta assinatura."});
  try {res.json(await checkoutQuote(require("../db/prisma"),req.body,req.user));}
  catch(error){if(error.statusCode===400||error.statusCode===401)return res.status(error.statusCode).json({message:error.message});next(error);}
});
module.exports=router;
