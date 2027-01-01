
/* Componentes */
import Header from "../../components/ui/Header";
import Footer from "../../components/ui/Footer";
import HeroMockup from "../../components/ui/HeroMockup";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import ProductDemo from "../../components/ui/ProductDemo";
import { CatalogHeroStats } from "../../components/ui/CatalogBrandStrip";
import { usePublicCatalogSummary } from "../../services/usePublicCatalogSummary";

/* Icons */
import { ChevronRight, Building2, GraduationCap, School, ChevronDown, ArrowRight, ArrowUpRight, Target, BarChart3, ListChecks, CalendarDays, FilePenLine } from "lucide-react";

/* Services */
import { recursos } from "../../services/recursos";
import IndividualPlanCards from "../../components/ui/IndividualPlanCards";
import { enterpriseBase, money } from "../../services/pricing";
import { faqs } from "../../services/faqs";
import { Link } from "react-router-dom";
import { usePublicFeatures } from "../../services/usePublicFeatures";

const solutions = [
  {key:"student", Icon:GraduationCap, label:"Para estudantes e concurseiros", headline:"Sua preparação, com direção.", description:"Treine com simulados, acompanhe sua evolução e entenda exatamente onde melhorar.", items:[["Metas","Acompanhe seu progresso."],["Revisão","Identifique conteúdos que precisam de atenção."],["Simulados","Treine com foco e clareza."]], button:"Começar a estudar",to:"/signup"},
  {key:"institution", Icon:School, label:"Para escolas e cursinhos", headline:"Resultados que orientam decisões.",description:"Crie simulados, acompanhe turmas e transforme resultados em decisões pedagógicas.",items:[["Turmas","Organize alunos por grupos."],["Provas","Crie e aplique simulados."],["Relatórios","Visualize resultados com clareza."]],button:"Solicitar acesso institucional",to:"/planos",state:{view:"enterprise"}},
];

const primaryBtn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800";

