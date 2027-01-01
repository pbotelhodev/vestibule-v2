import ActionSpinner from "../../../components/ui/ActionSpinner";
import {useEffect,useState} from "react";
import api from "../../../services/api";

export default function SubscriptionRenewal(){
 const [orders,setOrders]=useState([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 useEffect(()=>{let mounted=true;api.get("/checkout/asaas/config").then(async({data})=>{if(!data?.enabled||!mounted)return;const result=await api.get("/checkout/asaas/orders");if(mounted)setOrders(Array.isArray(result.data?.items)?result.data.items:[]);}).catch(()=>{});return()=>{mounted=false;};},[]);
 const recurring=orders.find(order=>order.recurring&&order.status==="CONFIRMED"&&["ACTIVE","PENDING"].includes(order.recurrenceStatus));
 if(!recurring&&!notice)return null;
 async function cancel(){
  if(busy||!recurring||!window.confirm("Cancelar a renovação automática? Você manterá o acesso até o fim do período já pago."))return;
  setBusy(true);setNotice("");
  try{const {data}=await api.post("/checkout/asaas/orders/"+encodeURIComponent(recurring.id)+"/cancel");if(data?.id!==recurring.id||data.recurrenceStatus!=="CANCELED")throw new Error("Não foi possível confirmar o cancelamento.");setOrders(current=>current.map(order=>order.id===data.id?data:order));setNotice("Renovação automática cancelada. Seu acesso permanece até o fim do período pago.");}catch(error){setNotice(error.response?.data?.message||error.message||"Não foi possível cancelar a renovação.");}finally{setBusy(false);}
 }
 return <div className="mt-4 border-t border-slate-100 pt-3">
  {recurring&&<div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold text-slate-800">Renovação automática</p><p className="text-xs text-slate-500">Ativa · {recurring.paymentMethod==="card"?"Cartão de crédito":"Pix Automático"}</p></div><button type="button" onClick={cancel} disabled={busy} className="cursor-pointer text-xs font-semibold text-slate-600 hover:text-rose-700 hover:underline disabled:opacity-50">{busy?"Cancelando…":"Cancelar renovação"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button></div>}
  {notice&&<p role="status" className="mt-2 text-xs font-medium text-slate-600">{notice}</p>}
 </div>;
}
