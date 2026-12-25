const router=require("express").Router();
const identity=require("../middlewares/attemptIdentity");
const {rateLimit}=require("express-rate-limit");
const provider=require("../services/AsaasClient");
const orders=require("../services/AsaasOrderService");
const {enqueueWebhook,drainWebhookQueue,reconcileOrder}=require("../services/AsaasWebhookService");
const db=()=>require("../db/prisma");
const limit=rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user.id,message:{message:"Muitas operações. Aguarde alguns minutos."}});
const handle=(fn,status=200)=>async(req,res,next)=>{res.set("Cache-Control","no-store");try{res.status(status).json(await fn(req));}catch(error){if(error.status||error.statusCode)return res.status(error.status||error.statusCode).json({message:error.message});next(error);}};
router.get("/config",identity,handle(req=>provider.config(req.user.id)));
router.get("/orders",identity,handle(req=>orders.listOrders(db(),req.user)));
router.get("/orders/:id",identity,handle(req=>orders.lookupOrder(db(),req.user,req.params.id)));
router.post("/orders",identity,limit,handle(req=>orders.createOrder(db(),req.user,req.body),201));
router.post("/orders/:id/cancel",identity,limit,handle(req=>orders.cancelOrder(db(),req.user,req.params.id)));
router.post("/orders/:id/reconcile",identity,limit,handle(req=>reconcileOrder(db(),req.user,req.params.id)));
router.post("/webhook",async(req,res,next)=>{
 if(!provider.validWebhookToken(req.get("asaas-access-token")))return res.status(401).json({message:"Autenticação inválida."});
 try{const result=await enqueueWebhook(db(),req.body);res.json(result);setImmediate(()=>drainWebhookQueue(db()).catch(e=>console.error("Fila Asaas:",e.code||e.name)));}catch(e){console.error("Falha de conciliação Asaas sandbox:",e.code||e.status||e.name);res.status(503).json({message:"Evento pendente de conciliação."});}
});
if(provider.credentials(process.env)){const timer=setInterval(()=>drainWebhookQueue(db()).catch(e=>console.error("Fila Asaas:",e.code||e.name)),15000);timer.unref();}
module.exports=router;