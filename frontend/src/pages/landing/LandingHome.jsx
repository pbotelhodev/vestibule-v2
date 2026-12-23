/* Componentes */
import Header from "../../components/ui/Header";
import Footer from "../../components/ui/Footer";
import HeroMockup from "../../components/ui/HeroMockup";

/* Icons */
import { ChevronRight, Building2, GraduationCap, School, Check, ChevronDown, ArrowRight, ArrowUpRight, LayoutDashboard, ClipboardList, ChartNoAxesColumnIncreasing, Trophy, UserRound, BookOpenCheck, Target, BarChart3, Clock3, Sparkles } from "lucide-react";

/* Services */
import { recursos } from "../../services/recursos";
import { planos } from "../../services/planos";
import { faqs } from "../../services/faqs";
import { Link, useNavigate } from "react-router-dom";

const publicPlanStyle = {
  Free: { card:"border-violet-200 bg-white text-slate-950 shadow-sm", badge:"bg-violet-50 text-violet-700", accent:"text-violet-600", button:"border border-violet-200 bg-white text-violet-700 hover:bg-violet-50" },
  Pro: { card:"border-blue-300 bg-white text-slate-950 shadow-lg shadow-blue-950/10 ring-1 ring-blue-200", badge:"bg-blue-50 text-blue-700", accent:"text-blue-600", button:"bg-blue-600 text-white hover:bg-blue-700" },
  Premium: { card:"border-teal-200 bg-white text-slate-950 shadow-sm", badge:"bg-teal-50 text-teal-800", accent:"text-teal-700", button:"bg-linear-to-r from-teal-700 via-cyan-700 to-teal-700 text-white hover:opacity-90" },
  Enterprise: { card:"border-slate-800 bg-slate-900 text-white shadow-xl", badge:"bg-white/10 text-white", accent:"text-teal-300", button:"bg-white text-slate-900 hover:bg-slate-100" },
};

