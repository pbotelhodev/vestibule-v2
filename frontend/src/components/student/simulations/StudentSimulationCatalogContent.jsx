import BrandMotionLines from "../../ui/BrandMotionLines";
import FreeAttemptOptions from "../dashboard/FreeAttemptOptions";
import InfiniteListFooter, { InfinitePageSize } from "../../ui/InfiniteListFooter";
import DataSkeleton from "../../ui/DataSkeleton";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  LockKeyhole,
  Search,
  X,
} from "lucide-react";

import { planThemesSimulation } from "../../../services/simulations/planTheme";
import SimulationCard from "./SimulationCard";


const catalogSubjects=[
  ["all","Todas as matérias"],["ENEM","ENEM"],["ARTE","Arte"],["BIOLOGIA","Biologia"],
  ["EDUCACAO_FISICA","Educação Física"],["ENSINO_RELIGIOSO","Ensino Religioso"],["ESPANHOL","Espanhol"],
  ["FILOSOFIA","Filosofia"],["FISICA","Física"],["GEOGRAFIA","Geografia"],["HISTORIA","História"],
  ["INGLES","Inglês"],["MATEMATICA","Matemática"],["PORTUGUES","Português"],["PROJETO_DE_VIDA","Projeto de Vida"],["QUIMICA","Química"],
  ["SOCIOLOGIA","Sociologia"],["TECNOLOGIA","Tecnologia"],["GERAL","Geral"],
];
const selectClass="h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 sm:w-auto";

