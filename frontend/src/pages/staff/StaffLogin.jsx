import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useState, useEffect } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Logo from "../../components/ui/Logo";
import Loading from "../../components/ui/Loading";
import { staffLogin, getStaffSessionToken } from "../../services/staffAuth";

const input = "mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-medium text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";

export default function StaffLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { document.title = "Gestão | Vestibule"; }, []);
  if (getStaffSessionToken()) return <Navigate to="/staff" replace/>;

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setLoading(true); setError("");
    try {
      await staffLogin({username: username.trim().toLowerCase(), password});
      setPassword("");
      navigate("/staff", {replace:true});
    } catch (failure) {
      setError(failure?.response?.data?.message || "Não foi possível entrar. Verifique a conexão e tente novamente.");
    } finally { setLoading(false); }
  }

  if(loading)return <Loading label="Entrando na gestão"/>;
  return (
    <main className="min-h-dvh bg-white text-slate-950 lg:grid lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]">
      <aside className="relative isolate hidden min-w-0 overflow-hidden bg-[#073D3B] px-10 py-10 text-white lg:flex lg:flex-col xl:px-16 xl:py-14 2xl:px-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -right-[32%] top-[-14%] h-[64%] w-[94%] rotate-[-28deg] rounded-[45%] border border-white/10 bg-[#115853]/60"/>
          <svg className="absolute bottom-[-2%] left-[-4%] h-[54%] w-[110%]" viewBox="0 0 620 460" fill="none" preserveAspectRatio="xMidYMid slice">
            {[0,1,2,3,4].map(i=><path key={i} d={`M-90 ${470+i*20}C${78+i*15} ${365+i*33} ${105+i*21} ${121+i*30} ${307+i*8} ${113+i*33}s190 131 376 48`} stroke="#9DEBDD" strokeWidth={i===3?1.6:1} opacity={.25+i*.08}/>)}
          </svg>
        </div>
        <Link to="/" className="flex w-fit items-center gap-2 text-sm font-medium text-teal-50/80 hover:text-white"><ArrowLeft size={16}/> Página inicial</Link>
        <div className="my-auto pb-16">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal-300/25 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-teal-100"><ShieldCheck size={15}/> Gestão Vestibule</p>
          <h2 className="max-w-xl text-4xl font-extrabold tracking-[-.04em] lg:text-5xl xl:text-6xl">Uma visão completa, do conteúdo ao crescimento.</h2>
          <p className="mt-6 max-w-md text-base leading-7 text-teal-50/75">Organize os seus simulados, acompanhe resultados e gerencie sua equipe com segurança.</p>
        </div>
        <p className="text-xs font-medium text-teal-50/65">Vestibule • Gestão de colaboradores</p>
      </aside>
      <section className="flex min-h-dvh min-w-0 flex-col px-5 py-6 sm:px-10 sm:py-8 lg:px-12 xl:px-20">
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-6 sm:py-8">
          <header className="mx-auto grid w-full grid-cols-[1fr_minmax(0,auto)_1fr] max-w-[420px] items-center gap-2 mb-7 sm:mb-9">
          <div className="col-start-2 flex h-16 w-[min(42vw,13rem)] min-w-0 items-center justify-center sm:h-20 [&_div]:h-full [&_div]:w-full [&_img]:h-full [&_img]:w-full [&_img]:object-contain"><Logo variant="teal"/></div>
          <Link to="/" className="col-start-3 inline-flex items-center justify-self-end gap-1.5 text-sm font-semibold text-slate-500 hover:text-teal-800 lg:hidden"><ArrowLeft size={16}/> Voltar</Link>
        </header>
          <h1 className="text-[36px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[42px]">Acesse a gestão.</h1>
          <p className="mt-3 text-[15px] leading-6 text-slate-500">Entre com seu usuário de colaborador. Seu acesso de estudante é independente.</p>
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</p>}
            <div>
              <label htmlFor="staff-username" className="block text-sm font-semibold text-slate-800">Usuário</label>
              <input id="staff-username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={64} value={username} onChange={e=>setUsername(e.target.value)} placeholder="Seu usuário de acesso" className={input}/>
            </div>
            <div>
              <label htmlFor="staff-password" className="block text-sm font-semibold text-slate-800">Senha</label>
              <div className="relative">
                <input id="staff-password" className={input+" pr-12"} type={show?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Sua senha"/>
                <button type="button" onClick={()=>setShow(!show)} aria-label={show?"Ocultar senha":"Mostrar senha"} aria-pressed={show} className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-lg text-slate-500 hover:text-teal-800">{show?<EyeOff size={20}/>:<Eye size={20}/>}</button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 text-[15px] font-bold text-white transition hover:bg-[#076961] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70">{loading?"Entrando…":"Entrar na gestão"} <ArrowRight size={16}/></button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-500">Quer divulgar o Vestibule? <Link to="/divulgadores" className="font-bold text-teal-800 hover:underline">Participe do programa</Link></p>
          <p className="mt-3 text-center text-sm text-slate-500">É estudante? <Link to="/login" className="font-bold text-teal-800 hover:underline">Entrar na área do aluno</Link></p>
        </div>
        <footer className="mx-auto w-full max-w-xl border-t border-slate-100 pt-4 text-center text-xs text-slate-400 sm:text-left">Vestibule • Acesso exclusivo de colaboradores.</footer>
      </section>
    </main>
  );
}
