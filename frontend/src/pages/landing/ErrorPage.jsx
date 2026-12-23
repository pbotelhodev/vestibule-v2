import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, BookOpen, Compass, Home, LayoutDashboard, MapPin, MoveUpRight, Route, Sparkles } from "lucide-react";

import { usePageTitle } from "../../components/hooks/usePageTitle";
import { getMe } from "../../services/authServices";
import { getSessionToken } from "../../services/authSession";
import logo from "../../assets/vestibule-logo.png";

const accents = {
  free: {
    color: "text-violet-700", soft: "bg-violet-50", border: "border-violet-100",
    primary: "bg-violet-600 hover:bg-violet-700 focus-visible:ring-violet-300 shadow-violet-600/20",
    gradient: "from-violet-600 via-violet-500 to-blue-500", illustration: "from-violet-50 via-white to-blue-50",
    pin: "bg-violet-600", dot: "bg-violet-400",
  },
  pro: {
    color: "text-blue-700", soft: "bg-blue-50", border: "border-blue-100",
    primary: "bg-blue-600 hover:bg-blue-700 focus-visible:ring-blue-300 shadow-blue-600/20",
    gradient: "from-blue-700 via-blue-500 to-sky-500", illustration: "from-blue-50 via-white to-sky-50",
    pin: "bg-blue-600", dot: "bg-blue-400",
  },
  premium: {
    color: "text-teal-700", soft: "bg-teal-50", border: "border-teal-100",
    primary: "bg-teal-700 hover:bg-teal-800 focus-visible:ring-teal-300 shadow-teal-700/20",
    gradient: "from-teal-700 via-cyan-600 to-emerald-500", illustration: "from-teal-50 via-white to-emerald-50",
    pin: "bg-teal-600", dot: "bg-teal-400",
  },
};

