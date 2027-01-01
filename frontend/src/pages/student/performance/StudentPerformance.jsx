import ContextSupportLink from "../../../components/ui/ContextSupportLink";
import DataSkeleton from "../../../components/ui/DataSkeleton";
import api from "../../../services/api";
import {useInfiniteList} from "../../../services/useInfiniteList";
import InfiniteListFooter from "../../../components/ui/InfiniteListFooter";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, BookOpen, CalendarDays, ChevronRight, RefreshCw, Sparkles, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import CardSkeleton from "../../../components/ui/CardSkeleton";
import {TriPerformance} from "../../../components/student/simulations/TriScorePanel";
import { getStudentResults } from "../../../services/dashboard/callDashboard";
import { planRank, planThemes, formatPercent, formatDuration, formatDate } from "../../../services/performace/servicesPerformace";

const clamp = (number) => Math.min(100, Math.max(0, Number(number) || 0));
const simulationsPath = "/student/simulados";
const card = "rounded-[1.75rem] border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur-xl sm:rounded-4xl sm:p-5 xl:p-6 2xl:p-7";
const sideGrid = "grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_28rem] min-[2200px]:grid-cols-[minmax(0,1fr)_32rem]";
const heading = "text-xl font-bold text-blue-950 2xl:text-2xl";
const accent = (theme) => ({ color: theme.dark, backgroundColor: theme.tint, borderColor: theme.border });

// eslint-disable-next-line no-unused-vars
const EmptyState = ({ title, children, theme, icon: Icon = BookOpen, action = true }) => (
  <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-7 text-center">
    <Icon className="size-6" style={{color:theme.dark}}/>
    <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500">{children}</p>
    {action && <Link to={simulationsPath} className="mt-4 inline-flex items-center gap-2 text-sm font-bold" style={{ color: theme.dark }}>Explorar simulados <ArrowRight className="size-4" /></Link>}
  </div>
);

const SectionTitle = ({ title, subtitle }) => <div className="mb-5"><h2 className={heading}>{title}</h2><p className="mt-1 text-sm leading-relaxed text-slate-500">{subtitle}</p></div>;

function MonthlySection({ monthly, theme }) {
  const current = monthly?.current;
  const previous = monthly?.previous;
  if (!current || !previous) return <section className={card+" flex min-w-0 flex-col"}><SectionTitle title="Leitura mensal" subtitle="Comparação do mês atual com o anterior." /><EmptyState theme={theme} title="Sem comparação disponível" icon={CalendarDays}>Conclua simulados para acompanhar a evolução ao longo dos meses.</EmptyState></section>;
  const fields = [
    { label:"Simulados concluídos", key:"attempts", format: (n) => n ?? 0, change:(n) => String(n ?? 0) },
    { label:"Taxa de acerto", key:"averageHitRate", format:formatPercent, change:(n) => `${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits:1 })} p.p.` },
    { label:"Tempo registrado", key:"durationSeconds", format:formatDuration, change:(n) => formatDuration(Math.abs(n)) },
  ];
  const completeComparison = current.attempts > 0 && previous.attempts > 0;
  return <section className={card+" flex min-w-0 flex-col"}>
    <SectionTitle title="Leitura mensal" subtitle="Seu progresso neste mês em relação ao mês anterior, conforme resultados registrados." />
    <div className="grid flex-1 gap-3 xl:grid-rows-3">
      {fields.map(({ label,key,format,change }) => {
        const delta = monthly.delta?.[key];
        const canCompare = key !== "averageHitRate" || completeComparison;
        const valid = canCompare && delta != null && Number.isFinite(Number(delta));
        const up = Number(delta) > 0;
        const down = Number(delta) < 0;
        return <div key={key} className="flex min-w-0 flex-col justify-center rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <p className="text-sm font-semibold text-slate-700">{label}</p>
          <p className="mt-3 text-2xl font-bold text-slate-900">{format(current[key])}</p>
          <p className="mt-1 text-xs text-slate-500">Anterior: {format(previous[key])}</p>
          <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold" style={{ color: valid && up ? "#047857" : valid && down ? "#B45309" : "#64748B" }}>
            {valid ? <>{up ? <ArrowUpRight className="size-3.5" /> : down ? <ArrowDownRight className="size-3.5" /> : null}{up ? "+" : down ? "−" : ""}{change(Math.abs(delta))}</> : "Sem base comparável"}
          </span>
        </div>;
      })}
    </div>
  </section>;
}

