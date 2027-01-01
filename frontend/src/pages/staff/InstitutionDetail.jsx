import StaffInstitutionTrial from "./StaffInstitutionTrial";
import ActionSpinner from "../../components/ui/ActionSpinner";
import DataSkeleton from "../../components/ui/DataSkeleton";
import { useInfiniteList } from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import {institutionPageUrl} from "../../services/institutionHost";
import InstitutionExamPreview from "./InstitutionExamPreview";
import InstitutionCredentialsDialog from "./InstitutionCredentialsDialog";
import InstitutionContractModules from "./InstitutionContractModules";
import {contractedModuleLabels} from "../../services/institutionContract";
import InstitutionMembershipRequests from "./InstitutionMembershipRequests";
import StudentUnlinkButton from "./StudentUnlinkButton";
import {StudentRemovalAction,StudentRemovalRequests,StudentTrash} from "./StudentRemoval";
import ContractValuePreview from "./ContractValuePreview";
import ContractPricingFields from "./ContractPricingFields";
import {pricingForm,pricingPayload,pricingDescription,discountDescription} from "../../services/institutionPricing";
import { createElement, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BookOpenCheck, Building2, CalendarDays, CheckCircle2,
  ClipboardList, Copy, GraduationCap, LoaderCircle,
  Mail, MapPin, Pencil, Phone, Plus, Search, ShieldCheck, Users, UserRound, Wallet, X
} from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";

const card = "min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6";
const input = "mt-1.5 min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-50 disabled:text-slate-500";
const primary = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#06655f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45";
const th = "whitespace-nowrap px-4 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500";
const td = "px-4 py-4 text-sm text-slate-700 align-middle";
const statuses = {ACTIVE:"Ativo",PENDING:"Pendente",SUSPENDED:"Suspenso",NOT_CONFIGURED:"Não configurado",PROPOSED:"Proposta",ENDED:"Encerrado",CANCELLED:"Cancelado",EXPIRED:"Expirado"};
const planNames = {FREE:"Free",PRO:"Pro",PREMIUM:"Premium"};
const teamRoles = {TEACHER:"Professor",MANAGER:"Gestor",ADMIN:"Administrador institucional"};
const schoolJobLabels={DIRECTOR:"Diretor",COORDINATOR:"Coordenador",SUPERVISOR:"Supervisor",TEACHER:"Professor"};
const planStatuses = ["NOT_CONFIGURED","PROPOSED","ACTIVE","SUSPENDED","ENDED"];
const tabs = [
  {id:"overview",label:"Visão geral",Icon:Building2},
  {id:"students",label:"Alunos",Icon:GraduationCap},
  {id:"membership",label:"Solicitações de vínculo",Icon:ClipboardList},
  {id:"simulations",label:"Simulados",Icon:ClipboardList},
  {id:"team",label:"Equipe",Icon:Users},
  {id:"plan",label:"Contrato e plano",Icon:Wallet},
];
const clean = value => String(value??"").trim();
const optional = value => clean(value)||null;
const queuedNotice="Solicitação enviada para aprovação. Os dados oficiais permanecem até a análise administrativa.";
const institutionWriteNotice=(response,saved)=>response?.data?.queued?queuedNotice:saved;
const errorText = error => error?.response?.data?.message || error?.response?.data?.error || "Não foi possível concluir a operação. Tente novamente.";
const money = cents => cents != null && Number.isFinite(Number(cents)) ? (Number(cents)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}):"—";
const count = value => value != null && Number.isFinite(Number(value)) ? Number(value).toLocaleString("pt-BR"):"—";
const fmtDate = value => {
  if(!value) return "—";
  const date = new Date(value);
  return Number.isNaN(+date) ? "—" : date.toLocaleDateString("pt-BR",{timeZone:"UTC"});
};
const dateInput = value => value ? String(value).slice(0,10) : "";
const cnpjText = value => {
  const digits=clean(value).replace(/\D/g,"");
  return digits.length===14 ? digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,"$1.$2.$3/$4-$5") : clean(value)||"—";
};
const cycleText = value => value==="monthly"?"Mensal":value==="annual"?"Anual":"—";