const ErrorPage = ({ inPanel = false }) => {
  const outlet = useOutletContext();
  const [account, setAccount] = useState(null);
  const student = inPanel ? outlet?.student : account;
  const hasSession = Boolean(student?.id && getSessionToken());
  const theme = accents[student?.planActive?.toLowerCase()] ?? accents.free;
  const Content = inPanel ? "div" : "main";
  usePageTitle("Página não encontrada");

  useEffect(() => {
    if (inPanel || !getSessionToken()) return;
    let active = true;
    const onExpired = () => { if (active) setAccount(null); };
    window.addEventListener("vestibule:session-expired", onExpired);
    getMe().then(value => { if (active) setAccount(value); }).catch(onExpired);
    return () => {
      active = false;
      window.removeEventListener("vestibule:session-expired", onExpired);
    };
  }, [inPanel]);

  return (
    <div className={inPanel ? "min-h-[calc(100dvh-7rem)] py-6 sm:py-10" : "flex min-h-dvh flex-col bg-slate-50/50 text-blue-950"}>
      {!inPanel && (
        <header className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
            <Link to="/" aria-label="Vestibule, página inicial" className="rounded-md focus-visible:outline-2 focus-visible:outline-violet-500">
              <img src={logo} className="h-12 w-auto sm:h-14" alt="Vestibule" />
            </Link>
            <Link to="/" className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-blue-950 focus-visible:outline-2 focus-visible:outline-violet-500">
              <Home className="size-4" aria-hidden="true" /> <span>Início</span>
            </Link>
          </div>
        </header>
      )}
      <Content className={inPanel ? "mx-auto grid min-h-[65dvh] max-w-6xl place-items-center px-1" : "mx-auto flex w-full max-w-7xl flex-1 items-center px-4 py-8 sm:px-8 sm:py-14 lg:px-12"}>
        <section aria-labelledby="error-heading" className="grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 lg:grid-cols-[1fr_0.92fr]">
          {/* Compact illustration on mobile; immersive map on larger screens. */}
          <div className={"relative grid min-h-57 place-items-center overflow-hidden bg-linear-to-br sm:min-h-66 lg:order-2 lg:min-h-120 " + theme.illustration}>
            <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,#94a3b8_1px,transparent_0)] bg-size-[22px_22px] opacity-15" />
            <div aria-hidden="true" className={"absolute -right-24 -top-24 size-65 rounded-full opacity-15 blur-3xl " + theme.dot} />
            <div aria-hidden="true" className="relative grid aspect-square w-full max-w-64 place-items-center lg:max-w-90">
              <div className={"absolute inset-5 rounded-full border border-dashed " + theme.border} />
              <div className={"absolute inset-12 rounded-full border " + theme.border} />
              <div className="absolute left-1/2 top-0 h-full w-px bg-slate-200/80" />
              <div className="absolute top-1/2 h-px w-full bg-slate-200/80" />
              <div className="absolute -rotate-25 inset-x-8 top-1/2 h-0 border-t-2 border-dashed border-slate-300" />
              <div className="relative grid size-32 place-items-center rounded-full border border-slate-200 bg-white shadow-xl shadow-slate-900/10 sm:size-36 lg:size-47">
                <div className={"absolute inset-3 rounded-full border " + theme.border} />
                <Compass aria-hidden="true" className={"size-18 stroke-[1.1] lg:size-25 " + theme.color} />
                <span className={"absolute -right-3 -top-2 grid size-10 place-items-center rounded-[14px] text-white shadow-lg sm:size-12 " + theme.pin}>
                  <MapPin className="size-5 sm:size-6" strokeWidth={1.8} />
                </span>
              </div>
              <div className="absolute left-0 top-10 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] font-semibold text-slate-600 shadow-md lg:text-xs">
                <Route className={"size-3.5 " + theme.color} /> Rota perdida
              </div>
              <div className="absolute bottom-6 right-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-md lg:bottom-10">
                <span className={"grid size-6 place-items-center rounded-md " + theme.soft + " " + theme.color}><Sparkles className="size-3.5" /></span>
                <span className="text-[10px] font-semibold text-slate-700 lg:text-xs">Novo caminho</span>
              </div>
              <div className={"absolute bottom-14 left-8 size-2.5 rounded-full " + theme.dot} />
              <div className="absolute right-9 top-18 size-2 rounded-full bg-blue-300" />
            </div>
            <span className="absolute bottom-4 left-5 hidden rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-slate-500 sm:inline">Vestibule · Navegação</span>
          </div>

          <div className="flex min-w-0 flex-col justify-center p-6 sm:p-10 lg:p-12 2xl:p-14">
            <span className={"inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] " + theme.border + " " + theme.soft + " " + theme.color}>
              <span className={"size-2 rounded-full " + theme.dot} /> Erro 404
            </span>
            <p aria-hidden="true" className={"mt-4 bg-linear-to-br bg-clip-text text-7xl leading-none font-extrabold tracking-[-0.09em] text-transparent sm:text-8xl lg:text-[8rem] " + theme.gradient}>404<span className="ml-1 text-slate-200">.</span></p>
            <h1 id="error-heading" className="mt-4 max-w-md text-2xl font-bold leading-tight tracking-tight text-blue-950 sm:text-[2rem] lg:text-[2.35rem]">
              Todo caminho tem um desvio.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-7 text-slate-500 sm:text-base">
              A página que você procura não foi encontrada. O endereço pode ter mudado ou estar incorreto. Mas sua jornada de estudos não precisa parar por aqui.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to={hasSession ? "/student/dashboard" : "/"} className={"inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 " + theme.primary}>
                {hasSession ? <LayoutDashboard className="size-4" /> : <Home className="size-4" />}
                {hasSession ? "Voltar ao painel" : "Página inicial"} <ArrowRight className="size-4" />
              </Link>
              <Link to={hasSession ? "/student/simulados" : "/login"} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-blue-950 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-violet-500">
                {hasSession ? <BookOpen className="size-4" /> : null}
                {hasSession ? "Explorar simulados" : "Acessar minha conta"} <MoveUpRight className="size-4 text-slate-400" />
              </Link>
            </div>
            <p className="mt-8 border-t border-slate-100 pt-5 text-xs leading-6 text-slate-500">
              Dica: verifique se o endereço digitado está correto.
              {inPanel && <Link to="/" className={"ml-2 whitespace-nowrap font-semibold hover:underline " + theme.color}>Voltar ao site</Link>}
            </p>
          </div>
        </section>
      </Content>
      {!inPanel && <footer className="mx-auto w-full max-w-7xl px-6 pb-6 text-center text-xs text-slate-400 sm:px-12 sm:text-left">Vestibule · Prepare-se para o próximo passo.</footer>}
    </div>
  );
};

export default ErrorPage;
