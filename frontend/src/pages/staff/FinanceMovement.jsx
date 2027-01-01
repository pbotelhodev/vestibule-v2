import DataSkeleton from "../../components/ui/DataSkeleton";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { staffApi as api } from "../../services/staffAuth";
import GatewayRefund from "./GatewayRefund";

const money = v => (Number(v || 0)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const date = v => v ? new Date(v).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"}) : "—";
const field = "mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15";
const button = "cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed";
const actionLabels = {
 receive: ["Registrar recebimento","Confirme somente após o pagamento ter sido recebido. Isso atualiza a cobrança no financeiro, não movimenta dinheiro nem ativa automaticamente um plano.","Confirmo que recebi o valor integral."],
 refund: ["Registrar estorno integral","Realize primeiro o estorno no banco ou adquirente. Aqui é registrada a devolução integral e a comissão associada é estornada. Se a solicitação foi aprovada, confira a situação do plano registrada em Chamados. Para outros casos, confira a vigência em Usuários ou Instituições.","Confirmo que o valor integral já foi devolvido."],
 cancel: ["Registrar cancelamento","Cancele primeiro a cobrança no meio de pagamento, caso exista. O registro ficará no histórico e deixará de contar como valor a receber.","Confirmo que esta cobrança não será mais cobrada."],
 reschedule: ["Reprogramar vencimento","Registre a nova data já acordada com o cliente. Isto não altera automaticamente a cobrança no banco ou adquirente.","Confirmo que o novo vencimento foi acordado."],
 recover: ["Registrar devolução da comissão","Por padrão, o valor será descontado automaticamente do próximo repasse. Use este registro somente se a devolução integral já foi efetivamente recebida por fora.","Confirmo que recebi a devolução integral da comissão."],
};
const historyLabels = {INVOICE_RECEIVE:"Recebimento registrado",INVOICE_REFUND:"Estorno registrado",INVOICE_CANCEL:"Cancelamento registrado",INVOICE_RESCHEDULE:"Vencimento reprogramado",COMMISSION_SETTLED:"Comissão paga",COMMISSION_RECOVERED:"Comissão devolvida",GATEWAY_REFUND_REQUESTED:"Devolução solicitada",GATEWAY_REFUND_SENT:"Devolução enviada ao gateway",GATEWAY_REFUND_CONFIRMED:"Devolução confirmada pelo gateway",GATEWAY_REFUND_RENEWAL_CANCELED:"Renovação cancelada",GATEWAY_REFUND_UNCERTAIN:"Devolução exige conciliação",GATEWAY_REFUND_NOT_SENT:"Devolução não enviada"};

export default function FinanceMovement({item,isCommission,onClose,onSaved}) {
 const options=isCommission?(item.status==="REFUNDED"&&item.settledAt&&!item.recoveredAt?["recover"]:[]):item.status==="CONFIRMED"?["refund"]:item.status==="PENDING"?["receive","reschedule","cancel"]:[];
 const dialogRef=useRef(null);
 useEffect(()=>{const dialog=dialogRef.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();};},[]);
 const [action,setAction]=useState("");
 const [reference,setReference]=useState("");
 const [reason,setReason]=useState("");
 const [when,setWhen]=useState("");
 const [verified,setVerified]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [details,setDetails]=useState(null);
 const gateway=!isCommission&&!!details?.paymentRef?.startsWith("asaas-sandbox:");
 const choices=options.filter(c=>details&&!gateway&&(c!=="refund"||(details&&(!details.refundRequest||details.refundRequest.status==="APPROVED"))));
 const type=isCommission?"commission":"invoice";
 useEffect(()=>{
   let active=true;
   api.get("/staff/finance/movements/"+type+"/"+encodeURIComponent(item.id)).then(r=>{if(active)setDetails(r.data);}).catch(e=>{if(active)setError(e.response?.data?.message||"Não foi possível consultar o histórico.");});
   return ()=>{active=false;};
 },[type,item.id]);
 function choose(value){setAction(value);setReference("");setReason("");setWhen("");setVerified(false);setError("");}
 async function save(e){
   e.preventDefault();
   if(!choices.includes(action)||!verified||!reference.trim()||!reason.trim()||busy)return;
   setBusy(true);setError("");
   try{
      const payload={action,reference:reference.trim(),reason:reason.trim(),verified,expectedUpdatedAt:item.updatedAt};
      if(when)payload[action==="reschedule"?"dueAt":"occurredAt"]=new Date(when).toISOString();
      await api.post(isCommission?"/staff/finance/commissions/"+encodeURIComponent(item.id)+"/recover":"/staff/finance/invoices/"+encodeURIComponent(item.id)+"/reconcile",payload);
      onSaved();
   }catch(e){setError(e.response?.data?.message||"Não foi possível registrar a movimentação. Atualize e tente novamente.");}
   finally{setBusy(false);}
 }
 return <dialog data-staff-modal="wide" ref={dialogRef} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} aria-labelledby="movement-title" className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm sm:p-6">
  <header className="flex items-start justify-between gap-4">
   <div className="min-w-0"><h2 id="movement-title" className="text-xl font-semibold tracking-tight text-[#17332f]">{isCommission?"Detalhes da comissão":"Detalhes da cobrança"}</h2><p className="mt-1 break-words text-sm text-slate-500">{isCommission?(item.seller?.student?.name||item.seller?.username):(item.account?.name||"Cliente")}</p></div>
   <button aria-label="Fechar" type="button" onClick={onClose} disabled={busy} className={button}><X className="size-4"/></button>
  </header>
  <div className="mt-4 rounded-xl bg-teal-50 p-4">
    <p className="text-xs font-semibold text-teal-800">{isCommission?"Valor da comissão":item.description}</p>
    <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-[#17332f]">{money(isCommission?item.commissionCents:item.amountCents)}</p>
    {details?.paymentRef && <p className="mt-2 break-all text-xs text-teal-900">Referência original: {details.paymentRef}</p>}
  </div>
  {!isCommission&&<div className="mt-3 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
    <div><p className="text-xs text-slate-500">Tarifa do gateway</p><p className="font-semibold text-rose-700">{item.gatewayNetCents==null?"A confirmar":money(item.amountCents-item.gatewayNetCents)}</p></div>
    <div><p className="text-xs text-slate-500">Líquido após tarifas</p><p className="font-semibold text-teal-800">{item.gatewayNetCents==null?"—":money(item.gatewayNetCents)}</p></div>
    <div><p className="text-xs text-slate-500">Já creditado</p><p className="font-semibold text-slate-800">{item.gatewayReceivedCents==null?"—":money(item.gatewayReceivedCents)}</p></div>
  </div>}
  <dl className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 text-sm sm:grid-cols-2">
    {!isCommission&&<><div><dt className="text-xs text-slate-500">Vencimento</dt><dd className="font-medium">{date(item.dueAt)}</dd></div><div><dt className="text-xs text-slate-500">Recebimento</dt><dd className="font-medium">{date(item.paidAt)}</dd></div><div><dt className="text-xs text-slate-500">Estorno</dt><dd className="font-medium">{date(item.refundedAt)}</dd></div><div><dt className="text-xs text-slate-500">Criada em</dt><dd className="font-medium">{date(item.createdAt)}</dd></div></>}
    {isCommission&&<><div><dt className="text-xs text-slate-500">Cliente</dt><dd className="font-medium break-words">{item.buyer?.name||"—"}</dd></div><div><dt className="text-xs text-slate-500">Cupom utilizado</dt><dd className="font-medium break-all">{item.promoCode||"—"}</dd></div><div><dt className="text-xs text-slate-500">Valor pago pelo cliente</dt><dd className="font-medium">{money(item.paidCents)}</dd></div><div><dt className="text-xs text-slate-500">Ciclo de cobrança</dt><dd className="font-medium">{item.billing==="annual"?"Anual":item.billing==="monthly"?"Mensal":"—"}</dd></div><div><dt className="text-xs text-slate-500">Data da venda</dt><dd className="font-medium">{date(item.createdAt)}</dd></div><div><dt className="text-xs text-slate-500">Pagamento da comissão</dt><dd className="font-medium">{date(item.settledAt)}</dd></div><div><dt className="text-xs text-slate-500">Devolução</dt><dd className="font-medium">{date(item.recoveredAt)}</dd></div>{item.settlementRef&&<div><dt className="text-xs text-slate-500">Referência do repasse</dt><dd className="break-all">{item.settlementRef}</dd></div>}{item.recoveryRef&&<div><dt className="text-xs text-slate-500">Referência da devolução</dt><dd className="break-all">{item.recoveryRef}</dd></div>}</>}
  </dl>
  {!isCommission&&<Link to={item.account?.role==="INSTITUTION"?"/staff?view=institutions":"/staff?view=users"} className="mt-3 inline-block cursor-pointer text-xs font-semibold text-teal-700 hover:underline">Consultar cadastro e assinatura ↗</Link>}
  {details?.refundRequest&&<p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">Solicitação de estorno: {details.refundRequest.status==="APPROVED"?"Aprovada. Prossiga com a devolução abaixo.":details.refundRequest.status==="REJECTED"?"Rejeitada.":"Aguardando análise ou aprovação. Acesse Chamados."}</p>}
  {gateway&&item.status==="PENDING"&&<p className="mt-5 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm leading-relaxed text-teal-900">A cobrança ainda não foi confirmada. Os pagamentos do gateway são atualizados pela conciliação automática.</p>}
  {gateway&&item.status==="CONFIRMED"&&<GatewayRefund item={item} details={details} busy={busy} setBusy={setBusy} onSaved={onSaved}/>}
  {choices.length>0&&<div className="mt-5 border-t border-slate-100 pt-4"><h3 className="mb-3 text-sm font-semibold text-[#17332f]">Ações disponíveis</h3><div className="flex flex-wrap gap-2">{choices.map(c=><button key={c} type="button" disabled={busy} onClick={()=>choose(c)} aria-pressed={action===c} className={button+" "+(action===c?"border-teal-500 bg-teal-50 text-teal-800":c==="refund"||c==="cancel"?"text-rose-700":"")}>{actionLabels[c][0]}</button>)}</div></div>}
  {action&&<form className="mt-4 space-y-4 rounded-xl border border-slate-200 p-4" onSubmit={save}>
    <p className="text-sm leading-relaxed text-slate-600">{actionLabels[action][1]}</p>
    {action==="reschedule"&&<label className="block text-sm font-semibold">Novo vencimento<input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)} required className={field}/></label>}
    {(action==="receive"||action==="refund")&&<label className="block text-sm font-semibold">Data e horário da operação (opcional, padrão: agora)<input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)} className={field}/></label>}
    <label className="block text-sm font-semibold">Referência ou protocolo<input autoFocus value={reference} onChange={e=>setReference(e.target.value)} maxLength={160} required className={field} placeholder="Referência da operação externa"/></label>
    <label className="block text-sm font-semibold">Motivo<textarea rows={2} value={reason} onChange={e=>setReason(e.target.value)} maxLength={300} required className={field} placeholder="Descreva o motivo para a auditoria"/></label>
    <label className="flex cursor-pointer gap-2 text-sm leading-5 text-slate-700"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-teal-700" checked={verified} onChange={e=>setVerified(e.target.checked)}/>{actionLabels[action][2]}</label>
    <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} className={button} onClick={()=>choose("")}>Voltar</button><button disabled={busy||!verified||!reference.trim()||!reason.trim()||(action==="reschedule"&&!when)} className={"cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 "+(action==="refund"||action==="cancel"?"bg-rose-700 hover:bg-rose-800":"bg-[#087E76] hover:bg-[#06655f]")}>{busy?"Registrando…":"Confirmar registro"}</button></div>
  </form>}
  {error&&<p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
  <section className="mt-5 border-t border-slate-100 pt-4"><h3 className="text-sm font-semibold text-[#17332f]">Histórico de operações</h3>
   {!details?(error?<p className="mt-2 text-xs text-slate-500">Histórico indisponível.</p>:<DataSkeleton compact label="Carregando histórico…"/>):details.history.length? <ul className="mt-2 divide-y divide-slate-100">{details.history.map((h,i)=><li key={i} className="py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong className="font-semibold text-slate-800">{historyLabels[h.action]||h.action}</strong><span className="text-xs text-slate-500">{date(h.createdAt)}</span></div>{h.details?.reference&&<p className="mt-1 break-all text-xs text-slate-600">Referência: {h.details.reference}</p>}{h.details?.reason&&<p className="mt-1 break-words text-xs text-slate-600">{h.details.reason}</p>}</li>)}</ul>:<p className="mt-2 text-xs text-slate-500">Nenhuma operação registrada.</p>}
  </section>
 </dialog>;
}
