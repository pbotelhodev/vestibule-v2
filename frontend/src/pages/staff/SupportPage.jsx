import DataSkeleton from "../../components/ui/DataSkeleton";
import { StaffRecordRow } from "./AttemptManagement";
import { useInfiniteList } from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import {AttemptRemovalRequests} from "./AttemptManagement";
import { useEffect, useState } from "react";
import { Eye, LoaderCircle, Pencil, Plus, RefreshCw, Search, UserCheck, X, LayoutDashboard, Inbox, PenLine, CircleDot, Users, CircleCheck, Globe, ClipboardList, Layers } from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";
import RefundTicketForm from "./RefundTicketForm";
import EssayRetryPanel from "./EssayRetryPanel";
import TicketProtocol from "../../components/ui/TicketProtocol";
import SupportThread from "../../components/ui/SupportThread";
import {EvidencePicker} from "../../components/ui/SupportEvidence";
import SupportAnalytics from "./SupportAnalytics";
import PublicContacts from "./PublicContacts";
import {ticketProtocol} from "../../services/ticketProtocol";
import {supportCategories,supportSubjects,schoolSupportSubjects,institutionSupportSubjects,supportGuidance} from "../../services/supportCategories";

const panel="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6";
const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-50 disabled:text-slate-500";
const primary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40";
const queueIcons={ESSAY_RETRY_APPROVAL:PenLine,DASHBOARD:LayoutDashboard,ALL:Layers,ESSAYS:PenLine,OPEN:CircleDot,MINE:UserCheck,OTHERS:Users,RESOLVED:CircleCheck,PUBLIC_CONTACTS:Globe,REQUESTS:ClipboardList};
const queueViews={
  DASHBOARD:{label:"Visão geral",heading:"Visão geral",description:"Indicadores do atendimento",params:{}},
  ALL:{label:"Todos",heading:"Todos os chamados",description:"Histórico de todas as etapas",params:{}},
  ESSAYS:{label:"Redação",heading:"Suporte de redação",description:"Dúvidas sobre temas, correção, revisão e acesso à redação",params:{category:"REDACAO"}},
  OPEN:{label:"Abertos",heading:"Chamados abertos",description:"Disponíveis para assumir",params:{status:"OPEN"}},
  MINE:{label:"Meus atendimentos",heading:"Meus atendimentos",description:"Aguardando sua análise ou retorno",params:{status:"IN_PROGRESS",assignment:"mine"}},
  OTHERS:{label:"Outros colaboradores",heading:"Outros colaboradores",description:"Em atendimento por outro responsável",params:{status:"IN_PROGRESS",assignment:"others"}},
  RESOLVED:{label:"Concluídos",heading:"Chamados concluídos",description:"Atendimentos finalizados",params:{status:"RESOLVED"}},
  REFUND_APPROVAL:{label:"Aprovações de estorno",heading:"Estornos aguardando decisão",description:"Análises encaminhadas para aprovação",params:{refundStatus:"PENDING_APPROVAL"}},
  PUBLIC_CONTACTS:{label:"Contatos do site",params:{}},
  ESSAY_RETRY_APPROVAL:{label:"Novas tentativas de reda\u00e7\u00e3o",heading:"Pedidos de nova tentativa",description:"Aguardando autoriza\u00e7\u00e3o da administra\u00e7\u00e3o",params:{essayRetryPending:"true"}},
  ATTEMPT_REQUESTS:{label:"Exclusão de tentativas",heading:"Exclusão de tentativas",description:"Solicitações de estudantes e do comercial",params:{}},
};
function SupportDashboard({summary,onSelect}){
  const metrics=[
    ["OPEN","Aguardando atendimento",summary?.open,"Disponíveis para assumir"],
    ["MINE","Meus atendimentos",summary?.mine,"Sob sua responsabilidade"],
    ["OTHERS","Em atendimento pela equipe",summary?.others,"Com outros responsáveis"],
    ["REFUND_APPROVAL","Aprovações de estorno",summary?.approvals,"Aguardando sua decisão"],
  ];
  return <section aria-label="Situação das filas" className="relative isolate mb-4 overflow-hidden rounded-2xl bg-gradient-to-br from-[#073C3A] via-[#07534F] to-[#087E76] px-4 py-4 text-white shadow-sm shadow-teal-950/15 sm:px-6 sm:py-5">
    <svg aria-hidden="true" className="pointer-events-none absolute right-0 top-0 -z-10 h-full w-[38%] opacity-10" viewBox="0 0 320 180" preserveAspectRatio="xMaxYMid slice"><path d="M90 220C40 110 210 40 340 30M55 220C15 88 190 8 340 0M130 230C85 125 240 75 350 65" stroke="#a7f3e5" strokeWidth="1.5" fill="none"/></svg>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold tracking-tight">Situação das filas</h2><p className="mt-1 text-xs text-teal-50/75">Acompanhe as demandas que precisam de atenção agora.</p></div>
      {summary?.urgent>0?<span className="rounded-full border border-amber-200/35 bg-amber-200/10 px-3 py-1.5 text-xs font-semibold text-amber-100">{summary.urgent} prioridade alta</span>:<span className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-teal-50/80">Sem urgências na fila</span>}
    </div>
    <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-white/15 pt-4 sm:gap-4 lg:grid-cols-4 lg:divide-x lg:divide-white/15 lg:gap-0">
      {metrics.map(([id,label,value,detail],i)=><button key={id} type="button" onClick={()=>onSelect(id)} className={"group flex min-w-0 cursor-pointer flex-col items-start rounded-lg text-left focus-visible:outline-2 focus-visible:outline-white "+(i===0?"":"lg:pl-5")}>
        <span className="min-h-8 text-xs font-medium leading-4 text-teal-50/75 sm:min-h-5 sm:text-sm">{label}</span><strong className="mt-1 text-3xl font-bold leading-none tracking-[-.055em] tabular-nums text-white sm:text-[2.2rem]">{value==null?"—":value.toLocaleString("pt-BR")}</strong>
        <span className="mt-2 flex items-center gap-1 text-[11px] leading-4 text-teal-50/70 group-hover:text-white">{detail}<span aria-hidden="true">↗</span></span>
      </button>)}
    </div>
  </section>;
}
const statuses={OPEN:"Aberto",IN_PROGRESS:"Pendente",RESOLVED:"Concluído"};
const priorities={LOW:"Baixa",NORMAL:"Normal",HIGH:"Alta"};
const errorText=e=>e.response?.data?.message||e.response?.data?.error||"Não foi possível concluir a solicitação.";
const fmtDate=value=>value&&Number.isFinite(+new Date(value))?new Date(value).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"—";
function Notice({success=false,children}){return <div role={success?"status":"alert"} className={"my-3 rounded-xl border px-4 py-3 text-sm "+(success?"border-teal-200 bg-teal-50 text-teal-900":"border-rose-200 bg-rose-50 text-rose-800")}>{children}</div>;}
function Status({value}){const theme=value==="OPEN"?"bg-amber-50 text-amber-800":value==="IN_PROGRESS"?"bg-blue-50 text-blue-700":"bg-teal-50 text-teal-800";return <span className={"whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold "+theme}>{statuses[value]||value||"—"}</span>;}
function Priority({value}){return <span className={"whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold "+(value==="HIGH"?"bg-rose-50 text-rose-800":value==="LOW"?"bg-slate-100 text-slate-600":"bg-slate-100 text-slate-800")}>{priorities[value]||value||"—"}</span>;}
const essayTicket=t=>t?.title&&["redacao","redacao e revisao"].includes(t.title.normalize("NFD").replace(/\p{M}/gu,"").trim().toLowerCase());
function TicketForm({ticket,initialTitle="",onClose,onSaved,isAdmin=false}){
  const create=!ticket,readOnly=!!ticket&&!ticket.canEdit,studentCreated=["STUDENT","ACCOUNT_ACCESS","INSTITUTION_PORTAL"].includes(ticket?.source);
  const [threadBusy,setThreadBusy]=useState(false);
  const [type,setType]=useState("STUDENT"),[term,setTerm]=useState(""),[searched,setSearched]=useState(""),[result,setResult]=useState(null),[account,setAccount]=useState(ticket?.subject||null),[title,setTitle]=useState(ticket?.title||initialTitle),[description,setDescription]=useState(ticket?.description||""),[priority,setPriority]=useState(ticket?.priority||"NORMAL"),[status,setStatus]=useState(ticket?.status||"OPEN"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[images,setImages]=useState([]),[reading,setReading]=useState(false);
  const key=JSON.stringify([type,searched]);const isSearching=create&&searched.length>0&&result?.key!==key;
  useEffect(()=>{
    if(!create||!searched)return;let active=true;
    api.get(type==="STUDENT"?"/staff/users":"/staff/institutions",{params:{search:searched,page:1,pageSize:20,...(type==="STUDENT"?{purpose:"support"}:{})}}).then(r=>{if(active)setResult({key,items:r.data.items||[],error:""});}).catch(e=>{if(active)setResult({key,items:[],error:errorText(e)});});
    return()=>{active=false;};
  },[create,type,searched,key]);
  useEffect(()=>{const close=e=>{if(e.key==="Escape")onClose();}; document.addEventListener("keydown",close);return()=>{document.removeEventListener("keydown",close);};},[onClose]);
  async function submit(e,close=false){e.preventDefault();if(busy||threadBusy||reading||readOnly)return;setError("");if(create&&!account){setError("Selecione um estudante ou instituição.");return;}setBusy(true);try{const payload={title:title.trim(),description:description.trim(),priority};if(create)await api.post("/staff/support",{...payload,subjectId:account.id,attachments:images});else await api.patch("/staff/support/"+encodeURIComponent(ticket.id),{...(studentCreated?{priority}:payload),status:close?"RESOLVED":status});onSaved(create?"Chamado registrado.":close?"Chamado concluído. As respostas foram bloqueadas.":"Chamado atualizado.",close?"RESOLVED":null);}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section role="dialog" data-staff-modal="large" aria-modal="true" aria-labelledby="ticket-title" className="max-h-[92dvh] w-full max-w-[760px] overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"><header className="sticky top-0 z-10 flex justify-between gap-3 border-b border-slate-100 bg-white p-5 sm:p-6"><div><h2 id="ticket-title" className="text-xl font-semibold tracking-tight text-[#17332f]">{create?"Novo chamado":readOnly?"Detalhes do chamado":"Editar chamado"}</h2><p className="mt-1 text-sm leading-relaxed text-slate-500">Organize o atendimento e acompanhe a resolução do problema.</p></div><button type="button" className={secondary+" !min-h-9 !px-2.5"} onClick={onClose} aria-label="Fechar"><X className="size-4"/></button></header>
    <form onSubmit={submit} className="space-y-5 p-5 sm:p-6">
     {ticket?.id&&<TicketProtocol id={ticket.id}/>}
     <div><p className="mb-2 text-sm font-semibold text-slate-700">Conta vinculada ao chamado</p>{account?<div className="flex items-center justify-between gap-3 rounded-xl border border-teal-100 bg-[#edf9f6] p-3"><div className="min-w-0"><p className="font-semibold text-[#17332f]">{account.name}</p><p className="mt-1 break-all text-xs text-slate-500">{account.email} · {account.role==="INSTITUTION"?"Instituição":"Estudante"}</p></div>{create&&<button type="button" className={secondary} onClick={()=>{setAccount(null);setSearched("");setTerm("");}}>Trocar</button>}</div>:create?<><div className="mb-3 flex gap-1 rounded-xl bg-slate-100 p-1">{[["STUDENT","Estudante"],["INSTITUTION","Instituição"]].map(([id,label])=><button type="button" key={id} onClick={()=>{setType(id);setTerm("");setSearched("");setResult(null);}} className={"flex-1 cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold "+(type===id?"bg-white text-teal-800 shadow-sm":"text-slate-500")}>{label}</button>)}</div><div className="flex gap-2"><input className={field} value={term} onChange={e=>setTerm(e.target.value)} placeholder={type==="STUDENT"?"Nome ou e-mail do estudante":"Nome ou e-mail da instituição"} aria-label="Pesquisar conta" onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();setSearched(term.trim());}}}/><button type="button" className={secondary} disabled={!term.trim()} onClick={()=>setSearched(term.trim())}><Search className="size-4"/>Buscar</button></div>
      {isSearching?<DataSkeleton compact label="Buscando contas…" />:searched&&result?.key===key?(result.error?<Notice>{result.error}</Notice>:<div className="mt-3 max-h-44 space-y-1 overflow-auto rounded-xl border border-slate-100 p-1">{result.items.length?result.items.map(x=><button type="button" key={x.id} className="block w-full cursor-pointer rounded-lg p-3 text-left transition hover:bg-teal-50" onClick={()=>setAccount({...x,role:type})}><span className="block text-sm font-semibold text-slate-800">{x.name}</span><span className="mt-1 block break-all text-xs text-slate-500">{x.email}</span></button>):<p className="p-3 text-sm text-slate-500">Nenhuma conta encontrada.</p>}</div>):null}</>:<p className="text-sm text-slate-500">Conta não disponível.</p>}</div>
     {!create&&<div className="text-sm text-slate-600"><span className="font-semibold">Responsável:</span> {ticket.assignee?.student?.name||ticket.assignee?.username||ticket.assigneeNameSnapshot||"Não atribuído"}{ticket.reopenedAt&&<p className="mt-1 text-xs text-amber-700">* Retornou à fila porque o responsável perdeu acesso ao atendimento.</p>}</div>}
     <label className="block text-sm font-semibold text-slate-700">Assunto<select disabled={readOnly||studentCreated} required className={field+" mt-1.5"} value={title} onChange={e=>setTitle(e.target.value)}><option value="">Selecione o assunto</option>{title&&!(type==="INSTITUTION"||account?.role==="INSTITUTION"?institutionSupportSubjects:account?.accountScope?.startsWith("SCHOOL:")?schoolSupportSubjects:supportSubjects).includes(title)&&<option value={title}>{title} (anterior)</option>}{[...new Set(type==="INSTITUTION"||account?.role==="INSTITUTION"?institutionSupportSubjects:account?.accountScope?.startsWith("SCHOOL:")?schoolSupportSubjects:supportSubjects)].map(subject=><option key={subject} value={subject}>{subject}</option>)}</select></label>
     <label className="block text-sm font-semibold text-slate-700">Descrição{title&&!readOnly&&!studentCreated&&<span className="mt-1 block text-xs font-normal text-slate-500">{supportGuidance(title)}</span>}<textarea disabled={readOnly||studentCreated} required minLength={3} maxLength={5000} rows={5} className={field+" mt-1.5 resize-y"} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Descreva o problema e os passos já realizados."/></label>
     {!create&&essayTicket(ticket)&&ticket.subject?.role==="STUDENT"&&(isAdmin||ticket.canEdit||ticket.essayRetryState)&&<EssayRetryPanel ticket={ticket} onSaved={onSaved} disabled={busy||threadBusy}/>}
     {create&&<EvidencePicker images={images} onChange={setImages} disabled={busy} onBusyChange={setReading}/>}
     {!create&&<SupportThread api={api} endpoint={"/staff/support/"+encodeURIComponent(ticket.id)+"/messages"} legacyResponse={ticket.studentResponse} initialEvidence={ticket.attachments} internal={ticket.source==="STAFF"} onBusyChange={setThreadBusy}/>}<div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-slate-700">Prioridade<select disabled={readOnly} className={field+" mt-1.5"} value={priority} onChange={e=>setPriority(e.target.value)}>{Object.entries(priorities).map(([val,label])=><option value={val} key={val}>{label}</option>)}</select></label>{!create&&<label className="block text-sm font-semibold text-slate-700">Status<select disabled={readOnly} className={field+" mt-1.5"} value={status} onChange={e=>setStatus(e.target.value)}>{Object.entries(statuses).filter(([val])=>val!=="RESOLVED"||readOnly).map(([val,label])=><option value={val} key={val}>{val==="OPEN"&&!readOnly?"Devolver à fila":label}</option>)}</select></label>}</div>
     {error&&<Notice>{error}</Notice>}
     <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" className={secondary} disabled={busy} onClick={onClose}>{readOnly?"Fechar":"Cancelar"}</button>{!readOnly&&<button type="submit" className={primary} disabled={busy||threadBusy||reading||create&&!account}>{busy?<><LoaderCircle className="size-4 animate-spin"/>Salvando…</>:create?"Registrar chamado":"Salvar alterações"}</button>}{!create&&!readOnly&&<button type="button" disabled={busy||threadBusy} onClick={e=>submit(e,true)} className={primary+" !bg-[#17332f] hover:!bg-teal-950"}>Fechar chamado</button>}</footer>
    </form></section></div>;
}
export default function SupportPage({initialQueue="DASHBOARD"}={}){
  const [query,setQuery]=useState(""),[search,setSearch]=useState(""),[category,setCategory]=useState(""),[status,setStatus]=useState(()=>initialQueue==="ESSAYS"?"ESSAYS":"DASHBOARD"),[globalProtocol,setGlobalProtocol]=useState(false),[version,setVersion]=useState(0),[editor,setEditor]=useState(null),[message,setMessage]=useState(""),[actionError,setActionError]=useState(""),[claiming,setClaiming]=useState(null);
  const list=useInfiniteList({api,path:"/staff/support",params:{search,...(globalProtocol?{}:{...queueViews[status].params,...(status!=="ESSAYS"&&category?{category}:{})}),version},errorText});
  const {loading,error,data,setPage}=list;
  const [lastData,setLastData]=useState(null);
  useEffect(()=>{if(data){setLastData(data);if(!data.canReviewRefunds&&!["OPEN","MINE","RESOLVED","ESSAYS","ATTEMPT_REQUESTS","PUBLIC_CONTACTS"].includes(status))setStatus("OPEN");}},[data,status]);
  const response={data:data||lastData};
  function switchStatus(next){setGlobalProtocol(false);setCategory("");setStatus(next);setPage(1);setMessage("");setActionError("");setVersion(v=>v+1);}
  async function claim(item){
    if(claiming)return;setClaiming(item.id);setActionError("");setMessage("");
    try{await api.post("/staff/support/"+encodeURIComponent(item.id)+"/claim",{});setEditor(null);setQuery("");setSearch("");switchStatus("MINE");setMessage("Chamado "+ticketProtocol(item.id)+" assumido. Você pode abri-lo em Meus atendimentos.");}
    catch(e){setActionError(errorText(e));setVersion(v=>v+1);}
    finally{setClaiming(null);}
  }
  const isAdmin=!!response?.data?.canReviewRefunds;
  const roleKnown=!!response?.data;
  const inRequests=["REFUND_APPROVAL","ATTEMPT_REQUESTS","ESSAY_RETRY_APPROVAL"].includes(status);
  const tabs=Object.entries(queueViews).filter(([id])=>!["REFUND_APPROVAL","ATTEMPT_REQUESTS","ESSAY_RETRY_APPROVAL"].includes(id)&&(isAdmin||["OPEN","MINE","RESOLVED","ESSAYS","PUBLIC_CONTACTS"].includes(id))).map(([id,value])=>[id,!isAdmin&&id==="MINE"?"Meus chamados":value.label]);
  tabs.push(["REQUESTS","Solicitações"]);
  function selectMainTab(id){
    setQuery("");setSearch("");
    switchStatus(id==="REQUESTS"?(inRequests?status:isAdmin?"REFUND_APPROVAL":"ATTEMPT_REQUESTS"):id);
  }
  return <>
    <header className="mb-4 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-[clamp(1.65rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-.04em] text-[#17332f]">Chamados</h1><p className="mt-2 text-sm leading-relaxed text-slate-500">Registre e acompanhe os atendimentos de estudantes e instituições.</p></div><button type="button" className={primary} onClick={()=>setEditor({create:true,initialTitle:status==="ESSAYS"?"Redação e revisão":""})}><Plus className="size-4"/>Novo chamado</button></header>
    {roleKnown&&!isAdmin&&!inRequests&&status!=="PUBLIC_CONTACTS"&&<div className="mb-5"><SupportAnalytics version={version} isAdmin={false}/></div>}
    {roleKnown&&<nav aria-label="Etapas dos chamados" className="mb-4 flex min-w-0 flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:gap-2 sm:p-2.5">
      <span className="hidden items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-slate-400 lg:inline-flex"><Inbox className="size-4"/> Filas</span>
      {tabs.map(([id,label])=>{
        const selected=id==="REQUESTS"?inRequests:id===status;
        const Icon=queueIcons[id];
        return <button key={id} type="button" aria-pressed={selected} onClick={()=>selectMainTab(id)} className={"inline-flex min-h-10 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold leading-5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:px-3 sm:text-sm "+(selected?"border-teal-200 bg-[#087E76] text-white shadow-sm":"border-transparent bg-slate-50/90 text-slate-600 hover:border-teal-100 hover:bg-teal-50 hover:text-teal-800")}>{Icon&&<Icon className="size-4 shrink-0" aria-hidden="true"/>}<span>{label}</span></button>;
      })}
    </nav>}
    {inRequests&&<section className="mb-4 min-w-0 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1"><h2 className="text-lg font-semibold tracking-tight text-[#17332f]">Central de solicitações</h2><p className="mt-1 text-xs leading-relaxed text-slate-500">{isAdmin?"Analise pedidos que exigem uma decisão administrativa.":"Analise pedidos de exclusão de tentativas e encaminhe para aprovação."}</p></div>
        {isAdmin&&<nav aria-label="Tipos de solicitação" className="flex w-full flex-wrap gap-1 rounded-xl border border-slate-200 bg-[#f4f8f7] p-1 sm:w-auto">{[["REFUND_APPROVAL","Estornos"],["ESSAY_RETRY_APPROVAL","Reda\u00e7\u00e3o: novas tentativas"],["ATTEMPT_REQUESTS","Exclusões de tentativas"]].map(([id,label])=><button key={id} type="button" aria-pressed={status===id} onClick={()=>{setQuery("");setSearch("");switchStatus(id);}} className={"flex-1 cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-semibold transition sm:flex-none "+(status===id?"bg-white text-teal-800 shadow-sm ring-1 ring-slate-200":"text-slate-600 hover:text-teal-800")}>{label}</button>)}</nav>}
      </div>
    </section>}

    {status==="PUBLIC_CONTACTS"?<PublicContacts/>:status==="ATTEMPT_REQUESTS"?<AttemptRemovalRequests isAdmin={isAdmin}/>:isAdmin&&status==="DASHBOARD"?<><SupportDashboard summary={response?.data?.summary} onSelect={id=>{setQuery("");setSearch("");switchStatus(id);}}/><SupportAnalytics version={version} isAdmin={isAdmin}/>{message&&<Notice success>{message}</Notice>}</>:<section className={panel}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="min-w-0 flex-1"><h2 className="text-xl font-bold tracking-tight text-[#17332f]">{globalProtocol?"Resultado por protocolo":queueViews[status].heading}</h2><p className="mt-1 text-xs text-slate-500">{data?.total??"—"} chamado(s) · {globalProtocol?"Chamados disponíveis para você":queueViews[status].description}</p></div>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:max-w-[38rem]"><form className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap" onSubmit={e=>{e.preventDefault();const term=query.trim();const isProtocol=/^[a-f0-9-]{8,36}$/i.test(term.replace(/^#\s*/,""));setGlobalProtocol(isProtocol&&!isAdmin);if(isProtocol)setCategory("");if(isProtocol&&isAdmin&&status!=="REFUND_APPROVAL")setStatus("ALL");setSearch(term);setPage(1);}}><label className="relative min-w-0 flex-1"><span className="sr-only">Pesquisa</span><Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400"/><input type="search" className={field+" pl-10"} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Protocolo, título, nome ou e-mail"/></label><button className={primary}>Buscar</button>{(query||search)&&<button type="button" className={secondary} onClick={()=>{setQuery("");setSearch("");setGlobalProtocol(false);setPage(1)}}>Limpar</button>}</form><button type="button" className={secondary+" !min-h-11"} disabled={loading} aria-label="Atualizar chamados" title="Atualizar" onClick={()=>setVersion(v=>v+1)}><RefreshCw className="size-4"/></button></div>
      </div>
      {status!=="ESSAYS"&&status!=="REFUND_APPROVAL"&&status!=="ESSAY_RETRY_APPROVAL"&&!globalProtocol&&<label className="mb-4 block max-w-xs text-xs font-semibold text-slate-600">Categoria do chamado<select aria-label="Categoria do chamado" className={field+" mt-1"} value={category} onChange={e=>{setCategory(e.target.value);setPage(1);}}><option value="">Todas as categorias</option>{supportCategories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}
      {message&&<Notice success>{message}</Notice>}{actionError&&<Notice>{actionError}</Notice>}
      {loading?<DataSkeleton label="Carregando chamados…" />:error?<Notice>{error} <button type="button" onClick={()=>setVersion(v=>v+1)} className="font-bold underline">Tentar novamente</button></Notice>:data?.items?.length?
        <><div className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain lg:rounded-xl lg:border lg:border-slate-200"><table className="block w-full text-left text-sm lg:table lg:min-w-[760px] lg:border-collapse"><thead className="hidden bg-[#f3f8f7] lg:table-header-group"><tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">{["Chamado","Conta","Prioridade","Status","Responsável","Atualização","Detalhes"].map(v=><th key={v} scope="col" className="whitespace-nowrap px-4 py-3.5">{v}</th>)}</tr></thead><tbody className="grid gap-3 lg:table-row-group">{data.items.map(item=><StaffRecordRow title={item.title||"Chamado"} labels={["Chamado","Conta","Prioridade","Status","Responsável","Atualização"]} key={item.id} className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-slate-200 bg-white p-3 align-middle hover:bg-slate-50/60 lg:table-row lg:rounded-none lg:border-0 lg:border-b lg:border-slate-100 lg:p-0 lg:last:border-0">
          <td className="col-span-2 block min-w-0 border-b border-slate-100 pb-2 lg:table-cell lg:min-w-44 lg:border-0 lg:px-4 lg:py-4"><p className="break-words font-semibold text-[#17332f]">{item.title}{item.reopenedAt&&<span className="ml-1 text-base font-bold text-amber-600" title="Retornou à fila por perda de acesso do responsável" aria-label="Chamado reaberto">*</span>}</p><p className="mt-1 max-w-60 truncate text-xs text-slate-500">{item.description}</p><TicketProtocol id={item.id} compact/></td>
          <td className="block min-w-0 lg:table-cell lg:px-4 lg:py-4"><p className="mb-1 text-[11px] font-semibold text-slate-500 lg:hidden">Conta</p><p className="break-words font-semibold text-slate-800">{item.subject?.name||"—"}</p><p className="mt-1 text-xs text-slate-500">{item.subject?.role==="INSTITUTION"?"Instituição":"Estudante"}</p></td>
          <td className="block min-w-0 lg:table-cell lg:px-4 lg:py-4"><p className="mb-1 text-[11px] font-semibold text-slate-500 lg:hidden">Prioridade</p><Priority value={item.priority}/></td><td className="block min-w-0 lg:table-cell lg:px-4 lg:py-4"><p className="mb-1 text-[11px] font-semibold text-slate-500 lg:hidden">Status</p><Status value={item.status}/>{item.essayRetryState&&<p className="mt-1 text-xs font-semibold text-teal-700">{({REQUESTED:"Nova tentativa solicitada",APPROVED:"Nova tentativa liberada",REJECTED:"Pedido de tentativa recusado"})[item.essayRetryState]}</p>}{item.refundRequest&&<p className="mt-1 text-xs font-medium text-teal-700">{({REQUESTED:item.refundRequest.appealedAt?"Contestação de estorno":"Estorno solicitado",PENDING_APPROVAL:"Aguardando aprovação",APPROVED:"Estorno autorizado",REJECTED:"Estorno não aprovado"})[item.refundRequest.status]}</p>}</td>
          <td className="block min-w-0 break-words text-slate-700 lg:table-cell lg:px-4 lg:py-4"><p className="mb-1 text-[11px] font-semibold text-slate-500 lg:hidden">Responsável</p>{item.assignee?.student?.name||item.assignee?.username||item.assigneeNameSnapshot||"—"}{item.canEdit&&<p className="mt-1 text-xs font-medium text-teal-700">Você</p>}</td>
          <td className="col-span-2 block text-xs text-slate-500 lg:table-cell lg:whitespace-nowrap lg:px-4 lg:py-4"><p className="mb-1 font-semibold lg:hidden">Atualização</p>{fmtDate(item.updatedAt||item.createdAt)}</td>
          <td className="col-span-2 block border-t border-slate-100 pt-2 lg:table-cell lg:border-0 lg:px-4 lg:py-4"><div className="flex flex-wrap gap-2">{item.status==="OPEN"&&(!item.refundRequest||item.canClaimRefund)&&<button type="button" className={primary+" !min-h-10 !px-3"} disabled={!!claiming} onClick={()=>claim(item)}>{claiming===item.id?<LoaderCircle className="size-4 animate-spin"/>:<UserCheck className="size-4"/>}Assumir</button>}<button type="button" className={secondary} onClick={()=>{setEditor(item);setMessage("");}}>{item.canEdit?<Pencil className="size-3.5"/>:<Eye className="size-3.5"/>}{item.canSubmitRefund?"Analisar estorno":item.canReviewRefund?"Decidir estorno":item.canEdit?"Editar":"Ver"}</button></div></td>
        </StaffRecordRow>)}</tbody></table></div>{data.items.some(item=>item.reopenedAt)&&<p className="mt-3 text-xs text-slate-500"><strong className="text-amber-600">*</strong> Chamado devolvido à fila porque o responsável foi excluído ou perdeu acesso.</p>}</>:
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center text-sm text-slate-500">Nenhum chamado nesta etapa.</div>}
      {!loading&&!error&&data&&<InfiniteListFooter list={list} buttonClass={secondary}/>}
    </section>}
    {editor&&(editor.refundRequest?<RefundTicketForm key={editor.id} ticket={editor} isAdmin={!!response?.data?.canReviewRefunds} claiming={!!claiming} claimError={actionError} onClaim={()=>claim(editor)} onClose={()=>setEditor(null)} onSaved={(msg,next)=>{setEditor(null);if(next)switchStatus(next);setMessage(msg);setVersion(v=>v+1);}}/>:<TicketForm key={editor.id||"new"} isAdmin={isAdmin} ticket={editor.create?null:editor} initialTitle={editor.initialTitle} onClose={()=>setEditor(null)} onSaved={(msg,next)=>{setEditor(null);if(next)switchStatus(next);setMessage(msg);setVersion(v=>v+1);}}/>)}
  </>;
}
