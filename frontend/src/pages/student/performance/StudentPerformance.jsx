import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, BookOpen, CalendarDays, CheckCircle2, ChevronRight, Crown, RefreshCw, Sparkles, Target, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import CardSkeleton from "../../../components/ui/CardSkeleton";
import { getStudentResults } from "../../../services/dashboard/callDashboard";
import { planRank, planThemes, formatPercent, formatDuration, formatDate } from "../../../services/performace/servicesPerformace";

const clamp = (number) => Math.min(100, Math.max(0, Number(number) || 0));
const simulationsPath = "/student/simulados";
const card = "rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm shadow-slate-950/[.025]";
const heading = "text-lg font-bold tracking-tight text-slate-900";
const accent = (theme) => ({ color: theme.dark, backgroundColor: theme.tint, borderColor: theme.border });
// eslint-disable-next-line no-unused-vars
const IconBadge = ({ icon: Icon, theme }) => <span className="grid size-11 shrink-0 place-items-center rounded-2xl border" style={accent(theme)}><Icon className="size-5" /></span>;

const EmptyState = ({ title, children, theme, icon: Icon = BookOpen, action = true }) => (
  <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-7 text-center">
    <IconBadge icon={Icon} theme={theme} />
    <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500">{children}</p>
    {action && <Link to={simulationsPath} className="mt-4 inline-flex items-center gap-2 text-sm font-bold" style={{ color: theme.dark }}>Explorar simulados <ArrowRight className="size-4" /></Link>}
  </div>
);

const Stat = ({ icon, theme, label, value, detail }) => (
  <article className={card}>
    <IconBadge icon={icon} theme={theme} />
    <p className="mt-4 text-sm font-medium text-slate-500">{label}</p>
    <p className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
    <p className="mt-1 text-xs leading-relaxed text-slate-500">{detail}</p>
  </article>
);

const SectionTitle = ({ title, subtitle }) => <div className="mb-5"><h2 className={heading}>{title}</h2><p className="mt-1 text-sm leading-relaxed text-slate-500">{subtitle}</p></div>;

function MonthlySection({ monthly, theme }) {
  const current = monthly?.current;
  const previous = monthly?.previous;
  if (!current || !previous) return <section className={card}><SectionTitle title="Evolução mensal" subtitle="Comparação do mês atual com o anterior." /><EmptyState theme={theme} title="Sem comparação disponível" icon={CalendarDays}>Conclua simulados para acompanhar a evolução ao longo dos meses.</EmptyState></section>;
  const fields = [
    { label:"Simulados concluídos", key:"attempts", format: (n) => n ?? 0, change:(n) => String(n ?? 0) },
    { label:"Taxa de acerto", key:"averageHitRate", format:formatPercent, change:(n) => `${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits:1 })} p.p.` },
    { label:"Tempo registrado", key:"durationSeconds", format:formatDuration, change:(n) => formatDuration(Math.abs(n)) },
  ];
  const completeComparison = current.attempts > 0 && previous.attempts > 0;
  return <section className={card}>
    <SectionTitle title="Evolução mensal" subtitle="Seu progresso neste mês em relação ao mês anterior, conforme resultados registrados." />
    <div className="grid gap-3 md:grid-cols-3">
      {fields.map(({ label,key,format,change }) => {
        const delta = monthly.delta?.[key];
        const canCompare = key !== "averageHitRate" || completeComparison;
        const valid = canCompare && delta != null && Number.isFinite(Number(delta));
        const up = Number(delta) > 0;
        const down = Number(delta) < 0;
        return <div key={key} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <p className="text-sm font-semibold text-slate-700">{label}</p>
          <p className="mt-3 text-2xl font-bold text-slate-900">{format(current[key])}</p>
          <p className="mt-1 text-xs text-slate-500">Anterior: {format(previous[key])}</p>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold" style={{ color: valid && up ? "#047857" : valid && down ? "#B45309" : "#64748B" }}>
            {valid ? <>{up ? <ArrowUpRight className="size-3.5" /> : down ? <ArrowDownRight className="size-3.5" /> : null}{up ? "+" : down ? "−" : ""}{change(Math.abs(delta))}</> : "Sem base comparável"}
          </span>
        </div>;
      })}
    </div>
  </section>;
}