function DashboardPreview() {
  // Explicitly illustrative: the composition mirrors StudentDashboard, not a live student's record.
  const metrics = [{label:"Simulados",value:"12",Icon:BookOpenCheck},{label:"Acertos",value:"78%",Icon:Target},{label:"Questões",value:"360",Icon:BarChart3},{label:"Tempo",value:"8h 20min",Icon:Clock3}];
  const subjects = [{name:"Linguagens",value:86},{name:"Matemática",value:68},{name:"Ciências Humanas",value:82},{name:"Ciências da Natureza",value:75}];
  const nav = [{Icon:LayoutDashboard,label:"Dashboard"},{Icon:ClipboardList,label:"Simulados"},{Icon:ChartNoAxesColumnIncreasing,label:"Desempenho"},{Icon:Trophy,label:"Ranking"},{Icon:UserRound,label:"Perfil"}];
  return <figure className="relative mx-auto w-full max-w-3xl">
    <div aria-hidden="true" className="absolute -inset-8 rounded-[3rem] bg-linear-to-br from-violet-100 via-blue-100/70 to-teal-100/80 blur-3xl opacity-65"/>
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_75px_-30px_rgba(30,41,59,.35)] sm:rounded-3xl">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4"><div className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-slate-300"/><span className="size-2 rounded-full bg-slate-300"/><span className="size-2 rounded-full bg-slate-300"/></div><span className="truncate text-[10px] font-semibold tracking-wider text-slate-500 sm:text-xs">Vestibule · Área do aluno</span><span className="rounded-full bg-teal-50 px-2 py-1 text-[9px] font-bold text-teal-800 sm:text-[10px]">DEMO</span></div>
      <div className="flex min-w-0 bg-white">
        <aside aria-hidden="true" className="hidden w-[94px] shrink-0 flex-col items-center gap-5 border-r border-slate-100 bg-white py-4 min-[480px]:flex sm:w-[107px]">
          <span className="text-[15px] font-black tracking-[-.09em] text-violet-700">Vestibule</span><div className="grid w-full gap-1 px-2">{nav.map(({Icon,label},i)=><div key={label} className={"flex items-center gap-1.5 rounded-lg px-2 py-2 text-[8px] font-semibold sm:text-[9px] "+(i===0?"bg-teal-50 text-teal-800":"text-slate-500")}><Icon className="size-3.5 shrink-0"/><span>{label}</span></div>)}</div>
        </aside>
        <div className="min-w-0 flex-1 space-y-2.5 bg-[linear-gradient(135deg,#f0fdfa,#fff,#f5f3ff)] p-3 sm:space-y-3 sm:p-4">
          <div className="rounded-xl border border-teal-100 bg-linear-to-br from-teal-50 via-white to-cyan-50 p-3 sm:p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-[8px] font-bold uppercase tracking-[.15em] text-teal-800">Preparação premium</p><h2 className="mt-2 text-lg font-bold leading-tight tracking-tight text-blue-950 sm:text-[22px]">Olá, estudante.<span className="mt-1 block text-teal-800">A próxima conquista começa agora.</span></h2><p className="mt-2 max-w-xs text-[9px] leading-relaxed text-slate-500 sm:text-[10px]">Seu centro de preparação, estratégia e resultados.</p></div><div className="hidden min-w-24 rounded-lg border border-white bg-white/90 p-2.5 shadow-sm sm:block"><p className="text-[7px] font-bold uppercase tracking-wider text-slate-400">Seu plano</p><p className="mt-1 text-sm font-bold text-teal-800">Premium</p><p className="mt-2 text-[8px] text-slate-500">Ilimitado</p></div></div>
            <span className="mt-3 inline-flex items-center gap-2 rounded-md bg-linear-to-r from-teal-700 to-cyan-700 px-3 py-2 text-[9px] font-bold text-white">Explorar simulados <ArrowRight className="size-3"/></span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{metrics.map(({label,value,Icon})=><div key={label} className="min-w-0 rounded-lg border border-slate-200 bg-white p-2 sm:p-2.5"><div className="flex items-center gap-1.5 text-teal-700"><Icon className="size-3.5 shrink-0"/><span className="truncate text-[8px] text-slate-500">{label}</span></div><strong className="mt-1.5 block text-base font-bold tracking-tight text-blue-950">{value}</strong></div>)}</div>
          <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-[1.35fr_1fr]">
            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3"><p className="flex items-center gap-1.5 text-[11px] font-bold text-blue-950"><BarChart3 className="size-3 text-teal-700"/>Desempenho por matéria</p><p className="mt-1 text-[8px] text-slate-500">Acertos nas questões realizadas.</p><div className="mt-3 space-y-2.5">{subjects.map(s=><div key={s.name}><div className="flex items-center justify-between gap-2 text-[8px] font-semibold text-slate-600"><span className="truncate">{s.name}</span><span className="text-teal-800">{s.value}%</span></div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-linear-to-r from-teal-700 to-teal-400" style={{width:s.value+"%"}}/></div></div>)}</div></div>
            <div className="grid min-w-0 gap-2"><div className="rounded-xl border border-teal-100 bg-white p-3"><p className="flex items-center gap-1.5 text-[11px] font-bold text-blue-950"><Sparkles className="size-3 text-teal-700"/>Prioridades de estudo</p><p className="mt-2 inline-block rounded-full bg-amber-50 px-2 py-1 text-[8px] font-semibold text-amber-800">Prioridade alta</p><p className="mt-2 text-[10px] font-bold text-blue-950">Revisar matemática</p><p className="mt-1 text-[8px] leading-relaxed text-slate-500">Explore temas com mais erros.</p></div><div className="rounded-xl bg-linear-to-br from-teal-950 to-cyan-800 p-3 text-white"><p className="text-[8px] uppercase tracking-widest text-teal-200">Seu objetivo</p><p className="mt-1 text-[11px] font-bold">Meta de aprovação</p><p className="mt-2 text-lg font-bold">800 <span className="text-[8px] font-medium text-teal-200">pontos</span></p></div></div>
          </div>
        </div>
      </div>
    </div>
    <figcaption className="relative mt-3 flex items-center justify-center gap-2 text-center text-xs text-slate-500"><span className="size-1.5 rounded-full bg-teal-500"/>Prévia ilustrativa da interface Premium. Dados demonstrativos.</figcaption>
  </figure>;
}

const solutions = [
  {key:"student", Icon:GraduationCap, label:"Para estudantes", headline:"Sua preparação, com direção.", description:"Treine com simulados, acompanhe sua evolução e entenda exatamente onde melhorar.", items:[["Metas","Acompanhe seu progresso."],["Trilhas","Estude seus pontos fracos."],["Simulados","Treine com foco e clareza."]], button:"Acessar como aluno",to:"/signup"},
  {key:"institution", Icon:School, label:"Para escolas e cursinhos", headline:"Resultados que orientam decisões.",description:"Crie simulados, acompanhe turmas e transforme resultados em decisões pedagógicas.",items:[["Turmas","Organize alunos por grupos."],["Provas","Crie e aplique simulados."],["Relatórios","Visualize resultados com clareza."]],button:"Solicitar acesso institucional",to:"/planos",state:{view:"enterprise"}},
];

