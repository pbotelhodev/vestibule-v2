import { useState } from "react";
import { AlertTriangle, RotateCcw, LoaderCircle } from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";

const money = v => (Number(v || 0)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const secondary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50";
const danger="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-rose-700 disabled:cursor-not-allowed disabled:opacity-50";
export default function GatewayRefund({item,details,busy,setBusy,onSaved}){
 const [expanded,setExpanded]=useState(false);
 const [reason,setReason]=useState("");
 const [accepted,setAccepted]=useState(false);
 const [initiated,setInitiated]=useState(false);
 const [result,setResult]=useState(null);
 const [error,setError]=useState("");
 const request=details.refundRequest;
 const locked=initiated||details.history.some(h=>h.action==="GATEWAY_REFUND_REQUESTED");
 const allowed=!locked&&(!request||request.status==="APPROVED");
 const endpoint="/staff/finance/invoices/"+encodeURIComponent(item.id)+"/gateway-refund";
 async function submit(e,check=false){
  e?.preventDefault();
  if(busy||(!check&&(!allowed||!accepted||reason.trim().length<3)))return;
  setBusy(true);setResult(null);setError("");
  try{
   const {data}=await api.post(endpoint+(check?"/check":""),check?{}:{reason:reason.trim(),confirmed:true,amountCents:item.amountCents,expectedUpdatedAt:item.updatedAt});
   if(data.status==="REFUNDED"){onSaved("Devolução integral confirmada pelo gateway.");return;}
   setResult(data);setExpanded(false);
   if(!check&&(data.status==="PROCESSING"||data.status==="UNCONFIRMED"||data.status==="REVIEW"))setInitiated(true);
  }catch(err){if(!check&&(!err.response?.status||err.response.status>=500)){setInitiated(true);setExpanded(false);}setError(err.response?.data?.message||"Não foi possível confirmar a devolução. Consulte a situação antes de tentar outra vez.");}
  finally{setBusy(false);}
 }
 return <section className="mt-5 rounded-2xl border border-rose-200 bg-rose-50/40 p-4 sm:p-5" aria-labelledby="gateway-refund-title">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div className="min-w-0 flex-1"><h3 id="gateway-refund-title" className="flex items-center gap-2 font-bold text-rose-950"><RotateCcw className="size-4 shrink-0"/>Devolução ao cliente</h3><p className="mt-1 text-sm leading-relaxed text-slate-600">Solicite a devolução integral de {money(item.amountCents)} pelo meio de pagamento original. O financeiro, as comissões e o plano correspondente são conciliados quando o gateway confirmar.</p></div>
   <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900">Homologação</span>
  </div>
  <p className="mt-2 text-xs font-medium text-slate-600">Ambiente de homologação: não haverá movimentação de dinheiro real.</p>
  {request&&request.status!=="APPROVED"&&<p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">Decida a solicitação vinculada em Chamados antes de enviar a devolução.</p>}
  {locked&&!result&&<p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">Uma solicitação já foi registrada. Consulte a situação em vez de gerar outro reembolso.</p>}
  {result&&<p role="status" className={"mt-3 rounded-lg border p-3 text-sm leading-relaxed "+(result.status==="PROCESSING"?"border-teal-100 bg-teal-50 text-teal-900":"border-amber-200 bg-amber-50 text-amber-900")}>{result.message}</p>}
  {error&&<p role="alert" className="mt-3 rounded-lg border border-rose-100 bg-white p-3 text-sm text-rose-800">{error}</p>}
  {!expanded?<div className="mt-4 flex flex-wrap gap-2">
   {allowed&&<button type="button" disabled={busy} className={danger} onClick={()=>{setExpanded(true);setError("");setResult(null);}}><RotateCcw className="size-4"/>Reembolsar {money(item.amountCents)}</button>}
   <button type="button" disabled={busy} className={secondary} onClick={e=>submit(e,true)}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<RotateCcw className="size-4"/>}Consultar situação</button>
  </div>:<form className="mt-4 space-y-4 rounded-xl border border-rose-200 bg-white p-4" onSubmit={submit}>
   <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0"/><p>Atenção: esta operação não pode ser desfeita. A renovação futura da compra devolvida, quando aplicável, também será cancelada. Uma assinatura mais recente e não relacionada será preservada.</p></div>
   <label className="block text-sm font-semibold text-slate-800">Motivo da devolução<textarea required minLength={3} maxLength={300} rows={3} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Informe o motivo para o histórico de auditoria." className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"/></label>
   <label className="flex cursor-pointer gap-2 text-sm leading-5 text-slate-700"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-rose-700" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>Confirmo a devolução integral de {money(item.amountCents)} e o encerramento da renovação correspondente, quando aplicável.</label>
   <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} className={secondary} onClick={()=>{setExpanded(false);setAccepted(false);}}>Voltar</button><button type="submit" className={danger} disabled={busy||!accepted||reason.trim().length<3}>{busy&&<LoaderCircle className="size-4 animate-spin"/>}{busy?"Solicitando…":"Confirmar devolução"}</button></div>
  </form>}
 </section>;
}