import { useEffect, useRef, useState } from "react";

/* Componentes */
import Header from "../../components/ui/Header";
import Footer from "../../components/ui/Footer";
import HeroMockup from "../../components/ui/HeroMockup";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import previewIcon from "../../assets/vestibule-icon-green.png";
import desktopPreview from "../../assets/dashboard-desktop.png";

/* Icons */
import { ChevronRight, Building2, GraduationCap, School, ChevronDown, ArrowRight, ArrowUpRight, LayoutDashboard, ClipboardList, ChartNoAxesColumnIncreasing, Trophy, UserRound, BookOpenCheck, Target, BarChart3, Clock3, Sparkles, Monitor, Tablet, Smartphone, Menu, LogOut, FilePenLine, ListChecks, CalendarDays } from "lucide-react";

/* Services */
import { recursos } from "../../services/recursos";
import IndividualPlanCards from "../../components/ui/IndividualPlanCards";
import { enterpriseBase, money } from "../../services/pricing";
import { faqs } from "../../services/faqs";
import { Link, useNavigate } from "react-router-dom";

function DashboardPreview() {
  const detect = () => typeof window === "undefined" ? "desktop" : window.innerWidth < 640 ? "mobile" : window.innerWidth < 1024 ? "tablet" : "desktop";
  const [automatic,setAutomatic] = useState(detect);
  const [selected,setSelected] = useState(null);
  useEffect(() => { const update=()=>setAutomatic(detect()); window.addEventListener("resize",update); return ()=>window.removeEventListener("resize",update); }, []);
  const mode=selected || automatic, mobile=mode==="mobile", desktop=mode==="desktop";
  const w=mobile?240:desktop?860:390, h=mobile?240*20/9:desktop?860*9/16:390*4/3;
  const frameRef=useRef(null);const [measured,setMeasured]=useState(0);
  useEffect(()=>{const el=frameRef.current;if(!el)return;const measure=()=>setMeasured(el.clientWidth);measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect()},[mode]);
  const scale=measured?Math.min(1,measured/w):1;
  const devices=[{key:"desktop",label:"Computador",Icon:Monitor},{key:"tablet",label:"Tablet",Icon:Tablet},{key:"mobile",label:"Celular",Icon:Smartphone}];
  const metrics=[{label:"Simulados concluídos",value:"12",Icon:BookOpenCheck},{label:"Taxa de acertos",value:"78%",Icon:Target},{label:"Questões respondidas",value:"360",Icon:BarChart3},{label:"Tempo de estudo",value:"8h 20min",Icon:Clock3}];
  const subjects=[{name:"Linguagens",value:86},{name:"Matemática",value:94},{name:"Geografia",value:56},{name:"Ciências da Natureza",value:76}];
  const nav=[{Icon:LayoutDashboard,label:"Dashboard"},{Icon:ClipboardList,label:"Simulados"},{Icon:ChartNoAxesColumnIncreasing,label:"Desempenho"},{Icon:Trophy,label:"Ranking"},{Icon:FilePenLine,label:"Redação"},{Icon:UserRound,label:"Perfil"}];
  return <figure className="mx-auto w-full max-w-[860px]">
    <div className="mb-3 flex justify-center"><div role="group" aria-label="Escolha o dispositivo para visualizar" className="inline-flex flex-wrap justify-center gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">{devices.map(({key,label,Icon})=><button type="button" key={key} onClick={()=>setSelected(key)} aria-pressed={mode===key} className={"inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-teal-500 sm:px-4 sm:text-sm "+(mode===key?"bg-teal-50 text-teal-800 ring-1 ring-teal-200":"text-slate-600 hover:bg-slate-50")}><Icon className="size-4"/>{label}</button>)}</div></div>
    <div ref={frameRef} className="relative mx-auto w-full overflow-hidden rounded-2xl ring-1 ring-slate-200 shadow-sm" style={{maxWidth:w,aspectRatio:w+"/"+h}}>
      {desktop ? <img src={desktopPreview} alt="Painel Premium do Vestibule no computador" className="absolute inset-0 h-full w-full object-contain" width={1920} height={1080}/> : <div className="absolute top-0 left-0 flex origin-top-left flex-col bg-white" style={{width:w,height:h,transform:"scale("+scale+")"}}>
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2.5 sm:px-4"><div aria-hidden="true" className="flex shrink-0 items-center gap-1.5"><span className="size-2 rounded-full bg-rose-300"/><span className="size-2 rounded-full bg-amber-300"/><span className="size-2 rounded-full bg-emerald-300"/></div><span className="truncate text-xs font-semibold text-slate-600">Vestibule · Área do aluno</span><span className="shrink-0 rounded-full border border-teal-200 bg-teal-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-teal-800">Demo</span></div>
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {!mobile&&<aside aria-label="Prévia do menu" className="flex w-14 shrink-0 flex-col border-r border-slate-200 bg-white"><div className="grid h-10 shrink-0 place-items-center border-b border-slate-100"><img src={previewIcon} alt="Vestibule" className="size-7 object-contain"/></div><div className="grid min-w-0 grid-cols-1 gap-0.5 px-1 py-1">{nav.map(({Icon,label},i)=><div key={label} title={label} aria-label={label} className={"flex h-9 min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg "+(i===0?"bg-teal-50 text-teal-800":"text-slate-500")}><Icon className="size-4"/><span className="block max-w-full text-center text-[8px] leading-3 font-semibold">{label}</span></div>)}</div><div className="mt-auto flex h-8 shrink-0 flex-col items-center justify-center gap-0.5 border-t border-slate-100 text-slate-500"><LogOut className="size-4"/><span className="text-[10px] font-semibold">Sair</span></div></aside>}
          <div aria-label="Conteúdo demonstrativo" style={{zoom:mobile?0.82:desktop?0.95:0.75}} className={"min-w-0 min-h-0 flex-1 bg-slate-50/80 "+(mobile?"space-y-1.5 p-2":"space-y-2 p-2.5")}>
            {mobile&&<div className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-lg border border-teal-100 bg-white text-teal-700"><Menu className="size-3.5"/></span><span className="text-[10px] font-bold text-blue-950">Dashboard</span></div>}
            <div className={"rounded-xl border border-teal-100 bg-linear-to-br from-teal-50 via-white to-cyan-50 "+(mobile?"p-2":"p-2.5")}><div className={"grid items-center gap-3 "+(desktop?"grid-cols-[minmax(0,1fr)_125px]":mobile?"":"grid-cols-[minmax(0,1fr)_92px]")}>
              <div><h3 className={"font-bold leading-tight tracking-tight text-blue-950 "+(mobile?"text-sm":desktop?"text-xl":"text-base")}>Olá, Pedro.<span className="mt-1 block text-teal-800">A próxima conquista começa agora.</span></h3><p className={"mt-1 text-slate-500 "+(mobile?"hidden":"text-xs leading-4")}>Estratégia, resultados e recomendações personalizadas.</p><span className={"mt-1.5 inline-flex items-center gap-1 rounded-md bg-teal-700 px-2 py-1.5 font-semibold text-white "+(mobile?"text-[9px]":"text-xs")}>Explorar simulados <ArrowRight className="size-3.5"/></span></div>
              {!mobile&&<div className={"rounded-xl border border-teal-100 bg-white shadow-sm "+(desktop?"p-2.5":"p-2")}><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Seu plano</p><p className="mt-1 text-base font-bold text-teal-800">Premium</p><p className="mt-2 border-t border-slate-100 pt-2 text-xs font-semibold text-blue-950">Simulados ilimitados</p><p className={"mt-0.5 text-slate-500 "+(mobile?"text-[8px]":"text-[10px]")}>Refaça suas provas.</p></div>}
            </div></div>
            <div className={"grid "+(mobile?"grid-cols-1 gap-1":desktop?"grid-cols-4 gap-2":"grid-cols-2 gap-1.5")}>{metrics.map(({label,value,Icon})=><div key={label} className={"flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-white "+(mobile?"min-h-[37px] px-2.5 py-2.5":desktop?"p-2.5":"p-2")}>{!mobile&&<Icon className="size-4 shrink-0 text-teal-700"/>}<div className={"min-w-0 "+(mobile?"flex w-full items-center justify-between gap-2":"")}><strong className={"block shrink-0 font-bold tabular-nums leading-tight text-blue-950 "+(mobile?"text-xs order-2":desktop?"text-xl":"text-base")}>{value}</strong><span className={"block text-slate-500 "+(mobile?"text-[10px] leading-3":"mt-0.5 text-[10px] leading-4")}>{label}</span></div></div>)}</div>
            <div className={"grid "+(mobile?"gap-1 ":desktop?"gap-3 ":"gap-2 ")+(desktop?"grid-cols-[1.1fr_1fr]":"grid-cols-1")}>
              <div className={"rounded-xl border border-slate-200 bg-white "+(mobile?"p-2":"p-2.5")}><h3 className={"flex items-center gap-1 font-bold text-blue-950 "+(mobile?"text-[11px]":"text-sm")}><BarChart3 className="size-4 shrink-0 text-teal-700"/>Desempenho por matéria</h3><p className={"mt-0.5 text-slate-500 "+(mobile?"text-[8px]":"text-[10px]")}>Acertos nas questões realizadas</p><div className={"grid "+(mobile?"grid-cols-1 mt-1 gap-1":"grid-cols-2 mt-2 gap-2")}>{subjects.map(s=><div key={s.name} className="min-w-0"><div className={"flex items-center justify-between gap-1 font-semibold text-slate-700 "+(mobile?"text-[9px] leading-3":"text-xs")}><span>{s.name}</span><strong className="shrink-0 text-teal-800">{s.value}%</strong></div><div className={"overflow-hidden rounded-full bg-slate-100 "+(mobile?"mt-0.5 h-0.5":"mt-1 h-1.5")}><div className="h-full rounded-full bg-linear-to-r from-teal-700 to-teal-400" style={{width:s.value+"%"}}/></div></div>)}</div></div>
              <div className={"rounded-xl border border-teal-100 bg-white "+(mobile?"p-2":"p-2.5")}><h3 className={"flex items-center gap-1 font-bold text-blue-950 "+(mobile?"text-[11px]":"text-sm")}><Sparkles className="size-4 text-teal-700"/>Prioridades de estudo</h3><p className={"mt-0.5 text-slate-500 "+(mobile?"text-[8px]":"text-[10px]")}>Orientadas pelo seu desempenho</p><div className={"rounded-lg border border-teal-100 bg-teal-50/60 "+(mobile?"mt-1.5 p-1.5":"mt-2 p-2")}><div className="flex items-center justify-between gap-2"><span className={"rounded-full bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800 "+(mobile?"text-[8px]":"text-[10px]")}>Prioridade alta</span><strong className={"font-bold text-teal-800 "+(mobile?"text-[9px]":"text-xs")}>56% de acertos</strong></div><p className={"mt-1.5 font-bold text-blue-950 "+(mobile?"text-[10px]":"text-sm")}>Revise geografia</p><p className={"mt-1 text-slate-600 "+(mobile?"hidden":"text-xs leading-5")}>Reforce os conteúdos que mais precisam de atenção.</p><span className={"mt-1.5 inline-flex items-center gap-1 font-bold text-teal-800 "+(mobile?"text-[9px]":"text-xs")}>Explorar simulados <ArrowUpRight className="size-3.5"/></span></div></div>
            </div>
          </div>
        </div>
      </div>
    }</div>
    <figcaption className="sr-only">Prévia ilustrativa com dados demonstrativos. Proporções reais de cada dispositivo.</figcaption>
  </figure>;
}

const solutions = [
  {key:"student", Icon:GraduationCap, label:"Para estudantes", headline:"Sua preparação, com direção.", description:"Treine com simulados, acompanhe sua evolução e entenda exatamente onde melhorar.", items:[["Metas","Acompanhe seu progresso."],["Revisão","Identifique conteúdos que precisam de atenção."],["Simulados","Treine com foco e clareza."]], button:"Acessar como aluno",to:"/signup"},
  {key:"institution", Icon:School, label:"Para escolas e cursinhos", headline:"Resultados que orientam decisões.",description:"Crie simulados, acompanhe turmas e transforme resultados em decisões pedagógicas.",items:[["Turmas","Organize alunos por grupos."],["Provas","Crie e aplique simulados."],["Relatórios","Visualize resultados com clareza."]],button:"Solicitar acesso institucional",to:"/planos",state:{view:"enterprise"}},
];

const primaryBtn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800";

const LandingPage = () => {
  const navigate = useNavigate();
  const markups =
    "inline-flex h-7 w-[148px] shrink-0 items-center justify-center rounded-full bg-teal-100 px-3 text-center text-[10px] font-extrabold uppercase tracking-wide text-teal-800";

  return (
    <div className="min-h-dvh overflow-x-hidden bg-white">
      <Header />

      <main>
        {/* Hero */}
        <section className="relative mt-18 overflow-hidden bg-white">
          {/* A base clara do hero continua; o traçado editorial substitui as bolas coloridas. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(7,61,59,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(7,61,59,0.025)_1px,transparent_1px)] bg-size-[40px_40px]" />
          <BrandMotionLines className="hidden sm:block"/>

          {/* Conteúdo */}
          <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-7xl flex-col items-center justify-center gap-9 px-4 pt-10 pb-10 sm:min-h-[calc(100dvh-72px)] sm:gap-10 sm:px-6 sm:pt-14 sm:pb-14 lg:max-w-5xl lg:gap-14 lg:py-18 xl:min-h-[calc(100dvh-72px)] xl:max-w-6xl xl:flex-row xl:justify-between xl:gap-8 xl:py-8 2xl:max-w-360 2xl:gap-14 2xl:px-8">
            {/* Hero Title */}
            <div className="w-full max-w-md text-center sm:max-w-xl xl:max-w-lg xl:text-left 2xl:max-w-xl">


              <h1 className="mt-5 text-3xl leading-[1.06] font-extrabold tracking-[-.045em] text-[#102b3b] sm:text-5xl lg:text-5xl xl:text-5xl 2xl:text-7xl">
                Gabarite o ENEM e alcance a sua{" "}
                <span className="text-[#087E76]">aprovação.</span>
              </h1>

              <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-slate-500 sm:mt-5 sm:max-w-lg sm:text-base sm:leading-7 xl:mx-0 2xl:text-lg 2xl:leading-8">
                Pratique com simulados, acompanhe seus acertos e transforme cada erro em uma chance de evoluir. Sua aprovação começa com a próxima questão.
              </p>

              <div className="mt-6 flex w-full flex-col items-center gap-3 sm:mt-8 sm:flex-row sm:justify-center xl:justify-start">
                <Link
                  to="/signup"
                  className="flex w-full items-center justify-center rounded-full bg-[#087E76] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-[#076961] sm:w-fit sm:px-6"
                >
                  Começar como aluno
                  <ChevronRight className="ml-1 size-4" />
                </Link>

                <Link
                  to="/enterprise"
                  className="flex w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:text-teal-700 sm:w-fit sm:px-6"
                >
                  Sou cursinho ou escola
                  <Building2 className="ml-2 size-4" />
                </Link>
              </div>
            </div>

            {/* Hero Mockup */}
            <div className="relative mt-1 w-full max-w-90 pb-7 sm:mt-3 sm:max-w-xl sm:pb-8 lg:mt-6 lg:max-w-2xl xl:mt-0 xl:max-w-125 xl:pb-0 2xl:max-w-165">
              <div className="pointer-events-none absolute inset-x-1 inset-y-5 isolate overflow-hidden rounded-[2.5rem] bg-[#073D3B] sm:inset-x-3 sm:inset-y-7 xl:inset-x-0 xl:inset-y-4">
                <BrandMotionLines dark />
              </div>
              <HeroMockup />
            </div>
          </div>
        </section>

        {/* Solutions */}
        <section id="produto" className="scroll-mt-24 border-y border-teal-100 bg-[#f7faf9] py-12 sm:py-16">
    <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12 2xl:max-w-360">
      <div className="mx-auto mb-4 max-w-3xl text-center sm:mb-5"><span className={markups}>Produto</span><h2 className="mt-4 text-3xl font-extrabold tracking-[-.035em] text-[#102b3b] sm:text-4xl lg:text-5xl">Seu desempenho, em foco.</h2><p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">Simulados, histórico e análise por matéria em um único painel. Descubra onde melhorar e prepare-se com clareza.</p></div>
      <DashboardPreview/>
    </div>
  </section>

      <section id="como-funciona" className="border-b border-teal-100 bg-white py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12 2xl:max-w-360">
          <div className="grid items-end gap-5 border-b border-teal-100 pb-8 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
            <div><span className={markups.replace("w-[148px]","w-[185px]")}>Da prática à evolução</span><h2 className="mt-4 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight text-[#102b3b] sm:text-4xl lg:text-5xl">Cada questão é um passo rumo à sua aprovação.</h2></div>
            <p className="max-w-xl text-sm leading-7 text-slate-600 sm:text-base">Preparar-se para o ENEM, vestibulares ou concursos não é apenas responder mais questões. É entender o que você já domina, identificar o que precisa reforçar e estudar com propósito. O Vestibule conecta cada etapa dessa jornada.</p>
          </div>
          <ol className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-9">
            {[
              {title:"Defina sua meta",text:"Escolha seu objetivo e acompanhe a evolução da sua preparação.",Icon:Target},
              {title:"Pratique com simulados",text:"Encontre provas e questões que façam sentido para seus estudos.",Icon:ListChecks},
              {title:"Entenda seu desempenho",text:"Descubra seus acertos, erros e resultados por matéria.",Icon:BarChart3},
              {title:"Estude com estratégia",text:"Use os resultados para priorizar o conteúdo que precisa de atenção.",Icon:CalendarDays},
            ].map((step,i)=><li key={step.title} className="min-w-0 border-b border-slate-100 py-6 last:border-b-0 sm:nth-last-[-n+2]:border-b-0 lg:border-b-0 lg:pt-8 lg:pb-0"><div className="flex items-center justify-between"><span aria-hidden="true" className="text-3xl font-extrabold tracking-tight tabular-nums text-[#087E76]/55">{String(i+1).padStart(2,"0")}</span><step.Icon aria-hidden="true" className="size-5 text-[#087E76]" strokeWidth={1.8}/></div><h3 className="mt-4 text-base font-bold tracking-tight text-[#102b3b] sm:text-lg">{step.title}</h3><p className="mt-2 max-w-[28ch] text-sm leading-6 text-slate-600">{step.text}</p></li>)}
          </ol>
        </div>
      </section>

      <section id="solucoes" className="relative mx-auto flex w-full max-w-7xl flex-col justify-center px-5 py-12 sm:px-8 sm:py-16 xl:px-12 2xl:max-w-360"><div className={markups}>Soluções</div><div className="mt-4 flex flex-col items-start gap-3"><h2 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Para quem estuda.<br/>Para quem acompanha.</h2><p className="max-w-xl text-sm leading-6 text-slate-500 sm:text-base">Uma plataforma, dois caminhos para transformar a preparação em progresso.</p></div>
        <div className="mt-8 grid gap-4 lg:grid-cols-2 lg:gap-6">
          {solutions.map(s=>{const dark=s.key==="institution";return <article key={s.key} className={"relative flex flex-col overflow-hidden rounded-2xl border p-6 sm:p-8 "+(dark?"isolate border-[#073D3B] bg-[#073D3B] text-white":"border-slate-200 bg-white text-slate-950")}>
            {dark && <BrandMotionLines dark className="-z-10"/>}
            <div className="relative flex items-center justify-between gap-2"><span className={"inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest "+(dark?"text-teal-200":"text-teal-800")}><s.Icon className="size-5"/>{s.label}</span><ArrowUpRight className={"size-5 "+(dark?"text-teal-300":"text-teal-800")}/></div>
            <h3 className="relative mt-6 max-w-[17em] text-2xl font-bold tracking-tight sm:text-3xl">{s.headline}</h3><p className={"relative mt-3 max-w-lg text-sm leading-6 "+(dark?"text-teal-100":"text-slate-600")}>{s.description}</p>
            <div className={"relative my-7 grid gap-4 border-t pt-6 sm:grid-cols-3 "+(dark?"border-white/20":"border-slate-200")}>{s.items.map(([title,desc])=><div key={title}><h4 className="text-sm font-bold">{title}</h4><p className={"mt-1 text-xs leading-5 "+(dark?"text-teal-200":"text-slate-500")}>{desc}</p></div>)}</div>
            <Link to={s.to} state={s.state} className={"relative mt-auto w-fit "+(dark?"inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#9DEBDD] px-5 py-3 text-sm font-bold text-[#073D3B] hover:bg-[#BCF5EB]":primaryBtn)}>{s.button}<ArrowRight className="size-4"/></Link>
          </article>})}
        </div>
      </section>

      <section id="recursos" className="border-y border-slate-100 bg-slate-50/75 py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12 2xl:max-w-360"><div className={markups}>Recursos</div><h2 className="mt-4 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Mais foco.<br/>Menos distrações.</h2><p className="mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">Ferramentas para estudar, visualizar resultados e organizar o acompanhamento pedagógico em um só lugar.</p>
          <div className="mt-10 grid grid-cols-1 gap-0 overflow-hidden rounded-2xl border border-slate-200 bg-white sm:grid-cols-2 lg:grid-cols-3">
            {recursos.map((r,index)=><article key={r.title} className={"min-w-0 p-6 sm:p-8 "+(index!==recursos.length-1?"border-b border-slate-100":"")+" sm:border-r lg:border-r"}><div className="flex items-center justify-between gap-3"><r.Icon className="size-6 text-teal-800" strokeWidth={1.8}/><span className="text-xs font-semibold tracking-widest text-slate-400">{String(index+1).padStart(2,"0")}</span></div><h3 className="mt-5 text-lg font-bold tracking-tight">{r.title}</h3><p className="mt-2 max-w-xs text-sm leading-6 text-slate-500">{r.description}</p></article>)}
          </div>
          <article className="relative isolate mt-6 overflow-hidden rounded-2xl border border-teal-100 bg-[#073D3B] p-6 text-white sm:p-8">
            <BrandMotionLines dark className="-z-10"/>
            <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]"><div className="max-w-2xl"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#9DEBDD]"><FilePenLine className="size-5"/> Vestibule Premium</p><h3 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Redação com correção por IA.</h3><p className="mt-3 max-w-xl text-sm leading-7 text-teal-50/90 sm:text-base">Pratique temas, envie suas redações e acompanhe a análise por competência. A correção por inteligência artificial está sujeita à disponibilidade do recurso.</p></div><Link to="/planos" className="inline-flex min-h-12 w-fit items-center justify-center gap-2 rounded-xl bg-[#9DEBDD] px-5 py-3 text-sm font-bold text-[#073D3B] transition hover:bg-[#BCF5EB]">Conhecer o Premium <ArrowRight className="size-4"/></Link></div>
          </article>
        </div>
      </section>

      <section
          id="planos"
          className="relative mx-auto flex w-full max-w-7xl flex-col justify-center border-t border-dotted border-teal-100 px-5 py-12 sm:px-8 sm:py-16 xl:px-12 2xl:max-w-360"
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

          <div className="mx-auto mt-8 w-full xl:mt-9 2xl:mt-10">
            <IndividualPlanCards landing />
            <p className="mt-5 text-center text-sm text-slate-500">Todos os valores dos planos individuais são mensais.</p>
            <article className="relative isolate mt-5 flex flex-col justify-between gap-4 overflow-hidden rounded-3xl bg-[#073D3B] p-5 text-white sm:flex-row sm:items-center sm:p-6">
              <BrandMotionLines dark className="-z-10"/>
              <div className="min-w-0">
                <div className="flex items-center gap-3"><Building2 className="size-6 text-[#9DEBDD]" aria-hidden="true" /><h3 className="text-lg font-bold text-white">Institucional</h3></div>
                <p className="mt-2 text-sm leading-6 text-teal-50/85">Uma solução personalizada para escolas e cursinhos, com gestão de turmas, simulados próprios e relatórios institucionais.</p>
                <p className="mt-2 text-sm font-bold text-[#9DEBDD]">A partir de {money(enterpriseBase)} por aluno/mês</p>
              </div>
              <Link to="/planos?view=enterprise#proposta-institucional" state={{ view: "enterprise" }} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#9DEBDD] px-5 text-sm font-bold text-[#073D3B] transition hover:bg-[#BCF5EB]">Solicitar proposta <ArrowRight className="size-4" /></Link>
            </article>
          </div>
        </section>

        {/* Perguntas frequentes */}
        <section id="perguntas" className="relative mx-auto w-full max-w-7xl border-t border-dotted border-teal-100 px-5 py-12 sm:px-8 sm:py-16 xl:px-12 2xl:max-w-360"><div className="grid gap-10 lg:grid-cols-[.72fr_1.28fr] lg:gap-16">
        <div><div className={markups.replace("w-[148px]","w-[190px]")+" whitespace-nowrap"}>Perguntas frequentes</div><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Dúvidas antes de começar?</h2><p className="mt-4 max-w-sm text-sm leading-6 text-slate-600 sm:text-base">Entenda como o Vestibule funciona para alunos, escolas, cursinhos e equipes pedagógicas.</p></div>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{faqs.map((faq,index)=><details name="vestibule-faq" key={faq.question} className={"group p-5 sm:px-6 "+(index>0?"border-t border-slate-200":"")}><summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-semibold text-slate-950 sm:text-base [&::-webkit-details-marker]:hidden"><span>{faq.question}</span><ChevronDown className="mt-0.5 size-5 shrink-0 text-teal-800 transition group-open:rotate-180"/></summary><p className="mt-3 pr-6 text-sm leading-6 text-slate-500">{faq.answer}</p></details>)}</div>
      </div></section>
      </main>

      <Footer />
    </div>
  );
};

export default LandingPage;
