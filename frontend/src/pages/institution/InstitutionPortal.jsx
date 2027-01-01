import InstitutionRenewals from "./InstitutionRenewals";
import RequiredPasswordChange from "./RequiredPasswordChange";
import { createElement, useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { BookOpen, Building2, ChartNoAxesCombined, ChevronRight, ClipboardCheck, FileText, GraduationCap, Home, LayoutDashboard, LifeBuoy, LogOut, Menu, Palette, RefreshCw, ShieldCheck, UserCircle2, UserCog, Users, X } from "lucide-react";
import MediaImage from "../../components/ui/MediaImage";
import logo from "../../assets/vestibule-logo-green.png";
import { institutionApi, getInstitutionToken, getInstitutionMe, institutionLogout, institutionError, sessionExpiredEvent } from "./institutionAuth";
import { initials, institutionMemberDisplayName, institutionMemberLabel, themeVariables } from "./institutionTheme";
import { Notice, primary, secondary } from "./InstitutionUI";
import Loading from "../../components/ui/Loading";
import { ContractOverview, InstitutionDashboard } from "./InstitutionDashboard";
import { InstitutionMemberships, InstitutionStudents, InstitutionTeam } from "./InstitutionPeople";
import {InstitutionEssays} from "./InstitutionEssays";
import { InstitutionSimulations } from "./InstitutionSimulations";
import { InstitutionBranding, InstitutionProfile } from "./InstitutionSettings";
import { InstitutionAccount } from "./InstitutionAccount";
import InstitutionReportsHub from "./InstitutionReportsHub";
import InstitutionSupport from "./InstitutionSupport";
import {TrialBanner} from "./InstitutionTrial";

const base="/instituicao";
const supportForSection={equipe:"EQUIPE",estudantes:"TURMAS",vinculos:"VINCULO",simulados:"SIMULADOS",relatorios:"PEDAGOGICO",redacao:"REDACAO",contrato:"CONTRATO",dados:"PERFIL",identidade:"IDENTIDADE",perfil:"PERFIL"};
const names={"":"Visão geral",equipe:"Equipe pedagógica",estudantes:"Estudantes",vinculos:"Solicitações de vínculo",simulados:"Simulados",relatorios:"Relatórios pedagógicos",redacao:"Reda\u00e7\u00f5es",contrato:"Contrato e recursos",dados:"Dados da instituição",identidade:"Identidade visual",perfil:"Meu perfil",suporte:"Suporte"};
function InstitutionLogo({institution,branding,compact=false}){
 return <Link to={base} className={"flex min-w-0 items-center gap-2.5 "+(compact?"":"flex-1")} aria-label={"Ambiente de "+institution.name}>
  {branding.logoUrl?<MediaImage context="institution" api={institutionApi} src={branding.logoUrl} alt={"Logo de "+institution.name} loading="eager" className={"max-h-11 shrink-0 object-contain "+(compact?"max-w-24":"max-w-[116px]")} fallback={<span className="grid size-10 place-items-center rounded-xl bg-[var(--inst-light)] text-sm font-bold text-[var(--inst-muted)]">{initials(institution.name)}</span>}/>:<span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--inst-primary)] text-sm font-bold text-white shadow-sm">{initials(institution.name)}</span>}
  {!compact&&<div className="min-w-0"><p className="line-clamp-2 text-sm font-bold leading-tight text-[#102b3b]">{institution.name}</p><p className="mt-1 text-[10px] font-medium text-slate-500">Ambiente institucional</p></div>}
 </Link>;
}
const navClass=({isActive})=>"flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-[var(--inst-primary)] "+(isActive?"bg-[var(--inst-light)] text-[var(--inst-muted)]":"text-slate-600 hover:bg-slate-50 hover:text-slate-900");
function Sidebar({institution,member,permissions,branding,open,onClose,onLogout}){
 const entries=[[LayoutDashboard,"Visão geral",""],...(permissions.canManageTeam?[[UserCog,"Equipe pedagógica","equipe"]]:[]),...(permissions.canViewStudents?[[GraduationCap,"Estudantes","estudantes"]]:[]),...(permissions.canManageStudents?[[ClipboardCheck,"Solicitações de vínculo","vinculos"]]:[]),[BookOpen,"Simulados","simulados"],[LifeBuoy,"Suporte","suporte"],...(permissions.canUseAdvancedReports?[[ChartNoAxesCombined,"Relatórios pedagógicos","relatorios"]]:[]),...(permissions.canReviewEssays?[[FileText,"Reda\u00e7\u00f5es","redacao"]]:[])];
 return <><div className={"fixed inset-0 z-30 bg-slate-950/30 transition-opacity lg:hidden "+(open?"opacity-100":"pointer-events-none opacity-0")} onClick={onClose} aria-hidden="true"/>
 <aside aria-label="Navegação institucional" className={"fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(260px,calc(100vw-2rem))] lg:w-[260px] flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 "+(open?"translate-x-0":"-translate-x-full")}>
  <div className="flex min-h-[84px] items-center gap-2 border-b border-slate-100 px-4 py-4"><InstitutionLogo institution={institution} branding={branding}/><button type="button" aria-label="Fechar menu" className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden" onClick={onClose}><X size={20}/></button></div>
  <div className="flex-1 space-y-6 overflow-y-auto p-3.5">
   <div><p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Principal</p><nav className="space-y-1">{entries.map(([Icon,label,path])=><NavLink to={base+(path?"/"+path:"")} end={!path} key={path} className={navClass} onClick={onClose}>{createElement(Icon,{className:"size-[19px] shrink-0"})}<span className="min-w-0 flex-1">{label}</span></NavLink>)}<NavLink to={"/ajuda/guias?perfil="+(member.role==="TEACHER"?"professor":"gestor")} className={navClass} onClick={onClose}><BookOpen className="size-[19px] shrink-0"/>Ajuda: tutoriais</NavLink></nav></div>
   <div><p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Configurações</p><nav className="space-y-1">{member.role!=="TEACHER"&&<NavLink to={base+"/contrato"} className={navClass} onClick={onClose}><FileText className="size-[19px] shrink-0"/>Contrato e recursos</NavLink>}{member.role!=="TEACHER"&&<NavLink to={base+"/renovacoes"} className={navClass} onClick={onClose}><FileText className="size-[19px] shrink-0"/>Renovações</NavLink>}{permissions.canManageTeam&&<NavLink to={base+"/dados"} className={navClass} onClick={onClose}><Building2 className="size-[19px] shrink-0"/>Dados da instituição</NavLink>}{permissions.canManageBranding&&<NavLink to={base+"/identidade"} className={navClass} onClick={onClose}><Palette className="size-[19px] shrink-0"/>Identidade visual</NavLink>}<NavLink to={base+"/perfil"} className={navClass} onClick={onClose}><UserCircle2 className="size-[19px] shrink-0"/>Meu perfil</NavLink></nav></div>
  </div>
  <div className="space-y-3 border-t border-slate-100 p-3.5"><Link onClick={onClose} to={base+"/perfil"} className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2.5 hover:bg-slate-50"><span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--inst-light)] text-xs font-bold text-[var(--inst-muted)]">{member.avatarUrl?<MediaImage context="institution" api={institutionApi} src={member.avatarUrl} alt={"Foto de "+member.name} className={"h-full w-full "+(member.isMaster?"object-contain":"object-cover")} fallback={initials(member.isMaster?institution.name:member.name)}/>:initials(member.isMaster?institution.name:member.name)}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-slate-800">{institutionMemberDisplayName(member)}</span><span className="block truncate text-[11px] text-slate-500">{institutionMemberLabel(member)}</span></span><ChevronRight size={14} className="shrink-0 text-slate-400"/></Link><button type="button" onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"><LogOut size={18}/>Sair da instituição</button><div className="flex items-center gap-2 px-2"><span className="text-[10px] font-medium text-slate-400">Powered by</span><img src={logo} alt="Vestibule" className="h-6 w-auto object-contain"/></div><p className="flex items-center gap-1.5 px-2 text-[10px] leading-tight text-slate-400"><ShieldCheck size={12}/>Ambiente exclusivo</p></div>
 </aside></>;
}
function Restricted(){return <div className="grid min-h-72 place-items-center rounded-2xl border border-slate-200 bg-white p-5 text-center"><div className="max-w-sm"><ShieldCheck className="mx-auto size-10 text-[var(--inst-primary)]"/><h1 className="mt-3 text-xl font-bold text-slate-900">Acesso restrito</h1><p className="mt-2 text-sm leading-6 text-slate-500">Sua função não tem acesso a esta seção institucional.</p><Link className={primary+" mt-4"} to={base}><Home size={16}/>Voltar à visão geral</Link></div></div>;}
export default function InstitutionPortal(){
 const navigate=useNavigate(),location=useLocation();
 const [overview,setOverview]=useState(null),[error,setError]=useState(""),[refreshing,setRefreshing]=useState(false),[open,setOpen]=useState(false),[brandOverride,setBrandOverride]=useState({});
 const [mustChangePassword,setMustChangePassword]=useState(false);
 const request=useRef(0);
 const section=location.pathname.slice(base.length).replace(/^\/+|\/+$/g,"").split("/")[0]||"";
 const refresh=useCallback(async()=>{
  if(!getInstitutionToken())return;
  const seq=++request.current;
  try{const me=await getInstitutionMe();if(seq!==request.current)return;if(me?.member?.mustChangePassword===true){setOverview(null);setMustChangePassword(true);setError("");return;}setMustChangePassword(false);const {data}=await institutionApi.get("/institution/overview");if(seq!==request.current)return;if(!data?.member?.id||!data?.institution?.id||!data?.permissions)throw new Error("A instituição não retornou os dados de acesso esperados.");setOverview(data);setError("");}
  catch(e){if(seq===request.current)setError(institutionError(e));}
  finally{if(seq===request.current)setRefreshing(false);}
 },[]);
 useEffect(()=>{void refresh();function onFocus(){void refresh();}function onExpired(){navigate("/login?sessao=verificada",{replace:true});}window.addEventListener("focus",onFocus);window.addEventListener(sessionExpiredEvent,onExpired);return()=>{request.current+=1;window.removeEventListener("focus",onFocus);window.removeEventListener(sessionExpiredEvent,onExpired);};},[refresh,navigate]);
 const trialEnd=overview?.contract?.trial?.status==="ACTIVE"?overview.contract.trial.endsAt:null;
 useEffect(()=>{
  if(!trialEnd)return;
  const endsAt=+new Date(trialEnd);if(!Number.isFinite(endsAt))return;
  let timer;function schedule(){const delay=endsAt-Date.now();if(delay<=0){void refresh();return;}timer=window.setTimeout(schedule,Math.min(delay+100,86_400_000));}
  schedule();return()=>window.clearTimeout(timer);
 },[trialEnd,refresh]);
 useEffect(()=>{document.title=(names[section]||"Instituições")+" | Vestibule";},[section]);
 const closeMenu=useCallback(()=>setOpen(false),[]);
 async function logout(){try{await institutionLogout();}catch{/* Browser session has already been removed. */}finally{navigate("/login?sessao=verificada",{replace:true});}}
 function updateBrand(next){setBrandOverride(old=>({...old,...next}));void refresh();}
 if(!getInstitutionToken())return <Navigate to={"/login?sessao=verificada"} replace/>;
 if(mustChangePassword)return <RequiredPasswordChange onLogout={logout} onSessionEnd={()=>navigate("/login?sessao=verificada",{replace:true})}/>;
 if(!overview)return <div style={themeVariables("teal")} className="grid min-h-dvh place-items-center bg-slate-50 p-4"><div className="w-full max-w-lg space-y-4">{error?<><Notice>{error}</Notice><div className="flex justify-center gap-2"><button type="button" className={primary} onClick={()=>{setRefreshing(true);void refresh();}} disabled={refreshing}><RefreshCw size={16}/>Tentar novamente</button><button type="button" className={secondary} onClick={logout}>Voltar ao login</button></div></>:<Loading label="Preparando o ambiente institucional…"/>}</div></div>;
 const {institution,member:accountMember}=overview,contract=overview.contract||{},permissions=overview.permissions||{},stats=overview.stats||{};
 const branding={color:institution.brandColor||contract.brandColor||"teal",logoUrl:institution.logoUrl??contract.logoUrl??null,...brandOverride};
 const member=accountMember.isMaster?{...accountMember,avatarUrl:branding.logoUrl||null}:accountMember;
 const common={institution,member,contract,permissions,stats,billing:overview.billing,refresh};
 return <div style={themeVariables(branding.color)} className="min-h-dvh bg-[#f5f8f7] text-slate-900">
  <Sidebar institution={institution} member={member} permissions={permissions} branding={branding} open={open} onClose={closeMenu} onLogout={logout}/>
  <div className="min-w-0 lg:ml-[260px]"><header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8"><div className="flex min-w-0 items-center gap-2.5"><button type="button" onClick={()=>setOpen(true)} className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-700 lg:hidden" aria-label="Abrir menu"><Menu size={21}/></button><div className="hidden min-w-0 items-center gap-2 text-xs text-slate-500 sm:flex"><Building2 size={15}/><span className="max-w-28 truncate lg:max-w-40">{institution.name}</span><ChevronRight size={13}/><span className="min-w-0 truncate font-semibold text-slate-800">{names[section]||"Ambiente institucional"}</span></div><span className="line-clamp-1 text-sm font-semibold text-slate-800 sm:hidden">{names[section]||"Instituição"}</span></div><div className="flex shrink-0 items-center gap-2 sm:gap-3">{section!=="suporte"&&<Link to={base+"/suporte"+(supportForSection[section]?"?suporte="+supportForSection[section]:"")} title="Suporte desta área" aria-label="Suporte desta área" className={secondary+" !min-h-9 !px-2.5"}><LifeBuoy className="size-4"/></Link>}<button type="button" className={secondary+" !min-h-9 !px-2.5"} title="Atualizar dados" aria-label="Atualizar dados" disabled={refreshing} onClick={()=>{setRefreshing(true);void refresh();}}><RefreshCw className="size-4"/></button><Link to={base+"/perfil"} aria-label="Meu perfil" className="flex min-w-0 items-center gap-2.5"><div className="hidden min-w-0 text-right sm:block"><p className="max-w-28 truncate lg:max-w-40 text-xs font-semibold text-slate-800">{institutionMemberDisplayName(member)}</p><p className="text-[11px] text-[var(--inst-muted)]">{institutionMemberLabel(member)}</p></div><span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--inst-light)] text-xs font-bold text-[var(--inst-muted)]">{member.avatarUrl?<MediaImage context="institution" api={institutionApi} src={member.avatarUrl} alt={"Foto de "+member.name} className={"h-full w-full "+(member.isMaster?"object-contain":"object-cover")} fallback={initials(member.isMaster?institution.name:member.name)}/>:initials(member.isMaster?institution.name:member.name)}</span></Link></div></header>
  <main className="mx-auto min-h-[calc(100dvh-64px)] w-full min-w-0 max-w-[1540px] px-3 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8 2xl:px-10">
   {error&&<div className="mb-5"><Notice>{error} <button className="font-semibold underline" type="button" onClick={()=>void refresh()}>Atualizar</button></Notice></div>}
   <TrialBanner contract={contract} member={member} section={section}/>
   <Routes>
    <Route index element={<InstitutionDashboard {...common}/>}/>
    <Route path="equipe" element={permissions.canManageTeam?<InstitutionTeam {...common}/>:<Restricted/>}/>
    <Route path="estudantes" element={permissions.canViewStudents?<InstitutionStudents {...common}/>:<Restricted/>}/>
    <Route path="vinculos" element={permissions.canManageStudents?<InstitutionMemberships {...common}/>:<Restricted/>}/>
    <Route path="simulados" element={<InstitutionSimulations {...common}/>}/>
    <Route path="relatorios" element={permissions.canUseAdvancedReports?<InstitutionReportsHub/>:<Restricted/>}/><Route path="redacao" element={permissions.canReviewEssays?<InstitutionEssays/>:<Restricted/>}/>
    <Route path="contrato" element={member.role!=="TEACHER"?<ContractOverview {...common}/>:<Restricted/>}/>
    <Route path="renovacoes" element={member.role!=="TEACHER"?<InstitutionRenewals {...common}/>:<Restricted/>}/>
    <Route path="dados" element={permissions.canManageTeam?<InstitutionAccount/>:<Restricted/>}/>
    <Route path="identidade" element={permissions.canManageBranding?<InstitutionBranding institution={institution} branding={branding} onUpdate={updateBrand}/>:<Restricted/>}/>
    <Route path="suporte" element={<InstitutionSupport member={member}/>}/>
    <Route path="perfil" element={<InstitutionProfile institution={institution} member={member} onRefresh={refresh} onSessionEnd={()=>navigate("/login?sessao=verificada",{replace:true})}/>}/>
    <Route path="*" element={<Navigate to={base} replace/>}/>
   </Routes>
  </main></div></div>;
}
