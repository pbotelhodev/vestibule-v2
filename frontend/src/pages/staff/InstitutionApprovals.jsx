import { useEffect, useRef, useState } from "react";
import { ArrowRight, Building2, Check, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Clock3, Eye, EyeOff, FileCheck2, LoaderCircle, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";

const PAGE_SIZE=15;
const panel="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6";
const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";
const primary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40";
const danger="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40";

const actions={
  CREATE_INSTITUTION:"Novo cadastro de instituição",
  UPDATE_INSTITUTION:"Atualização de instituição",
  UPDATE_PROFILE:"Dados ou contrato institucional",
  CREATE_TEAM:"Novo integrante da equipe",
  UPDATE_TEAM:"Atualização de integrante",
  ASSIGN_SIMULATION:"Vincular simulado",
  UNASSIGN_SIMULATION:"Desvincular simulado",
  UPDATE_LEAD:"Atualização de proposta comercial",
  CONVERT_LEAD:"Cadastrar instituição a partir de proposta",
  ARCHIVE_LEAD:"Excluir solicitação comercial"
};
const statuses={PENDING:"Pendente",APPROVED:"Aprovada",REJECTED:"Rejeitada"};
const tones={PENDING:"border-amber-200 bg-amber-50 text-amber-800",APPROVED:"border-teal-200 bg-teal-50 text-teal-800",REJECTED:"border-rose-200 bg-rose-50 text-rose-700"};
const fieldNames={
  name:"Nome",email:"E-mail",institutionCode:"Código institucional",
  cnpj:"CNPJ",city:"Cidade / UF",phone:"Telefone / WhatsApp",responsibleName:"Responsável institucional",
  pricePerStudentCents:"Valor mensal contratado por aluno",seatLimit:"Limite de alunos",billingCycle:"Modalidade de cobrança",moduleIds:"Módulos disponíveis",
  planStatus:"Situação do contrato",planStartsAt:"Início do contrato",planEndsAt:"Término do contrato",
  status:"Situação",role:"Função institucional",active:"Acesso ativo"
};
const fieldOrder=Object.keys(fieldNames);
const sensitiveKeys=["email","cnpj","phone","institutionCode"];
const enumLabels={
  ACTIVE:"Ativo",PENDING:"Pendente",SUSPENDED:"Suspenso",NOT_CONFIGURED:"Não configurado",PROPOSED:"Proposta",
  ENDED:"Encerrado",CLOSED:"Encerrado",CANCELLED:"Cancelado",EXPIRED:"Expirado",PENDING_CONTACT:"Aguardando contato",CONTACTED:"Contatado",
  TEACHER:"Professor",MANAGER:"Gestor",ADMIN:"Administrador institucional",monthly:"Mensal",annual:"Anual",
  simulados:"Simulados",provas:"Provas",relatorios:"Relatórios",questoes:"Banco de questões",redacao:"Redação"
};
const clean=value=>String(value??"").trim();
const fmtDate=value=>value&&Number.isFinite(+new Date(value))?new Date(value).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"—";
const dateOnly=value=>value&&Number.isFinite(+new Date(value))?new Date(value).toLocaleDateString("pt-BR",{timeZone:"UTC"}):"—";
const money=value=>Number.isFinite(Number(value))?(Number(value)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}):"—";
const errorText=error=>error?.response?.data?.message||error?.response?.data?.error||"Não foi possível concluir a solicitação. Tente novamente.";
const institutionText=request=>request.institutionName||request.before?.institution?.name||request.before?.lead?.institutionName||request.payload?.name||"Instituição";
const resourceText=request=>request.resourceName||request.before?.member?.name||request.before?.simulation?.title||"";
const actionText=request=>actions[request.action]||"Solicitação institucional";
const requestStatus=request=>statuses[request?.status]||"Situação desconhecida";

