import ContractPricingFields from "./ContractPricingFields";
import ContractValuePreview from "./ContractValuePreview";
import {pricingForm,pricingPayload,pricingDescription,discountDescription} from "../../services/institutionPricing";
import TrialDurationPicker from "./TrialDurationPicker";
import {emptyTrialChoice,trialDurationDays} from "./trialDuration";
import TemporaryPasswordDisclosure from "./TemporaryPasswordDisclosure";
import DataSkeleton from "../../components/ui/DataSkeleton";
import { useInfiniteList } from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import {formatCnpj,formatPhone} from "../../services/formatters";
import {contractedModuleLabels} from "../../services/institutionContract";
import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Eye, EyeOff, LoaderCircle, RefreshCw, Search, X } from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";

const panel="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6";
const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";
const primary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40";
const danger="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40";

const actions={
  CREATE_INSTITUTION:"Novo cadastro de instituição",
  UPDATE_INSTITUTION:"Atualização de instituição",
  UPDATE_PROFILE:"Dados ou contrato institucional",
  CONTRACT_ADDENDUM:"Solicitação de aditivo contratual",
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
  pricePerStudentCents:"Valor bruto mensal por aluno",pricingMode:"Modelo de preço",fixedAnnualCents:"Total anual final fixo",discountBasisPoints:"Desconto percentual",discountCents:"Desconto fixo no ciclo",seatLimit:"Previsão de alunos",billingCycle:"Modalidade de cobrança",moduleIds:"Módulos disponíveis",
  planStatus:"Situação do contrato",planStartsAt:"Início do contrato",planEndsAt:"Término do contrato",
  status:"Situação",role:"Função institucional",active:"Acesso ativo",requestReason:"Motivo da solicitação"
};
const fieldOrder=Object.keys(fieldNames);
const sensitiveKeys=["email","cnpj","phone","institutionCode"];
const enumLabels={
  ACTIVE:"Ativo",PENDING:"Pendente",SUSPENDED:"Suspenso",NOT_CONFIGURED:"Não configurado",PROPOSED:"Proposta",
  ENDED:"Encerrado",CLOSED:"Encerrado",CANCELLED:"Cancelado",EXPIRED:"Expirado",PENDING_CONTACT:"Aguardando contato",CONTACTED:"Contatado",
  TEACHER:"Professor",MANAGER:"Gestor",ADMIN:"Administrador institucional",monthly:"Mensal",annual:"Anual",
  PER_STUDENT:"Por aluno",FIXED_ANNUAL:"Total anual fixo",simulados:"Simulados",provas:"Provas",relatorios:"Relatórios",questoes:"Banco de questões",redacao:"Redação sem IA",redacao_ia:"Redação com IA"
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
function Loading({label="Carregando solicitações…"}){return <DataSkeleton label={label}/>;}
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
 if(["pricePerStudentCents","fixedAnnualCents","discountCents"].includes(key))return money(value);
 if(key==="discountBasisPoints")return (value/100).toLocaleString("pt-BR",{maximumFractionDigits:2})+"%";
 if(key==="planStartsAt"||key==="planEndsAt")return dateOnly(value);
 if(key==="active")return value===true?"Sim":value===false?"Não":"—";
 if(key==="seatLimit")return Number.isFinite(Number(value))?Number(value).toLocaleString("pt-BR"):"—";
 if(key==="moduleIds"&&Array.isArray(value))return contractedModuleLabels(value).join(", ")||"Nenhum";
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
 const convertedOriginal=lead?{name:lead.institutionName,email:lead.institutionEmail||lead.email,cnpj:lead.cnpj,city:lead.city,responsibleName:lead.representativeName,phone:lead.whatsapp,seatLimit:lead.studentCount,moduleIds:lead.moduleIds,billingCycle:lead.billingCycle,pricePerStudentCents:lead.billingCycle==="annual"?Math.round(lead.totalCents/(12*lead.studentCount)):lead.pricePerStudentCents}:null;
 const creation=["CREATE_INSTITUTION","CREATE_TEAM"].includes(request.action);
 const original=request.action==="UPDATE_INSTITUTION"?before.institution:["UPDATE_PROFILE","CONTRACT_ADDENDUM"].includes(request.action)?before.profile:request.action==="UPDATE_TEAM"?before.member:request.action==="UPDATE_LEAD"?before.lead:request.action==="CONVERT_LEAD"?convertedOriginal:null;
 const fixed=(payload.pricingMode??original?.pricingMode)==="FIXED_ANNUAL";
 const rows=fieldOrder.filter(key=>Object.hasOwn(payload,key)&&!(fixed&&["discountBasisPoints","discountCents","pricePerStudentCents"].includes(key)&&payload[key]==null)).map(key=>({key,label:fieldNames[key],before:original?.[key],after:payload[key],same:!creation&&JSON.stringify(original?.[key]??null)===JSON.stringify(payload[key]??null)}));
 return {rows,creation,unknown:!actions[request.action]||Object.keys(payload).some(key=>!fieldNames[key])||rows.length===0};
}
function AddendumContacts({data}){
 if(!data)return <section className="rounded-xl border border-slate-200 p-4 text-xs text-slate-500">Esta solicitação foi enviada antes do registro automático dos contatos. Consulte o cadastro da instituição para falar com a gestão.</section>;
 const {school,requester}=data;
 function card(title,rows){return <section className="min-w-0 space-y-2 rounded-xl border border-slate-200 bg-white p-3.5"><h4 className="font-semibold text-slate-900">{title}</h4><dl className="space-y-2">{rows.map(([label,value])=><div className="grid gap-0.5" key={label}><dt className="text-[11px] font-semibold text-slate-500">{label}</dt><dd className="break-all text-sm font-medium text-slate-800">{value||"Não informado"}</dd></div>)}</dl></section>;}
 return <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"><div><h3 className="font-bold text-slate-900">Contatos para negociação</h3><p className="mt-1 text-xs text-slate-500">Informações cadastradas no momento do envio.</p></div><div className="grid gap-3 sm:grid-cols-2">{card("Escola", [["Nome",school?.name],["Código",school?.code],["CNPJ",school?.cnpj?formatCnpj(school.cnpj):null],["Cidade / UF",school?.city],["Responsável",school?.responsibleName],["E-mail",school?.email],["Telefone",school?.phone?formatPhone(school.phone):null]])}{card("Gestor solicitante",[["Nome",requester?.name],["Função",requester?.role==="MASTER"?"Conta master":enumLabels[requester?.role]||requester?.role],["E-mail",requester?.email],["Telefone",requester?.phone?formatPhone(requester.phone):null]])}</div></section>;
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
 return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#102b3b]/45 p-3 backdrop-blur-sm sm:p-6"><section role="dialog" data-staff-modal="large" aria-modal="true" aria-label="Detalhes da solicitação" ref={ref} className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
   <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 p-5 sm:px-6"><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><p className="text-xs font-semibold text-teal-700">Aprovação institucional</p><Badge status={request.status}/></div><h2 className="break-words text-lg font-bold tracking-tight text-slate-950 sm:text-xl">{actionText(request)}</h2><p className="mt-1 break-words text-sm text-slate-500">{institutionText(request)}</p></div><button type="button" onClick={onClose} disabled={busy} className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40" aria-label="Fechar"><X className="size-5"/></button></header>
   <div className="min-h-0 overflow-y-auto overscroll-contain">{children}</div>
 </section></div>;
}

