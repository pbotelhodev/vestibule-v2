import SimulationSourceCredit from "../../ui/SimulationSourceCredit";
import StudentAttemptRemoval from "./StudentAttemptRemoval";
import StudentAdvertising from "../dashboard/StudentAdvertising";
import {TriResult} from "./TriScorePanel";
import SimulationReference,{applicableReferences} from "../../ui/SimulationReference";
import AcademicText from "../../ui/AcademicText";
import MediaImage from "../../ui/MediaImage";
import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Flag,
  Lightbulb,
  LockKeyhole,
  RotateCcw,
  Target,
  TrendingUp,
  XCircle,
  CircleMinus,
  Crown,
  CalendarDays,
  Sparkles,
} from "lucide-react";

import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

/* ======================================================
   IDENTIDADE VISUAL DOS PLANOS
====================================================== */

const planThemes = {
  free: {
    name: "Free",
    primary: "text-violet-600",
    badge: "border-violet-100 bg-violet-50 text-violet-700",
    button: "bg-violet-600 hover:bg-violet-700",
    soft: "border-violet-100 bg-violet-50 text-violet-700",
    icon: "bg-violet-50 text-violet-600",
    progress: "bg-violet-600",
    ring: "border-violet-100",
    header: "border-slate-200 bg-white",
    featured: "border-violet-100 bg-violet-50/40",
  },

  pro: {
    name: "Pro",
    primary: "text-blue-700",
    badge: "border-blue-100 bg-blue-50 text-blue-700",
    button: "bg-blue-700 hover:bg-blue-800",
    soft: "border-blue-100 bg-blue-50 text-blue-700",
    icon: "bg-blue-50 text-blue-700",
    progress: "bg-blue-700",
    ring: "border-blue-100",
    header: "border-slate-200 bg-white",
    featured: "border-blue-100 bg-blue-50/40",
  },

  premium: {
    name: "Premium",
    primary: "text-teal-800",
    badge: "border-teal-200 bg-teal-50 text-teal-800",
    button:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 hover:opacity-90",
    soft: "border-teal-200 bg-teal-50 text-teal-800",
    icon: "bg-teal-50 text-teal-700",
    progress: "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500",
    ring: "border-teal-100",
    header: "border-slate-200 bg-white",
    featured: "border-teal-100 bg-teal-50/40",
  },
};

/* ======================================================
   COMPONENTE DE RECURSO BLOQUEADO
====================================================== */

// Limita apenas as listas; os títulos e indicadores continuam visíveis.
const ResultScrollArea = ({ label, children, className = "", compact = false, heightClassName }) => (
  <div
    role="region"
    aria-label={label}
    tabIndex={0}
    className={`min-w-0 min-h-0 overflow-y-auto rounded-lg pr-2 pb-1 [scrollbar-width:thin] [scrollbar-color:var(--result-scroll-thumb)_transparent] [scrollbar-gutter:stable] hover:[scrollbar-color:var(--result-scroll-hover)_transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${heightClassName ?? (compact ? "max-h-[clamp(8rem,19dvh,12rem)]" : "max-h-[clamp(15rem,34dvh,22rem)]")} ${className}`}
  >
    {children}
  </div>
);

const LockedFeature = ({ title, description, requiredPlan = "Premium" }) => {
  const premium = requiredPlan === "Premium";

  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center 2xl:py-10">
      <div className="grid size-11 place-items-center rounded-xl border border-slate-200 bg-white text-slate-400">
        <LockKeyhole className="size-5" strokeWidth={1.7} />
      </div>

      <h3 className="mt-4 text-sm font-semibold text-blue-950 2xl:text-base">
        {title}
      </h3>

      <p className="mt-2 max-w-sm text-xs leading-6 text-slate-500 2xl:text-sm">
        {description}
      </p>

      <span
        className={`mt-4 inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold ${
          premium
            ? "border-teal-200 bg-teal-50 text-teal-800"
            : "border-blue-100 bg-blue-50 text-blue-700"
        }`}
      >
        <LockKeyhole className="size-3.5" />
        Acesso com plano {requiredPlan}
      </span>
    </div>
  );
};

/* ======================================================
   COMPONENTE PRINCIPAL
====================================================== */