function SubjectsSection({ subjects, theme, data, paid }) {
  const percentage = data.averageHitRate;
  return <article className={card+" flex min-h-0 flex-col"}>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div><h2 className={heading}>{paid ? "Acerto por matéria" : "Acerto geral"}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{paid ? "Todas as questões das suas tentativas pessoais concluídas, agrupadas por matéria. Questões sem classificação aparecem em Geral." : "Acompanhe seu aproveitamento real nos simulados concluídos."}</p></div>
      <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-bold" style={accent(theme)}><BarChart3 className="size-4"/> {formatPercent(percentage)} • {data.totalCorrect ?? 0} de {data.totalQuestions ?? 0} questões</span>
    </div>
    {!paid && data.completedAttempts ? <div className="mt-6 space-y-5">{[
  {title:"Questões corretas", count:data.totalCorrect ?? 0, color:"#16A34A"},
  {title:"Questões respondidas incorretamente", count:Math.max(0,(data.totalAnswered ?? 0)-(data.totalCorrect ?? 0)), color:"#DC2626"},
  {title:"Questões em branco", count:Math.max(0,(data.totalQuestions ?? 0)-(data.totalAnswered ?? 0)), color:"#64748B"}
].map(item => { const fraction=data.totalQuestions ? item.count/data.totalQuestions*100 : 0; return <div key={item.title}><div className="mb-2 flex items-center justify-between gap-3"><div><strong className="text-sm font-bold text-blue-950">{item.title}</strong><p className="mt-0.5 text-xs text-slate-500">{item.count} de {data.totalQuestions ?? 0}</p></div><span className="text-sm font-bold" style={{color:item.color}}>{formatPercent(fraction)}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{width:clamp(fraction)+"%",backgroundColor:item.color}}/></div></div>;})}</div> : !subjects.length ? <div className="mt-6"><EmptyState theme={theme} title={paid ? "Ainda não há resultados por matéria" : "Ainda não há resultados"} icon={BarChart3}>Os resultados aparecem depois que você concluir simulados.</EmptyState></div> :
      <div className="mt-6 min-h-0"><p className="mb-5 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600"><strong>Total geral:</strong> {data.totalCorrect ?? 0} de {data.totalQuestions ?? 0} questões · {formatPercent(percentage)}. Cada linha abaixo é uma parte desse total.</p><div className="space-y-5">
        {subjects.map((subject, i) => {
          const percent = clamp(subject.percent);
          const color = percent >= 90 ? "#16A34A" : percent >= 75 ? "#2563EB" : percent >= 60 ? "#EA580C" : percent >= 40 ? "#CA8A04" : "#DC2626";
          return <div key={subject.name || i}>
            <div className="mb-2 flex items-center justify-between gap-3"><div><strong className="text-sm font-bold text-blue-950">{subject.unclassified ? "Geral · sem matéria informada" : subject.name}</strong><p className="mt-0.5 text-xs font-medium text-slate-500">{subject.totalQuestions != null ? `${subject.totalCorrect ?? 0} de ${subject.totalQuestions} questões corretas` : `${subject.totalSimulations ?? 0} simulados`}{subject.blankAnswers > 0 ? ` · ${subject.blankAnswers} em branco` : ""}</p></div><span className="text-sm font-bold" style={{color}}>{formatPercent(subject.percent)}</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={subject.name} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full" style={{width:`${percent}%`, backgroundColor:color}}/></div>
          </div>;
        })}
      </div></div>}
  </article>;
}

