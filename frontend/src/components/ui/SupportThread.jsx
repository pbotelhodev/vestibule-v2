import { useEffect, useState } from "react";
import { LockKeyhole, MessageSquare, RefreshCw, Send } from "lucide-react";

const date = value => value ? new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }) : "";
const failure = error => error?.response?.data?.message || "Não foi possível acessar as respostas. Tente novamente.";

export default function SupportThread({ api, endpoint, viewer = "STAFF", legacyResponse, internal = false, onBusyChange }) {
  const [snapshot,setSnapshot] = useState(null);
  const [error,setError] = useState("");
  const [revision,setRevision] = useState(0);
  const [body,setBody] = useState("");
  const [sending,setSending] = useState(false);
  useEffect(()=>{
    let active=true, pending=false;
    async function get(){
      if(pending||document.hidden)return;
      pending=true;
      try{const {data}=await api.get(endpoint);if(active){setSnapshot({endpoint,data});setError("");}}
      catch(e){if(active)setError(failure(e));}
      finally{pending=false;}
    }
    get();const timer=setInterval(get,15000);window.addEventListener("focus",get);
    return()=>{active=false;clearInterval(timer);window.removeEventListener("focus",get);};
  },[api,endpoint,revision]);
  const data=snapshot?.endpoint===endpoint?snapshot.data:null;
  const messages=data?.messages||[];
  async function send(){
    if(sending||!body.trim()||!data?.canReply)return;
    setSending(true);onBusyChange?.(true);setError("");
    try{
      const {data:created}=await api.post(endpoint,{body:body.trim()});
      setSnapshot(current=>current?.endpoint===endpoint?{endpoint,data:{...current.data,messages:[...(current.data.messages||[]).filter(m=>m.id!==created.item.id),created.item]}}:current);
      setBody("");setRevision(v=>v+1);
    }catch(e){setError(failure(e));setRevision(v=>v+1);}
    finally{setSending(false);onBusyChange?.(false);}
  }
  function bubble(message){
    const isMine=message.authorType===viewer;
    return <article key={message.id} className={"max-w-[90%] rounded-xl border p-3 "+(isMine?"ml-auto border-teal-100 bg-teal-50/70":"mr-auto border-slate-200 bg-white")}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><strong className={isMine?"text-teal-800":"text-slate-700"}>{message.authorType==="STUDENT"?(viewer==="STUDENT"?"Você":"Aluno"):(viewer==="STAFF"?"Equipe de atendimento":"Suporte")}</strong><span className="text-slate-500">{date(message.createdAt)}</span></div>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{message.body}</p>
    </article>;
  }
  return <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
    <header className="mb-3 flex items-center justify-between gap-3"><div><h3 className="flex items-center gap-2 text-sm font-bold text-[#17332f]"><MessageSquare className="size-4 text-teal-700"/>Conversas do chamado</h3><p className="mt-1 text-xs text-slate-500">{internal?"Atualizações internas da equipe, não exibidas ao aluno.":"As respostas ficam registradas neste protocolo."}</p></div><button type="button" onClick={()=>setRevision(v=>v+1)} className="cursor-pointer rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-teal-50 hover:text-teal-700" aria-label="Atualizar respostas" title="Atualizar respostas"><RefreshCw className="size-4"/></button></header>
    <div aria-live="polite" className={"space-y-2 overflow-y-auto pr-1 "+(viewer==="STUDENT"?"max-h-[48dvh]":"max-h-72")}>
      {legacyResponse&&bubble({id:"legacy-response",authorType:"STAFF",body:legacyResponse})}
      {!data&&!error?<div className="h-14 animate-pulse rounded-xl bg-slate-100"/>:messages.map(bubble)}
      {data&&!legacyResponse&&messages.length===0&&<p className="rounded-lg bg-white p-3 text-center text-xs text-slate-500">Nenhuma resposta por enquanto.</p>}
    </div>
    {error&&<p role="alert" className="mt-3 rounded-lg bg-rose-50 p-2 text-xs text-rose-800">{error}</p>}
    {data?.canReply?<div className="mt-3 border-t border-slate-200 pt-3"><label className="block text-xs font-semibold text-slate-700">Nova resposta<textarea rows={3} maxLength={4000} value={body} onChange={e=>setBody(e.target.value)} placeholder={viewer==="STUDENT"?"Acrescente detalhes ou responda à equipe...":internal?"Registre uma atualização interna...":"Escreva uma resposta que ficará visível ao aluno..."} className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"/></label><div className="mt-2 flex items-center justify-between gap-2"><span className="text-[11px] text-slate-500">{body.length}/4000</span><button type="button" onClick={send} disabled={sending||!body.trim()} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#087E76] px-3.5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"><Send className="size-3.5"/>{sending?"Enviando...":"Enviar resposta"}</button></div></div>:data&&<p className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-600"><LockKeyhole className="size-3.5 shrink-0"/>{data.status==="RESOLVED"?"Chamado concluído. Novas respostas estão bloqueadas.":"Apenas o responsável pode enviar respostas nesta etapa."}</p>}
  </section>;
}
