import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import Loading from "../../components/ui/Loading";
import Alert from "../../components/ui/Alert";
import Logo from "../../components/ui/Logo";
import { loginStudent,selectStudentAccount } from "../../services/authServices";
import InstitutionLoginMode from "../institution/InstitutionLoginMode";
import {useInstitutionTenant} from "../institution/institutionTenantContext";
import {institutionPageUrl} from "../../services/institutionHost";
import AccountAccessNotice from "./AccountAccessNotice";
import { postAuthDestination, checkoutReturnFrom, checkoutAuthPath } from "../../services/checkout";

const inputClass = "mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";

export default function LoginPage() {
  const navigate = useNavigate();
  const tenant=useInstitutionTenant();
  const location = useLocation();
  const checkoutReturn = checkoutReturnFrom(location);
  const [showPassword, setShowPassword] = useState(false);
  const [alertData, setAlertData] = useState(location.state?.alert ?? null);
  const [loading, setLoading] = useState(false);
  const [accountAccess,setAccountAccess]=useState(null);
  const [email, setEmail] = useState(location.state?.email ?? "");
  const [password, setPassword] = useState("");
  const [chooser,setChooser]=useState(null);
  usePageTitle("Entrar");
  useEffect(() => { document.title = "Entrar | Vestibule"; }, []);

  const handleLogin = async event => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setAlertData(null);
    setAccountAccess(null);
    try {
      const result=await loginStudent({ email, password });
      if(result.choices){setPassword("");setChooser(result);return;}
      navigate(postAuthDestination(checkoutReturn || location.state?.from), { replace: true });
    } catch (error) {
      const schoolCode=error.response?.data?.schoolCode;
      if(!tenant&&schoolCode){const url=institutionPageUrl(schoolCode,"/login");if(url){window.location.replace(url);return;}}
      const access=error.response?.data?.accountAccess;
      if(error.response?.status===403&&["PENDING","SUSPENDED"].includes(access?.status)&&typeof access.supportToken==="string"){
        setPassword("");setAccountAccess(access);
      }else setAlertData({type:"error",title:"Não foi possível entrar",message:error.response?.data?.message ?? "Verifique sua conexão e tente novamente."});
    } finally {
      setLoading(false);
    }
  };

  const chooseAccount=async choice=>{if(loading)return;setLoading(true);try{if(choice.type==="institution"){const url=institutionPageUrl(choice.schoolCode,"/login");if(!url)throw new Error("Portal indisponível");window.location.replace(url+"#conta:"+choice.grant);return;}await selectStudentAccount(choice.grant);navigate(postAuthDestination(checkoutReturn || location.state?.from),{replace:true});}catch(error){setAlertData({type:"error",title:"Não foi possível abrir a conta",message:error.response?.data?.message||"Entre novamente para escolher a conta."});setChooser(null);}finally{setLoading(false);}};
  return (
    <main className="min-h-dvh bg-white text-slate-950 lg:grid lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]">
      {loading && <Loading/>}
      {alertData && <Alert data={alertData} onClose={()=>setAlertData(null)}/>}
      <aside className="relative isolate hidden min-w-0 overflow-hidden bg-[var(--inst-dark,#073D3B)] px-10 py-10 text-white lg:flex lg:flex-col xl:px-16 xl:py-14 2xl:px-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -right-[32%] top-[-14%] h-[64%] w-[94%] rotate-[-28deg] rounded-[45%] border border-white/10 bg-[#115853]/60"/>
          <svg className="absolute bottom-[-2%] left-[-4%] h-[54%] w-[110%]" viewBox="0 0 620 460" fill="none" preserveAspectRatio="xMidYMid slice">
            <path d="M-90 470C78 365 105 121 307 113s190 131 376 48" stroke="#78D8C8" strokeWidth="1" opacity=".28"/>
            <path d="M-90 490C90 398 132 154 315 146s204 119 368 45" stroke="#78D8C8" strokeWidth="1" opacity=".38"/>
            <path d="M-90 510C101 433 146 187 324 179s204 101 359 42" stroke="#78D8C8" strokeWidth="1" opacity=".54"/>
            <path d="M-90 530C123 467 167 220 333 211s207 93 350 38" stroke="#A3F4E8" strokeWidth="1.6" opacity=".65"/>
            <path d="M-90 550C132 499 188 251 341 243s210 79 342 36" stroke="#A3F4E8" strokeWidth="1" opacity=".35"/>
            <circle cx="333" cy="211" r="5" fill="#B4F3E7"/>
            <circle cx="333" cy="211" r="12" stroke="#B4F3E7" opacity=".38"/>
          </svg>
        </div>
        <div className="flex items-center gap-5">
          <button type="button" onClick={()=>checkoutReturn?navigate(checkoutReturn):window.history.state?.idx>0?navigate(-1):navigate("/")} className="inline-flex items-center gap-2 rounded-lg py-2 text-sm font-medium text-teal-50/85 transition hover:text-white focus-visible:outline-2 focus-visible:outline-teal-200"><ArrowLeft className="size-4"/> Voltar ao site</button>
        </div>
        <div className="relative my-auto max-w-xl py-16 xl:pb-28">
          <h2 className="text-[clamp(3rem,4.35vw,5.5rem)] font-semibold leading-[.98] tracking-[-.06em]">O seu esforço<br/>tem <span className="text-[#9DEBDD]">direção.</span></h2>
          <div className="mt-8 h-px w-14 bg-teal-200/70"/>
          <p className="mt-7 max-w-sm text-base leading-relaxed text-teal-50/75 xl:text-lg">Cada simulado aproxima você do próximo objetivo. Acompanhe o que aprendeu e descubra onde evoluir.</p>
        </div>
        <p className="relative text-xs font-medium text-teal-50/65">Planeje. Pratique. Evolua.</p>
      </aside>
      <section className="flex min-h-dvh min-w-0 flex-col px-5 py-6 sm:px-10 sm:py-8 lg:px-12 xl:px-20">
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-6 sm:py-8">
          <header className="mx-auto grid w-full grid-cols-[1fr_minmax(0,auto)_1fr] max-w-[420px] items-center gap-2 mb-7 sm:mb-9">
          <div className="col-start-2 flex h-16 w-[min(42vw,13rem)] min-w-0 items-center justify-center sm:h-20 [&_div]:h-full [&_div]:w-full [&_img]:h-full [&_img]:w-full [&_img]:object-contain">{tenant?.logo?<img src={tenant.logo} alt={tenant.name} className="max-h-12 max-w-40 object-contain" referrerPolicy="no-referrer"/>:<Logo variant="teal"/>}</div>
          <button type="button" onClick={()=>checkoutReturn?navigate(checkoutReturn):window.history.state?.idx>0?navigate(-1):navigate("/")} className="col-start-3 inline-flex shrink-0 items-center justify-self-end gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-slate-500 hover:bg-teal-50 hover:text-teal-800 lg:hidden"><ArrowLeft className="size-4"/> Voltar</button>
        </header>
          {chooser?<section><h1 className="text-[36px] font-extrabold tracking-tight text-[#102b3b]">Qual conta quer acessar?</h1><p className="mt-3 text-slate-500">Seus estudos e resultados ficam separados em cada ambiente.</p><div className="mt-7 space-y-3">{chooser.choices.map(choice=><button type="button" key={choice.grant} onClick={()=>chooseAccount(choice)} disabled={loading} className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 text-left transition hover:border-teal-600 hover:bg-teal-50"><span><span className="block text-base font-bold text-slate-900">{choice.name}</span><span className="mt-1 block text-xs text-slate-500">{choice.type==="institution"?"Conta institucional":"Conta individual"}</span></span><ArrowRight className="size-5 text-teal-700"/></button>)}</div>{chooser.canCreateIndividual&&<Link to={checkoutAuthPath("signup",checkoutReturn)} state={{infosLogin:{email},from:checkoutReturn}} className="mt-6 block text-sm font-bold text-teal-800 hover:underline">Criar minha conta individual Vestibule</Link>}<button type="button" onClick={()=>setChooser(null)} className="mt-6 text-sm font-semibold text-slate-500 hover:underline">Voltar ao login</button></section>:accountAccess?<AccountAccessNotice key={accountAccess.supportToken} access={accountAccess} onBack={()=>setAccountAccess(null)}/>:<>
          <div>
            {tenant&&<p className="mb-2 text-sm font-semibold text-[var(--inst-primary,#087E76)]">{tenant.name}</p>}<h1 className="text-[36px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[42px]">{tenant?"Entre como aluno":"Bem-vindo de volta."}</h1>
            <p className="mt-3 text-[15px] leading-6 text-slate-500">{tenant?"Use o e-mail e a senha que você cadastrou para estudar.":"Entre na sua conta para continuar seus estudos."}</p>
          </div>
          {tenant&&<InstitutionLoginMode/>}
          <form onSubmit={handleLogin} className={tenant?"mt-6 space-y-5":"mt-8 space-y-5"}>
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-slate-800">E-mail</label>
              <input id="login-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Seu e-mail" className={inputClass}/>
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="login-password" className="block text-sm font-semibold text-slate-800">Senha</label>
                <Link to="/credenciais/recuperar" className="text-xs font-semibold text-teal-800 hover:underline sm:text-sm">Esqueci minha senha</Link>
              </div>
              <div className="relative">
                <input id="login-password" type={showPassword?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Sua senha" className={inputClass+" pr-12"}/>
                <button type="button" onClick={()=>setShowPassword(previous=>!previous)} aria-label={showPassword?"Ocultar senha":"Mostrar senha"} aria-pressed={showPassword} className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-lg text-slate-500 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700">{showPassword?<EyeOff className="size-5"/>:<Eye className="size-5"/>}</button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--inst-primary,#087E76)] px-4 text-[15px] font-bold text-white transition hover:bg-[var(--inst-muted,#076961)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70">{loading?"Entrando...":"Entrar"}<ArrowRight className="size-4"/></button>
          </form>
          <div className="my-6 flex items-center gap-3 text-xs font-medium text-slate-400"><span className="h-px flex-1 bg-slate-200"/>ou<span className="h-px flex-1 bg-slate-200"/></div>
          <button type="button" disabled title="Login com Google indisponível" className="flex min-h-12 w-full cursor-not-allowed items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-500">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.38-.19-2.03H12v3.84h5.38a4.6 4.6 0 0 1-2 3.02v2.49h3.23c1.89-1.74 2.99-4.3 2.99-7.32Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.89 6.61-2.45l-3.23-2.49c-.89.6-2.04.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.06v2.56A9.99 9.99 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.39 13.89a6 6 0 0 1 0-3.78V7.55H3.06a10.01 10.01 0 0 0 0 8.9l3.33-2.56Z"/><path fill="#EA4335" d="M12 5.98c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a9.99 9.99 0 0 0-8.94 5.55l3.33 2.56C7.18 7.74 9.39 5.98 12 5.98Z"/></svg>
            Entrar com Google
          </button>
          <p className="mt-7 text-center text-sm text-slate-500">Ainda não tem conta?{" "}<Link to={checkoutAuthPath("signup", checkoutReturn)} state={{infosLogin:{email},from:checkoutReturn}} className="font-bold text-teal-800 hover:underline">Criar conta</Link></p>
          </>}
        </div>
        {!tenant&&<div className="mx-auto mb-3 w-full max-w-xl text-center text-xs text-slate-500 sm:text-left"><div className="flex flex-wrap items-center gap-x-4 gap-y-2">{!tenant&&<><Link to="/staff/login" className="font-semibold text-teal-800 hover:underline">Acesso de colaboradores</Link><span className="text-slate-300" aria-hidden="true">·</span></>}<Link to="/instituicao/login" className="font-semibold text-teal-800 hover:underline">Acesso institucional</Link></div></div>}
        <footer className="mx-auto w-full max-w-xl border-t border-slate-100 pt-4 text-center text-xs text-slate-400 sm:text-left">Vestibule • Sua jornada de estudos.</footer>
      </section>
    </main>
  );
}