const StudentSimulationCatalogContent = ({ student, simulations = [], quota, counts = {all:0,available:0,done:0,locked:0}, list, query, setQuery, activeFilter, setActiveFilter, subject, setSubject, sort, setSort, planFilter, setPlanFilter, examType, setExamType }) => {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const planKey = quota?.plan ?? simulations.find(s => s.attemptPlan)?.attemptPlan ?? student?.planActive?.toLowerCase() ?? "free";

  const currentPlan = planThemesSimulation[planKey] ? planKey : "free";

  const theme = planThemesSimulation[currentPlan];
  const selectedFilter = currentPlan === "premium" && activeFilter === "locked" ? "all" : activeFilter;
  const filters = [
    { id: "all", label: "Todos" },
    { id: "available", label: "Disponíveis" },
    { id: "done", label: "Finalizados" },
    ...(currentPlan !== "premium" ? [{ id: "locked", label: "Bloqueados" }] : []),
  ];
  const visibleSimulations = simulations;
  const resetSearch = () => { setQuery(""); setActiveFilter("all"); setSubject("all"); setSort("mixed"); setPlanFilter("all"); setExamType("all"); };
  const hasInstitutional = simulations.some(simulation=>simulation.institutional===true);
  const hasQuotaBlockedPersonal = simulations.some(simulation=>!simulation.institutional&&simulation.monthlyBlocked);

  return (
    <div className="mx-auto w-full max-w-450 space-y-5 pb-8 md:space-y-6">
      {quota?.institutionSimulationSource&&<div role="status" className="rounded-xl border border-teal-100 bg-[#f4faf8] px-4 py-3 text-sm text-teal-900"><span className="font-semibold">Avaliações disponíveis: </span>{{PLATFORM:"Vestibule",OWN:"Simulados da instituição",BOTH:"Vestibule e instituição",NONE:"Nenhuma avaliação disponível no momento"}[quota.institutionSimulationSource]}{hasInstitutional&&<span className="block text-xs mt-1">As avaliações disponibilizadas pela sua escola não descontam suas tentativas pessoais.</span>}</div>}
      {/* Header */}
      <section className="student-editorial-header rounded-2xl border p-5 shadow-sm sm:p-6 xl:p-7 2xl:p-8">
        <BrandMotionLines dark className="-z-10"/>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
          <div className="min-w-0">
            <h1 className="max-w-3xl text-3xl font-bold leading-tight student-editorial-title sm:text-4xl 2xl:text-[42px]">
              Sua próxima conquista
              <span className="block student-editorial-accent">
                começa aqui.
              </span>
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-7 student-editorial-copy sm:text-base">
              Explore os simulados, coloque seus conhecimentos à prova e avance
              na sua preparação.
            </p>
          </div>

          <div className={`grid min-w-0 gap-1.5 sm:gap-3 xl:w-96 ${currentPlan === "premium" ? "grid-cols-2" : "grid-cols-3"}`}>
            <div className="min-w-0 rounded-xl border border-white/20 bg-white p-2 sm:p-4">
              <ClipboardList className={["size-5", theme.icon].join(" ")} />

              <strong className="mt-2 block text-xl font-bold text-blue-950 sm:mt-4 sm:text-2xl">
                {list.loading ? "—" : counts.available}
              </strong>

              <p className="mt-1 wrap-break-word text-[10px] font-medium text-slate-500 min-[390px]:text-xs">
                {currentPlan === "free" ? "Simulados disponíveis" : "Disponíveis"}
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-white/20 bg-white p-2 sm:p-4">
              <CheckCircle2 className="size-5 text-emerald-600" />

              <strong className="mt-2 block text-xl font-bold text-blue-950 sm:mt-4 sm:text-2xl">
                {counts.done}
              </strong>

              <p className="mt-1 wrap-break-word text-[10px] font-medium text-slate-500 min-[390px]:text-xs">
                Finalizados
              </p>
            </div>

            {currentPlan !== "premium" && (<div className="min-w-0 rounded-xl border border-white/20 bg-white p-2 sm:p-4">
              <LockKeyhole className="size-5 text-slate-400" />

              <strong className="mt-2 block text-xl font-bold text-blue-950 sm:mt-4 sm:text-2xl">
                {counts.locked}
              </strong>

              <p className="mt-1 wrap-break-word text-[10px] font-medium text-slate-500 min-[390px]:text-xs">
                Bloqueados
              </p>
            </div>)}
          </div>
        </div>
      </section>

      {currentPlan === "free" && (hasQuotaBlockedPersonal || hash === "#tentativas-extras") && <FreeAttemptOptions quota={quota} student={student} onPurchase={list.reload} />}
      {quota?.plan === "free" && (
        <section className="flex flex-col gap-3 rounded-xl border border-violet-100 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-blue-950">{quota.remaining === 0 ? "Limite pessoal mensal atingido" : "Suas tentativas pessoais deste mês"}</p>
            <p className="mt-1 text-xs text-slate-500">{quota.remaining === 0 ? "Confira opções de tentativa extra ou aguarde a renovação." : "O número de simulados disponíveis é o catálogo elegível, não o saldo de tentativas. Escolha quais deseja realizar."}</p>
          </div>
          <div className="w-full shrink-0 sm:w-56">
            <div className="flex justify-between gap-2 text-xs font-semibold text-violet-700"><span>{quota.used} de {quota.limit} {quota.limit===1?"utilizada":"utilizadas"}</span><span>{quota.monthlyRemaining??quota.remaining} {(quota.monthlyRemaining??quota.remaining)===1?"restante":"restantes"}</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-violet-100"><div className="h-full rounded-full bg-violet-600" style={{ width: `${Math.min(100, (quota.limit>0?quota.used / quota.limit:0) * 100)}%` }} /></div>
            {quota.purchasedCredits>0&&<p className="mt-1.5 text-right text-xs font-semibold text-emerald-700">+{quota.purchasedCredits} {quota.purchasedCredits===1?"tentativa extra":"tentativas extras"}</p>}{quota.resetsAt && <p className="mt-1.5 text-right text-[11px] text-slate-500">Renova em {new Date(quota.resetsAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>}
          </div>
        </section>
      )}

      {/* Simulados */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:p-6">
        <div className="mb-5">
          <h2 className="mt-2 text-xl font-bold text-blue-950 md:text-2xl">
            Explorar simulados
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Encontre a prova ideal para seu próximo treino.
          </p>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            className={[
              "flex h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 transition-colors focus-within:bg-white focus-within:ring-4 lg:max-w-sm",
              theme.focus,
            ].join(" ")}
          >
            <Search className="size-4 shrink-0 text-slate-400" />

            <input
              type="search"
              placeholder="Buscar por nome ou matéria..."
              aria-label="Buscar simulados"
              value={query}
              maxLength={120}
              onChange={(event) => setQuery(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" aria-label="Limpar busca" onClick={() => setQuery("")} className="grid size-7 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"><X className="size-4" /></button>
            )}
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2 pb-1 lg:justify-end lg:pb-0" role="group" aria-label="Filtrar simulados">
            {filters.map(filter => (
              <button
                key={filter.id}
                type="button"
                aria-pressed={selectedFilter === filter.id}
                onClick={() => setActiveFilter(filter.id)}
                className={["inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 sm:px-4", selectedFilter === filter.id ? theme.filter : `border-slate-200 bg-white text-slate-500 ${theme.filterHover}`].join(" ")}
              >
                {filter.label}{" "}<span className="rounded-full bg-slate-100/80 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-600">{counts[filter.id]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-4">
          <div className="grid w-full grid-cols-1 gap-3 min-[390px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap sm:items-end">
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-slate-500">
              Tipo de prova
              <select className={selectClass} value={examType} onChange={(event)=>setExamType(event.target.value)}>
                <option value="all">Todos</option>
                <option value="vestibulares">ENEM, vestibulares e treinos</option>
                <option value="concursos">Concursos</option>
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-slate-500">
              Matéria
              <select className={selectClass} value={subject} onChange={(event)=>setSubject(event.target.value)}>
                {catalogSubjects.map(([id,label])=><option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-slate-500">
              Plano
              <select className={selectClass} value={planFilter} onChange={(event)=>setPlanFilter(event.target.value)}>
                <option value="all">Todos os planos</option>
                <option value="FREE">Free</option>
                <option value="PRO">Pro</option>
                <option value="PREMIUM">Premium</option>
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-slate-500">
              Ordenar por
              <select className={selectClass} value={sort} onChange={(event)=>setSort(event.target.value)}>
                <option value="mixed">Variados</option>
                <option value="recent">Mais recentes</option>
              </select>
            </label>
          </div>
          <InfinitePageSize list={list}/>
        </div>
        <p className="mt-3 text-xs font-medium text-slate-500" role="status" aria-live="polite">{list.loading ? "Buscando simulados…" : `${list.total} ${list.total === 1 ? "simulado encontrado" : "simulados encontrados"}`}</p>
        <div className="mt-4">
          {list.loading ? <DataSkeleton variant="cards" count={4} label="Carregando simulados"/> : list.error ? <div role="alert" className="text-sm text-rose-700">{list.error} <button type="button" className="underline" onClick={list.retry}>Tentar novamente</button></div> : visibleSimulations.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visibleSimulations.map((simulation) => (
                <SimulationCard
                  onCard
                  key={simulation.publicId}
                  simulation={simulation}
                  studentPlan={currentPlan}
                />
              ))}
            </div>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
              <div
                className={[
                  "grid size-12 place-items-center rounded-xl border",
                  theme.iconBox,
                ].join(" ")}
              >
                <ClipboardList className="size-5" />
              </div>

              <h3 className="mt-4 text-base font-bold text-blue-950">
                Nenhum simulado encontrado
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {examType==="concursos"&&!counts.all ? "Ainda não há simulados de concursos publicados." : counts.all ? "Tente outro termo ou altere os filtros para encontrar a prova." : "Ainda não há simulados publicados no catálogo."}
              </p>
              {(counts.all > 0 || examType!=="all") && <button type="button" onClick={resetSearch} className={`mt-4 inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition ${theme.filter}`}><X className="size-4" /> Limpar pesquisa e filtros</button>}
            </div>
          )}
        </div>
        {!list.loading&&!list.error&&<InfiniteListFooter list={list} showPageSize={false}/>}
      </section>

      {/* Upgrade */}
      {currentPlan !== "premium" && (
        <section className={"flex min-w-0 flex-col gap-4 rounded-2xl border bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 "+(currentPlan==="pro"?"border-blue-100":"border-violet-100")}>
          <div className={"min-w-0 border-l-2 pl-4 "+(currentPlan==="pro"?"border-blue-500":"border-violet-500")}>
            <p className={"text-[11px] font-semibold uppercase tracking-wide "+theme.accent}>
              {currentPlan==="pro"?"Vestibule Premium":"Vestibule Pro e Premium"}
            </p>
            <h3 className="mt-1 text-base font-bold text-blue-950">
              {currentPlan==="pro"?"Refaça simulados e pratique redação diariamente":"Simulados ilimitados"}
            </h3>
            <p className="mt-1 text-sm leading-5 text-slate-500">
              {currentPlan==="pro"?"Novas tentativas, revisões exclusivas e prática diária de redação com editor e histórico.":"Estude sem limite mensal e acompanhe seu desempenho."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/planos")}
            className="inline-flex min-h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:w-auto"
          >
            <span className={"inline-flex items-center gap-2 "+theme.accent}>{currentPlan === "pro" ? "Conhecer Premium" : "Comparar planos"} <ArrowRight className="size-4" /></span>
          </button>
        </section>
      )}
    </div>
  );
};

export default StudentSimulationCatalogContent;