function Summary({ subjects, data, theme, paid }) {
  const sorted = subjects.filter(s => !s.unclassified).sort((a,b) => Number(b.percent) - Number(a.percent));
  const best = sorted[0];
  const worst = sorted.at(-1);
  const percentage = data.averageHitRate;
  const nextGoal = percentage == null ? "Nenhum resultado ainda" : percentage >= 95 ? "Mantenha esse desempenho!" : `Superar ${percentage >= 80 ? 95 : percentage >= 60 ? 80 : percentage >= 40 ? 60 : 40}% de acertos`;
  return <aside className="grid gap-4">
    <article className={card}>
      <div className="flex items-start justify-between gap-4"><div><h2 className={heading}>Resumo</h2><p className="mt-1 text-sm leading-6 text-slate-500">Leitura rápida do momento atual.</p></div></div>
      <div className="mt-5 space-y-3">
        <div className="rounded-3xl p-4" style={accent(theme)}><p className="text-sm font-bold text-blue-950">{paid ? "Melhor matéria" : "Questões corretas"}</p><p className="mt-1 text-xs font-semibold">{!paid ? (data.totalCorrect ?? 0) + " de " + (data.totalQuestions ?? 0) : best ? `${best.name} · ${formatPercent(best.percent)}` : data.completedAttempts ? "Sem matéria identificada" : "Nenhum resultado ainda"}</p></div>
        <div className="rounded-3xl bg-slate-50 p-4"><p className="text-sm font-bold text-blue-950">{paid ? "Precisa revisar" : "Questões respondidas"}</p><p className="mt-1 text-xs font-semibold text-slate-500">{!paid ? (data.totalAnswered ?? 0) + " de " + (data.totalQuestions ?? 0) : worst ? (Number(worst.percent) < 100 ? `${worst.name} · ${formatPercent(worst.percent)}` : "Mantenha a prática nas matérias") : data.completedAttempts ? "Sem matéria identificada" : "Nenhum resultado ainda"}</p></div>
        <div className="rounded-3xl p-4" style={accent(theme)}><p className="text-sm font-bold text-blue-950">Próxima meta</p><p className="mt-1 text-xs font-semibold">{nextGoal}</p></div>
      </div>
    </article>
    <article className="student-editorial-header overflow-hidden rounded-[1.75rem] border p-5 text-white shadow-sm sm:rounded-4xl 2xl:p-6">
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-white/55">Resultado atual</p><strong className="mt-2 block text-5xl font-bold tracking-tight text-white 2xl:text-6xl">{formatPercent(percentage)}</strong><p className="mt-1 text-sm font-semibold text-white/60">{data.completedAttempts ? "Taxa de acerto registrada" : "Nenhum resultado ainda"}</p></div><Target className="mt-1 size-5 shrink-0 text-white/60"/></div>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{width:`${clamp(percentage)}%`, backgroundColor:theme.color}} /></div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-xs"><div><p className="text-white/55">Simulados</p><strong className="mt-1 block text-lg">{data.completedAttempts ?? 0}</strong></div><div><p className="text-white/55">Acertos</p><strong className="mt-1 block text-lg">{data.totalCorrect ?? 0}</strong></div><div><p className="text-white/55">Tempo</p><strong className="mt-1 block text-sm">{formatDuration(data.durationSeconds)}</strong></div></div>
    </article>
  </aside>;
}

function History({ list, theme, paid }) {
  const history=list.items;
  return <article className={card}>
    {paid && <span className="text-xs font-bold uppercase tracking-[.2em]" style={{color:theme.dark}}>Análise {theme.name}</span>}
    <h2 className={`${heading} ${paid ? "mt-2" : ""}`}>Histórico dos últimos resultados</h2>
    <p className="mt-1 text-sm leading-6 text-slate-500">Cada cartão corresponde a uma tentativa pessoal concluída, incluindo os acertos, o total de questões e o tempo registrado.</p>
    {list.loading ? <DataSkeleton label="Carregando histórico..." /> : list.error ? <p role="alert" className="mt-5 text-sm text-rose-700">{list.error} <button onClick={list.retry} className="underline">Tentar novamente</button></p> : !history.length ? <div className="mt-6"><EmptyState theme={theme} title="Nenhum resultado ainda">Conclua um simulado para começar a construir seu histórico.</EmptyState></div> :
      <div className="mt-5 grid max-h-[34rem] auto-rows-max gap-3 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-2 lg:grid-cols-3 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200">
        {history.map((item,i) => <article key={item.id ?? i} className="flex flex-col rounded-3xl border bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md" style={{borderColor:theme.border}}>
          <div className=""><h3 className="line-clamp-2 text-sm font-bold leading-5 text-blue-950">{item.title}</h3><p className="mt-1 text-xs font-medium text-slate-500">{formatDate(item.finishedAt)}</p></div>
          <div className="mt-3"><p className="text-xs font-bold text-slate-500">Aproveitamento bruto</p><strong className="mt-1 block text-2xl font-bold text-blue-950">{formatPercent(item.percentage)}</strong><p className="mt-1 text-xs text-slate-500">{item.totalQuestions != null ? `${item.totalCorrect ?? 0} de ${item.totalQuestions} acertos · ` : ""}{formatDuration(item.durationSeconds)}</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{width:`${clamp(item.percentage)}%`,backgroundColor:theme.color}}/></div></div>
          {item.publicId && <Link to={`${simulationsPath}/${item.publicId}/${item.id || "resultado"}`} className="mt-3 inline-flex items-center gap-1 self-start text-xs font-bold" style={{color:theme.dark}}>Ver resultado <ChevronRight className="size-4"/></Link>}
        </article>)}
        <div className="col-span-full"><InfiniteListFooter list={list}/></div>
      </div>}
  </article>;
}

