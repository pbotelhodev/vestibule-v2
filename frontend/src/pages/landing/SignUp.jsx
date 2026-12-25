import {useInstitutionTenant} from "../institution/institutionTenantContext";
/* eslint-disable react-hooks/exhaustive-deps */
/* Imports Tools */
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";

/* import componets */
import {SignupPhoneField} from "../../components/ui/PhoneVerificationCard";
import Logo from "../../components/ui/Logo";
import Loading from "../../components/ui/Loading";
import Alert from "../../components/ui/Alert";

/* import services */
import { registerStudent } from "../../services/authServices";
import { checkoutAuthPath, checkoutReturnFrom } from "../../services/checkout";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import { LEGAL_VERSION } from "../../services/legalVersion";
import { mainSiteUrl } from "../../services/institutionHost";

const inputClass = "mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";

const RegisterPage = () => {
  /* navigate */
  const navigate = useNavigate();
  const tenant=useInstitutionTenant();
  const location = useLocation();
  const checkoutReturn = checkoutReturnFrom(location);
  const initialData = location.state?.infosLogin || {};
  const alertState = location.state?.alert || {};
  const stateFrom = location.state?.from || {};


  /* States */
  const [alertData, setAlertData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [phoneProof,setPhoneProof]=useState(null);
  const [acceptedTerms,setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const institutional=!!tenant;
  const institutionCode=tenant?.code||"";
  const [dataUser, setDataUser] = useState({
    name: "",
    nickname: "",
    email: initialData.email || "",
    password: "",
    confirmePass: "",
  });

  /* Functions */
  const handleRegister = async (event) => {
    event.preventDefault();
    if (loading) return;
    if (!acceptedTerms) { setAlertData({type:"warning",title:"Confira os termos",message:"Leia e aceite os Termos de uso e confirme a leitura da Política de privacidade para continuar."}); return; }
    if (dataUser.password !== dataUser.confirmePass) {
      setAlertData({ type: "warning", title: "Confira a senha", message: "As senhas não coincidem." });
      return;
    }
    setLoading(true);
    setAlertData(null);
    try {
      const response = await registerStudent({...dataUser,phoneProof,acceptedTerms,termsVersion:LEGAL_VERSION,...(institutional?{institutionCode:institutionCode.trim()}:{})});
      const firstName = response.student?.nickname || response.student?.name?.split(" ")[0] || "estudante";
      navigate(checkoutAuthPath("login", checkoutReturn), { replace: true, state: { email: dataUser.email, from: checkoutReturn, alert: { type: "success", title: `Seja bem-vindo, ${firstName}!`, message: institutional?"Cadastro realizado! A solicitação de vínculo foi enviada à instituição. Entre com sua conta. Depois de entrar, confirme seu e-mail pelo perfil.":"Cadastro realizado. Entre com sua conta. Depois de entrar, confirme seu e-mail pelo perfil." } } });
    } catch (error) {
      setAlertData({ type: "error", title: "Não foi possível criar a conta", message: error.response?.data?.message ?? "Verifique a conexão e tente novamente." });
    } finally { setLoading(false); }
  };

  /* Hooks */
  usePageTitle("Criar conta");

  /* Effects */
  useEffect(() => {
    if (stateFrom === "login-account-not-found") {
      setAlertData({
        title: alertState.title,
        type: alertState.type,
        message: alertState.message,
      });
    }
  }, [alertState]);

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
          <h2 className="text-[clamp(3rem,4.35vw,5.5rem)] font-semibold leading-[.98] tracking-[-.06em]">O futuro começa<br/>com <span className="text-[#9DEBDD]">um passo.</span></h2>
          <div className="mt-8 h-px w-14 bg-teal-200/70"/>
          <p className="mt-7 max-w-sm text-base leading-relaxed text-teal-50/75 xl:text-lg">Organize seus estudos e avance com segurança. Descubra seus pontos fortes, pratique e acompanhe cada conquista.</p>
        </div>
        <p className="relative text-xs font-medium text-teal-50/65">Comece hoje. Evolua a cada etapa.</p>
      </aside>
      <section className="flex min-h-dvh min-w-0 flex-col px-5 py-6 sm:px-10 sm:py-8 lg:px-12 xl:px-20">
        <header className="mx-auto flex w-full max-w-[520px] items-center justify-between gap-3">
          <div className="[&_img]:max-h-12 [&_img]:max-w-38 [&_img]:object-contain">{tenant?.logo?<img src={tenant.logo} alt={tenant.name} className="max-h-12 max-w-40 object-contain" referrerPolicy="no-referrer"/>:<Logo variant="teal"/>}</div>
          <button type="button" onClick={()=>checkoutReturn?navigate(checkoutReturn):window.history.state?.idx>0?navigate(-1):navigate("/")} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-slate-500 hover:bg-teal-50 hover:text-teal-800 lg:hidden"><ArrowLeft className="size-4"/> Voltar</button>
        </header>
        <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col justify-center py-8 sm:py-10">
          <div>
            <h1 className="text-[36px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[42px]">Crie sua conta.</h1>
            <p className="mt-3 text-[15px] leading-6 text-slate-500">{tenant?"Crie sua conta e solicite vínculo com "+tenant.name+".":"Dê o primeiro passo na sua preparação. Comece seus estudos no Vestibule."}</p>
          </div>
          <p className="mt-2 text-xs text-slate-500">Já possui uma conta Vestibule com este e-mail? Use a mesma senha para cadastrar outro ambiente.</p>
          <form onSubmit={handleRegister} className="mt-6 grid gap-x-4 gap-y-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="signup-name" className="block text-sm font-semibold text-slate-800">Nome completo</label>
              <input id="signup-name" type="text" required autoComplete="name" minLength={2} maxLength={120} value={dataUser.name} onChange={e=>setDataUser(prev=>({...prev,name:e.target.value}))} placeholder="Seu nome completo" className={inputClass}/>
            </div>
            <div className="min-w-0">
              <label htmlFor="signup-nickname" className="block text-sm font-semibold text-slate-800">Apelido <span className="font-normal text-slate-500">(opcional)</span></label>
              <input id="signup-nickname" type="text" autoComplete="nickname" maxLength={60} value={dataUser.nickname} onChange={e=>setDataUser(prev=>({...prev,nickname:e.target.value}))} placeholder="Como quer ser chamado" className={inputClass}/>
            </div>
            <div className="min-w-0 sm:col-span-2">
              <label htmlFor="signup-email" className="block text-sm font-semibold text-slate-800">E-mail</label>
              <input id="signup-email" type="email" required autoComplete="email" value={dataUser.email} onChange={e=>{setPhoneProof(null);setDataUser(prev=>({...prev,email:e.target.value}));}} placeholder="Seu e-mail" className={inputClass}/>
            </div>
            <div className="min-w-0">
              <label htmlFor="signup-password" className="block text-sm font-semibold text-slate-800">Senha</label>
              <div className="relative">
                <input id="signup-password" type={showPassword?"text":"password"} required autoComplete="new-password" minLength={8} maxLength={72} value={dataUser.password} onChange={e=>setDataUser(prev=>({...prev,password:e.target.value}))} placeholder="Mín. 8 caracteres" className={inputClass+" pr-12"}/>
                <button type="button" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?"Ocultar senha":"Mostrar senha"} aria-pressed={showPassword} className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-lg text-slate-500 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700">{showPassword?<EyeOff className="size-5"/>:<Eye className="size-5"/>}</button>
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor="signup-confirm" className="block text-sm font-semibold text-slate-800">Confirmar senha</label>
              <div className="relative">
                <input id="signup-confirm" type={showConfirmation?"text":"password"} required autoComplete="new-password" minLength={8} maxLength={72} value={dataUser.confirmePass} onChange={e=>setDataUser(prev=>({...prev,confirmePass:e.target.value}))} placeholder="Repita sua senha" className={inputClass+" pr-12"}/>
                <button type="button" onClick={()=>setShowConfirmation(value=>!value)} aria-label={showConfirmation?"Ocultar confirmação":"Mostrar confirmação"} aria-pressed={showConfirmation} className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-lg text-slate-500 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700">{showConfirmation?<EyeOff className="size-5"/>:<Eye className="size-5"/>}</button>
              </div>
            </div>
            {tenant?<p className="sm:col-span-2 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-600">Você está criando sua conta para <strong>{tenant.name}</strong>. A escola precisa aprovar seu vínculo.</p>:<p className="sm:col-span-2 text-sm text-slate-600">Vai estudar por uma escola ou cursinho? <Link to="/encontrar-escola" className="font-semibold text-teal-700 hover:underline">Cadastre-se no portal da sua instituição.</Link></p>}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 sm:col-span-2">
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-600" htmlFor="signup-legal"><input id="signup-legal" type="checkbox" required checked={acceptedTerms} onChange={e=>setAcceptedTerms(e.target.checked)} className="mt-1 size-4 shrink-0 accent-teal-700"/><span>Li e aceito os <a href={tenant?mainSiteUrl("/termos-e-privacidade#termos"):"/termos-e-privacidade#termos"} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-800 underline underline-offset-2">Termos de uso</a> e confirmo a leitura da <a href={tenant?mainSiteUrl("/termos-e-privacidade#privacidade"):"/termos-e-privacidade#privacidade"} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-800 underline underline-offset-2">Política de privacidade</a>.</span></label>
            </div>
            <SignupPhoneField email={dataUser.email} institutionCode={institutionCode} onProof={setPhoneProof} disabled={loading}/>
            <button type="submit" disabled={loading||!acceptedTerms} className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--inst-primary,#087E76)] px-4 text-[15px] font-bold text-white transition hover:bg-[var(--inst-muted,#076961)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70 sm:col-span-2">{loading?"Criando conta...":"Criar conta"}<ArrowRight className="size-4"/></button>
          </form>
          <div className="my-5 flex items-center gap-3 text-xs font-medium text-slate-400"><span className="h-px flex-1 bg-slate-200"/>ou<span className="h-px flex-1 bg-slate-200"/></div>
          <button type="button" disabled title="Cadastro com Google indisponível" className="flex min-h-12 w-full cursor-not-allowed items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-500">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.38-.19-2.03H12v3.84h5.38a4.6 4.6 0 0 1-2 3.02v2.49h3.23c1.89-1.74 2.99-4.3 2.99-7.32Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.89 6.61-2.45l-3.23-2.49c-.89.6-2.04.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.06v2.56A9.99 9.99 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.39 13.89a6 6 0 0 1 0-3.78V7.55H3.06a10.01 10.01 0 0 0 0 8.9l3.33-2.56Z"/><path fill="#EA4335" d="M12 5.98c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a9.99 9.99 0 0 0-8.94 5.55l3.33 2.56C7.18 7.74 9.39 5.98 12 5.98Z"/></svg>
            Cadastrar com Google
          </button>
          <p className="mt-6 text-center text-sm text-slate-500">Já tem uma conta?{" "}<Link to={checkoutAuthPath("login", checkoutReturn)} state={{ from: checkoutReturn }} className="font-bold text-teal-800 hover:underline">Entrar</Link></p>
        </div>
        <footer className="mx-auto w-full max-w-[520px] border-t border-slate-100 pt-4 text-center text-xs text-slate-400 sm:text-left">Vestibule · Sua jornada de estudos.</footer>
      </section>
    </main>
  );
};

export default RegisterPage;