const LandingPage = () => {
  const {essayAiAvailable,verified:essayFeatureVerified} = usePublicFeatures();
  const essayCorrection=essayFeatureVerified&&essayAiAvailable;
  const catalogSummary = usePublicCatalogSummary();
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
                Vestibulares e concursos, rumo à sua{" "}
                <span className="text-[#087E76]">aprovação.</span>
              </h1>

              <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-slate-500 sm:mt-5 sm:max-w-lg sm:text-base sm:leading-7 xl:mx-0 2xl:text-lg 2xl:leading-8">
                Do ENEM às seleções públicas, pratique com simulados, acompanhe seus acertos e evolua a cada questão.
              </p>

              <CatalogHeroStats summary={catalogSummary} />

              <div className="mt-5 flex w-full flex-col items-center gap-3 sm:mt-6 sm:flex-row sm:justify-center xl:justify-start">
                <Link
                  to="/signup"
                  className="flex w-full items-center justify-center rounded-full bg-[#087E76] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-[#076961] sm:w-fit sm:px-6"
                >
                  Começar a estudar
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
      <ProductDemo/>
      <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border border-teal-100 bg-white px-5 py-4 sm:flex-row sm:items-center"><div><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Preparação para o ENEM</p><h3 className="mt-1 text-lg font-bold text-[#102b3b]">Nota TRI estimada</h3><p className="mt-1 text-sm leading-6 text-slate-600">Acompanhe sua TRI estimada nos simulados ENEM compatíveis, nos planos Pro e Premium.</p></div><Link to="/signup" className={primaryBtn}>Começar a praticar <ArrowRight className="size-4"/></Link></div>
    </div>
  </section>

      <section id="como-funciona" className="scroll-mt-24 border-b border-teal-100 bg-white py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12 2xl:max-w-360">
          <div className="grid items-end gap-5 border-b border-teal-100 pb-8 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
            <div><span className={markups.replace("w-[148px]","w-[185px]")}>Da prática à evolução</span><h2 className="mt-4 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight text-[#102b3b] sm:text-4xl lg:text-5xl">Cada questão é um passo rumo à sua aprovação.</h2></div>
            <p className="max-w-xl text-sm leading-7 text-slate-600 sm:text-base">Preparar-se para o ENEM, vestibulares ou concursos não é apenas responder mais questões. É entender o que você já domina, identificar o que precisa reforçar e estudar com propósito. O Vestibule conecta cada etapa dessa jornada.</p>
          </div>
          <ol className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-9">
            {[
              {title:"Defina sua meta",text:"Escolha seu objetivo e acompanhe a evolução da sua preparação.",Icon:Target},
              {title:"Pratique com simulados",text:"Encontre provas e questões que façam sentido para seus estudos.",Icon:ListChecks},
              {title:"Entenda seu desempenho",text:"Veja seus resultados por matéria e acompanhe sua evolução.",Icon:BarChart3},
              {title:"Estude com estratégia",text:"Use os resultados para priorizar o conteúdo que precisa de atenção.",Icon:CalendarDays},
            ].map((step,i)=><li key={step.title} className="min-w-0 border-b border-slate-100 py-6 last:border-b-0 sm:nth-last-[-n+2]:border-b-0 lg:border-b-0 lg:pt-8 lg:pb-0"><div className="flex items-center justify-between"><span aria-hidden="true" className="text-3xl font-extrabold tracking-tight tabular-nums text-[#087E76]/55">{String(i+1).padStart(2,"0")}</span><step.Icon aria-hidden="true" className="size-5 text-[#087E76]" strokeWidth={1.8}/></div><h3 className="mt-4 text-base font-bold tracking-tight text-[#102b3b] sm:text-lg">{step.title}</h3><p className="mt-2 max-w-[28ch] text-sm leading-6 text-slate-600">{step.text}</p></li>)}
          </ol>
        </div>
      </section>

      <section id="solucoes" className="scroll-mt-24 relative mx-auto flex w-full max-w-7xl flex-col justify-center px-5 py-12 sm:px-8 sm:py-16 xl:px-12 2xl:max-w-360"><div className={markups}>Soluções</div><div className="mt-4 flex flex-col items-start gap-3"><h2 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Para quem estuda.<br/>Para quem acompanha.</h2><p className="max-w-xl text-sm leading-6 text-slate-500 sm:text-base">Uma plataforma, dois caminhos para transformar a preparação em progresso.</p></div>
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

      <section id="recursos" className="scroll-mt-24 border-y border-slate-100 bg-slate-50/75 py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12 2xl:max-w-360"><div className={markups}>Recursos</div><h2 className="mt-4 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Mais foco.<br/>Menos distrações.</h2><p className="mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">Ferramentas para estudar, visualizar resultados e organizar o acompanhamento pedagógico em um só lugar.</p>
          <div className="mt-10 grid grid-cols-1 gap-0 overflow-hidden rounded-2xl border border-slate-200 bg-white sm:grid-cols-2 lg:grid-cols-3">
            {recursos.map((r,index)=><article key={r.title} className={"min-w-0 p-6 sm:p-8 "+(index!==recursos.length-1?"border-b border-slate-100":"")+" sm:border-r lg:border-r"}><div className="flex items-center justify-between gap-3"><r.Icon className="size-6 text-teal-800" strokeWidth={1.8}/><span className="text-xs font-semibold tracking-widest text-slate-400">{String(index+1).padStart(2,"0")}</span></div><h3 className="mt-5 text-lg font-bold tracking-tight">{r.title}</h3><p className="mt-2 max-w-xs text-sm leading-6 text-slate-500">{r.description}</p></article>)}
          </div>
          <article className="relative isolate mt-6 overflow-hidden rounded-2xl border border-teal-100 bg-[#073D3B] p-6 text-white sm:p-8">
            <BrandMotionLines dark className="-z-10"/>
            <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]"><div className="max-w-2xl"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#9DEBDD]"><FilePenLine className="size-5"/> Vestibule Premium</p><h3 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{essayCorrection?"Prática de redação e avaliação estimada.":"Pratique sua redação."}</h3><p className="mt-3 max-w-xl text-sm leading-7 text-teal-50/90 sm:text-base">{essayCorrection?"Receba um tema diário e solicite uma avaliação estimada por competência.":"Receba um tema original por dia, escreva no editor e acompanhe seu histórico."}</p></div><Link to="/checkout/premium" className="inline-flex min-h-12 w-fit items-center justify-center gap-2 rounded-xl bg-[#9DEBDD] px-5 py-3 text-sm font-bold text-[#073D3B] transition hover:bg-[#BCF5EB]">Conhecer o Premium <ArrowRight className="size-4"/></Link></div>
          </article>
        </div>
      </section>

      <section
          id="planos"
          className="relative mx-auto flex w-full max-w-7xl scroll-mt-24 flex-col justify-center border-t border-dotted border-teal-100 px-5 py-12 sm:px-8 sm:py-16 xl:px-12 2xl:max-w-360"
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
            <div className="mx-auto max-w-5xl"><IndividualPlanCards landing /></div>
            <p className="mt-5 text-center text-sm text-slate-500">Todos os valores dos planos individuais são mensais.</p>
            <article className="relative isolate mt-5 flex flex-col justify-between gap-4 overflow-hidden rounded-3xl bg-[#073D3B] p-5 text-white sm:flex-row sm:items-center sm:p-6">
              <BrandMotionLines dark className="-z-10"/>
              <div className="min-w-0">
                <div className="flex items-center gap-3"><Building2 className="size-6 text-[#9DEBDD]" aria-hidden="true" /><h3 className="text-lg font-bold text-white">Institucional</h3></div>
                <p className="mt-2 text-sm leading-6 text-teal-50/85">Uma solução personalizada para escolas e cursinhos, com gestão de turmas, uma modalidade de avaliação à escolha e recursos opcionais.</p>
                <p className="mt-2 text-sm font-bold text-[#9DEBDD]">A partir de {money(enterpriseBase)} por aluno/mês · Mínimo de 20 alunos · Plano anual com desconto</p>
              </div>
              <Link to="/planos?view=enterprise#proposta-institucional" state={{ view: "enterprise" }} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#9DEBDD] px-5 text-sm font-bold text-[#073D3B] transition hover:bg-[#BCF5EB]">Solicitar proposta <ArrowRight className="size-4" /></Link>
            </article>
          </div>
        </section>

        {/* Perguntas frequentes */}
        <section id="perguntas" className="scroll-mt-24 relative mx-auto w-full max-w-7xl border-t border-dotted border-teal-100 px-5 py-12 sm:px-8 sm:py-16 xl:px-12 2xl:max-w-360"><div className="grid gap-10 lg:grid-cols-[.72fr_1.28fr] lg:gap-16">
        <div><div className={markups.replace("w-[148px]","w-[190px]")+" whitespace-nowrap"}>Perguntas frequentes</div><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Dúvidas antes de começar?</h2><p className="mt-4 max-w-sm text-sm leading-6 text-slate-600 sm:text-base">Entenda como o Vestibule funciona para alunos, escolas, cursinhos e equipes pedagógicas.</p></div>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{faqs.map((faq,index)=><details name="vestibule-faq" key={faq.question} className={"group p-5 sm:px-6 "+(index>0?"border-t border-slate-200":"")}><summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-semibold text-slate-950 sm:text-base [&::-webkit-details-marker]:hidden"><span>{faq.question}</span><ChevronDown className="mt-0.5 size-5 shrink-0 text-teal-800 transition group-open:rotate-180"/></summary><p className="mt-3 pr-6 text-sm leading-6 text-slate-500">{faq.answer}</p></details>)}</div>
      </div></section>
      </main>

      <Footer />
    </div>
  );
};

export default LandingPage;