function SubjectsSection({ subjects, theme }) {
  return <section className={card}>
    <SectionTitle title="Desempenho por matéria" subtitle="Percentual de questões acertadas nos simulados de cada matéria." />
    {!subjects.length ? <EmptyState theme={theme} title="Ainda não há resultados por matéria" icon={BarChart3}>Seus pontos fortes e conteúdos a revisar aparecem aqui depois que você concluir simulados.</EmptyState> :
      <div className="grid gap-3 lg:grid-cols-2">{subjects.map((subject, i) => <article key={subject.name || i} className="rounded-2xl border border-slate-200 p-4">
        <div className="flex items-start justify-between gap-4"><div><h3 className="font-semibold text-slate-800">{subject.name}</h3><p className="mt-1 text-xs text-slate-500">{subject.totalQuestions != null ? `${subject.totalCorrect ?? 0} de ${subject.totalQuestions} questões corretas` : `${subject.totalSimulations ?? 0} simulados`}</p></div><strong className="text-xl tabular-nums" style={{ color: theme.dark }}>{formatPercent(subject.percent)}</strong></div>
        <div className="mt-4 h-2 rounded-full bg-slate-100" role="progressbar" aria-label={subject.name} aria-valuenow={clamp(subject.percent)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full transition-all" style={{ width: `${clamp(subject.percent)}%`, backgroundColor:theme.color }} /></div>
        {subject.blankAnswers > 0 && <p className="mt-2 text-xs text-slate-500">{subject.blankAnswers} em branco</p>}
      </article>)}</div>}
  </section>;
}

function Recommendations({ recommendations, theme }) {
  const priority = { high:["Prioridade alta","bg-rose-50 text-rose-700"], medium:["Prioridade média","bg-amber-50 text-amber-700"], low:["Manutenção","bg-emerald-50 text-emerald-700"] };
  return <section className={card}>
    <div className="mb-5 flex items-start gap-3"><IconBadge icon={Sparkles} theme={theme} /><div><h2 className={heading}>Recomendações inteligentes</h2><p className="mt-1 text-sm text-slate-500">Orientações personalizadas com base nos seus acertos, erros e respostas em branco.</p></div></div>
    {!recommendations.length ? <EmptyState theme={theme} title="Nenhuma recomendação acionável por enquanto" icon={Sparkles}>Conclua mais simulados; usaremos os resultados reais para indicar seus próximos passos.</EmptyState> :
      <div className="grid gap-3 lg:grid-cols-2">{recommendations.map((recommendation) => {
        const [label, badge] = priority[recommendation.priority] || priority.low;
        return <article key={recommendation.id} className="flex flex-col rounded-2xl border border-slate-200 p-4">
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
  return <section className="overflow-hidden rounded-3xl border p-5 sm:p-7" style={{ borderColor:next.border, background:`linear-gradient(120deg, #fff 0%, ${next.tint} 100%)` }}>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3"><IconBadge icon={pro ? Activity : Crown} theme={next} /><div><p className="text-xs font-bold uppercase tracking-wider" style={{color:next.dark}}>Vestibule {next.name}</p><h2 className="mt-1 text-lg font-bold text-slate-900">{pro ? "Entenda sua evolução" : "Estude com mais estratégia"}</h2><p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">{pro ? "Desbloqueie o comparativo mensal e a análise por matéria para acompanhar seu crescimento." : "Receba recomendações inteligentes, prioridades de revisão e ações personalizadas com base no seu histórico."}</p></div></div>
      <Link to="/planos" className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white ${next.button}`}>Conhecer {next.name}<ArrowRight className="size-4" /></Link>
    </div>
  </section>;
}

export default function StudentPerformance() {
  const { student } = useOutletContext();
  const currentPlan = student?.planActive?.toLowerCase() || "free";
  const theme = planThemes[currentPlan] || planThemes.free;
  const rank = planRank[currentPlan] || planRank.free;
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    if (!student?.id) return;
    getStudentResults().then((result) => { if (active) { setData(result);setError(false); } }).catch(() => {if (active) setError(true);});
    return () => {active = false;};
  }, [student?.id, currentPlan, revision]);
  const history = Array.isArray(data?.simulationsHistory) ? data.simulationsHistory : [];
  const subjects = Array.isArray(data?.subjectsPerformance) ? data.subjectsPerformance : [];
  const recommendations = Array.isArray(data?.recommendations) ? data.recommendations : [];
  return <div className="mx-auto max-w-7xl space-y-5 pb-10">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em]" style={{color:theme.dark}}>Análise de estudos · {theme.name}</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">Seu desempenho</h1><p className="mt-1 text-sm text-slate-500">Cada questão respondida mostra um pouco mais da sua evolução.</p></div><Link to={simulationsPath} className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white ${theme.button}`}>Explorar simulados <ArrowRight className="size-4" /></Link></header>
    {error ? <div className={card}><h2 className={heading}>Não conseguimos carregar os resultados.</h2><p className="mt-1 text-sm text-slate-600">Tente novamente em instantes.</p><button className="mt-4 flex items-center gap-2 text-sm font-bold" style={{color:theme.dark}} onClick={() => {setError(false);setRevision(n=>n+1);}}><RefreshCw className="size-4" /> Tentar novamente</button></div> : !data ? <CardSkeleton layout="performance" /> : <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={BookOpen} theme={theme} label="Simulados concluídos" value={data.completedAttempts ?? 0} detail="Todas as tentativas finalizadas" />
        <Stat icon={Target} theme={theme} label="Taxa de acerto" value={formatPercent(data.averageHitRate)} detail={data.completedAttempts ? "Resultado médio registrado" : "Aguardando o primeiro resultado"} />
        <Stat icon={CheckCircle2} theme={theme} label="Questões corretas" value={data.totalCorrect ?? 0} detail={`De ${data.totalQuestions ?? 0} questões apresentadas`} />
        <Stat icon={Timer} theme={theme} label="Tempo registrado" value={formatDuration(data.durationSeconds)} detail="Tempo acumulado nos simulados" />
      </div>
      {rank >= planRank.pro && <MonthlySection monthly={data.monthly} theme={theme} />}
      {rank >= planRank.pro && <SubjectsSection subjects={subjects} theme={theme} />}
      {rank === planRank.premium && <Recommendations recommendations={recommendations} theme={theme} />}
      <section className={card}>
        <SectionTitle title="Histórico de resultados" subtitle="Veja seus resultados reais, do mais recente ao mais antigo." />
        {!history.length ? <EmptyState theme={theme} title="Seu primeiro resultado está esperando por você">Conclua um simulado para registrar seu desempenho e começar a construir um histórico.</EmptyState> :
          <div className="max-h-[32rem] space-y-3 overflow-y-auto pr-1">{history.map((item,i) => <article key={item.id ?? i} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4">
            <div className="flex min-w-0 items-center gap-3"><IconBadge icon={BookOpen} theme={theme} /><div className="min-w-0"><h3 className="break-words font-semibold text-slate-900">{item.title}</h3><p className="mt-1 text-xs text-slate-500">{formatDate(item.finishedAt)}</p></div></div>
            <div className="flex items-center gap-3"><span className="font-bold tabular-nums" style={{color:theme.dark}}>{formatPercent(item.percentage)}</span>{item.publicId && <Link to={`${simulationsPath}/${item.publicId}/${item.id || "resultado"}`} title="Ver resultado registrado" aria-label="Ver resultado registrado" className="grid size-9 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"><ChevronRight className="size-5" /></Link>}</div>
          </article>)}</div>}
      </section>
      {rank === planRank.free && <Upgrade to="pro" />}
      {rank === planRank.pro && <Upgrade to="premium" />}
      <p className="text-xs leading-relaxed text-slate-500"><strong>Sobre suas métricas:</strong> o percentual de acertos não equivale à nota ENEM/TRI. Os dados refletem somente os simulados registrados no Vestibule.</p>
    </>}
  </div>;
}
