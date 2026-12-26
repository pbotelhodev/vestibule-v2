import {useEffect,useState,useRef,createElement} from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {ArrowLeft,ArrowRight,Building2,Eye,EyeOff,GraduationCap,ShieldCheck,Users} from "lucide-react";
import Logo from "../../components/ui/Logo";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import Alert from "../../components/ui/Alert";
import AccountAccessNotice from "../landing/AccountAccessNotice";
import {loginStudent,selectStudentAccount,getMe} from "../../services/authServices";
import {getSessionToken} from "../../services/authSession";
import {clearPersonalSpace} from "../../services/studentSpace";
import {embeddedInstitutionGrant,validInstitutionGrant} from "../../services/institutionSessionExchange";
import {getInstitutionToken,institutionLogin,institutionError,redeemInstitutionGoogle} from "./institutionAuth";
import {googleSchoolPath} from "../../services/googleFlow";
import {institutionShortName,mainSiteUrl} from "../../services/institutionHost";
import {useInstitutionTenant} from "./institutionTenantContext";

const input="mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[var(--inst-primary)] focus:ring-2 focus:ring-[var(--inst-border)]";
const profiles=[
 {id:"student",path:"/login",title:"Sou aluno",description:"Entrar para estudar e fazer simulados.",Icon:GraduationCap},
 {id:"staff",path:"/instituicao/login",title:"Sou colaborador da escola",description:"Gestor, professor ou administrador: gerencie alunos e avaliações.",Icon:Users}
];

