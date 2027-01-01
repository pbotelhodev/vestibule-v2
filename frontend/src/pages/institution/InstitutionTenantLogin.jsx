import {useEffect,useState,useRef} from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {ArrowLeft,ArrowRight,Building2,Eye,EyeOff,GraduationCap,ShieldCheck,Users} from "lucide-react";
import Logo from "../../components/ui/Logo";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import Alert from "../../components/ui/Alert";
import Loading from "../../components/ui/Loading";
import AccountAccessNotice from "../landing/AccountAccessNotice";
import {selectStudentAccount,getMe} from "../../services/authServices";
import {getSessionToken} from "../../services/authSession";
import {embeddedInstitutionGrant,validInstitutionGrant} from "../../services/institutionSessionExchange";
import {getInstitutionToken,institutionAccess,institutionError,redeemInstitutionGoogle,getInstitutionMe} from "./institutionAuth";
import {googleSchoolPath} from "../../services/googleFlow";
import {institutionShortName,mainSiteUrl} from "../../services/institutionHost";
import {useInstitutionTenant} from "./institutionTenantContext";

const input="mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[var(--inst-primary)] focus:ring-2 focus:ring-[var(--inst-border)]";
const pathFor=kind=>kind==="staff"?"/instituicao":"/aluno";

export default function InstitutionTenantLogin(){
 const tenant=useInstitutionTenant(),navigate=useNavigate(),location=useLocation();
 const [email,setEmail]=useState(location.state?.email??""),[password,setPassword]=useState(""),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[checking,setChecking]=useState(false),[alert,setAlert]=useState(location.state?.alert??null),[access,setAccess]=useState(null),[choices,setChoices]=useState(null),[continuation,setContinuation]=useState(null);
 const explicitGrant=useRef(null),bridgeChecked=useRef(false),interaction=useRef(false);
 const code=tenant?.code;
 useEffect(()=>{document.title=(tenant?.name||"Instituição")+" | Entrar";},[tenant?.name]);

 useEffect(()=>{
  if(!code)return;
  const abort=new AbortController(),active=()=>!abort.signal.aborted;
  async function verify(){
   const staffGrant=location.hash.startsWith("#equipe:")?location.hash.slice(8):null;
   const studentGrant=location.hash.startsWith("#conta:")?location.hash.slice(7):null;
   const handoff=validInstitutionGrant(staffGrant)?{grant:staffGrant,kind:"staff"}:validInstitutionGrant(studentGrant)?{grant:studentGrant,kind:"student"}:null;
   if(handoff){
    if(explicitGrant.current?.grant!==handoff.grant){
     window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
     explicitGrant.current={grant:handoff.grant,promise:handoff.kind==="staff"?redeemInstitutionGoogle(handoff.grant):selectStudentAccount(handoff.grant)};
    }
    setChecking(true);
    try{await explicitGrant.current.promise;if(active())navigate(pathFor(handoff.kind),{replace:true});}
    catch(error){if(active())setAlert({type:"error",title:"Não foi possível validar seu acesso",message:institutionError(error)});}
    finally{if(active())setChecking(false);}
    return;
   }
   const explicitLogout=new URLSearchParams(location.search).get("sessao")==="verificada";
   if(explicitLogout)return;
   // Only resume an existing verified session. Legacy login URLs still render
   // the same form; logout does not jump into the other role unexpectedly.
   const checkStudent=Boolean(getSessionToken());
   const checkStaff=Boolean(getInstitutionToken());
   if(checkStudent||checkStaff){
    setChecking(true);
    const [student,staff]=await Promise.all([checkStudent?getMe().then(()=>true).catch(()=>false):false,checkStaff?getInstitutionMe().then(()=>true).catch(()=>false):false]);
    if(!active())return;
    setChecking(false);
    if(student&&staff){setChoices({session:true,items:["student","staff"]});return;}
    if(student||staff){navigate(pathFor(staff?"staff":"student"),{replace:true});return;}
   }
   if(bridgeChecked.current)return;
   const grant=await embeddedInstitutionGrant(code,{signal:abort.signal});
   if(!active())return;
   bridgeChecked.current=true;
   // The main Vestibule identity may be resumed by a single click, while
   // allowing the same person to enter an independent staff account instead.
   if(grant&&!interaction.current)setContinuation(grant);
  }
  void verify();
  return()=>abort.abort();
 },[code,location.hash,location.search,location.pathname,navigate]);

 async function resume(){
  if(busy||checking||!continuation)return;interaction.current=true;setBusy(true);setAlert(null);
  try{await selectStudentAccount(continuation);navigate("/aluno",{replace:true});}
  catch{setContinuation(null);setAlert({type:"error",title:"Sessão expirada",message:"Entre com seu e-mail e senha para continuar."});}
  finally{setBusy(false);}
 }
 async function submit(e,choice){
  e?.preventDefault?.();if(busy||checking||!tenant)return;
  interaction.current=true;setContinuation(null);setBusy(true);setAlert(null);setAccess(null);
  try{
   const result=await institutionAccess({email,password,...(choice?{choice}:{})});
   if(Array.isArray(result.choices)){setChoices({session:false,items:result.choices});setShow(false);return;}
   setPassword("");setChoices(null);navigate(pathFor(result.kind),{replace:true});
  }catch(error){
   setPassword("");setChoices(null);
   const blocked=error.response?.data?.accountAccess;
   if(error.response?.status===403&&["PENDING","SUSPENDED"].includes(blocked?.status)&&typeof blocked.supportToken==="string")setAccess(blocked);
   else setAlert({type:"error",title:"Não foi possível entrar",message:error.response?.status===404?"O serviço de acesso está temporariamente indisponível. Atualize a página e tente novamente.":institutionError(error)});
  }finally{setBusy(false);}
 }
 function choose(kind){if(choices.session)navigate(pathFor(kind),{replace:true});else void submit(null,kind);}
 if(!tenant)return null;
 if(checking||busy)return <Loading label={checking?"Verificando sessão":"Entrando"}/>;
 return <main className="min-h-dvh bg-white text-slate-950 lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
  {alert&&<Alert data={alert} onClose={()=>setAlert(null)}/>}
  <aside className="relative isolate hidden min-w-0 overflow-hidden bg-[var(--inst-dark)] px-10 py-10 text-white lg:flex lg:flex-col xl:px-16 xl:py-14 2xl:px-20">
   <BrandMotionLines dark className="-z-10"/>
   <a href={mainSiteUrl()} className="flex w-fit items-center gap-2 rounded-lg py-2 text-sm font-medium text-white/85 hover:text-white"><ArrowLeft size={16}/> Site principal da Vestibule</a>
   <div className="relative my-auto max-w-xl py-16"><p className="text-sm font-semibold tracking-wide text-white/70">Ambiente de aprendizagem</p><h2 className="mt-5 text-[clamp(3rem,4.3vw,5.3rem)] font-semibold leading-[1.02] tracking-[-.055em]">O futuro se constrói aqui.</h2><div className="mt-8 h-px w-14 bg-white/60"/><p className="mt-7 max-w-md text-base leading-relaxed text-white/75 xl:text-lg">{tenant.name} e Vestibule, conectando estudantes e educadores.</p></div>
   <p className="flex items-center gap-2 text-xs font-medium text-white/70"><ShieldCheck size={15}/> Portal institucional • Powered by Vestibule</p>
  </aside>
  <section className="flex min-h-dvh min-w-0 flex-col px-5 py-5 sm:px-10 sm:py-6 lg:px-12 xl:px-20">
   <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-5 sm:py-6 2xl:py-10">
    <header className="mb-7 flex flex-col items-center justify-center gap-2 text-center sm:mb-9">
     <div className="flex h-20 w-[min(55vw,15rem)] items-center justify-center sm:h-24 [&_div]:h-full [&_div]:w-full [&_img]:h-full [&_img]:w-full [&_img]:object-contain">{tenant.logo?<img src={tenant.logo} alt={tenant.name} className="h-full w-full object-contain" referrerPolicy="no-referrer"/>:<Logo variant="teal"/>}</div>
     <p className="max-w-full break-words text-sm font-semibold leading-tight text-[var(--inst-primary)]">{institutionShortName(tenant.name)}</p>
    </header>
    {choices?<div>
     <h1 className="text-[30px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[36px]">Qual acesso deseja utilizar?</h1>
     <p className="mt-2 text-sm leading-6 text-slate-500">Você possui dois acessos nesta instituição.</p>
     <div className="mt-6 grid gap-3">
      {choices.items.includes("student")&&<button type="button" disabled={busy} onClick={()=>choose("student")} className="group flex min-w-0 w-full cursor-pointer items-center gap-3 rounded-2xl border border-[var(--inst-border)] bg-white p-4 text-left shadow-sm hover:bg-[var(--inst-light)]"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--inst-light)] text-[var(--inst-primary)]"><GraduationCap size={24}/></span><span className="min-w-0 flex-1"><span className="block font-bold text-slate-900">Aluno</span><span className="mt-1 block text-sm text-slate-500">Estudar e fazer simulados.</span></span><ArrowRight size={18} className="shrink-0 text-[var(--inst-primary)]"/></button>}
      {choices.items.includes("staff")&&<button type="button" disabled={busy} onClick={()=>choose("staff")} className="group flex min-w-0 w-full cursor-pointer items-center gap-3 rounded-2xl border border-[var(--inst-border)] bg-white p-4 text-left shadow-sm hover:bg-[var(--inst-light)]"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--inst-light)] text-[var(--inst-primary)]"><Users size={24}/></span><span className="min-w-0 flex-1"><span className="block font-bold text-slate-900">Colaborador da escola</span><span className="mt-1 block text-sm text-slate-500">Acessar o ambiente da equipe escolar.</span></span><ArrowRight size={18} className="shrink-0 text-[var(--inst-primary)]"/></button>}
     </div>
     <button type="button" disabled={busy} onClick={()=>{setChoices(null);setPassword("");}} className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[var(--inst-primary)]"><ArrowLeft size={14}/>Voltar ao login</button>
    </div>:<div>
     <div className="mb-6"><h1 className="text-[30px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[40px]">Acesse sua conta.</h1><p className="mt-2 text-[15px] leading-6 text-slate-500">Entre com seu e-mail e senha.</p></div>
     {access?<AccountAccessNotice key={access.supportToken} access={access} onBack={()=>setAccess(null)}/>:<>
      {continuation&&<button type="button" disabled={busy} onClick={resume} className="mb-5 flex min-h-12 w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--inst-border)] bg-[var(--inst-light)] px-4 py-2 text-sm font-semibold text-[var(--inst-dark)]">Continuar com minha sessão<ArrowRight size={16}/></button>}
      <form onSubmit={submit} className="space-y-4">
       <label className="block text-sm font-semibold text-slate-800" htmlFor="tenant-login-email">E-mail<input id="tenant-login-email" className={input} type="email" autoComplete="username" maxLength={254} required disabled={busy} value={email} onChange={e=>{interaction.current=true;setEmail(e.target.value);}} placeholder="Seu e-mail"/></label>
       <div><div className="flex min-h-5 flex-wrap items-center justify-between gap-2"><label htmlFor="tenant-login-password" className="text-sm font-semibold text-slate-800">Senha</label><Link to="/credenciais/recuperar" className="text-xs font-semibold text-[var(--inst-primary)] hover:underline sm:text-sm">Esqueci minha senha</Link></div><div className="relative"><input id="tenant-login-password" className={input+" pr-12"} type={show?"text":"password"} autoComplete="current-password" disabled={busy} required value={password} onChange={e=>{interaction.current=true;setPassword(e.target.value);}} placeholder="Sua senha"/><button type="button" onClick={()=>setShow(v=>!v)} aria-label={show?"Ocultar senha":"Mostrar senha"} aria-pressed={show} className="absolute inset-y-0 right-1 grid w-10 cursor-pointer place-items-center rounded-lg text-slate-500 hover:text-[var(--inst-primary)]">{show?<EyeOff size={20}/>:<Eye size={20}/>}</button></div></div>
       <button type="submit" disabled={busy} className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--inst-primary)] px-4 text-[15px] font-bold text-white transition hover:bg-[var(--inst-muted)] disabled:cursor-wait disabled:opacity-70">{busy?"Entrando…":"Entrar"}<ArrowRight size={16}/></button>
      </form>
      <a href={mainSiteUrl(googleSchoolPath(tenant.code,"auto"))} className="mt-4 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.38-.19-2.03H12v3.84h5.38a4.6 4.6 0 0 1-2 3.02v2.49h3.23c1.89-1.74 2.99-4.3 2.99-7.32Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.89 6.61-2.45l-3.23-2.49c-.89.6-2.04.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.06v2.56A9.99 9.99 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.39 13.89a6 6 0 0 1 0-3.78V7.55H3.06a10.01 10.01 0 0 0 0 8.9l3.33-2.56Z"/><path fill="#EA4335" d="M12 5.98c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a9.99 9.99 0 0 0-8.94 5.55l3.33 2.56C7.18 7.74 9.39 5.98 12 5.98Z"/></svg>Entrar com Google</a>
      <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm leading-5 text-slate-600"><p>Novo aluno? <Link to="/signup" className="font-semibold text-[var(--inst-primary)] hover:underline">Crie sua conta e solicite vínculo.</Link></p><p className="mt-2 text-xs text-slate-500">Colaboradores: o acesso é fornecido pela instituição.</p></div>
     </>}
    </div>}
    <a href={mainSiteUrl()} className="mt-6 flex items-center gap-2 text-xs text-slate-500 hover:underline lg:hidden"><Building2 size={14}/> Site principal da Vestibule</a>
   </div>
   <footer className="mx-auto w-full max-w-[460px] border-t border-slate-100 pt-3 text-center text-xs text-slate-400 sm:text-left">Vestibule • Ambiente institucional seguro</footer>
  </section>
 </main>;
}