const primaryBtn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-violet-700";

const LandingPage = () => {
  const navigate = useNavigate();
  const markups =
    "inline-flex w-fit rounded-full bg-violet-100 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-violet-700";

  return (
    <div className="min-h-dvh overflow-x-hidden bg-white">
      <Header />

      <main>
        {/* Hero */}
        <section className="relative mt-18 overflow-hidden bg-white">
          {/* Fundo quadriculado */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(15,23,42,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.025)_1px,transparent_1px)] bg-size-[32px_32px] sm:bg-size-[36px_36px] 2xl:bg-size-[40px_40px]" />

          {/* Bolas sólidas com glow */}
          <div className="absolute -top-24 -right-16 size-56 animate-[floatSoft_10s_ease-in-out_infinite] rounded-full border border-blue-200/50 bg-blue-100/60 shadow-[0_30px_120px_rgba(59,130,246,0.18)] sm:right-8 sm:size-72 xl:size-72 2xl:size-88" />

          <div className="absolute -bottom-24 -left-16 size-52 animate-[floatReverse_11s_ease-in-out_infinite] rounded-full border border-amber-200/70 bg-amber-100/70 shadow-[0_30px_120px_rgba(245,158,11,0.18)] sm:left-8 sm:size-64 xl:size-64 2xl:size-80" />

          {/* Pontos discretos */}
          <div className="absolute top-40 left-1/2 hidden size-2 animate-[dotFloat_5s_ease-in-out_infinite] rounded-full bg-violet-500/50 md:block" />

          <div className="absolute right-1/3 bottom-40 hidden size-2 animate-[dotFloat_6s_ease-in-out_infinite_reverse] rounded-full bg-blue-500/40 md:block" />

          {/* Conteúdo */}
          <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-7xl flex-col items-center justify-center gap-9 px-4 pt-10 pb-10 sm:min-h-[calc(100dvh-72px)] sm:gap-10 sm:px-6 sm:pt-14 sm:pb-14 lg:max-w-5xl lg:gap-14 lg:py-18 xl:min-h-[calc(100dvh-72px)] xl:max-w-6xl xl:flex-row xl:justify-between xl:gap-8 xl:py-8 2xl:max-w-360 2xl:gap-14 2xl:px-8">
            {/* Hero Title */}
            <div className="w-full max-w-md text-center sm:max-w-xl xl:max-w-lg xl:text-left 2xl:max-w-xl">


              <h1 className="mt-5 text-3xl leading-[1.06] font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-5xl xl:text-5xl 2xl:text-7xl">
                Gabarite o ENEM e alcance a sua{" "}
                <span className="text-violet-600">aprovação.</span>
              </h1>

              <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-slate-500 sm:mt-5 sm:max-w-lg sm:text-base sm:leading-7 xl:mx-0 2xl:text-lg 2xl:leading-8">
                Simulados inteligentes, desempenho por matéria e trilhas de
                estudo para evoluir com clareza.
              </p>

              <div className="mt-6 flex w-full flex-col items-center gap-3 sm:mt-8 sm:flex-row sm:justify-center xl:justify-start">
                <Link
                  to="/signup"
                  className="flex w-full items-center justify-center rounded-full bg-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-600/20 transition hover:-translate-y-0.5 hover:bg-violet-700 sm:w-fit sm:px-6"
                >
                  Começar como aluno
                  <ChevronRight className="ml-1 size-4" />
                </Link>

                <Link
                  to="/enterprise"
                  className="flex w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:text-violet-600 sm:w-fit sm:px-6"
                >
                  Sou cursinho ou escola
                  <Building2 className="ml-2 size-4" />
                </Link>
              </div>
            </div>

            {/* Hero Mockup */}
            <div className="relative mt-1 w-full max-w-90 pb-7 sm:mt-3 sm:max-w-xl sm:pb-8 lg:mt-6 lg:max-w-2xl xl:mt-0 xl:max-w-125 xl:pb-0 2xl:max-w-165">
              <HeroMockup />
            </div>
          </div>
        </section>

        {/* Solutions */}
        <section id="produto" className="scroll-mt-24 border-t border-slate-100 bg-linear-to-b from-white via-violet-50/45 to-white py-14 sm:py-20"><div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-[.7fr_1.3fr] lg:gap-12 xl:px-12 2xl:max-w-360"><div><span className={markups}>Conheça o Vestibule</span><h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl 2xl:text-5xl">Sua evolução, em um único lugar.</h2><p className="mt-5 max-w-md text-sm leading-7 text-slate-500 sm:text-base">Encontre seus simulados, acompanhe resultados por matéria e saiba o que revisar. Um painel criado para tornar cada sessão de estudo mais clara.</p><div className="mt-5 grid gap-3 text-sm font-semibold text-slate-700"><span className="flex items-center gap-2"><Check className="size-4 text-violet-600"/> Histórico e taxa de acertos</span><span className="flex items-center gap-2"><Check className="size-4 text-violet-600"/> Evolução por matéria nos planos Pro e Premium</span><span className="flex items-center gap-2"><Check className="size-4 text-violet-600"/> Recomendações personalizadas no Premium</span></div><Link to="/signup" className={"mt-7 "+primaryBtn}>Conhecer na prática <ArrowRight className="size-4"/></Link></div><DashboardPreview/></div></section>

      <section id="solucoes" className="relative mx-auto flex max-w-7xl flex-col justify-center px-4 py-14 sm:px-6 sm:py-16 lg:max-w-5xl lg:py-18 xl:max-w-6xl xl:py-18 2xl:max-w-360 2xl:px-8 2xl:py-24"><div className={markups}>Soluções</div><div className="mt-4 flex flex-wrap items-end justify-between gap-3"><h2 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Para quem estuda.<br/>Para quem acompanha.</h2><p className="max-w-sm text-sm leading-6 text-slate-500 sm:text-base">Uma plataforma, dois caminhos para transformar a preparação em progresso.</p></div>
        <div className="mt-8 grid gap-4 lg:grid-cols-2 lg:gap-6">
          {solutions.map(s=>{const dark=s.key==="institution";return <article key={s.key} className={"relative flex flex-col overflow-hidden rounded-2xl border p-6 sm:p-8 "+(dark?"border-violet-950 bg-linear-to-br from-violet-600 to-violet-700 text-white":"border-slate-200 bg-white text-slate-950")}>
            <div className="relative flex items-center justify-between gap-2"><span className={"inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest "+(dark?"text-violet-200":"text-violet-700")}><s.Icon className="size-5"/>{s.label}</span><ArrowUpRight className={"size-5 "+(dark?"text-violet-300":"text-violet-700")}/></div>
            <h3 className="relative mt-6 max-w-[17em] text-2xl font-bold tracking-tight sm:text-3xl">{s.headline}</h3><p className={"relative mt-3 max-w-lg text-sm leading-6 "+(dark?"text-violet-100":"text-slate-600")}>{s.description}</p>
            <div className={"relative my-7 grid gap-4 border-t pt-6 sm:grid-cols-3 "+(dark?"border-white/20":"border-slate-200")}>{s.items.map(([title,desc])=><div key={title}><h4 className="text-sm font-bold">{title}</h4><p className={"mt-1 text-xs leading-5 "+(dark?"text-violet-200":"text-slate-500")}>{desc}</p></div>)}</div>
            <Link to={s.to} state={s.state} className={"relative mt-auto w-fit "+(dark?"inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-violet-700 hover:bg-violet-50":primaryBtn)}>{s.button}<ArrowRight className="size-4"/></Link>
          </article>})}
        </div>
      </section>

      <section id="recursos" className="border-y border-slate-100 bg-slate-50/75 py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12 2xl:max-w-360"><div className={markups}>Recursos</div><h2 className="mt-4 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Mais foco.<br/>Menos distrações.</h2><p className="mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">Ferramentas para estudar, visualizar resultados e organizar o acompanhamento pedagógico em um só lugar.</p>
          <div className="mt-10 grid grid-cols-1 gap-0 overflow-hidden rounded-2xl border border-slate-200 bg-white sm:grid-cols-2 lg:grid-cols-3">
            {recursos.map((r,index)=><article key={r.title} className={"min-w-0 p-6 sm:p-8 "+(index!==recursos.length-1?"border-b border-slate-100":"")+" sm:border-r lg:border-r"}><div className="flex items-center justify-between gap-3"><r.Icon className="size-6 text-violet-700" strokeWidth={1.8}/><span className="text-xs font-semibold tracking-widest text-slate-400">{String(index+1).padStart(2,"0")}</span></div><h3 className="mt-5 text-lg font-bold tracking-tight">{r.title}</h3><p className="mt-2 max-w-xs text-sm leading-6 text-slate-500">{r.description}</p></article>)}
          </div>
        </div>
      </section>

      <section
          id="planos"
          className="relative mx-auto flex max-w-7xl flex-col justify-center border-t border-dotted border-violet-100 px-4 py-14 sm:px-6 sm:py-16 lg:max-w-5xl lg:py-18 xl:max-w-6xl xl:py-18 2xl:max-w-360 2xl:px-8 2xl:py-24"
        >
          {/* Header */}
          <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 text-center">
            <div className={markups}>Planos</div>

            <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl lg:text-4xl 2xl:text-5xl">
              Um plano para cada fase da sua preparação.
            </h2>

            <p className="max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
              Comece grátis, evolua com recursos avançados ou leve o Vestibule
              para sua instituição.
            </p>
          </div>

          {/* Cards */}
          <div className="mx-auto mt-8 grid w-full grid-cols-1 gap-5 sm:grid-cols-2 xl:mt-9 xl:grid-cols-4 xl:gap-4 2xl:mt-10 2xl:gap-5">
            {planos.map((plan) => {
              const palette = publicPlanStyle[plan.name] ?? publicPlanStyle.Free;
              return (
                <article key={plan.name} className={`relative flex min-w-0 flex-col rounded-3xl border p-5 transition hover:-translate-y-1 hover:shadow-xl 2xl:p-6 ${palette.card}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold 2xl:text-xl">{plan.name}</h3>
                    {plan.badge && <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${palette.badge}`}>{plan.badge}</span>}
                  </div>
                  <p className={`mt-2 text-sm leading-6 ${plan.dark ? "text-white/75" : "text-slate-500"}`}>{plan.description}</p>
                  <div className="mt-6">
                    <div className="flex items-end gap-1">
                      <span className="text-3xl font-extrabold tracking-tight 2xl:text-4xl">{plan.price}</span>
                      {plan.period && <span className={`pb-1 text-sm font-medium ${plan.dark ? "text-white/60" : "text-slate-500"}`}>{plan.period}</span>}
                    </div>
                    <p className={`mt-2 text-sm ${plan.dark ? "text-white/60" : "text-slate-500"}`}>{plan.caption}</p>
                  </div>
                  <ul className={`my-6 flex flex-1 flex-col gap-2.5 text-sm ${plan.dark ? "text-white/85" : "text-slate-700"}`}>
                    {plan.features.map(feature => <li key={feature} className="flex items-start gap-2.5"><Check className={`mt-0.5 size-4 shrink-0 ${palette.accent}`} aria-hidden="true" /><span>{feature}</span></li>)}
                  </ul>
                  <Link to={plan.url} state={{view:plan.view}} className={`mt-auto flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${palette.button}`}>{plan.button}</Link>
                </article>
              );
            })}
          </div>
        </section>

        {/* Perguntas frequentes */}
        <section id="perguntas" className="relative mx-auto max-w-7xl border-t border-dotted border-purple-100 px-4 py-14 sm:px-6 sm:py-16 lg:max-w-5xl lg:py-18 xl:max-w-6xl xl:py-18 2xl:max-w-360 2xl:px-8 2xl:py-24"><div className="grid gap-10 lg:grid-cols-[.72fr_1.28fr] lg:gap-16">
        <div><div className={markups}>Perguntas frequentes</div><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Dúvidas antes de começar?</h2><p className="mt-4 max-w-sm text-sm leading-6 text-slate-600 sm:text-base">Entenda como o Vestibule funciona para alunos, escolas, cursinhos e equipes pedagógicas.</p></div>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{faqs.map((faq,index)=><details key={faq.question} className={"group p-5 sm:px-6 "+(index>0?"border-t border-slate-200":"")}><summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-semibold text-slate-950 sm:text-base [&::-webkit-details-marker]:hidden"><span>{faq.question}</span><ChevronDown className="mt-0.5 size-5 shrink-0 text-violet-700 transition group-open:rotate-180"/></summary><p className="mt-3 pr-6 text-sm leading-6 text-slate-500">{faq.answer}</p></details>)}</div>
      </div></section>
      </main>

      <Footer />
    </div>
  );
};

export default LandingPage;