function Badge({status}){
 return <span className={"inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold "+(tones[status]||"border-slate-200 bg-slate-50 text-slate-600")}><span className={"size-1.5 rounded-full "+(status==="PENDING"?"bg-amber-500":status==="APPROVED"?"bg-teal-600":status==="REJECTED"?"bg-rose-500":"bg-slate-400")}/>{statuses[status]||"Desconhecida"}</span>;
}
function Notice({children,kind="error"}){
 const tone=kind==="success"?"border-teal-200 bg-teal-50 text-teal-900":kind==="warning"?"border-amber-200 bg-amber-50 text-amber-900":"border-rose-200 bg-rose-50 text-rose-900";
 return <div role={kind==="success"?"status":"alert"} className={"flex items-start gap-2 rounded-xl border px-4 py-3 text-sm leading-6 "+tone}>{kind==="success"?<Check className="mt-1 size-4 shrink-0"/>:<CircleAlert className="mt-1 size-4 shrink-0"/>}<div className="min-w-0">{children}</div></div>;
}
function Loading({label="Carregando solicitações…"}){
 return <div role="status" className="flex min-h-28 items-center justify-center gap-2 rounded-xl bg-slate-50 p-5 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin text-teal-700"/>{label}</div>;
}
function maskedValue(key,value,reveal){
 const raw=clean(value),digits=raw.replace(/\D/g,"");
 if(key==="cnpj"){
  if(digits.length!==14)return reveal?raw:"••••";
  return reveal?digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,"$1.$2.$3/$4-$5"):digits.slice(0,2)+".•••.•••/••••-"+digits.slice(-2);
 }
 if(key==="phone")return reveal?raw:(digits.length>=4?"•••••-"+digits.slice(-4):"••••");
 if(key==="email"){
  if(reveal)return raw;
  const at=raw.lastIndexOf("@");return at>0?raw.slice(0,1)+"•••@"+raw.slice(at+1):"••••";
 }
 if(key==="institutionCode")return reveal?raw:(raw.length>4?raw.slice(0,2)+"•••"+raw.slice(-2):"••••");
 return raw;
}
function displayValue(key,value,reveal,missing="—"){
 if(value==null||value==="")return missing;
 if(sensitiveKeys.includes(key))return maskedValue(key,value,reveal);
 if(key==="pricePerStudentCents")return money(value);
 if(key==="planStartsAt"||key==="planEndsAt")return dateOnly(value);
 if(key==="active")return value===true?"Sim":value===false?"Não":"—";
 if(key==="seatLimit")return Number.isFinite(Number(value))?Number(value).toLocaleString("pt-BR"):"—";
 if(Array.isArray(value))return value.length?value.map(v=>enumLabels[v]||String(v)).join(", "):"Nenhum";
 return typeof value==="object"?"Informação não disponível":enumLabels[value]??String(value);
}
function comparison(request){
 const payload=request.payload&&typeof request.payload==="object"&&!Array.isArray(request.payload)?request.payload:{};
 const before=request.before||{};
 if(request.action==="ASSIGN_SIMULATION"||request.action==="UNASSIGN_SIMULATION"){
  const assigned=Boolean(before.association);
  return {rows:[{key:"simulation",label:"Simulado",before:before.simulation?.title||resourceText(request)||"Simulado",after:before.simulation?.title||resourceText(request)||"Simulado",same:true},{key:"association",label:"Vínculo institucional",before:assigned?"Vinculado":"Não vinculado",after:request.action==="ASSIGN_SIMULATION"?"Vinculado":"Não vinculado",same:assigned===(request.action==="ASSIGN_SIMULATION")}],creation:false,unknown:!actions[request.action]||Object.keys(payload).some(k=>k!=="simulationId")};
 }
 if(request.action==="ARCHIVE_LEAD")return {rows:[{key:"status",label:"Solicitação",before:"Contatada",after:"Excluída (histórico preservado)",same:false}],creation:false,unknown:false};
 const lead=before.lead;
 const convertedOriginal=lead?{name:lead.institutionName,email:lead.email,cnpj:lead.cnpj,city:lead.city,responsibleName:lead.representativeName,phone:lead.whatsapp,seatLimit:lead.studentCount,moduleIds:lead.moduleIds,billingCycle:lead.billingCycle,pricePerStudentCents:lead.billingCycle==="annual"?Math.round(lead.totalCents/(12*lead.studentCount)):lead.pricePerStudentCents}:null;
 const creation=["CREATE_INSTITUTION","CREATE_TEAM"].includes(request.action);
 const original=request.action==="UPDATE_INSTITUTION"?before.institution:request.action==="UPDATE_PROFILE"?before.profile:request.action==="UPDATE_TEAM"?before.member:request.action==="UPDATE_LEAD"?before.lead:request.action==="CONVERT_LEAD"?convertedOriginal:null;
 const rows=fieldOrder.filter(key=>Object.hasOwn(payload,key)).map(key=>({key,label:fieldNames[key],before:original?.[key],after:payload[key],same:!creation&&JSON.stringify(original?.[key]??null)===JSON.stringify(payload[key]??null)}));
 return {rows,creation,unknown:!actions[request.action]||Object.keys(payload).some(key=>!fieldNames[key])||rows.length===0};
}
function Comparison({request,reveal}){
 const {rows,creation,unknown}=comparison(request);
 return <div className="space-y-3">
   {unknown&&<Notice kind="warning">Há informações que esta versão do painel não consegue apresentar. Atualize o registro antes de aprovar.</Notice>}
   <div className="overflow-hidden rounded-xl border border-slate-200">
     <div className="grid grid-cols-2 gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500"><span>{creation?"Cadastro atual":"Valor registrado no envio"}</span><span className="text-teal-700">Valor proposto</span></div>
     <div className="divide-y divide-slate-100">{rows.map(row=><div key={row.key} className="px-4 py-3"><div className="mb-2 flex flex-wrap items-center gap-2"><p className="text-xs font-semibold text-slate-700">{row.label}</p>{row.same?<span className="text-[10px] font-medium text-slate-400">Sem alteração</span>:<span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">{creation?"Novo dado":"Alteração"}</span>}</div><div className="grid grid-cols-2 gap-3 text-sm leading-6"><p className="min-w-0 whitespace-pre-wrap break-words text-slate-500">{displayValue(row.key,row.before,reveal,creation?"Não existe":"—")}</p><p className={"min-w-0 whitespace-pre-wrap break-words rounded-lg px-2 "+(row.same?"text-slate-700":"bg-teal-50/70 font-medium text-teal-900")}>{displayValue(row.key,row.after,reveal,row.after==null?"Não informado":"—")}</p></div></div>)}</div>
   </div>
 </div>;
}
function Dialog({request,busy,onClose,children}){
 const ref=useRef(null), closeRef=useRef(onClose), busyRef=useRef(busy);
 useEffect(()=>{closeRef.current=onClose;busyRef.current=busy;},[onClose,busy]);
 useEffect(()=>{
  const old=document.activeElement;
  const focusable=()=>Array.from(ref.current?.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[href],[tabindex="0"]')||[]);
  focusable()[0]?.focus();
  function keydown(event){
   if(event.key==="Escape"&&!busyRef.current){event.preventDefault();closeRef.current();}
   if(event.key==="Tab"){const items=focusable();if(!items.length)return;const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
  }
  document.addEventListener("keydown",keydown);return()=>{document.removeEventListener("keydown",keydown);old?.focus?.();};
 },[]);
 return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#102b3b]/45 p-3 backdrop-blur-sm sm:p-6"><section role="dialog" aria-modal="true" aria-label="Detalhes da solicitação" ref={ref} className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
   <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 p-5 sm:px-6"><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><p className="text-xs font-semibold text-teal-700">Aprovação institucional</p><Badge status={request.status}/></div><h2 className="break-words text-lg font-bold tracking-tight text-slate-950 sm:text-xl">{actionText(request)}</h2><p className="mt-1 break-words text-sm text-slate-500">{institutionText(request)}</p></div><button type="button" onClick={onClose} disabled={busy} className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40" aria-label="Fechar"><X className="size-5"/></button></header>
   <div className="min-h-0 overflow-y-auto overscroll-contain">{children}</div>
 </section></div>;
}

export default function InstitutionApprovals({staffRole}){
 const isAdmin=staffRole==="ADMIN";
 const [status,setStatus]=useState("PENDING"),[query,setQuery]=useState(""),[search,setSearch]=useState(""),[page,setPage]=useState(1),[version,setVersion]=useState(0);
 const [response,setResponse]=useState({key:null,data:null,error:""});
 const [selected,setSelected]=useState(null),[detailVersion,setDetailVersion]=useState(0),[detail,setDetail]=useState({key:null,request:null,error:""});
 const [working,setWorking]=useState(""),[actionError,setActionError]=useState(""),[conflict,setConflict]=useState(false),[rejecting,setRejecting]=useState(false),[reason,setReason]=useState(""),[notice,setNotice]=useState(""),[reveal,setReveal]=useState(false);
 const key=JSON.stringify([status,search,page,version]),loading=response.key!==key,data=loading?null:response.data,error=loading?"":response.error;
 const selectedId=selected?.id??null,detailKey=selectedId+":"+detailVersion,detailLoading=Boolean(selectedId)&&detail.key!==detailKey;
 const current=detail.key===detailKey&&detail.request?detail.request:selected;
 const canDecide=isAdmin&&!detailLoading&&!detail.error&&current?.status==="PENDING";
 const unknown=current?comparison(current).unknown:true;
 useEffect(()=>{
  const controller=new AbortController();
  api.get("/staff/institution-approvals",{signal:controller.signal,params:{page,pageSize:PAGE_SIZE,...(status!=="ALL"?{status}:{}),...(search?{search}:{})}}).then(({data:result})=>{
   if(controller.signal.aborted)return;const last=Math.max(1,Math.ceil(Number(result?.total||0)/Number(result?.pageSize||PAGE_SIZE)));if(page>last){setPage(last);return;}setResponse({key,data:result,error:""});
  }).catch(e=>{if(!controller.signal.aborted)setResponse({key,data:null,error:errorText(e)});});
  return()=>controller.abort();
 },[status,search,page,key]);
 useEffect(()=>{
  if(!selectedId)return;
  const controller=new AbortController();
  api.get("/staff/institution-approvals/"+encodeURIComponent(selectedId),{signal:controller.signal}).then(({data:result})=>{if(!controller.signal.aborted)setDetail({key:detailKey,request:result.request,error:result.request?.id===selectedId?"":"Solicitação não confirmada pelo servidor."});}).catch(e=>{if(!controller.signal.aborted)setDetail({key:detailKey,request:null,error:errorText(e)});});
  return()=>controller.abort();
 },[selectedId,detailKey]);
 const resetDecision=()=>{setActionError("");setConflict(false);setRejecting(false);setReason("");setReveal(false)};
 const open=item=>{setSelected(item);setDetailVersion(v=>v+1);resetDecision();setNotice("")};
 const close=()=>{if(working)return;setSelected(null);resetDecision()};
 const refresh=()=>{setVersion(v=>v+1)};
 const refreshDetails=()=>{if(working)return;setActionError("");setDetailVersion(v=>v+1);refresh()};
 const changeStatus=next=>{if(next!==status){setStatus(next);setPage(1)}};
 const searchSubmit=event=>{event.preventDefault();const value=clean(query);if(search===value&&page===1)refresh();else{setSearch(value);setPage(1)}};
 const clearSearch=()=>{setQuery("");setSearch("");setPage(1);refresh()};
 const maxPage=Math.max(1,Math.ceil(Number(data?.total||0)/Number(data?.pageSize||PAGE_SIZE)));
 async function decide(action){
  if(!canDecide||working)return;
  if(action==="approve"&&unknown){setActionError("Revise os dados exibidos antes de aprovar.");return;}
  const trimmed=clean(reason);if(action==="reject"&&(!trimmed||trimmed.length>500)){setActionError("Informe o motivo da rejeição com até 500 caracteres.");return;}
  if(!window.confirm(action==="approve"?"Aprovar esta solicitação? As alterações propostas serão aplicadas ao cadastro institucional agora.":"Rejeitar esta solicitação? As alterações propostas não serão aplicadas."))return;
  setWorking(action);setActionError("");setConflict(false);
  try{
   const {data:result}=await api.post("/staff/institution-approvals/"+encodeURIComponent(selectedId)+"/"+action,action==="reject"?{reason:trimmed}:{});
   const request=result?.request, expected=action==="approve"?"APPROVED":"REJECTED";
   if(request?.id!==selectedId||request.status!==expected){setActionError("O servidor não confirmou a decisão. Atualize o registro para verificar.");setDetailVersion(v=>v+1);refresh();return;}
   setDetail({key:detailKey,request,error:""});setSelected(request);setRejecting(false);setReason("");setNotice(action==="approve"?"Solicitação aprovada. Alterações aplicadas pelo servidor.":"Solicitação rejeitada. Nenhuma alteração proposta foi aplicada.");refresh();
  }catch(e){setActionError(errorText(e));if(e?.response?.status===409){setConflict(true);refresh();}}finally{setWorking("")}
 }
 return <section className="mx-auto max-w-7xl space-y-5 pb-8">
  <header className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-teal-700">Gestão institucional</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-[#102b3b] sm:text-4xl">{isAdmin?"Aprovações institucionais":"Minhas solicitações"}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{isAdmin?"Revise o cadastro atual e as alterações propostas pela equipe comercial antes de autorizar a aplicação.":"Acompanhe as solicitações que você enviou. Nenhuma proposta pendente altera o cadastro oficial da instituição."}</p></div><button type="button" disabled={loading} className={secondary} onClick={refresh}><RefreshCw className={"size-4 "+(loading?"animate-spin":"")}/> Atualizar</button></header>
  {!selected&&notice&&<Notice kind="success">{notice}</Notice>}
  <section className={panel}>
    <div className="flex flex-wrap items-center gap-3"><div className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800"><ClipboardCheck className="size-6"/></div><div><h2 className="font-bold text-[#17332f]">{isAdmin?"Fila de aprovação":"Histórico de solicitações"}</h2><p className="mt-1 text-xs text-slate-500">{data?Number(data.total||0).toLocaleString("pt-BR"):"—"} registro(s) no filtro selecionado</p></div></div>
    <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filtrar situação">{[["PENDING","Pendentes"],["APPROVED","Aprovadas"],["REJECTED","Rejeitadas"],["ALL","Todas"]].map(([value,label])=><button type="button" key={value} aria-pressed={status===value} className={"inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition "+(status===value?"border-teal-200 bg-teal-50 text-teal-800":"border-slate-200 bg-white text-slate-600 hover:bg-slate-50")} onClick={()=>changeStatus(value)}>{label}{Number.isInteger(data?.stats?.[value])&&<span className="rounded-md bg-white px-1.5 py-0.5 text-xs tabular-nums text-slate-500">{data.stats[value]}</span>}</button>)}</div>
    <form onSubmit={searchSubmit} className="mt-5 flex max-w-xl gap-2"><label className="relative min-w-0 flex-1"><span className="sr-only">Pesquisar solicitações</span><Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400"/><input type="search" maxLength={100} value={query} onChange={event=>setQuery(event.target.value)} className={field+" pl-10 pr-10"} placeholder={isAdmin?"Instituição, colaborador ou ação":"Instituição ou ação"}/>{query&&<button type="button" onClick={clearSearch} aria-label="Limpar pesquisa" className="absolute right-3 top-3 text-slate-400 hover:text-slate-700"><X className="size-4"/></button>}</label><button type="submit" className={secondary} disabled={loading}>Buscar</button></form>
    <div className="mt-5">{loading?<Loading/>:error?<Notice>{error} <button type="button" onClick={refresh} className="font-semibold underline">Tentar novamente</button></Notice>:data?.items?.length?<div className="overflow-hidden rounded-xl border border-slate-200"><div className="hidden grid-cols-[minmax(0,2fr)_1fr_1.1fr_1fr_auto] gap-4 bg-[#f5f9f8] px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 xl:grid"><span>Instituição / solicitação</span><span>Solicitante</span><span>Envio</span><span>Situação</span><span>Detalhes</span></div><div className="divide-y divide-slate-100">{data.items.map(item=><article key={item.id} className="grid min-w-0 items-center gap-3 p-4 transition hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,2fr)_1fr_1.1fr_1fr_auto] xl:gap-4"><div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><Building2 className="size-5"/></span><div className="min-w-0"><p className="break-words text-sm font-bold text-slate-950">{institutionText(item)}</p><p className="mt-1 break-words text-xs text-slate-600">{actionText(item)}{resourceText(item)&&resourceText(item)!==institutionText(item)?" · "+resourceText(item):""}</p></div></div><div className="min-w-0"><p className="text-[11px] font-medium text-slate-400 xl:hidden">Solicitante</p><p className="break-words text-sm text-slate-700">{item.requesterName||(isAdmin?"Colaborador":"Minha conta")}</p></div><div><p className="text-[11px] font-medium text-slate-400 xl:hidden">Data do envio</p><p className="whitespace-nowrap text-xs text-slate-500">{fmtDate(item.createdAt)}</p></div><Badge status={item.status}/><button type="button" className={(isAdmin&&item.status==="PENDING"?primary:secondary)+" justify-self-start sm:justify-self-end"} onClick={()=>open(item)}>{isAdmin&&item.status==="PENDING"?<ShieldCheck className="size-4"/>:<Eye className="size-4"/>}{isAdmin&&item.status==="PENDING"?"Revisar":"Visualizar"}<ArrowRight className="hidden size-3.5 sm:block"/></button></article>)}</div></div>:<div className="flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center"><span className="mb-3 grid size-12 place-items-center rounded-xl bg-teal-50 text-teal-800">{status==="PENDING"?<Clock3 className="size-6"/>:<FileCheck2 className="size-6"/>}</span><p className="font-semibold text-slate-900">{status==="PENDING"?"Nenhuma solicitação pendente":"Nenhuma solicitação neste filtro"}</p><p className="mt-1 max-w-sm text-sm text-slate-500">Quando houver solicitações, elas aparecerão aqui com o status correspondente.</p></div>}</div>
    {!loading&&!error&&data&&<footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><p className="text-xs text-slate-500">Página {page} de {maxPage}</p><div className="flex gap-2"><button type="button" className={secondary} disabled={page<=1} onClick={()=>setPage(n=>n-1)}><ChevronLeft className="size-4"/> Anterior</button><button type="button" className={secondary} disabled={page>=maxPage} onClick={()=>setPage(n=>n+1)}>Próxima <ChevronRight className="size-4"/></button></div></footer>}
  </section>
  {selected&&current&&<Dialog request={current} busy={Boolean(working)} onClose={close}><div className="space-y-5 p-5 sm:p-6">
    <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2"><div><p className="text-xs font-semibold text-slate-500">Solicitante</p><p className="mt-1 font-medium text-slate-900">{current.requesterName||(isAdmin?"Colaborador":"Minha conta")}</p></div><div><p className="text-xs font-semibold text-slate-500">Enviado em</p><p className="mt-1 font-medium text-slate-900">{fmtDate(current.createdAt)}</p></div>{resourceText(current)&&<div><p className="text-xs font-semibold text-slate-500">Registro relacionado</p><p className="mt-1 break-words text-slate-900">{resourceText(current)}</p></div>}{current.reviewedAt&&<div><p className="text-xs font-semibold text-slate-500">Decisão</p><p className="mt-1 font-medium text-slate-900">{requestStatus(current)} em {fmtDate(current.reviewedAt)}</p>{current.reviewerName&&<p className="mt-1 text-xs text-slate-500">Por {current.reviewerName}</p>}</div>}</div>
    {current.status==="PENDING"&&<Notice kind="warning">Pendente de análise. Os valores propostos ainda não foram aplicados à instituição.</Notice>}
    {current.status==="APPROVED"&&<Notice kind="success">A solicitação foi aprovada. As alterações foram aplicadas no momento da aprovação.</Notice>}
    {current.status==="REJECTED"&&<Notice>A solicitação foi rejeitada. As alterações propostas não foram aplicadas.{current.reason&&<p className="mt-2 whitespace-pre-wrap break-words"><strong>Motivo:</strong> {current.reason}</p>}</Notice>}
    {notice&&<Notice kind="success">{notice}</Notice>}
    {conflict&&<Notice kind="warning">A solicitação ou o cadastro oficial pode ter mudado desde o envio. A operação não foi aplicada. Atualize os detalhes e, se o conflito persistir, rejeite a solicitação e peça um novo envio.</Notice>}
    {actionError&&<Notice>{actionError}</Notice>}
    {detailLoading?<Loading label="Conferindo o registro no servidor…"/>:detail.error?<Notice>{detail.error}</Notice>:null}
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">Alterações solicitadas</h3><p className="mt-1 text-xs leading-5 text-slate-500">Compare os valores registrados no momento da solicitação com a proposta.</p></div><button type="button" className={secondary} onClick={()=>setReveal(value=>!value)}>{reveal?<EyeOff className="size-4"/>:<Eye className="size-4"/>}{reveal?"Ocultar dados":"Exibir dados completos"}</button></div>
    <Comparison request={current} reveal={reveal}/>
    {canDecide&&rejecting&&<form onSubmit={e=>{e.preventDefault();decide("reject")}} className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4"><p className="text-sm font-bold text-rose-900">Motivo da rejeição</p><label className="block"><span className="sr-only">Motivo da rejeição</span><textarea required maxLength={500} rows={4} value={reason} onChange={e=>setReason(e.target.value)} disabled={Boolean(working)} className={field+" resize-y"} placeholder="Explique o que precisa ser corrigido." /></label><div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>{setRejecting(false);setReason("")}} disabled={Boolean(working)} className={secondary}>Cancelar</button><button type="submit" className={danger} disabled={Boolean(working)||!clean(reason)}>{working==="reject"?<LoaderCircle className="size-4 animate-spin"/>:<X className="size-4"/>} Confirmar rejeição</button></div></form>}
    <footer className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white pt-4"><button type="button" onClick={refreshDetails} disabled={Boolean(working)||detailLoading} className={secondary}><RefreshCw className="size-4"/> Atualizar detalhes</button><div className="flex flex-wrap gap-2"><button type="button" onClick={close} disabled={Boolean(working)} className={secondary}>Fechar</button>{canDecide&&!rejecting&&<><button type="button" disabled={Boolean(working)} onClick={()=>setRejecting(true)} className={danger}><X className="size-4"/> Rejeitar</button><button type="button" disabled={Boolean(working)||unknown} onClick={()=>decide("approve")} className={primary}>{working==="approve"?<LoaderCircle className="size-4 animate-spin"/>:<Check className="size-4"/>} Aprovar alterações</button></>}</div></footer>
  </div></Dialog>}
 </section>;
}
