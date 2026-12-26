import {useEffect,useState,useRef} from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {ArrowLeft,ArrowRight,Eye,EyeOff,ShieldCheck} from "lucide-react";
import Logo from "../../components/ui/Logo";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import Alert from "../../components/ui/Alert";
import AccountAccessNotice from "../landing/AccountAccessNotice";
import {loginStudent,selectStudentAccount} from "../../services/authServices";
import {getSessionToken} from "../../services/authSession";
import {clearPersonalSpace} from "../../services/studentSpace";

import {getInstitutionToken,institutionLogin,institutionError} from "./institutionAuth";
import {googleSchoolPath} from "../../services/googleFlow";
import {institutionShortName,mainSiteUrl} from "../../services/institutionHost";
import {useInstitutionTenant} from "./institutionTenantContext";
import InstitutionLoginMode from "./InstitutionLoginMode";

const input="mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[var(--inst-primary)] focus:ring-2 focus:ring-[var(--inst-border)]";

export default function InstitutionTenantLogin({mode}){
 const tenant=useInstitutionTenant(),navigate=useNavigate(),location=useLocation(),student=mode==="student";

 const [email,setEmail]=useState(location.state?.email??""),[password,setPassword]=useState(""),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[alert,setAlert]=useState(location.state?.alert??null),[access,setAccess]=useState(null);
 const bridgeStarted=useRef(false);
 useEffect(()=>{
  if(!student||!tenant||bridgeStarted.current)return;
  if(getSessionToken()||window.location.hash.startsWith("#conta:")||new URLSearchParams(location.search).get("sessao")==="verificada"){bridgeStarted.current=true;return;}
  bridgeStarted.current=true;
  window.location.replace(mainSiteUrl("/acesso-institucional?"+new URLSearchParams({codigo:tenant.code}).toString()));
 },[student,tenant,location.search]);
 useEffect(()=>{document.title=(tenant?.name||"Instituição")+" | Entrar";if(!student&&getInstitutionToken())navigate("/instituicao",{replace:true});},[tenant?.name,student,navigate]);
 useEffect(()=>{if(!student||!tenant)return;const match=window.location.hash.match(/^#conta:([a-f0-9]{64})$/);if(!match)return;window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);setBusy(true);selectStudentAccount(match[1]).then(()=>navigate("/aluno",{replace:true})).catch(error=>setAlert({type:"error",title:"Seleção expirada",message:institutionError(error)})).finally(()=>setBusy(false));},[student,tenant,navigate]);
 async function submit(e){
  e.preventDefault();if(busy||!tenant)return;setBusy(true);setAlert(null);setAccess(null);
  try{
   if(student){await loginStudent({email,password});clearPersonalSpace();navigate("/aluno",{replace:true});}
   else{await institutionLogin({code:tenant.code,email:email.trim().toLowerCase(),password});navigate("/instituicao",{replace:true});}
   setPassword("");
  }catch(error){
   const blocked=error.response?.data?.accountAccess;
   if(student&&error.response?.status===403&&["PENDING","SUSPENDED"].includes(blocked?.status)&&typeof blocked.supportToken==="string"){setPassword("");setAccess(blocked);}
   else setAlert({type:"error",title:"Não foi possível entrar",message:institutionError(error)});
  }finally{setBusy(false);}
 }
 if(!tenant)return null;
 return <main className="min-h-dvh bg-white text-slate-950 lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
  {alert&&<Alert data={alert} onClose={()=>setAlert(null)}/>}
  <aside className="relative isolate hidden min-w-0 overflow-hidden bg-[var(--inst-dark)] px-10 py-10 text-white lg:flex lg:flex-col xl:px-16 xl:py-14 2xl:px-20">
   <BrandMotionLines dark className="-z-10"/>
   <Link to="/" className="flex w-fit items-center gap-2 rounded-lg py-2 text-sm font-medium text-white/85 hover:text-white"><ArrowLeft size={16}/> Página inicial</Link>
   <div className="relative my-auto max-w-xl py-16"><p className="text-sm font-semibold tracking-wide text-white/70">Ambiente de aprendizagem</p><h2 className="mt-5 text-[clamp(3rem,4.3vw,5.3rem)] font-semibold leading-[1.02] tracking-[-.055em]">O futuro se constrói aqui.</h2><div className="mt-8 h-px w-14 bg-white/60"/><p className="mt-7 max-w-md text-base leading-relaxed text-white/75 xl:text-lg">{tenant.name} e Vestibule, conectando estudantes e educadores.</p></div>
   <p className="flex items-center gap-2 text-xs font-medium text-white/70"><ShieldCheck size={15}/> Portal institucional • Powered by Vestibule</p>
  </aside>
  <section className="flex min-h-dvh min-w-0 flex-col px-5 py-5 sm:px-10 sm:py-6 lg:px-12 xl:px-20">
   <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-5 sm:py-6 2xl:py-10">
          <header className="mx-auto grid w-full grid-cols-[minmax(2rem,1fr)_minmax(0,auto)_minmax(2rem,1fr)] max-w-[460px] min-h-12 items-center gap-2 mb-7 sm:mb-9"><div className="col-start-2 flex min-w-0 flex-col items-center justify-center gap-2 text-center"><div className="flex h-20 w-[min(42vw,15rem)] items-center justify-center sm:h-24 [&_div]:h-full [&_div]:w-full [&_img]:h-full [&_img]:w-full [&_img]:object-contain">{tenant.logo?<img src={tenant.logo} alt={tenant.name} className="h-full w-full object-contain" referrerPolicy="no-referrer"/>:<Logo variant="teal"/>}</div><p className="max-w-[min(46vw,15rem)] break-words text-sm font-semibold leading-tight text-[var(--inst-primary)]">{institutionShortName(tenant.name)}</p></div><Link to="/" className="col-start-3 inline-flex shrink-0 items-center justify-self-end gap-1 rounded-lg px-1 py-2 text-xs sm:gap-1.5 sm:px-2 sm:text-sm font-semibold text-slate-500 hover:bg-slate-50 lg:hidden"><ArrowLeft size={16}/> Voltar</Link></header>
    <div className="mb-2"><h1 className="text-[30px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[40px]">Acesse sua conta.</h1><p className="mt-2 text-[15px] leading-6 text-slate-500">Escolha seu perfil e entre com e-mail e senha.</p></div>
    <InstitutionLoginMode/>
    {access?<div className="mt-6"><AccountAccessNotice key={access.supportToken} access={access} onBack={()=>setAccess(null)}/></div>:<form onSubmit={submit} className="mt-5 space-y-4">
     <label className="block text-sm font-semibold text-slate-800" htmlFor="tenant-login-email">E-mail<input id="tenant-login-email" className={input} type="email" autoComplete="username" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Seu e-mail"/></label>
     <div><div className="flex min-h-5 flex-wrap items-center justify-between gap-2"><label htmlFor="tenant-login-password" className="text-sm font-semibold text-slate-800">Senha</label>{student?<Link to="/credenciais/recuperar" className="text-xs font-semibold text-[var(--inst-primary)] hover:underline sm:text-sm">Esqueci minha senha</Link>:<span className="text-xs text-slate-500 sm:text-sm">Use seu acesso da escola</span>}</div><div className="relative"><input id="tenant-login-password" className={input+" pr-12"} type={show?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Sua senha"/><button type="button" onClick={()=>setShow(v=>!v)} aria-label={show?"Ocultar senha":"Mostrar senha"} aria-pressed={show} className="absolute inset-y-0 right-1 grid w-10 cursor-pointer place-items-center rounded-lg text-slate-500 hover:text-[var(--inst-primary)]">{show?<EyeOff size={20}/>:<Eye size={20}/>}</button></div></div>
     <button type="submit" disabled={busy} className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--inst-primary)] px-4 text-[15px] font-bold text-white transition hover:bg-[var(--inst-muted)] disabled:cursor-wait disabled:opacity-70">{busy?"Entrando…":student?"Entrar como aluno":"Entrar como colaborador"}<ArrowRight size={16}/></button>
    </form>}
    {student&&!access&&<a href={mainSiteUrl(googleSchoolPath(tenant.code))} className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Entrar com Google</a>}
    <div className="mt-4 flex min-h-[92px] sm:min-h-[64px] items-center rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm leading-5 text-slate-600">{student?<p>Novo aluno? <Link to="/signup" className="font-semibold text-[var(--inst-primary)] hover:underline">Crie sua conta e solicite vínculo.</Link></p>:<p>Sem acesso? Procure o master ou administrador da sua instituição para obter suas credenciais.</p>}</div>
   </div>
   <footer className="mx-auto w-full max-w-[460px] border-t border-slate-100 pt-3 text-center text-xs text-slate-400 sm:text-left">Vestibule • Ambiente institucional seguro</footer>
  </section>
 </main>;
}