function Badge({value,label}) {
  const tone=["ACTIVE",true,"PREMIUM"].includes(value)?"bg-teal-50 text-teal-800 ring-teal-600/15":
    ["PROPOSED","PENDING","PRO"].includes(value)?"bg-amber-50 text-amber-800 ring-amber-600/20":
    ["SUSPENDED","CANCELLED",false].includes(value)?"bg-red-50 text-red-800 ring-red-600/15":
    "bg-slate-100 text-slate-700 ring-slate-400/20";
  return <span className={"inline-flex w-fit items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset "+tone}>{label||statuses[value]||planNames[value]||String(value??"—")}</span>;
}
function Notice({children,success=false}){
  return <div role={success?"status":"alert"} className={"my-3 rounded-xl border px-4 py-3 text-sm font-medium "+(success?"border-teal-200 bg-teal-50 text-teal-900":"border-red-200 bg-red-50 text-red-900")}>{children}</div>;
}
function Loading({label="Carregando..."}) {return <DataSkeleton label={label}/>;}
function Empty({title,subtitle,action}){
  return <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">{subtitle}</p>{action&&<div className="mt-4">{action}</div>}
  </div>;
}
function Label({children,label,span=false,description}) {
  return <label className={span?"sm:col-span-2":""}><span className="block text-sm font-semibold text-slate-700">{label}</span>{children}{description&&<span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>}</label>;
}
function Dialog({title,subtitle,children,onClose,busy=false,size="wide"}) {
  const ref=useRef(null);
  const closeRef=useRef(onClose);
  const busyRef=useRef(busy);
  useEffect(()=>{closeRef.current=onClose;busyRef.current=busy;},[onClose,busy]);
  useEffect(()=>{
    const previous=document.activeElement;
    const dialog=ref.current;
    const focusable=()=>Array.from(dialog?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex="0"]')||[]);
    focusable()[0]?.focus();
    function keydown(event) {
      if(event.key==="Escape"&&!busyRef.current){event.preventDefault();closeRef.current();}
      if(event.key==="Tab"){const els=focusable();if(!els.length)return;const first=els[0],last=els.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
    }
    document.addEventListener("keydown",keydown);
    return ()=>{document.removeEventListener("keydown",keydown);previous?.focus?.();};
  },[]);
  return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#102b3b]/45 p-3 backdrop-blur-sm sm:p-6">
    <section ref={ref} role="dialog" data-staff-modal={size} aria-modal="true" aria-label={title} className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 p-5 sm:px-6">
        <div><h2 className="text-lg font-bold tracking-tight text-slate-900">{title}</h2>{subtitle&&<p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p>}</div>
        <button className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40" type="button" disabled={busy} aria-label="Fechar" onClick={onClose}><X className="size-5"/></button>
      </header>
      <div className="min-h-0 overflow-y-auto overscroll-contain">{children}</div>
    </section>
  </div>;
}
function Actions({onClose,busy,children="Salvar alterações"}) {
  return <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4"><button type="button" className={secondary} disabled={busy} onClick={onClose}>Cancelar</button><button className={primary} disabled={busy} type="submit">{busy?<><LoaderCircle className="size-4 animate-spin"/>Salvando...</>:children}</button></div>;
}
function Fact({label,value,Icon}) {
  return <div className="min-w-0"><dt className="flex items-center gap-2 text-xs font-semibold text-slate-500">{Icon&&createElement(Icon,{className:"size-4 text-teal-700"})}{label}</dt><dd className="mt-1.5 break-words text-sm font-medium leading-5 text-slate-900">{value}</dd></div>;
}
function SectionTitle({title,subtitle,action}) {
  return <header className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold text-[#17332f]">{title}</h2>{subtitle&&<p className="mt-1 text-xs leading-relaxed text-slate-500">{subtitle}</p>}</div>{action}</header>;
}

function usePagedResource(path,revision=0){
 const [draft,setDraft]=useState(""),[query,setQuery]=useState("");
 const list=useInfiniteList({api,path,params:{revision,...(query?{search:query}:{})},errorText});
 return {...list,draft,setDraft,query,search:()=>{setQuery(clean(draft));list.reload();},clear:()=>{setDraft("");setQuery("");list.reload();}};
}
function SearchBar({resource,placeholder}) {
  return <form className="flex w-full min-w-0 max-w-md flex-wrap items-center gap-2" onSubmit={event=>{event.preventDefault();resource.search();}}>
    <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"/><input aria-label="Pesquisar" className={input+" mt-0 pl-10 pr-10"} value={resource.draft} onChange={event=>resource.setDraft(event.target.value)} placeholder={placeholder}/>{resource.draft&&<button type="button" className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700" aria-label="Limpar busca" onClick={resource.clear}><X className="size-4"/></button>}</div>
    <button type="submit" className={primary} disabled={resource.loading}>Buscar</button>
  </form>;
}
function Pager({resource}){return <InfiniteListFooter list={resource} buttonClass={secondary}/>;}
function ResourceState({resource,empty,children}) {
  if(resource.loading) return <Loading/>;
  if(resource.error) return <><Notice>{resource.error}</Notice><button type="button" onClick={resource.retry} className={secondary}>Tentar novamente</button></>;
  if(!resource.data?.items?.length) return <>{empty}<Pager resource={resource}/></>;
  return <>{children(resource.data.items)}<Pager resource={resource}/></>;
}
function Table({columns,rows}) {
  return <div className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-slate-100"><table className="w-full min-w-[670px] border-collapse text-left text-sm"><thead className="bg-[#f5f9f8]"><tr className="border-b border-slate-100">{columns.map(column=><th scope="col" key={column} className={th}>{column}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows}</tbody></table></div>;
}

function ContactEditor({profile,path,onClose,onSaved}) {
  const [cnpj,setCnpj]=useState(profile?.cnpj||""),[city,setCity]=useState(profile?.city||""),[phone,setPhone]=useState(profile?.phone||""),[responsibleName,setResponsibleName]=useState(profile?.responsibleName||"");
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function submit(event){event.preventDefault();if(busy)return;setBusy(true);setError("");
    try {const response=await api.patch(path+"/profile",{cnpj:optional(cnpj),city:optional(city),phone:optional(phone),responsibleName:optional(responsibleName)});onSaved(institutionWriteNotice(response,"Dados institucionais atualizados."));}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <Dialog title="Editar dados institucionais" subtitle="Atualize as informações de contato e identificação da instituição." onClose={onClose} busy={busy}><form onSubmit={submit} className="p-5 sm:p-6">
    <div className="grid gap-4 sm:grid-cols-2">
      <Label label="Responsável institucional" span><input className={input} value={responsibleName} onChange={e=>setResponsibleName(e.target.value)} maxLength={180} placeholder="Nome do responsável"/></Label>
      <Label label="CNPJ"><input className={input} value={cnpj} onChange={e=>setCnpj(e.target.value)} maxLength={18} placeholder="00.000.000/0000-00" inputMode="numeric"/></Label>
      <Label label="Cidade / UF"><input className={input} value={city} onChange={e=>setCity(e.target.value)} maxLength={120} placeholder="Cidade"/></Label>
      <Label label="Telefone / WhatsApp" span><input className={input} value={phone} onChange={e=>setPhone(e.target.value)} type="tel" maxLength={30} placeholder="(00) 00000-0000"/></Label>
    </div>{error&&<Notice>{error}</Notice>}<Actions onClose={onClose} busy={busy}/>
  </form></Dialog>;
}
function ContractEditor({profile,path,staffRole,onClose,onSaved}) {
  const [seatLimit,setSeatLimit]=useState(profile?.seatLimit!=null?String(profile.seatLimit):""),[billingCycle,setBillingCycle]=useState(profile?.billingCycle||""),[pricing,setPricing]=useState(()=>pricingForm(profile)),[planStatus,setPlanStatus]=useState(profile?.planStatus||"NOT_CONFIGURED");
  const [startsAt,setStartsAt]=useState(dateInput(profile?.planStartsAt)),[endsAt,setEndsAt]=useState(dateInput(profile?.planEndsAt)),[moduleIds,setModuleIds]=useState(profile?.moduleIds||[]);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const existingActive=profile?.planStatus==="ACTIVE",annualTermLocked=existingActive&&profile?.billingCycle==="annual";
  const choices=staffRole==="ADMIN"?[...new Set([...planStatuses,profile?.planStatus].filter(value=>value&&(value!=="ACTIVE"||existingActive)))]:["NOT_CONFIGURED","PROPOSED"];
  async function submit(event){
    event.preventDefault();if(busy)return;setError("");
    const seats=seatLimit===""?null:Number(seatLimit);
    if(seats!==null&&(!Number.isInteger(seats)||seats<=0||seats>100000)){setError("Informe um limite inteiro e positivo de alunos.");return;}
    const parsed=pricingPayload(pricing,billingCycle,{required:planStatus==="ACTIVE",seatLimit:seats});if(parsed.error){setError(parsed.error);return;}
    if(startsAt&&endsAt&&endsAt<=startsAt){setError("O término deve ser posterior ao início.");return;}
    if(planStatus==="ACTIVE"&&(!billingCycle||!startsAt||!endsAt)){setError("Para registrar um contrato ativo, informe modalidade, valor e datas de início e término.");return;}
    setBusy(true);
    try{
      const response=await api.patch(path+"/profile",{seatLimit:seats,billingCycle:billingCycle||null,...parsed.payload,planStatus,planStartsAt:startsAt?startsAt:null,planEndsAt:endsAt?endsAt:null,moduleIds});
      onSaved(institutionWriteNotice(response,"Dados do contrato atualizados."));
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <Dialog size="large" title={staffRole==="ADMIN"?"Editar registro de contrato":"Preparar proposta de contrato"} subtitle="Registre os recursos contratados e sua vigência. Isso não gera cobrança nem altera a assinatura individual." onClose={onClose} busy={busy}><form onSubmit={submit} className="p-5 sm:p-6">
    <div className="grid gap-4 sm:grid-cols-2">
      {!existingActive&&<div className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-xs leading-5 text-teal-900 sm:col-span-2">O cadastro de condições não libera os recursos pagos. Prepare a <Link to="/staff?view=renewals" className="font-bold underline">Primeira contratação em Renovações</Link>; a ativação depende do pagamento confirmado. O teste gratuito autorizado segue sua própria vigência.</div>}{annualTermLocked&&<p className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-xs leading-5 text-teal-900 sm:col-span-2">A vigência anual registrada é preservada. Para o próximo período, use Renovações; a nova vigência depende do pagamento confirmado.</p>}
      <Label label="Situação contratual"><select className={input} value={planStatus} onChange={e=>setPlanStatus(e.target.value)}>{choices.map(value=><option key={value} value={value}>{statuses[value]||value}</option>)}</select></Label>
      <Label label="Modalidade"><select className={input} value={billingCycle} onChange={e=>setBillingCycle(e.target.value)}><option value="">Não definida</option><option value="monthly">Mensal</option><option value="annual">Anual</option></select></Label>
      <Label label="Previsão de alunos (sem limite)"><input className={input} type="number" min="1" max="100000" step="1" value={seatLimit} onChange={e=>setSeatLimit(e.target.value)} placeholder="100"/></Label>
      <ContractPricingFields value={pricing} onChange={setPricing} billingCycle={billingCycle} seatLimit={seatLimit===""?null:Number(seatLimit)} disabled={busy} required={planStatus==="ACTIVE"}/>
      <Label label="Início"><input className={input} type="date" min="1900-01-01" max="2200-12-31" disabled={annualTermLocked} value={startsAt} onChange={e=>setStartsAt(e.target.value)}/></Label>
      <Label label="Término"><input className={input} type="date" disabled={annualTermLocked} value={endsAt} min={startsAt||"1900-01-01"} max="2200-12-31" onChange={e=>setEndsAt(e.target.value)}/></Label>
      <InstitutionContractModules value={moduleIds} onChange={setModuleIds} disabled={busy}/>
    </div>{error&&<Notice>{error}</Notice>}<Actions onClose={onClose} busy={busy}/>
  </form></Dialog>;
}
function TeamEditor({item,path,onClose,onSaved}) {
  const create=!item;
  const [name,setName]=useState(item?.name||""),[email,setEmail]=useState(item?.email||""),[phone,setPhone]=useState(item?.phone||""),[role,setRole]=useState(item?.role||"TEACHER"),[active,setActive]=useState(item?.active??true);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function submit(event){event.preventDefault();if(busy)return;setBusy(true);setError("");
    try{
      const data={name:clean(name),email:optional(email),phone:optional(phone),role,active};
      const response=create?await api.post(path+"/team",data):await api.patch(path+"/team/"+encodeURIComponent(item.id),data);
      onSaved(institutionWriteNotice(response,create?"Pessoa cadastrada na equipe.":"Dados da equipe atualizados."));
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <Dialog title={create?"Cadastrar integrante da equipe":"Editar integrante"} subtitle="Cadastre professores e responsáveis. Depois, o administrador poderá configurar o acesso ao portal." onClose={onClose} busy={busy}><form onSubmit={submit} className="p-5 sm:p-6"><div className="grid gap-4 sm:grid-cols-2">
    <Label label="Nome completo" span><input className={input} required minLength={2} maxLength={180} value={name} onChange={e=>setName(e.target.value)}/></Label>
    <Label label="E-mail"><input className={input} type="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254}/></Label>
    <Label label="Telefone"><input className={input} type="tel" value={phone} onChange={e=>setPhone(e.target.value)} maxLength={30}/></Label>
    <Label label="Função"><select className={input} value={role} onChange={e=>setRole(e.target.value)}>{Object.entries(teamRoles).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></Label>
    <Label label="Situação"><select className={input} value={active?"true":"false"} onChange={e=>setActive(e.target.value==="true")}><option value="true">Ativo</option><option value="false">Inativo</option></select></Label>
  </div>{error&&<Notice>{error}</Notice>}<Actions onClose={onClose} busy={busy}>{create?"Cadastrar integrante":"Salvar alterações"}</Actions></form></Dialog>;
}
function CatalogDialog({path,onClose,onSaved}) {
  const [revision,setRevision]=useState(0),[busy,setBusy]=useState(null),[error,setError]=useState(""),[success,setSuccess]=useState("");
  const list=usePagedResource(path+"/catalog",revision);
  async function assign(item){
    if(busy)return;setBusy(item.id);setError("");setSuccess("");
    try{const response=await api.post(path+"/simulations",{simulationId:item.id});setSuccess(institutionWriteNotice(response,"Simulado vinculado: "+item.title));setRevision(n=>n+1);onSaved(institutionWriteNotice(response,"Simulado associado à instituição."));}
    catch(e){setError(errorText(e));}finally{setBusy(null);}
  }
  return <Dialog size="large" title="Vincular simulado do catálogo" subtitle="Selecione um simulado publicado para compor o acervo desta instituição. A disponibilidade depende do contrato vigente e do acesso individual do aluno." onClose={onClose} busy={!!busy}><div className="p-5 sm:p-6">
    <SearchBar resource={list} placeholder="Título ou código do simulado"/>
    {error&&<Notice>{error}</Notice>}{success&&<Notice success>{success}</Notice>}
    <div className="mt-4"><ResourceState resource={list} empty={<Empty title="Nenhum simulado encontrado" subtitle="Revise a busca ou publique um simulado no catálogo."/>}>{items=><div className="divide-y divide-slate-100 rounded-xl border border-slate-200">{items.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5"><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold text-slate-900">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.subject||"Sem matéria"} · {planNames[item.requiredPlan]||item.requiredPlan||"—"}</p></div><button type="button" className={item.assigned?secondary:primary} disabled={!!busy||item.assigned} onClick={()=>assign(item)}>{item.assigned?<><CheckCircle2 className="size-4"/>Vinculado</>:busy===item.id?<LoaderCircle className="size-4 animate-spin"/>:<><Plus className="size-4"/>Vincular</>}</button></div>)}</div>}</ResourceState></div>
    <div className="mt-5 flex justify-end"><button type="button" onClick={onClose} disabled={!!busy} className={secondary}>Fechar</button></div>
  </div></Dialog>;
}

function Metric({label,value,hint,Icon,onClick}) {
  const content=<><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-slate-600">{label}</span><span className="rounded-xl bg-teal-50 p-2 text-teal-700">{createElement(Icon,{className:"size-5"})}</span></div><p className="mt-2 text-3xl font-bold tracking-tight text-[#102b3b]">{count(value)}</p><p className="mt-2 text-xs leading-5 text-slate-500">{hint}</p></>;
  return onClick?<button type="button" onClick={onClick} className={card+" cursor-pointer text-left transition hover:border-teal-300 hover:shadow-md"}>{content}</button>:<div className={card}>{content}</div>;
}
function Overview({institution,profile,stats,onTab,onEdit}) {
  return <>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Alunos vinculados" value={stats.totalStudents} hint={count(stats.activeStudents)+" ativos"} Icon={GraduationCap} onClick={()=>onTab("students")}/>
      <Metric label="Alunos participantes" value={stats.participatingStudents} hint="Com tentativas registradas" Icon={Users} onClick={()=>onTab("students")}/>
      <Metric label="Simulados" value={stats.totalSimulations} hint={count(stats.assignedSimulations)+" vinculados à instituição"} Icon={ClipboardList} onClick={()=>onTab("simulations")}/>
      <Metric label="Tentativas" value={stats.totalAttempts} hint="Registradas pelos alunos" Icon={BookOpenCheck} onClick={()=>onTab("simulations")}/>
    </div>
    <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
      <section className={card}><SectionTitle title="Dados institucionais" action={<button type="button" onClick={onEdit} className={secondary}><Pencil className="size-4"/>Editar dados</button>}/>
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2"><Fact label="Nome" value={institution.name||"—"} Icon={Building2}/><Fact label="E-mail institucional" value={institution.email||"—"} Icon={Mail}/><Fact label="CNPJ" value={cnpjText(profile.cnpj)}/><Fact label="Cidade / UF" value={profile.city||"—"} Icon={MapPin}/>{profile.address&&<Fact label="Endereço" value={[profile.address.street,profile.address.number,profile.address.complement,profile.address.neighborhood,profile.address.zipCode].filter(Boolean).join(", ")||"—"} Icon={MapPin}/>}<Fact label="Responsável" value={profile.responsibleName||"—"} Icon={UserRound}/><Fact label="Telefone" value={profile.phone||"—"} Icon={Phone}/><Fact label="Cadastro" value={fmtDate(institution.createdAt)} Icon={CalendarDays}/><Fact label="Situação cadastral" value={<Badge value={institution.status}/>}/></dl>
      </section>
      <div className="grid gap-4">
        <section className={card}><SectionTitle title="Equipe institucional" subtitle="Contatos e funções registrados para esta instituição." action={<button type="button" className={secondary} onClick={()=>onTab("team")}>Ver equipe <ArrowRight className="size-4"/></button>}/><div className="grid grid-cols-2 divide-x divide-slate-100"><div><p className="text-2xl font-bold text-slate-900">{count(stats.totalTeamMembers)}</p><p className="mt-1 text-xs text-slate-500">Integrantes</p></div><div className="pl-5"><p className="text-2xl font-bold text-slate-900">{count(stats.activeTeamMembers)}</p><p className="mt-1 text-xs text-slate-500">Ativos</p></div></div></section>
        <section className={card}><SectionTitle title="Contrato e plano" action={<button type="button" className={secondary} onClick={()=>onTab("plan")}>Ver registro <ArrowRight className="size-4"/></button>}/><div className="flex flex-wrap items-center gap-3"><Badge value={profile.planStatus||"NOT_CONFIGURED"}/><p className="text-sm font-semibold text-slate-700">{cycleText(profile.billingCycle)}</p></div><p className="mt-3 text-xs leading-5 text-slate-500">Informação administrativa; não representa uma cobrança confirmada ou ativação de assinatura.</p></section>
      </div>
    </div>
  </>;
}
function Students({path,revision,staffRole,institution,onChanged}){
  const list=usePagedResource(path+"/students",revision);
  const [section,setSection]=useState("active");
  const canUnlink=staffRole==="ADMIN"&&!!institution?.institutionCode;
  const [selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState(""),[reason,setReason]=useState("INSTITUTION");
  const open=item=>{setSelected(item);setNotice("");setError("");setReason("INSTITUTION");};
  async function reset(){if(busy||!selected)return;setBusy(true);setNotice("");setError("");try{const {data}=await api.post(path+"/students/"+encodeURIComponent(selected.id)+"/password-reset",{});if(!data.sent)throw Error();setNotice("Link de redefinição enviado ao e-mail cadastrado.");}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  async function toggleStatus(){if(busy||!selected||staffRole!=="ADMIN")return;setBusy(true);setError("");setNotice("");const status=selected.status==="ACTIVE"?"SUSPENDED":"ACTIVE";try{const {data}=await api.patch(path+"/students/"+encodeURIComponent(selected.id)+"/status",{status,...(status==="SUSPENDED"?{reason}:{})});setSelected(previous=>({...previous,status:data.status}));setNotice(status==="ACTIVE"?"Acesso institucional reativado.":"Acesso institucional desativado. O histórico foi preservado.");onChanged();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  return <><nav aria-label="Seções de alunos" className="flex flex-wrap gap-2">{[["active","Alunos vinculados"],["requests","Solicitações de exclusão"],...(staffRole==="ADMIN"?[["trash","Lixeira de alunos"]]:[])].map(([id,label])=><button key={id} onClick={()=>{setSection(id);setSelected(null);}} type="button" aria-pressed={section===id} className={id===section?primary:secondary}>{label}</button>)}</nav>{section==="requests"?<StudentRemovalRequests staffRole={staffRole} institutionId={institution.id}/>:section==="trash"&&staffRole==="ADMIN"?<StudentTrash institutionId={institution.id}/>:<section className={card}><SectionTitle title="Alunos vinculados" subtitle="Selecione um aluno para consultar o perfil institucional e as ações disponíveis."/><SearchBar resource={list} placeholder={staffRole==="ADMIN"?"Nome, apelido ou e-mail":"Nome ou apelido"}/>
    <div className="mt-5"><ResourceState resource={list} empty={<Empty Icon={GraduationCap} title={list.query?"Nenhum aluno encontrado":"Ainda não há alunos vinculados"} subtitle={list.query?"Tente outro termo de pesquisa.":"Quando o vínculo de um aluno for aprovado, ele aparecerá nesta lista."}/>}>{items=><Table columns={["Aluno","Situação","Tentativas","Último acesso"]} rows={items.map(item=><tr key={item.id} className="cursor-pointer hover:bg-teal-50/60" onClick={()=>open(item)}><td className={td}><button type="button" onClick={e=>{e.stopPropagation();open(item);}} className="cursor-pointer text-left font-semibold text-slate-900 hover:text-teal-800">{item.name||"—"}</button>{item.nickname&&<p className="mt-0.5 text-xs text-slate-500">{item.nickname}</p>}<p className="mt-1 break-all text-xs text-slate-500">{item.email||"—"}</p></td><td className={td}><Badge value={item.status}/></td><td className={td+" tabular-nums"}>{count(item.attemptCount)}</td><td className={td+" whitespace-nowrap"}>{fmtDate(item.lastLoginAt)}</td></tr>)}/>}</ResourceState></div>
    {selected&&<Dialog title={selected.name} subtitle={selected.email} busy={busy} onClose={()=>setSelected(null)}><div className="p-5 sm:p-6"><dl className="grid gap-4 sm:grid-cols-2"><Fact label="Instituição" value={institution.name}/><Fact label="Situação" value={<Badge value={selected.status}/>}/><Fact label="Tentativas institucionais" value={count(selected.attemptCount)}/><Fact label="Último acesso" value={fmtDate(selected.lastLoginAt)}/></dl><div className="mt-6 flex flex-wrap gap-2"><button type="button" className={secondary} disabled={busy||selected.status!=="ACTIVE"} onClick={reset}>{busy?"Enviando…":"Enviar link de redefinição de senha"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button>{staffRole==="ADMIN"&&["ACTIVE","SUSPENDED"].includes(selected.status)&&<div className="flex flex-wrap items-center gap-2">{selected.status==="ACTIVE"&&<label className="text-xs font-medium text-slate-600">Motivo<select className={input+" !mt-1"} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}><option value="INSTITUTION">Desativação institucional</option><option value="REVIEW">Análise da equipe</option><option value="SECURITY">Segurança</option><option value="TERMS">Termos de uso</option><option value="REQUEST">A pedido do titular</option></select></label>}<button type="button" className={secondary+(selected.status==="ACTIVE"?" !text-amber-800":"")} disabled={busy} onClick={toggleStatus}>{selected.status==="ACTIVE"?"Desativar acesso":"Reativar acesso"}</button></div>}<StudentRemovalAction student={selected} staffRole={staffRole} onChanged={()=>{setSelected(null);onChanged();}}/>{canUnlink&&<StudentUnlinkButton student={{...selected,institutionCode:institution.institutionCode}} institutionName={institution.name} staffRole={staffRole} onUnlinked={()=>{setSelected(null);onChanged();}}/>}</div>{notice&&<p role="status" className="mt-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-800">{notice}</p>}{error&&<p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}</div></Dialog>}
  </section>}</>;
}
function Simulations({path,revision,onChanged,staffRole}) {
  const list=usePagedResource(path+"/simulations",revision);
  const [catalog,setCatalog]=useState(false),[preview,setPreview]=useState(null),[removal,setRemoval]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function remove(){if(!removal||busy)return;setBusy(true);setError("");try{const response=await api.delete(path+"/simulations/"+encodeURIComponent(removal.id));setRemoval(null);onChanged(institutionWriteNotice(response,"Associação removida. O histórico de tentativas foi preservado."));}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  return <section className={card}><SectionTitle title="Simulados da instituição" subtitle="Acompanhe os simulados próprios, vinculados e realizados pelos alunos." action={<button type="button" className={primary} onClick={()=>setCatalog(true)}><Plus className="size-4"/>Vincular simulado</button>}/><SearchBar resource={list} placeholder="Título ou código"/>
    <div className="mt-5"><ResourceState resource={list} empty={<Empty Icon={ClipboardList} title={list.query?"Nenhum simulado encontrado":"Nenhum simulado registrado"} subtitle={list.query?"Tente outro termo de pesquisa.":"Vincule um simulado publicado ou acompanhe as provas assim que forem realizadas."} action={!list.query&&<button type="button" className={secondary} onClick={()=>setCatalog(true)}><Plus className="size-4"/>Vincular simulado</button>}/>}>{items=><Table columns={["Simulado","Plano","Vínculo","Tentativas","Ações"]} rows={items.map(item=><tr key={item.id}><td className={td}><p className="font-semibold text-slate-900">{item.title||"—"}</p><p className="mt-1 text-xs text-slate-500">{item.subject||"—"} · {item.published?"Publicado":"Não publicado"}</p></td><td className={td}><Badge value={item.requiredPlan}/></td><td className={td}><Badge value={item.owned||item.assigned?"ACTIVE":"NOT_CONFIGURED"} label={item.owned?"Próprio":item.assigned?"Vinculado":"Histórico"}/>{item.assignedAt&&<p className="mt-1 text-xs text-slate-500">{fmtDate(item.assignedAt)}</p>}</td><td className={td+" tabular-nums"}>{count(item.attemptCount)}</td><td className={td}>{item.owned&&staffRole==="ADMIN"?<button type="button" className={secondary+" text-xs"} onClick={()=>setPreview(item)}>Ver prova</button>:item.assigned&&!item.owned?<button type="button" className={secondary+" text-xs"} onClick={()=>{setError("");setRemoval(item);}}>Desvincular</button>:<span className="text-xs text-slate-400">—</span>}</td></tr>)}/>}</ResourceState></div>
    {preview&&<InstitutionExamPreview path={path} item={preview} onClose={()=>setPreview(null)}/>}
    {catalog&&<CatalogDialog path={path} onClose={()=>setCatalog(false)} onSaved={onChanged}/>}
    {removal&&<Dialog size="compact" title="Desvincular simulado?" subtitle="A associação será removida; o simulado original e as tentativas existentes serão preservados." onClose={()=>setRemoval(null)} busy={busy}><form className="p-5 sm:p-6" onSubmit={e=>{e.preventDefault();remove();}}><p className="font-semibold text-slate-900">{removal.title}</p>{error&&<Notice>{error}</Notice>}<Actions busy={busy} onClose={()=>setRemoval(null)}>Confirmar desvínculo</Actions></form></Dialog>}
  </section>;
}
function Team({path,revision,onChanged,staffRole,institutionCode}) {
  const list=usePagedResource(path+"/team",revision);
  const [editor,setEditor]=useState(null),[credentials,setCredentials]=useState(null);
  return <section className={card}><SectionTitle title="Equipe institucional" subtitle="Professores, gestores e responsáveis administrativos. Configure o acesso após cadastrar o integrante." action={<button type="button" className={primary} onClick={()=>setEditor({create:true})}><Plus className="size-4"/>Cadastrar integrante</button>}/><SearchBar resource={list} placeholder="Nome ou e-mail"/>
    <div className="mt-5"><ResourceState resource={list} empty={<Empty Icon={Users} title={list.query?"Nenhum integrante encontrado":"Equipe ainda não cadastrada"} subtitle={list.query?"Tente outro termo de pesquisa.":"Cadastre os professores, gestores e administradores responsáveis pela instituição."} action={!list.query&&<button type="button" className={secondary} onClick={()=>setEditor({create:true})}><Plus className="size-4"/>Cadastrar integrante</button>}/>}>{items=><Table columns={["Pessoa","Função","Telefone","Situação","Ações"]} rows={items.map(item=><tr key={item.id}><td className={td}><p className="font-semibold text-slate-900">{item.name||"—"}</p><p className="mt-1 break-all text-xs text-slate-500">{item.email||"—"}</p></td><td className={td}>{item.isMaster?"Conta master":schoolJobLabels[item.jobTitle]||teamRoles[item.role]||item.role}</td><td className={td}>{item.phone||"—"}</td><td className={td}><Badge value={item.active} label={item.active?"Ativo":"Inativo"}/></td><td className={td}><div className="flex flex-wrap items-center gap-2">{!item.isMaster&&<button type="button" className={secondary} onClick={()=>setEditor(item)}><Pencil className="size-3.5"/>Editar</button>}{staffRole==="ADMIN"&&<button type="button" className={secondary} onClick={()=>setCredentials(item)}>Gerenciar acesso</button>}</div></td></tr>)}/>}</ResourceState></div>
    {credentials&&<InstitutionCredentialsDialog key={credentials.id} path={path} member={credentials} institutionCode={institutionCode} onClose={()=>setCredentials(null)} onSaved={message=>{setCredentials(null);onChanged(message);}}/>}
    {editor&&<TeamEditor key={editor.id||"create"} item={editor.create?null:editor} path={path} onClose={()=>setEditor(null)} onSaved={message=>{setEditor(null);onChanged(message);}}/>}
  </section>;
}
function Contract({profile,billing,staffRole,onEdit}) {
  const proposalChange=["NOT_CONFIGURED","PROPOSED"].includes(profile.planStatus||"NOT_CONFIGURED"),canEdit=staffRole==="ADMIN"||(staffRole==="SALES"&&proposalChange),limit=profile.seatLimit;
  const hasLimit=Number.isFinite(Number(limit))&&limit!=null&&Number(limit)>0;
  return <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
    <section className={card}><SectionTitle title="Registro comercial do contrato" subtitle="Condições propostas ou registradas administrativamente." action={canEdit&&<button type="button" className={primary} onClick={onEdit}><Pencil className="size-4"/>{staffRole==="ADMIN"?"Editar contrato":"Editar proposta"}</button>}/>
      {!canEdit&&staffRole==="SALES"&&<div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">Apenas o administrador pode alterar um contrato registrado com situação diferente de proposta.</div>}
      <dl className="grid gap-x-6 gap-y-6 sm:grid-cols-2"><Fact label="Situação do registro" value={<Badge value={profile.planStatus||"NOT_CONFIGURED"}/>}/><Fact label="Modalidade" value={cycleText(profile.billingCycle)}/><Fact label="Modelo de preço" value={pricingDescription(profile)}/><Fact label={profile.pricingMode==="FIXED_ANNUAL"?"Valor anual final fixo":"Valor bruto mensal por aluno"} value={money(profile.pricingMode==="FIXED_ANNUAL"?profile.fixedAnnualCents:profile.pricePerStudentCents)}/>{profile.pricingMode!=="FIXED_ANNUAL"&&<Fact label="Desconto" value={discountDescription(profile)}/>}<Fact label="Previsão original de alunos" value={hasLimit?count(limit)+" alunos":"—"}/><Fact label="Início" value={fmtDate(profile.planStartsAt)} Icon={CalendarDays}/><Fact label="Término" value={fmtDate(profile.planEndsAt)} Icon={CalendarDays}/></dl>
      {proposalChange&&<div className="mt-5"><ContractValuePreview terms={profile} seatLimit={profile.seatLimit}/></div>}
      <section aria-label="Contrato assinado" className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-slate-700">Contrato assinado</h3><p className="mt-1 text-xs leading-relaxed text-slate-500">Os documentos de contrato e pagamento de renovações são anexados na aba Renovações, junto à proposta. Este resumo não recebe arquivos.</p></div></div></section><div className="mt-4 rounded-xl border border-teal-100 bg-teal-50/70 p-4"><p className="flex items-start gap-2 text-xs font-medium leading-5 text-teal-900"><ShieldCheck className="mt-0.5 size-4 shrink-0"/>Não comprova pagamento nem inicia cobranças. O contrato vigente define o acervo institucional sem alterar os planos individuais dos alunos.</p></div>
    </section>
    <div className="grid gap-4"><section className={card}><SectionTitle title="Base de cobrança" subtitle={profile.pricingMode==="FIXED_ANNUAL"?"Valor anual fixo, independente dos vínculos.":"Somente alunos ativos e com vínculo aprovado."}/><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs text-slate-500">Alunos ativos</p><p className="mt-1 text-3xl font-bold tracking-tight text-[#102b3b]">{count(billing?.billableStudents)}</p></div><div className="text-right"><p className="text-xs text-slate-500">{profile.billingCycle==="annual"?"Equivalente mensal (estimativa)":billing?.contractActive?"Mensalidade estimada":"Simulação mensal (sem vigência)"}</p><p className="mt-1 text-2xl font-bold text-teal-800">{money(billing?.estimateMonthlyCents)}</p></div></div>{billing?.netCycleCents!=null&&profile.pricingMode==="FIXED_ANNUAL"&&<Fact label="Valor anual final" value={money(billing.netCycleCents)}/>} {billing?.netCycleCents!=null&&profile.pricingMode!=="FIXED_ANNUAL"&&<dl className="mt-4 grid gap-2 text-xs text-slate-600"><Fact label="Bruto no ciclo" value={money(billing.grossCycleCents)}/><Fact label="Desconto no ciclo" value={money(billing.cycleDiscountCents)}/><Fact label="Líquido no ciclo" value={money(billing.netCycleCents)}/></dl>}{billing?.netCycleCents==null&&billing?.billingCycle==="annual"&&<p className="mt-4 text-xs text-slate-600">Projeção anual: <strong>{money(billing.estimateAnnualCents)}</strong></p>}<p className="mt-4 text-xs leading-relaxed text-slate-500">Previsão da proposta: {hasLimit?count(limit):"—"}. Sem limite de matrícula. {profile.pricingMode==="FIXED_ANNUAL"?"O valor fixo não varia com os vínculos.":"O valor varia conforme os vínculos ativos."} Não gera cobrança.</p></section>
      <section className={card}><SectionTitle title="Recursos contratados"/>{contractedModuleLabels(profile.moduleIds).length?<div className="flex flex-wrap gap-2">{contractedModuleLabels(profile.moduleIds).map(label=><span key={label} className="inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900"><CheckCircle2 className="size-3.5"/>{label}</span>)}</div>:<p className="text-sm leading-6 text-slate-500">Nenhum módulo registrado.</p>}</section></div>
  </div>;
}

function InstitutionContent({institutionId,staffRole,onBack}) {
  const [response,setResponse]=useState({revision:-1,detail:null,error:""}),[revision,setRevision]=useState(0),[tab,setTab]=useState("overview");
  const [editor,setEditor]=useState(null),[notice,setNotice]=useState(""),[copied,setCopied]=useState(false);
  const path="/staff/institutions/"+encodeURIComponent(institutionId);
  const detail=response.detail,loading=response.revision!==revision,error=loading?"":response.error;
  useEffect(()=>{
    const abort=new AbortController();
    api.get(path+"/detail",{signal:abort.signal})
      .then(({data})=>{if(!abort.signal.aborted)setResponse({revision,detail:data,error:""});})
      .catch(e=>{if(!abort.signal.aborted)setResponse({revision,detail:null,error:errorText(e)});});
    return ()=>abort.abort();
  },[path,revision]);
  const selectTab=id=>{setTab(id);setNotice("");};
  const onChanged=message=>{setNotice(message);setRevision(n=>n+1);};
  const saved=message=>{setEditor(null);onChanged(message);};
  async function copyCode(){try{await navigator.clipboard.writeText(detail.institution.institutionCode);setCopied(true);}catch{setNotice("Não foi possível copiar automaticamente. Selecione o código e copie manualmente.");}}
  const institution=detail?.institution,profile=detail?.profile||{},stats=detail?.stats||{};
   const portalAddress=institution?.institutionCode?institutionPageUrl(institution.institutionCode):null;
  return <div className="space-y-4 pb-8 sm:space-y-5">
    <button type="button" onClick={onBack} className={secondary}><ArrowLeft className="size-4"/>Voltar para instituições</button>
    {!detail&&loading?<section className={card}><Loading label="Carregando a instituição..."/></section>:!detail?<section className={card}><Notice>{error||"Instituição não encontrada."}</Notice><button type="button" className={secondary} onClick={()=>setRevision(n=>n+1)}>Tentar novamente</button></section>:<>
      <header className="relative isolate min-w-0 overflow-hidden rounded-2xl bg-[#073D3B] p-4 text-white shadow-sm sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"><div className="absolute -right-20 -top-28 size-[300px] rounded-full border border-white/10 bg-[#115853]/70"/><div className="absolute -right-2 -top-32 size-[360px] rounded-full border border-white/10"/><div className="absolute right-16 -top-48 size-[440px] rounded-full border border-white/10"/></div>
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex min-w-0 items-start gap-4"><span className="flex size-13 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10"><Building2 className="size-7 text-[#9DEBDD]"/></span><div className="min-w-0"><p className="text-xs font-semibold tracking-wide text-teal-100/75">Gestão institucional</p><h1 className="mt-1 break-words text-2xl font-bold tracking-tight sm:text-3xl">{institution.name}</h1><p className="mt-2 break-all text-sm text-teal-50/80">{institution.email||"Sem e-mail cadastrado"}</p><div className="mt-3"><Badge value={institution.status}/></div></div></div>
          {institution.institutionCode&&<div className="w-full min-w-0 max-w-full rounded-xl border border-white/15 bg-white/10 p-3.5 sm:w-auto sm:shrink-0"><p className="text-[11px] font-medium text-teal-100/80">Código de vínculo</p><div className="mt-1.5 flex items-center gap-3"><code className="min-w-0 max-w-[230px] flex-1 break-all text-sm font-semibold">{institution.institutionCode}</code><button type="button" aria-label="Copiar código institucional" onClick={copyCode} className="shrink-0 cursor-pointer rounded-lg p-1.5 text-teal-100 transition hover:bg-white/10 hover:text-white">{copied?<CheckCircle2 className="size-4"/>:<Copy className="size-4"/>}</button></div>{portalAddress&&<a href={portalAddress} target="_blank" rel="noopener noreferrer" className="mt-2 block min-w-0 max-w-[240px] break-all text-xs font-medium text-teal-100 underline underline-offset-2">{portalAddress.replace(/^https?:\/\//,"")}</a>}</div>}
        </div>
      </header>
      <nav aria-label="Seções da instituição" className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">{tabs.map(({id,label})=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>selectTab(id)} className={"cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold transition "+(tab===id?"bg-white text-teal-800 shadow-sm":"text-slate-600 hover:text-teal-800")}>{label}</button>)}</nav>
      {staffRole==="SALES"&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-100 bg-teal-50/70 px-4 py-3 text-xs leading-relaxed text-teal-900"><span>Alterações institucionais propostas pelo Comercial dependem de aprovação administrativa antes de serem aplicadas.</span><Link className="font-bold underline underline-offset-2" to="/staff?view=institution-approvals">Minhas solicitações</Link></div>}
      {notice&&<Notice success>{notice}</Notice>}
      {loading&&<DataSkeleton compact label="Atualizando dados da instituição..." />}
      {tab==="overview"&&<Overview institution={institution} profile={profile} stats={stats} onTab={selectTab} onEdit={()=>setEditor("contact")}/>}
      {tab==="students"&&<Students path={path} revision={revision} staffRole={staffRole} institution={institution} onChanged={onChanged}/>}
      {tab==="membership"&&<InstitutionMembershipRequests path={path} revision={revision} staffRole={staffRole} onChanged={onChanged}/>}
      {tab==="simulations"&&<Simulations path={path} revision={revision} staffRole={staffRole} onChanged={onChanged}/>}
      {tab==="team"&&<Team path={path} institutionCode={institution.institutionCode} revision={revision} staffRole={staffRole} onChanged={onChanged}/>}
      {tab==="plan"&&<><StaffInstitutionTrial profile={profile} staffRole={staffRole} institution={institution} path={path} onChanged={onChanged}/><Contract profile={profile} billing={detail.billing} staffRole={staffRole} onEdit={()=>setEditor("contract")}/></>}
      {editor==="contact"&&<ContactEditor profile={profile} path={path} onClose={()=>setEditor(null)} onSaved={saved}/>}
      {editor==="contract"&&<ContractEditor profile={profile} path={path} staffRole={staffRole} onClose={()=>setEditor(null)} onSaved={saved}/>}
    </>}
  </div>;
}

export default function InstitutionDetail({institutionId,staffRole,onBack}) {
  return <InstitutionContent key={institutionId} institutionId={institutionId} staffRole={staffRole} onBack={onBack}/>;
}
