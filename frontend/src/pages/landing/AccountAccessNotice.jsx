import ActionSpinner from "../../components/ui/ActionSpinner";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Clock3, Headset, ShieldAlert } from "lucide-react";
import { openAccountAccessTicket } from "../../services/authServices";

export default function AccountAccessNotice({access,onBack}){
  const [opening,setOpening]=useState(false),[description,setDescription]=useState(""),[busy,setBusy]=useState(false),[receipt,setReceipt]=useState(null),[error,setError]=useState("");
  const pending=access.status==="PENDING",Icon=pending?Clock3:ShieldAlert;
  async function submit(event){
    event.preventDefault();if(busy||description.trim().length<3)return;
    setBusy(true);setError("");
    try{setReceipt(await openAccountAccessTicket({supportToken:access.supportToken,description:description.trim()}));}
    catch(e){setError(e.response?.data?.message||"Não foi possível enviar a solicitação. Tente novamente.");}
    finally{setBusy(false);}
  }
  return <section aria-labelledby="access-status-title" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
    <div className={"flex items-center gap-2 text-sm font-semibold "+(pending?"text-amber-800":"text-rose-700")}><Icon className="size-5 shrink-0"/>{pending?"Aguardando regularização":"Acesso bloqueado"}</div>
    <h1 id="access-status-title" className="mt-3 text-2xl font-extrabold tracking-tight text-[#102b3b]">{pending?"Sua conta está pendente.":"Sua conta está suspensa."}</h1>
    <p className="mt-3 break-words text-sm leading-6 text-slate-600">{access.reason}</p>
    {!receipt&&<p className="mt-3 text-sm leading-6 text-slate-500">Nossa equipe de suporte pode orientar você sobre os próximos passos.</p>}
    {receipt?<div role="status" className="mt-5 rounded-xl border border-teal-100 bg-teal-50 p-4"><div className="flex items-center gap-2 font-semibold text-teal-800"><CheckCircle2 className="size-5 shrink-0"/>{receipt.existing?"Você já tem um chamado aberto.":"Chamado enviado!"}</div><p className="mt-2 text-sm leading-6 text-teal-900">A equipe recebeu sua solicitação. Guarde o protocolo para acompanhar o atendimento.</p><p className="mt-3 text-xs font-semibold text-teal-700">Protocolo</p><code className="block break-all text-sm text-teal-900">{receipt.ticketId}</code></div>:opening?<form onSubmit={submit} className="mt-5 space-y-3">
    <label className="block text-sm font-semibold text-slate-700">Conte o que aconteceu<textarea required minLength={3} maxLength={2000} rows={4} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Descreva o motivo pelo qual deseja solicitar a revisão do acesso." className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100"/></label>
    <p className="text-xs text-slate-500">Não informe senhas, dados bancários ou outros dados sensíveis.</p>
    {error&&<p role="alert" className="text-sm font-semibold text-rose-700">{error}</p>}
    <button type="submit" disabled={busy||description.trim().length<3} className="flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-[#087E76] px-4 text-sm font-bold text-white hover:bg-[#076961] disabled:cursor-not-allowed disabled:opacity-50">{busy?"Enviando…":"Enviar chamado"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button></form>:<button type="button" onClick={()=>setOpening(true)} className="mt-5 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 text-sm font-bold text-white hover:bg-[#076961]"><Headset className="size-4"/> Abrir chamado</button>}
    <button type="button" disabled={busy} onClick={onBack} className="mt-4 flex min-h-9 w-full items-center justify-center gap-2 text-sm font-semibold text-teal-800 hover:underline disabled:opacity-50"><ArrowLeft className="size-4"/> Voltar ao login</button>
  </section>;
}