export default function InstitutionApprovals({staffRole,historyOnly=false}){
 const isAdmin=staffRole==="ADMIN";
 const [temporaryCredentials,setTemporaryCredentials]=useState(null);
 const [status,setStatus]=useState(historyOnly?"APPROVED":"PENDING"),[query,setQuery]=useState(""),[search,setSearch]=useState("");
 const [selected,setSelected]=useState(null),[detailVersion,setDetailVersion]=useState(0),[detail,setDetail]=useState({key:null,request:null,error:""});
 const [pricing,setPricing]=useState(null),[termsConfirmed,setTermsConfirmed]=useState(false);
 const [trialChoice,setTrialChoice]=useState(emptyTrialChoice);
 const [working,setWorking]=useState(""),[actionError,setActionError]=useState(""),[conflict,setConflict]=useState(false),[rejecting,setRejecting]=useState(false),[reason,setReason]=useState(""),[notice,setNotice]=useState(""),[reveal,setReveal]=useState(false);
 const list=useInfiniteList({api,path:historyOnly?"/staff/institution-approvals/approved-addenda":"/staff/institution-approvals",params:{...(!historyOnly&&status!=="ALL"?{status}:{}),...(search?{search}:{})},errorText});
 const {loading,data,error,page,setPage,reload:setVersion}=list;
 const selectedId=selected?.id??null,detailKey=selectedId+":"+detailVersion,detailLoading=Boolean(selectedId)&&detail.key!==detailKey;
 const current=detail.key===detailKey&&detail.request?detail.request:selected;
 const canDecide=isAdmin&&!historyOnly&&!detailLoading&&!detail.error&&current?.status==="PENDING";
 const unknown=current?comparison(current).unknown:true,addendum=current?.action==="CONTRACT_ADDENDUM";
 const trialCreation=["CREATE_INSTITUTION","CONVERT_LEAD"].includes(current?.action),trialDays=trialDurationDays(trialChoice);
 const beforeProfile=current?.before?.profile||{},effectivePricing=pricing||pricingForm(beforeProfile);
 const parsedPricing=pricingPayload(effectivePricing,beforeProfile.billingCycle,{required:true,seatLimit:beforeProfile.seatLimit});
 const validPrice=Boolean(parsedPricing.payload);
 const proposedPricing=["CREATE_INSTITUTION","CONVERT_LEAD","UPDATE_PROFILE"].includes(current?.action)?{...beforeProfile,...current?.payload}:null;
 useEffect(()=>{
  if(!selectedId)return;
  const controller=new AbortController();
  api.get("/staff/institution-approvals/"+encodeURIComponent(selectedId),{signal:controller.signal}).then(({data:result})=>{if(!controller.signal.aborted)setDetail({key:detailKey,request:result.request,error:result.request?.id===selectedId?"":"Solicitação não confirmada pelo servidor."});}).catch(e=>{if(!controller.signal.aborted)setDetail({key:detailKey,request:null,error:errorText(e)});});
  return()=>controller.abort();
 },[selectedId,detailKey]);
 const resetDecision=()=>{setActionError("");setConflict(false);setRejecting(false);setReason("");setReveal(false);setPricing(null);setTermsConfirmed(false);setTrialChoice(emptyTrialChoice)};
 const open=item=>{setSelected(item);setDetailVersion(v=>v+1);resetDecision();setNotice("")};
 const close=()=>{if(working)return;setSelected(null);resetDecision()};
 const refresh=()=>{setVersion(v=>v+1)};
 const refreshDetails=()=>{if(working)return;setActionError("");setDetailVersion(v=>v+1);refresh()};
 const changeStatus=next=>{if(next!==status){setStatus(next);setPage(1)}};
 const searchSubmit=event=>{event.preventDefault();const value=clean(query);if(search===value&&page===1)refresh();else{setSearch(value);setPage(1)}};
 const clearSearch=()=>{setQuery("");setSearch("");setPage(1);refresh()};
 async function decide(action){
  if(!canDecide||working)return;
  if(action==="approve"&&unknown){setActionError("Revise os dados exibidos antes de aprovar.");return;}
  const trimmed=clean(reason);if(action==="reject"&&(!trimmed||trimmed.length>500)){setActionError("Informe o motivo da rejeição com até 500 caracteres.");return;}
  if(action==="approve"&&trialCreation&&!Number.isInteger(trialDays)){setActionError("Informe um período de teste de 1 a 365 dias ou selecione Sem teste.");return;}
  if(action==="approve"&&addendum&&(!validPrice||!termsConfirmed)){setActionError("Confirme as condições contratuais e informe o preço final negociado.");return;}
  if(!window.confirm(action==="approve"?(addendum?"Aprovar o aditivo, aplicar os novos recursos e registrar as condições de preço exibidas? Esta operação não gera cobrança.":trialCreation&&trialDays>0?"Aprovar o cadastro e conceder teste gratuito de "+trialDays+" dias? Não haverá cobrança automática.":"Aprovar esta solicitação? As alterações propostas serão aplicadas ao cadastro institucional agora."):"Rejeitar esta solicitação? As alterações propostas não serão aplicadas."))return;
  setWorking(action);setActionError("");setConflict(false);
  try{
   const {data:result}=await api.post("/staff/institution-approvals/"+encodeURIComponent(selectedId)+"/"+action,action==="reject"?{reason:trimmed}:addendum?{confirmContract:true,...parsedPricing.payload}:trialCreation&&trialDays>0?{trialDurationDays:trialDays}:{});
   const request=result?.request, expected=action==="approve"?"APPROVED":"REJECTED";
   if(request?.id!==selectedId||request.status!==expected){setActionError("O servidor não confirmou a decisão. Atualize o registro para verificar.");setDetailVersion(v=>v+1);refresh();return;}
   if(result?.temporaryPassword){setTemporaryCredentials({temporaryPassword:result.temporaryPassword,temporaryPasswordExpiresAt:result.temporaryPasswordExpiresAt,institutionCode:request.result?.item?.institutionCode??request.payload?.institutionCode});setSelected(null);setNotice("Solicitação aprovada. Instituição cadastrada.");refresh();return;}
   setDetail({key:detailKey,request,error:""});setSelected(request);setRejecting(false);setReason("");setNotice(action==="approve"?"Solicitação aprovada. Alterações aplicadas pelo servidor.":"Solicitação rejeitada. Nenhuma alteração proposta foi aplicada.");refresh();
  }catch(e){setActionError(errorText(e));if(e?.response?.status===409){setConflict(true);refresh();}}finally{setWorking("")}
 }
 return <>
  {temporaryCredentials&&<TemporaryPasswordDisclosure credentials={temporaryCredentials} onDone={()=>setTemporaryCredentials(null)}/>}
  <section className={panel}>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-[#17332f]">{historyOnly?"Aditivos aprovados":isAdmin?"Alterações institucionais":"Minhas solicitações e aditivos das escolas"}</h2>
        <p className="mt-1 text-xs text-slate-500">{data?Number(data.total||0).toLocaleString("pt-BR"):"—"} registro(s)</p>
      </div>
      <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto">
        {!historyOnly&&<select aria-label="Filtrar situação" className={field+" !w-auto"} value={status} onChange={event=>changeStatus(event.target.value)}>
          {[["PENDING","Pendentes"],["APPROVED","Aprovadas"],["REJECTED","Rejeitadas"],["ALL","Todas"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>}
        <form onSubmit={searchSubmit} className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap">
          <label className="relative min-w-40 flex-1">
            <span className="sr-only">Pesquisar solicitações</span>
            <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400"/>
            <input type="search" maxLength={100} value={query} onChange={event=>setQuery(event.target.value)} className={field+" pl-10"} placeholder={historyOnly?"Instituição, solicitante ou aprovador":isAdmin?"Instituição, colaborador ou ação":"Instituição ou ação"}/>
          </label>
          <button type="submit" className={primary} disabled={loading}>Buscar</button>
          {(query||search)&&<button type="button" onClick={clearSearch} className={secondary}>Limpar</button>}
        </form>
        <button type="button" disabled={loading} aria-label="Atualizar solicitações" title="Atualizar" className={secondary+" !min-h-11"} onClick={refresh}><RefreshCw className="size-4"/></button>
      </div>
    </div>
    {!selected&&notice&&<div className="mb-4"><Notice kind="success">{notice}</Notice></div>}
    {loading?<Loading/>:error?<Notice>{error} <button type="button" onClick={refresh} className="font-semibold underline">Tentar novamente</button></Notice>:data?.items?.length?
      <div className="w-full overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-155 border-collapse text-left text-sm">
          <thead className="bg-[#f5f9f8]"><tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">
            {(historyOnly?["Instituição","Solicitante","Aprovado por","Solicitado em","Aprovado em","Valor contratado","Ações"]:["Instituição",...(isAdmin?["Solicitante"]:[]),"Alteração","Cadastro","Status","Ações"]).map(label=><th key={label} scope="col" className="whitespace-nowrap px-4 py-3.5">{label}</th>)}
          </tr></thead>
          <tbody>{data.items.map(item=><tr key={item.id} onClick={e=>{e.stopPropagation();open(item);}} className="cursor-pointer border-b border-slate-100 align-middle last:border-0 hover:bg-teal-50/40">
            <td className="px-4 py-4 text-slate-700"><p className="font-semibold text-[#17332f]">{institutionText(item)}</p></td>
            {isAdmin&&<td className="px-4 py-4 text-slate-700">{item.requesterName||"Colaborador"}</td>}
            {historyOnly?<><td className="px-4 py-4 text-slate-700"><p className="font-semibold text-[#17332f]">{item.reviewerName||"Nome indisponível"}</p>{!item.reviewerName&&item.reviewedBy&&<p className="mt-1 max-w-36 break-all text-xs text-slate-500">{item.reviewedBy}</p>}</td><td className="whitespace-nowrap px-4 py-4 text-xs text-slate-700">{fmtDate(item.createdAt)}</td><td className="whitespace-nowrap px-4 py-4 text-xs text-slate-700">{fmtDate(item.reviewedAt)}</td><td className="whitespace-nowrap px-4 py-4 text-sm font-semibold text-teal-800">{item.result?.profile?.pricePerStudentCents!=null?money(item.result.profile.pricePerStudentCents):"—"}</td></>:<>
            <td className="px-4 py-4 text-slate-700"><p>{actionText(item)}</p>{resourceText(item)&&resourceText(item)!==institutionText(item)&&<p className="mt-1 text-xs text-slate-500">{resourceText(item)}</p>}</td>
            <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-700">{fmtDate(item.createdAt)}</td>
            <td className="px-4 py-4"><Badge status={item.status}/></td></>}
            <td className="px-4 py-4"><button type="button" className={secondary} onClick={()=>open(item)}><Eye className="size-3.5"/>{isAdmin&&item.status==="PENDING"?"Revisar":"Visualizar"}</button></td>
          </tr>)}</tbody>
        </table>
      </div>:<div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center"><p className="text-sm leading-relaxed text-slate-500">{historyOnly?"Nenhum aditivo aprovado encontrado.":status==="PENDING"?"Nenhuma solicitação pendente.":"Nenhum registro encontrado."}</p></div>}
    {!loading&&!error&&data&&<InfiniteListFooter list={list} buttonClass={secondary}/>}
  </section>
  {selected&&current&&<Dialog request={current} busy={Boolean(working)} onClose={close}><div className="space-y-5 p-5 sm:p-6">
    <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2"><div><p className="text-xs font-semibold text-slate-500">Solicitante</p><p className="mt-1 font-medium text-slate-900">{current.requesterName||(addendum?"Gestor da instituição":isAdmin?"Colaborador":"Minha conta")}</p></div><div><p className="text-xs font-semibold text-slate-500">Enviado em</p><p className="mt-1 font-medium text-slate-900">{fmtDate(current.createdAt)}</p></div>{resourceText(current)&&<div><p className="text-xs font-semibold text-slate-500">Registro relacionado</p><p className="mt-1 break-words text-slate-900">{resourceText(current)}</p></div>}{current.reviewedAt&&<div><p className="text-xs font-semibold text-slate-500">Decisão</p><p className="mt-1 font-medium text-slate-900">{requestStatus(current)} em {fmtDate(current.reviewedAt)}</p>{current.reviewerName&&<p className="mt-1 text-xs text-slate-500">Por {current.reviewerName}</p>}</div>}</div>
    {current.status==="PENDING"&&<Notice kind="warning">Pendente de análise. Os valores propostos ainda não foram aplicados à instituição.</Notice>}
    {current.status==="APPROVED"&&<Notice kind="success">A solicitação foi aprovada. As alterações foram aplicadas no momento da aprovação.</Notice>}
    {current.status==="REJECTED"&&<Notice>A solicitação foi rejeitada. As alterações propostas não foram aplicadas.{current.reason&&<p className="mt-2 whitespace-pre-wrap break-words"><strong>Motivo:</strong> {current.reason}</p>}</Notice>}
    {notice&&<Notice kind="success">{notice}</Notice>}
    {conflict&&<Notice kind="warning">A solicitação ou o cadastro oficial pode ter mudado desde o envio. A operação não foi aplicada. Atualize os detalhes e, se o conflito persistir, rejeite a solicitação e peça um novo envio.</Notice>}
    {actionError&&<Notice>{actionError}</Notice>}
    {detailLoading?<Loading label="Conferindo o registro no servidor…"/>:detail.error?<Notice>{detail.error}</Notice>:null}
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">Alterações solicitadas</h3><p className="mt-1 text-xs leading-5 text-slate-500">Compare os valores registrados no momento da solicitação com a proposta.</p></div><button type="button" className={secondary} onClick={()=>setReveal(value=>!value)}>{reveal?<EyeOff className="size-4"/>:<Eye className="size-4"/>}{reveal?"Ocultar dados":"Exibir dados completos"}</button></div>
    {addendum&&<AddendumContacts data={current.before?.contact}/>}
    {current.action==="CONVERT_LEAD"&&current.before?.lead&&<section className="rounded-xl border border-slate-200 bg-white p-4 text-sm"><h3 className="font-bold text-slate-900">Representante da proposta</h3><p className="mt-2 text-slate-700">{current.before.lead.representativeName} · {current.before.lead.role||"Cargo não informado"}</p><p className="mt-1 break-all text-xs text-slate-500">{current.before.lead.email}</p>{current.before.lead.address&&<p className="mt-1 text-xs text-slate-500">{Object.values(current.before.lead.address).filter(Boolean).join(", ")}</p>}<p className="mt-2 text-xs text-slate-600">Conta master: {current.payload?.email||current.before.lead.institutionEmail||current.before.lead.email}</p>{/^(supervisor|coordenador)/i.test(current.before.lead.role||"")&&<p className="mt-1 text-xs text-slate-600">O representante terá perfil separado, inativo até a liberação da conta pelo master.</p>}</section>}<Comparison request={current} reveal={reveal}/>
    {proposedPricing&&<ContractValuePreview terms={proposedPricing} seatLimit={proposedPricing.seatLimit}/>}
    {addendum&&<section className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/50 p-4"><h3 className="font-bold text-slate-900">Condições contratuais</h3><p className="text-xs leading-5 text-slate-600">Modelo atual: <strong>{pricingDescription(beforeProfile)}</strong>. {beforeProfile.pricingMode==="FIXED_ANNUAL"?"Valor anual final:":"Valor bruto:"} <strong>{money(beforeProfile.pricingMode==="FIXED_ANNUAL"?beforeProfile.fixedAnnualCents:beforeProfile.pricePerStudentCents)}</strong>. {beforeProfile.pricingMode!=="FIXED_ANNUAL"&&<>Desconto: {discountDescription(beforeProfile)}. </>} O aditivo não altera a vigência ou modalidade de cobrança e não gera cobrança automática.</p>{current.status==="APPROVED"&&current.result?.profile&&<ContractValuePreview terms={current.result.profile} seatLimit={current.result.profile.seatLimit}/>}
    {canDecide&&<><ContractPricingFields value={effectivePricing} onChange={next=>{setPricing(next);setTermsConfirmed(false);}} billingCycle={beforeProfile.billingCycle} seatLimit={beforeProfile.seatLimit} required disabled={Boolean(working)}/><label className="flex items-start gap-2 text-xs leading-5 text-slate-700"><input className="mt-0.5 size-4 shrink-0 accent-teal-700" type="checkbox" checked={termsConfirmed} onChange={e=>setTermsConfirmed(e.target.checked)} disabled={!validPrice||Boolean(working)}/>Confirmo que as condições foram negociadas e que o preço, desconto e recursos devem constar do contrato registrado.</label></>}{!isAdmin&&current.status==="PENDING"&&<p className="text-xs text-slate-500">A negociação pode ser acompanhada pelo comercial; a decisão final cabe ao administrador.</p>}</section>}
    {canDecide&&trialCreation&&!rejecting&&<section className="space-y-3 rounded-xl border border-slate-200 p-4"><TrialDurationPicker value={trialChoice} onChange={setTrialChoice} disabled={Boolean(working)} startsOnApproval/><p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">A senha temporária da conta master será exibida uma única vez após a aprovação. Copie-a para entrega segura.</p></section>}
    {canDecide&&rejecting&&<form onSubmit={e=>{e.preventDefault();decide("reject")}} className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4"><p className="text-sm font-bold text-rose-900">Motivo da rejeição</p><label className="block"><span className="sr-only">Motivo da rejeição</span><textarea required maxLength={500} rows={4} value={reason} onChange={e=>setReason(e.target.value)} disabled={Boolean(working)} className={field+" resize-y"} placeholder="Explique o que precisa ser corrigido." /></label><div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>{setRejecting(false);setReason("")}} disabled={Boolean(working)} className={secondary}>Cancelar</button><button type="submit" className={danger} disabled={Boolean(working)||!clean(reason)}>{working==="reject"?<LoaderCircle className="size-4 animate-spin"/>:<X className="size-4"/>} Confirmar rejeição</button></div></form>}
    <footer className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white pt-4"><button type="button" onClick={refreshDetails} disabled={Boolean(working)||detailLoading} className={secondary}><RefreshCw className="size-4"/> Atualizar detalhes</button><div className="flex flex-wrap gap-2"><button type="button" onClick={close} disabled={Boolean(working)} className={secondary}>Fechar</button>{canDecide&&!rejecting&&<><button type="button" disabled={Boolean(working)} onClick={()=>setRejecting(true)} className={danger}><X className="size-4"/> Rejeitar</button><button type="button" disabled={Boolean(working)||unknown||trialCreation&&!Number.isInteger(trialDays)||addendum&&(!validPrice||!termsConfirmed)} onClick={()=>decide("approve")} className={primary}>{working==="approve"?<LoaderCircle className="size-4 animate-spin"/>:<Check className="size-4"/>} {addendum?"Aprovar aditivo":"Aprovar alterações"}</button></>}</div></footer>
  </div></Dialog>}
 </>;
}