const StudentSimulationResultContent = ({
  simulationId,
  attemptId,
  student,
  result,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const focusQuestion = searchParams.get("questao");
  useEffect(() => {
    if (!focusQuestion || !result) return;
    const target = document.getElementById("correction-"+focusQuestion);
    if (target) target.scrollIntoView({block:"center", behavior:"instant"});
  }, [focusQuestion,result]);

  /* Plano do estudante */
  const studentPlan = result?.plan ?? student?.planActive?.toLowerCase() ?? "free";

  const plan = ["free", "pro", "premium"].includes(studentPlan)
    ? studentPlan
    : "free";

  const theme = planThemes[plan];

  const isPro = plan === "pro" || plan === "premium";
  const isPremium = plan === "premium";

  /* Dados recebidos do backend */
  const summary = result?.summary ?? null;
  const canRetry = result?.plan === "premium" && result?.attemptAccess?.canRetry === true;
  const simulation = result?.simulation ?? null;
  const correction = result?.correction ?? [];

  const percentage = summary?.percentage ?? null;

  const finishedAt = result?.finishedAt
    ? new Date(result.finishedAt).toLocaleString("pt-BR")
    : "—";

  /* Questões incorretas, em branco ou marcadas */
  const reviewQuestions = correction.filter(
    (question) =>
      question.status !== "correct" || question.markedForReview === true,
  );

  const markedQuestions = correction.filter(
    (question) => question.markedForReview === true,
  );

  /* Quantidade de questões em branco */
  const blankAnswers = summary?.blankAnswers ?? 0;

  /* Análises calculadas pelo backend para esta tentativa */
  const subjectPerformance = result?.analysis?.subjectPerformance ?? [];
  const recommendations = result?.analysis?.recommendations ?? [];
  const weakTopics = subjectPerformance.filter(
    (topic) => topic.percentage < 80,
  );
  const strongTopics = subjectPerformance.filter(
    (topic) => topic.percentage >= 80,
  );

  const priorityLabels = {
    high: "Alta prioridade",
    medium: "Média prioridade",
    low: "Bom desempenho",
  };

  const priorityStyles = {
    high: "border-rose-100 bg-rose-50 text-rose-700",
    medium: "border-blue-100 bg-blue-50 text-blue-700",
    low: "border-teal-100 bg-teal-50 text-teal-700",
  };

  return (
    <section style={{ "--result-scroll-thumb": plan === "premium" ? "#a7dcd4" : plan === "pro" ? "#bfdbfe" : "#ddcff1", "--result-scroll-hover": plan === "premium" ? "#5eaaa0" : plan === "pro" ? "#93c5fd" : "#a58bce" }} className="mx-auto flex w-full min-w-0 max-w-450 flex-col gap-4 px-2 py-2 sm:px-3 sm:py-3 lg:py-4 2xl:gap-5 2xl:px-5 min-[1920px]:max-w-480 min-[1920px]:px-10">
      {/* ======================================================
          CABEÇALHO
      ====================================================== */}

      <header
        className="student-editorial-header rounded-xl border px-4 py-3 sm:px-5 sm:py-4 2xl:px-6"
      >
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between 2xl:gap-8">
          {/* Identificação */}
          <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
            <button
              type="button"
              aria-label="Voltar para tentativas"
              onClick={() => navigate(`/student/simulados/${simulationId}/resultado`)}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-blue-950 2xl:size-11"
            >
              <ArrowLeft className="size-5" strokeWidth={1.8} />
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="wrap-break-word text-lg font-bold student-editorial-title sm:text-xl 2xl:text-2xl">
                  Resultado · {simulation?.title ?? "Simulado"}
                </h1>
              </div>

              <SimulationSourceCredit simulation={simulation} tone="editorial" className="mt-1"/>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs student-editorial-copy sm:text-sm">
                <span className="capitalize">
                  {simulation?.subject?.toLowerCase() ?? "—"}
                </span>

                <span className="size-1 rounded-full bg-slate-300" />

                <span>{summary?.totalQuestions ?? "—"} questões</span>

                <span className="size-1 rounded-full bg-slate-300" />

                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" />
                  {finishedAt}
                </span>
              </div>
            </div>
          </div>

          {/* Ações */}
          {}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center xl:shrink-0">
            {canRetry && (
            <button
              type="button"
              disabled={!canRetry}
              onClick={() => navigate(`/student/simulados/${simulationId}`)}
              title={canRetry ? "Iniciar nova tentativa" : "Limite de tentativas atingido"}
              className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold sm:w-auto 2xl:px-5 ${canRetry ? "cursor-pointer bg-white text-blue-950 hover:bg-slate-50" : "cursor-not-allowed bg-slate-50 text-slate-400"}`}
            >
              <RotateCcw className="size-4" strokeWidth={1.8} />
              Refazer simulado
            </button>)}

            <button
              type="button"
              onClick={() => navigate("/student/simulados")}
              className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors sm:w-auto 2xl:px-5 ${theme.button}`}
            >
              Ver simulados
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </header>
      {isPro&&<TriResult tri={result?.tri} detail color={plan==="premium"?"#087E76":"#1D4ED8"}/>}
      <StudentAttemptRemoval key={attemptId} attemptId={attemptId}/>

      {/* ======================================================
          RESULTADO PRINCIPAL
      ====================================================== */}

      <div className={`grid items-stretch gap-4 ${isPro ? "xl:grid-cols-[minmax(0,1fr)_minmax(19rem,0.42fr)]" : "grid-cols-1"} 2xl:gap-5`}>
        <main className="flex min-w-0 flex-col justify-center rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="grid items-center gap-4 md:grid-cols-[11rem_minmax(0,1fr)] 2xl:grid-cols-[13rem_minmax(0,1fr)] 2xl:gap-5">
            {/* Aproveitamento */}
            <div
              className={`flex min-w-0 flex-col items-center justify-center rounded-xl border px-4 py-4 ${theme.featured}`}
            >
              <div
                className={`grid size-28 place-items-center rounded-full border-[6px] bg-white sm:size-32 2xl:size-36 ${theme.ring}`}
              >
                <div className="text-center">
                  <strong
                    className={`block text-3xl font-bold tracking-tight tabular-nums 2xl:text-4xl ${theme.primary}`}
                  >
                    {percentage !== null ? `${percentage}%` : "—"}
                  </strong>

                  <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500 2xl:text-xs">
                    Aproveitamento bruto
                  </span>
                </div>
              </div>

              <p className="mt-2 text-xs leading-5 text-slate-500">Percentual de acertos da tentativa, não uma nota TRI do ENEM.</p>
              {/* Barra de progresso */}
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 2xl:mt-6">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${theme.progress}`}
                  style={{
                    width: `${
                      percentage !== null
                        ? Math.min(100, Math.max(0, Number(percentage) || 0))
                        : 0
                    }%`,
                  }}
                />
              </div>

              <span className="mt-3 inline-flex items-center justify-center gap-2 text-center text-xs font-medium text-slate-600">
                <TrendingUp className="size-4 shrink-0" />

                {summary ? "Correção concluída" : "Aguardando resultado"}
              </span>
            </div>

            {/* Resumo */}
            <div className="flex min-w-0 flex-col justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-blue-950 sm:text-2xl 2xl:text-2xl">
                  Você acertou {summary?.correctAnswers ?? "—"} de{" "}
                  {summary?.totalQuestions ?? "—"} questões.
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                  Confira seu desempenho, identifique os conteúdos que precisam
                  de atenção e revise suas respostas.
                </p>
              </div>

              {/* Indicadores */}
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
                {/* Pontuação */}
                <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Target className="size-4 shrink-0" />
                    Resultado por questões
                  </div>

                  <strong className="mt-1.5 block text-xl font-bold tabular-nums text-blue-950 2xl:text-2xl">
                    {summary
                      ? `${summary.correctAnswers}/${summary.totalQuestions}`
                      : "—"}
                  </strong>
                </div>

                {/* Acertos */}
                <div className="min-w-0 rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="size-4 shrink-0" />
                    Acertos
                  </div>

                  <strong className="mt-1.5 block text-xl font-bold tabular-nums text-emerald-700 2xl:text-2xl">
                    {summary?.correctAnswers ?? "—"}
                  </strong>
                </div>

                {/* Erros */}
                <div className="min-w-0 rounded-lg border border-rose-100 bg-rose-50 p-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-rose-700">
                    <XCircle className="size-4 shrink-0" />
                    Erros
                  </div>

                  <strong className="mt-1.5 block text-xl font-bold tabular-nums text-rose-700 2xl:text-2xl">
                    {summary?.incorrectAnswers ?? "—"}
                  </strong>
                </div>

                {/* Tempo */}
                <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Clock3 className="size-4 shrink-0" />
                    Tempo
                  </div>

                  <strong className="mt-2 block wrap-break-word text-xl font-bold tabular-nums text-blue-950 2xl:text-2xl">
                    {summary?.durationFormatted ?? "—"}
                  </strong>
                </div>
              </div>

              {summary && blankAnswers > 0 && (
                <p className="inline-flex items-center gap-2 text-xs text-slate-500 2xl:text-sm">
                  <CircleMinus className="size-3.5 shrink-0" />
                  {blankAnswers} questões deixadas em branco.
                </p>
              )}
            </div>
          </div>
        </main>

        {/* ======================================================
            FOCO DE REVISÃO — PREMIUM
        ====================================================== */}

        {isPro && (
        <aside
          className={`flex min-w-0 flex-col rounded-xl border p-4 sm:p-5 ${
            isPremium ? "border-teal-100 bg-white" : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 pb-3">
            <div>
              <span className="text-xs font-medium text-slate-500">
                Análise de desempenho
              </span>

              <h3 className="mt-1 text-lg font-bold tracking-tight text-blue-950 2xl:text-xl">
                Foco de revisão
              </h3>
            </div>

            <div
              className={`grid size-10 shrink-0 place-items-center rounded-lg border 2xl:size-11 ${
                isPremium
                  ? "border-teal-100 bg-teal-50 text-teal-700"
                  : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              {isPremium ? (
                <Lightbulb className="size-5" strokeWidth={1.8} />
              ) : (
                <LockKeyhole className="size-5" strokeWidth={1.8} />
              )}
            </div>
          </div>

          {isPremium ? (
            <>
              <p className="mt-3 text-xs leading-5 text-slate-500 sm:text-sm">
                Priorize os assuntos com menor aproveitamento.
              </p>

              {subjectPerformance.length === 0 ? (
                <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-teal-200 bg-white px-4 py-6 text-center 2xl:py-8">
                  <Lightbulb className="size-5 text-teal-600" />
                  <p className="mt-3 text-sm font-semibold text-blue-950">
                    Nenhuma análise disponível
                  </p>
                  <p className="mt-2 max-w-xs text-xs leading-5 text-slate-500 2xl:text-sm 2xl:leading-6">
                    Não há dados de desempenho por assunto nesta tentativa.
                  </p>
                </div>
              ) : (
                <div className="mt-3 min-h-0 space-y-2">
                  <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                    <span>{weakTopics.length} assuntos para melhorar</span>
                    <span>{strongTopics.length} com 80% ou mais</span>
                  </div>
                  {weakTopics.length === 0 ? (
                    <div className="rounded-lg border border-teal-100 bg-white p-4 text-sm leading-6 text-teal-800">
                      Todos os assuntos avaliados tiveram pelo menos 80% de
                      acertos.
                    </div>
                  ) : (
                    <ResultScrollArea label="Assuntos para melhorar" compact className="space-y-2">
                    {weakTopics.map((topic) => (
                      <article
                        key={topic.id}
                        className="rounded-lg border border-teal-100 bg-white p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="wrap-break-word text-sm font-semibold text-blue-950">
                              {topic.topic}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {topic.subject}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-md border px-2 py-1 text-xs font-semibold ${priorityStyles[topic.priority] ?? priorityStyles.medium}`}
                          >
                            {topic.percentage}%
                          </span>
                        </div>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${theme.progress}`}
                            style={{
                              width: `${Math.min(100, Math.max(0, topic.percentage))}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                          {topic.correctAnswers} de {topic.totalQuestions}{" "}
                          acertos
                          {topic.sampleSize === "limited"
                            ? " · Amostra pequena"
                            : ""}
                        </p>
                      </article>
                    ))}
                    </ResultScrollArea>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="mt-4">
              <LockedFeature
                title="Foco de revisão avançado"
                description="A análise detalhada de prioridades de estudo é exclusiva do Premium."
              />
            </div>
          )}
        </aside>
        )}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 2xl:gap-5">
      {/* ======================================================
          QUESTÕES PARA REVISÃO — TODOS OS PLANOS
      ====================================================== */}

      {(reviewQuestions.length > 0 || Number(summary?.incorrectAnswers ?? 0) > 0 || Number(summary?.blankAnswers ?? 0) > 0) && (
      <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-3 xl:flex-row xl:items-center xl:justify-between 2xl:pb-4">
          <div className="min-w-0">
            <span className="text-xs font-medium text-slate-500">Revisão</span>

            <h2 className="mt-1 text-lg font-bold tracking-tight text-blue-950 sm:text-xl 2xl:text-2xl">
              Questões para revisão
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500 2xl:text-base">
              Consulte suas respostas e compare com o gabarito.
            </p>
          </div>

          {/* Indicadores de revisão */}
          <div className="flex flex-wrap gap-2 xl:shrink-0">
            <span className="inline-flex items-center gap-2 rounded-md border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <XCircle className="size-4" />
              {summary?.incorrectAnswers ?? "—"} erros
            </span>

            <span className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
              <CircleMinus className="size-4" />
              {summary?.blankAnswers ?? "—"} em branco
            </span>

            {isPremium && (
              <span className="inline-flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700">
                <Flag className="size-4" />
                {markedQuestions.length} marcadas
              </span>
            )}
          </div>
        </div>

        {/* Questões */}
        <ResultScrollArea label="Questões para revisão" heightClassName="max-h-[44rem] 2xl:max-h-[46rem]" className="mt-4 grid auto-rows-max grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {reviewQuestions.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center 2xl:py-10">
              <CheckCircle2 className="mx-auto size-6 text-emerald-600" />

              <h3 className="mt-3 text-sm font-semibold text-blue-950 2xl:text-base">
                {correction.length === 0
                  ? "Nenhuma correção carregada"
                  : "Nenhuma questão pendente de revisão"}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                {correction.length === 0
                  ? "Os dados de correção ainda não estão disponíveis."
                  : "Você não possui questões incorretas, em branco ou marcadas."}
              </p>
            </div>
          ) : (
            reviewQuestions.map((question) => {
              const isCorrect = question.status === "correct";
              const isBlank = question.status === "blank";

              const statusClass = isCorrect
                ? "bg-emerald-100 text-emerald-700"
                : isBlank
                  ? "bg-slate-200 text-slate-700"
                  : "bg-rose-100 text-rose-700";

              const statusLabel = isCorrect
                ? "Correta"
                : isBlank
                  ? "Em branco"
                  : "Incorreta";

              return (
                <article
                  key={question.id}
                  id={"correction-"+question.id}
                  className={"flex min-w-0 flex-col rounded-lg border bg-white p-3.5 "+(focusQuestion===question.id?"border-teal-400 ring-2 ring-teal-100":"border-slate-200")}
                >
                  {/* Identificação da questão */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold 2xl:size-9 2xl:text-sm ${statusClass}`}
                    >
                      {question.order}
                    </span>

                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                      {statusLabel}
                    </span>

                    {isPremium && question.markedForReview && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-medium text-teal-700">
                        <Flag className="size-3" />
                        Revisão
                      </span>
                    )}
                  </div>

                  {applicableReferences(simulation?.references,question.order).length>0&&<div className="mt-3 space-y-2">{applicableReferences(simulation.references,question.order).map((note,i)=><SimulationReference key={i} note={note} question={question} simulationId={simulation.publicId||simulation.id} collapsed/>)}</div>}
                    {/* Enunciado */}
                  <p className="mt-4 whitespace-pre-wrap wrap-break-word text-sm font-medium leading-7 text-slate-700 2xl:mt-5 2xl:text-base">
                    <AcademicText text={question.statement} question={question}/>
                  </p>
                  {question.imageUrl&&<figure className="mt-2"><MediaImage src={question.imageUrl} expandable caption={question.imageCaption} alt={question.imageAlt||"Imagem da questão"} simulationId={simulation?.publicId||simulation?.id} className={(question?.imageCaption?.startsWith("Caderno oficial do ENEM")||/^Enunciado e alternativas (?:originais .*? )?da quest[aã]o/i.test(question?.imageAlt||""))?"w-full max-w-[50rem] max-h-none rounded-md object-contain":"max-h-[min(65dvh,38rem)] max-w-full rounded-md object-contain"}/>{question.imageCaption&&<figcaption className="mt-1 text-xs text-slate-500">{question.imageCaption}</figcaption>}</figure>}
                  {question.statementAfterImage&&<p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700"><AcademicText text={question.statementAfterImage} question={question}/></p>}

                  {/* Respostas */}
                  <div className="mt-auto space-y-2 pt-3">
                    {/* Resposta do estudante */}
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <span className="text-xs font-semibold text-slate-500">
                        Sua resposta
                      </span>

                      <p className="mt-1.5 whitespace-pre-wrap wrap-break-word text-sm font-medium leading-6 text-slate-700 2xl:text-[15px]">
                        {question.selectedAnswer
                          ? <>{question.selectedAnswer.letter} - <AcademicText text={question.selectedAnswer.text} question={question}/></>
                          : "Em branco"}
                      </p>
                      {question.selectedAnswer?.imageUrl&&<figure><MediaImage src={question.selectedAnswer.imageUrl} expandable caption={question.selectedAnswer.imageCaption} alt="Imagem da alternativa escolhida" simulationId={simulation?.publicId||simulation?.id} className="mt-1 max-h-40 max-w-full rounded-md object-contain"/>{question.selectedAnswer.imageCaption&&<figcaption className="text-xs text-slate-500">{question.selectedAnswer.imageCaption}</figcaption>}</figure>}
                    </div>

                    {/* Resposta correta */}
                    <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                      <span className="text-xs font-semibold text-emerald-700">
                        Resposta correta
                      </span>

                      <p className="mt-1.5 whitespace-pre-wrap wrap-break-word text-sm font-medium leading-6 text-emerald-800 2xl:text-[15px]">
                        {question.correctAnswer
                          ? <>{question.correctAnswer.letter} - <AcademicText text={question.correctAnswer.text} question={question}/></>
                          : "Gabarito não cadastrado"}
                      </p>
                      {question.correctAnswer?.imageUrl&&<figure><MediaImage src={question.correctAnswer.imageUrl} expandable caption={question.correctAnswer.imageCaption} alt="Imagem da alternativa correta" simulationId={simulation?.publicId||simulation?.id} className="mt-1 max-h-40 max-w-full rounded-md object-contain"/>{question.correctAnswer.imageCaption&&<figcaption className="text-xs text-slate-500">{question.correctAnswer.imageCaption}</figcaption>}</figure>}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </ResultScrollArea>
      </section>
      )}

      {/* ======================================================
          RESULTADO POR ASSUNTO — PRO E PREMIUM
      ====================================================== */}

      <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between 2xl:pb-4">
          <div className="min-w-0">
            <span className="text-xs font-medium text-slate-500">
              Desempenho
            </span>

            <h2 className="mt-1 text-lg font-bold tracking-tight text-blue-950 sm:text-xl 2xl:text-2xl">
              Resultado por assunto
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500 2xl:text-base">
              Identifique seus pontos fortes e os conteúdos que precisam de mais
              atenção.
            </p>
          </div>
        </div>

        <div className="mt-4">
          {!isPro ? (
            <LockedFeature
              title="Desempenho por assunto"
              description="Desbloqueie a análise individual por conteúdo com o plano Pro."
              requiredPlan="Pro"
            />
          ) : subjectPerformance.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center 2xl:py-10">
              <Target className="mx-auto size-6 text-slate-400" />

              <h3 className="mt-3 text-sm font-semibold text-blue-950 2xl:text-base">
                Análise por assunto ainda não disponível
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Não há dados de desempenho por assunto para esta tentativa.
              </p>
            </div>
          ) : (
            <ResultScrollArea label="Resultado por assunto" heightClassName="max-h-[30rem]" className="grid auto-rows-max grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {subjectPerformance.map((subject) => (
                <article
                  key={subject.id}
                  className="min-w-0 rounded-lg border border-slate-200 bg-white p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-500">
                      {subject.subject}
                    </p>
                    <span
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${priorityStyles[subject.priority] ?? priorityStyles.medium}`}
                    >
                      {priorityLabels[subject.priority] ?? "Revisar"}
                    </span>
                  </div>
                  <h3 className="mt-2 wrap-break-word text-sm font-semibold text-blue-950 2xl:text-base">
                    {subject.topic}
                  </h3>
                  <div className="mt-2 flex items-end justify-between gap-2">
                    <p
                      className={`text-2xl font-bold tabular-nums 2xl:text-2xl ${theme.primary}`}
                    >
                      {subject.percentage}%
                    </p>
                    <span className="text-xs text-slate-500">
                      {subject.correctAnswers}/{subject.totalQuestions} acertos
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 2xl:h-2">
                    <div
                      className={`h-full rounded-full ${theme.progress}`}
                      style={{
                        width: `${Math.min(100, Math.max(0, subject.percentage))}%`,
                      }}
                    />
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    {subject.incorrectAnswers} {subject.incorrectAnswers === 1 ? "erro" : "erros"} · {subject.blankAnswers} em
                    branco
                  </p>
                  {subject.sampleSize === "limited" && (
                    <p className="mt-2 text-xs leading-5 text-slate-400">
                      Amostra de menos de 3 questões; resultado preliminar.
                    </p>
                  )}
                </article>
              ))}
            </ResultScrollArea>
          )}
        </div>
      </section>

      </div>

      {/* ======================================================
          RECOMENDAÇÕES INTELIGENTES — PREMIUM
      ====================================================== */}

      {isPro && (
      <section
        className={`min-w-0 overflow-hidden rounded-xl border p-4 sm:p-5 2xl:p-6 ${
          isPremium ? "border-teal-100 bg-white" : "border-slate-200 bg-white"
        }`}
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-3 lg:flex-row lg:items-center lg:justify-between 2xl:pb-4">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-blue-950 sm:text-xl 2xl:text-2xl">
                Recomendações inteligentes
              </h2>

              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500 2xl:text-base">
                Recomendações personalizadas de estudo com base no desempenho
                das questões e nos conteúdos avaliados.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4">
          {!isPremium ? (
            <LockedFeature
              title="Recomendações inteligentes"
              description="As recomendações personalizadas são exclusivas de estudantes Premium."
            />
          ) : recommendations.length === 0 ? (
            <div className="rounded-lg border border-dashed border-teal-200 bg-teal-50/30 px-5 py-8 text-center 2xl:py-10">
              <div className="mx-auto grid size-11 place-items-center rounded-lg border border-teal-100 bg-white text-teal-700">
                <Sparkles className="size-5" />
              </div>

              <h3 className="mt-4 text-sm font-semibold text-blue-950 2xl:text-base">
                Recomendações personalizadas
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                {subjectPerformance.length === 0
                  ? "Não há dados de análise disponíveis nesta tentativa."
                  : "Nenhum assunto avaliado ficou abaixo de 80% de aproveitamento."}
              </p>

              <span className="mt-4 inline-flex items-center gap-2 rounded-md border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-700">
                {subjectPerformance.length === 0
                  ? "Sem dados"
                  : "Nenhuma prioridade identificada"}
              </span>
            </div>
          ) : (
            <ResultScrollArea label="Recomendações inteligentes" className="grid auto-rows-max grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {recommendations.map((recommendation) => (
                <article
                  key={recommendation.id}
                  className="min-w-0 rounded-lg border border-slate-200 bg-white p-3.5"
                >
                  <div className="mb-4 grid size-10 place-items-center rounded-lg bg-teal-50 text-teal-700">
                    <Lightbulb className="size-5" />
                  </div>

                  <h3 className="text-sm font-semibold text-blue-950 2xl:text-base">
                    {recommendation.title}
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    {recommendation.subject}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-500 2xl:leading-7">
                    {recommendation.description}
                  </p>
                  <div className="mt-4 rounded-lg border border-teal-100 bg-teal-50/40 p-3.5">
                    <p className="text-xs font-semibold text-teal-800">
                      Próxima ação
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-700">
                      {recommendation.action}
                    </p>
                  </div>
                  {recommendation.sampleSize === "limited" && (
                    <p className="mt-3 text-xs leading-5 text-slate-400">
                      Recomendação preliminar: menos de 3 questões neste
                      assunto.
                    </p>
                  )}
                </article>
              ))}
            </ResultScrollArea>
          )}
        </div>
      </section>
      )}

      {plan === "free" && <div className="mx-auto w-full max-w-xl"><StudentAdvertising /></div>}
    </section>
  );
};

export default StudentSimulationResultContent;