function Recommendations({ recommendations, theme }) {
  const priority = { high:["Prioridade alta","bg-rose-50 text-rose-700"], medium:["Prioridade média","bg-amber-50 text-amber-700"], low:["Manutenção","bg-emerald-50 text-emerald-700"] };
  return <section className={card}>
    <div className="mb-5"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.2em]" style={{color:theme.dark}}>Inteligência Premium</p><h2 className={heading}>Recomendações inteligentes</h2><p className="mt-1 text-sm text-slate-500">Orientações personalizadas com base nos seus acertos, erros e respostas em branco.</p></div></div>
    {!recommendations.length ? <EmptyState theme={theme} title="Nenhuma recomendação acionável por enquanto" icon={Sparkles}>Conclua mais simulados; usaremos os resultados reais para indicar seus próximos passos.</EmptyState> :
      <div className="grid items-stretch gap-3 lg:grid-cols-3">{recommendations.map((recommendation) => {
        const [label, badge] = priority[recommendation.priority] || priority.low;
        return <article key={recommendation.id} className="flex flex-col rounded-3xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md md:p-5" style={{borderColor:theme.border}}>
          <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge}`}>{label}</span>{recommendation.sampleSize === "limited" && <span className="text-xs text-slate-500">Amostra limitada</span>}</div>
          <h3 className="mt-3 font-bold text-slate-900">{recommendation.title}</h3>
          {[recommendation.subject, recommendation.topic].some(Boolean) && <p className="mt-1 text-xs font-semibold" style={{ color:theme.dark }}>{[recommendation.subject,recommendation.topic].filter(Boolean).join(" · ")}</p>}
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{recommendation.description}</p>
          <div className="my-3 rounded-xl border p-3" style={accent(theme)}><p className="text-xs font-bold uppercase tracking-wider">Próximo passo</p><p className="mt-1 text-sm">{recommendation.action}</p></div>
          <p className="mb-3 text-xs text-slate-500">{recommendation.affectedQuestions != null ? `${recommendation.affectedQuestions} questões relacionadas` : ""}{recommendation.percentage != null ? ` · ${formatPercent(recommendation.percentage)} de acerto` : ""}</p>
          <Link to={simulationsPath} className="mt-auto flex items-center gap-1 self-start text-sm font-bold" style={{ color:theme.dark }}>Encontrar simulados <ChevronRight className="size-4" /></Link>
        </article>;
      })}</div>}
  </section>;
}

function Upgrade({ to }) {
  const pro = to === "pro";
  const next = planThemes[to];
  return <section className="overflow-hidden rounded-[1.75rem] border border-slate-200 p-4 shadow-sm sm:rounded-4xl sm:p-5 xl:p-6" style={{ borderColor:next.border, background:`linear-gradient(120deg, #fff 0%, ${next.tint} 100%)` }}>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3"><div><p className="text-xs font-bold uppercase tracking-wider" style={{color:next.dark}}>Vestibule {next.name}</p><h2 className="mt-1 text-lg font-bold text-slate-900">{pro ? "Entenda sua evolução" : "Estude com mais estratégia"}</h2><p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">{pro ? "Desbloqueie o comparativo mensal, a análise por matéria e a estimativa TRI de provas ENEM elegíveis." : "Receba recomendações inteligentes, prioridades de revisão e ações personalizadas com base no seu histórico."}</p></div></div>
      <Link to="/planos" className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white ${next.button}`}>Conhecer {next.name}<ArrowRight className="size-4" /></Link>
    </div>
  </section>;
}

export default function StudentPerformance() {
  const { student } = useOutletContext();
  const contextPlan = student?.planActive?.toLowerCase() || "free";
  const [revision, setRevision] = useState(0);
  const requestKey = JSON.stringify([student?.id, contextPlan, revision]);
  const [resultState, setResultState] = useState({key:null,data:null,error:false});
  const data = resultState.key === requestKey ? resultState.data : null;
  const error = resultState.key === requestKey && resultState.error;
  const currentPlan = data ? (planRank[data.plan] ? data.plan : "free") : contextPlan;
  const theme = planThemes[currentPlan] || planThemes.free;
  const rank = planRank[currentPlan] || planRank.free;
  useEffect(() => {
    let active = true;
    if (!student?.id) return;
    getStudentResults().then((result) => { if (active) setResultState({key:requestKey,data:result,error:false}); }).catch(() => {if (active) setResultState({key:requestKey,data:null,error:true});});
    return () => {active = false;};
  }, [student?.id, requestKey]);
  const historyList=useInfiniteList({api,path:student?.id?"/student/results/history":null,identityKey:requestKey,errorText:()=>"Não foi possível carregar o histórico."});
  const subjects = Array.isArray(data?.subjectsPerformance) ? data.subjectsPerformance : [];
  const recommendations = Array.isArray(data?.recommendations) ? data.recommendations : [];
  return <div className="relative mx-auto flex w-full max-w-450 flex-col gap-4 px-3 py-3 sm:px-5 sm:py-4 lg:px-6 xl:gap-5 xl:px-6 xl:py-5 2xl:px-8 2xl:py-7 min-[2200px]:max-w-495 min-[2200px]:px-10">
    <header className="student-editorial-header flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 sm:p-6"><div><p className="text-xs font-semibold student-editorial-accent">Análise de estudos · {theme.name}</p><h1 className="mt-2 text-3xl font-extrabold student-editorial-title">Seu desempenho</h1><p className="mt-1 text-sm student-editorial-copy">Cada questão respondida mostra um pouco mais da sua evolução.</p></div><Link to={simulationsPath} className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white ${theme.button}`}>Explorar simulados <ArrowRight className="size-4" /></Link></header>
    <div className="flex justify-end"><ContextSupportLink category="DESEMPENHO"/></div>
    {error ? <div className={card}><h2 className={heading}>Não conseguimos carregar os resultados.</h2><p className="mt-1 text-sm text-slate-600">Tente novamente em instantes.</p><button className="mt-4 flex items-center gap-2 text-sm font-bold" style={{color:theme.dark}} onClick={() => setRevision(n=>n+1)}><RefreshCw className="size-4" /> Tentar novamente</button></div> : !data ? <CardSkeleton layout="performance" showHeader={false} /> : <>
      {rank>=planRank.pro&&<TriPerformance series={data.triByArea||[]} detail color={theme.dark}/>}
      <section className={sideGrid.replace("items-start", "items-stretch")}><SubjectsSection subjects={subjects} data={data} theme={theme} paid={rank >= planRank.pro}/><Summary subjects={subjects} data={data} theme={theme} paid={rank >= planRank.pro}/></section>
      <section className={rank >= planRank.pro ? sideGrid.replace("items-start", "items-stretch") : ""}><History list={historyList} theme={theme} paid={rank >= planRank.pro}/>{rank >= planRank.pro && <MonthlySection monthly={data.monthly} theme={theme}/>}</section>
      {rank === planRank.premium && <Recommendations recommendations={recommendations} theme={theme}/>}
      {rank === planRank.free && <Upgrade to="pro" />}
      {rank === planRank.pro && <Upgrade to="premium" />}
      <p className="text-xs leading-relaxed text-slate-500"><strong>Sobre suas métricas:</strong> {rank>=planRank.pro ? "O percentual geral é o total de respostas corretas dividido pelo total de questões de todas as tentativas pessoais concluídas, incluindo as em branco e os retestes. A TRI usa parâmetros oficiais somente em provas ENEM elegíveis; é uma estimativa distinta do percentual bruto." : "O percentual geral é o total de respostas corretas dividido pelo total de questões de todas as suas tentativas pessoais concluídas, incluindo as em branco. A análise por matéria, a comparação mensal e a TRI do ENEM são exclusivas dos planos Pro e Premium."}</p>
    </>}
  </div>;
}