export default function InstitutionTenantLogin(){
 const tenant=useInstitutionTenant(),navigate=useNavigate(),location=useLocation();
 const mode=location.pathname==="/login"?"student":location.pathname==="/instituicao/login"?"staff":null,student=mode==="student";
 const [email,setEmail]=useState(location.state?.email??""),[password,setPassword]=useState(""),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[checking,setChecking]=useState(false),[alert,setAlert]=useState(location.state?.alert??null),[access,setAccess]=useState(null);
 const bridgeChecked=useRef(false),explicitGrant=useRef(null),previousMode=useRef(mode);
 const code=tenant?.code;
 useEffect(()=>{
  document.title=(tenant?.name||"Instituição")+" | Entrar";
 },[tenant?.name]);
 useEffect(()=>{
  if(previousMode.current!==mode){
   previousMode.current=mode;
   queueMicrotask(()=>{setPassword("");setShow(false);setAccess(null);setAlert(null);if(mode!=="student")setChecking(false);});
  }
 },[mode]);

 useEffect(()=>{
  if(!mode||!code)return;
  if(!student){
   const incoming=location.hash.startsWith("#equipe:")?location.hash.slice(8):null;
   if(validInstitutionGrant(incoming)){
    let active=true;
    if(explicitGrant.current?.grant!==incoming){
     window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
     explicitGrant.current={grant:incoming,promise:redeemInstitutionGoogle(incoming)};
    }
    queueMicrotask(()=>{if(active)setChecking(true);});
    explicitGrant.current.promise.then(()=>{if(active)navigate("/instituicao",{replace:true});}).catch(error=>{if(active)setAlert({type:"error",title:"Acesso Google indisponível",message:institutionError(error)});}).finally(()=>{if(active)setChecking(false);});
    return()=>{active=false;};
   }
   if(getInstitutionToken())navigate("/instituicao",{replace:true});
   return;
  }
  const abort=new AbortController();
  const active=()=>!abort.signal.aborted;
  async function verify(){
   const incoming=location.hash.startsWith("#conta:")?location.hash.slice(7):null;
   if(validInstitutionGrant(incoming)){
    bridgeChecked.current=true;
    if(explicitGrant.current?.grant!==incoming){
     window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
     explicitGrant.current={grant:incoming,promise:selectStudentAccount(incoming)};
    }
    setChecking(true);
    try{await explicitGrant.current.promise;if(active())navigate("/aluno",{replace:true});}
    catch(error){if(active())setAlert({type:"error",title:"Seleção expirada",message:institutionError(error)});}
    finally{if(active())setChecking(false);}
    return;
   }
   if(getSessionToken()){
    setChecking(true);
    try{await getMe();if(active()&&getSessionToken()){navigate("/aluno",{replace:true});return;}}
    catch(error){if(active()&&getSessionToken()){setAlert({type:"error",title:"Não foi possível verificar sua sessão",message:institutionError(error)});setChecking(false);return;}}
    if(!active())return;
   }
   if(bridgeChecked.current||new URLSearchParams(location.search).get("sessao")==="verificada"){
    bridgeChecked.current=true;setChecking(false);return;
   }
   setChecking(true);
   try{
    const grant=await embeddedInstitutionGrant(code,{signal:abort.signal});
    if(!active())return;
    bridgeChecked.current=true;
    if(grant){await selectStudentAccount(grant);if(active())navigate("/aluno",{replace:true});}
   }catch{/* Manual sign-in remains available when the exchange cannot finish. */}
   finally{if(active())setChecking(false);}
  }
  void verify();
  return()=>abort.abort();
 },[mode,student,code,location.hash,location.search,navigate]);

 function choose(next){
  if(busy)return;
  setPassword("");setShow(false);setAccess(null);setAlert(null);setChecking(false);
  navigate(next||"/");
 }
 async function submit(e){
  e.preventDefault();if(busy||checking||!tenant||!mode)return;setBusy(true);setAlert(null);setAccess(null);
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
 const selected=profiles.find(p=>p.id===mode),SelectedIcon=selected?.Icon;
 return <main className="min-h-dvh bg-white text-slate-950 lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
  {alert&&<Alert data={alert} onClose={()=>setAlert(null)}/>}
  <aside className="relative isolate hidden min-w-0 overflow-hidden bg-[var(--inst-dark)] px-10 py-10 text-white lg:flex lg:flex-col xl:px-16 xl:py-14 2xl:px-20">
   <a href={mainSiteUrl()} className="flex w-fit items-center gap-2 rounded-lg py-2 text-sm font-medium text-white/85 hover:text-white"><ArrowLeft size={16}/> Site principal da Vestibule</a>
   <BrandMotionLines dark className="-z-10"/>
   <div className="relative my-auto max-w-xl py-16"><p className="text-sm font-semibold tracking-wide text-white/70">Ambiente de aprendizagem</p><h2 className="mt-5 text-[clamp(3rem,4.3vw,5.3rem)] font-semibold leading-[1.02] tracking-[-.055em]">O futuro se constrói aqui.</h2><div className="mt-8 h-px w-14 bg-white/60"/><p className="mt-7 max-w-md text-base leading-relaxed text-white/75 xl:text-lg">{tenant.name} e Vestibule, conectando estudantes e educadores.</p></div>
   <p className="flex items-center gap-2 text-xs font-medium text-white/70"><ShieldCheck size={15}/> Portal institucional • Powered by Vestibule</p>
  </aside>
  <section className="flex min-h-dvh min-w-0 flex-col px-5 py-5 sm:px-10 sm:py-6 lg:px-12 xl:px-20">
   <div className="mx-auto flex w-full max-w-[500px] flex-1 flex-col justify-center py-5 sm:py-6 2xl:py-10">
    <header className="mb-7 flex flex-col items-center justify-center gap-2 text-center sm:mb-9">
     <div className="flex h-20 w-[min(55vw,15rem)] items-center justify-center sm:h-24 [&_div]:h-full [&_div]:w-full [&_img]:h-full [&_img]:w-full [&_img]:object-contain">{tenant.logo?<img src={tenant.logo} alt={tenant.name} className="h-full w-full object-contain" referrerPolicy="no-referrer"/>:<Logo variant="teal"/>}</div>
     <p className="max-w-full break-words text-sm font-semibold leading-tight text-[var(--inst-primary)]">{institutionShortName(tenant.name)}</p>
    </header>
    {!mode?<div>
     <h1 className="text-[30px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[36px]">Como você vai acessar?</h1>
     <p className="mt-2 text-[15px] leading-6 text-slate-500">Escolha seu perfil para continuar no ambiente de {tenant.name}.</p>
     <div className="mt-7 grid gap-4">{profiles.map(({path,title,description,Icon})=><button type="button" key={path} onClick={()=>choose(path)} className="group flex min-w-0 w-full cursor-pointer items-center gap-3 rounded-2xl border border-[var(--inst-border)] bg-white p-4 text-left shadow-sm transition hover:bg-[var(--inst-light)] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--inst-primary)] sm:gap-4 sm:p-5"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--inst-light)] text-[var(--inst-primary)]">{createElement(Icon,{size:24})}</span><span className="min-w-0 flex-1"><span className="block text-base font-bold text-slate-900 sm:text-lg">{title}</span><span className="mt-1 block text-sm leading-5 text-slate-600">{description}</span></span><ArrowRight size={19} className="shrink-0 text-[var(--inst-primary)] transition group-hover:translate-x-0.5"/></button>)}</div>
     <p className="mt-7 text-sm text-slate-500">Novo aluno? <Link className="font-semibold text-[var(--inst-primary)] hover:underline" to="/signup">Criar conta e solicitar vínculo</Link></p>
    </div>:<div>
     <div className="mb-5"><h1 className="text-[30px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[36px]">Acesse sua conta.</h1><p className="mt-2 text-[15px] leading-6 text-slate-500">Entre com seu e-mail e senha.</p></div>
     <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--inst-border)] bg-[var(--inst-light)] p-3 sm:p-4">
      {SelectedIcon&&<SelectedIcon className="size-6 shrink-0 text-[var(--inst-primary)]"/>}<div className="min-w-0 flex-1"><p className="text-sm font-bold text-[var(--inst-dark)]">{selected?.title}</p><p className="mt-0.5 text-xs leading-4 text-slate-600">{student?"Ambiente do estudante":"Ambiente da equipe escolar"}</p></div>
      <button type="button" disabled={busy} onClick={()=>choose(student?"/instituicao/login":"/login")} className="shrink-0 cursor-pointer text-right text-xs font-bold text-[var(--inst-primary)] hover:underline disabled:opacity-50">{student?"Sou colaborador":"Sou aluno"}</button>
     </div>
     {access?<div className="mt-5"><AccountAccessNotice key={access.supportToken} access={access} onBack={()=>setAccess(null)}/></div>:<form onSubmit={submit} className="mt-5 space-y-4">
      <label className="block text-sm font-semibold text-slate-800" htmlFor="tenant-login-email">E-mail<input id="tenant-login-email" className={input} type="email" autoComplete="username" maxLength={254} required disabled={busy} value={email} onChange={e=>setEmail(e.target.value)} placeholder="Seu e-mail"/></label>
      <div><div className="flex min-h-5 flex-wrap items-center justify-between gap-2"><label htmlFor="tenant-login-password" className="text-sm font-semibold text-slate-800">Senha</label>{student?<Link to="/credenciais/recuperar" className="text-xs font-semibold text-[var(--inst-primary)] hover:underline sm:text-sm">Esqueci minha senha</Link>:<span className="text-xs text-slate-500 sm:text-sm">Use seu acesso da escola</span>}</div><div className="relative"><input id="tenant-login-password" className={input+" pr-12"} type={show?"text":"password"} autoComplete="current-password" disabled={busy} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Sua senha"/><button type="button" onClick={()=>setShow(v=>!v)} aria-label={show?"Ocultar senha":"Mostrar senha"} aria-pressed={show} className="absolute inset-y-0 right-1 grid w-10 cursor-pointer place-items-center rounded-lg text-slate-500 hover:text-[var(--inst-primary)]">{show?<EyeOff size={20}/>:<Eye size={20}/>}</button></div></div>
      <button type="submit" disabled={busy||checking} className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--inst-primary)] px-4 text-[15px] font-bold text-white transition hover:bg-[var(--inst-muted)] disabled:cursor-wait disabled:opacity-70">{busy?"Entrando…":checking?"Verificando sessão…":student?"Entrar como aluno":"Entrar como colaborador"}<ArrowRight size={16}/></button>
     </form>}
     {!access&&<a href={mainSiteUrl(googleSchoolPath(tenant.code,student?"login":"staff"))} className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Entrar com Google</a>}
     <div className="mt-4 flex min-h-[64px] items-center rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm leading-5 text-slate-600">{student?<p>Novo aluno? <Link to="/signup" className="font-semibold text-[var(--inst-primary)] hover:underline">Crie sua conta e solicite vínculo.</Link></p>:<p>Sem acesso? Procure o administrador da sua instituição para obter suas credenciais.</p>}</div>
     <button type="button" disabled={busy} onClick={()=>choose(null)} className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[var(--inst-primary)] disabled:opacity-50"><ArrowLeft size={14}/>Voltar à escolha de perfil</button>
    </div>}
    <a href={mainSiteUrl()} className="mt-6 flex items-center gap-2 text-xs text-slate-500 hover:underline lg:hidden"><Building2 size={14}/> Site principal da Vestibule</a>
   </div>
   <footer className="mx-auto w-full max-w-[500px] border-t border-slate-100 pt-3 text-center text-xs text-slate-400 sm:text-left">Vestibule • Ambiente institucional seguro</footer>
  </section>
 </main>;
}
