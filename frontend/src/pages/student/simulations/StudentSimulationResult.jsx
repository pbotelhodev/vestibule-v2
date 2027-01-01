import ContextSupportLink from "../../../components/ui/ContextSupportLink";
import api from "../../../services/api";
import {useInfiniteList} from "../../../services/useInfiniteList";
import InfiniteListFooter from "../../../components/ui/InfiniteListFooter";
import { useEffect, useState } from "react";
import { useParams, useOutletContext, Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  Clock3,
  FileSearch,
  History,
  RotateCcw,
  Timer,
} from "lucide-react";

import StudentSimulationResultContent from "../../../components/student/simulations/StudentSimulationResultContent";
import SimulationStateCard from "../../../components/student/simulations/SimulationStateCard";
import CardSkeleton from "../../../components/ui/CardSkeleton";
import TicketProtocol from "../../../components/ui/TicketProtocol";
import {
  getAttemptResult,
} from "../../../services/simulations/serviceSimulations";

const planAccent = {
  free: { text: "text-violet-700", soft: "border-violet-100 bg-violet-50 text-violet-700", hover: "hover:border-violet-300", button: "bg-violet-600 hover:bg-violet-700" },
  pro: { text: "text-blue-700", soft: "border-blue-100 bg-blue-50 text-blue-700", hover: "hover:border-blue-300", button: "bg-blue-700 hover:bg-blue-800" },
  premium: { text: "text-teal-700", soft: "border-teal-100 bg-teal-50 text-teal-700", hover: "hover:border-teal-300", button: "bg-teal-700 hover:bg-teal-800" },
};

const formatDuration = (startedAt, finishedAt) => {
  const seconds = Math.floor((new Date(finishedAt) - new Date(startedAt)) / 1000);
  if (!Number.isFinite(seconds) || seconds < 0) return "Não disponível";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours && `${hours}h`, minutes && `${minutes}min`, (remainder || (!hours && !minutes)) && `${remainder}s`].filter(Boolean).join(" ");
};

const StudentSimulationResult = () => {
  const { simulationId, attemptId } = useParams();
  const { student } = useOutletContext();
  const studentId = student?.id;
  const theme = planAccent[student?.planActive?.toLowerCase()] ?? planAccent.free;

  const [result, setResult] = useState(null);
  const list=useInfiniteList({api,path:!attemptId&&studentId?'/simulations/'+encodeURIComponent(simulationId)+'/attempts':null,errorText:e=>e.response?.status===404?"not-found":"load"});
  const attempts=list.items,attemptAccess=list.data?.attemptAccess;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      setResult(null);
      try {
        if (!studentId) throw new Error("Estudante não identificado");
        if (attemptId) {
          const data = await getAttemptResult(simulationId, attemptId);
          if (active) setResult(data);
        }
      } catch (error) {
        console.error("Erro ao carregar resultado:", error);
        if (active) setError(error.response?.status === 404 ? "not-found" : "load");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [simulationId, attemptId, studentId, student?.planActive, retry]);

  const activeError=attemptId?error:list.error;
  if (attemptId?loading:list.loading) return <CardSkeleton layout={attemptId ? "result" : "history"} count={6} />;

  if (activeError || (attemptId && !result)) {
    const notFound = activeError === "not-found" || !activeError;
    return (
      <SimulationStateCard
        icon={notFound ? FileSearch : RotateCcw}
        eyebrow={notFound ? "Resultado indisponível" : "Falha ao carregar"}
        title={notFound ? "Resultado não encontrado" : "Não foi possível carregar os resultados"}
        description={notFound ? "Esta tentativa não está disponível. Consulte seu histórico ou escolha outro simulado para continuar." : "Não conseguimos buscar seus dados agora. Tente novamente em instantes."}
      >
        {notFound && attemptId ? (
          <Link to={`/student/simulados/${simulationId}/resultado`} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition ${theme.button}`}>
            <History className="size-4" /> Ver histórico
          </Link>
        ) : !notFound ? (
          <button type="button" onClick={() => attemptId?setRetry(value => value + 1):list.retry()} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition ${theme.button}`}>
            <RotateCcw className="size-4" /> Tentar novamente
          </button>
        ) : null}
      </SimulationStateCard>
    );
  }

  if (!attemptId) {
    const canRetry = attempts.length > 0 && attemptAccess?.plan === "premium" && attemptAccess?.canStart === true && attemptAccess?.canRetry === true;
    return (
      <section className="mx-auto w-full max-w-5xl space-y-4 px-2 py-3 sm:px-3">
        <header className="student-editorial-header flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 shadow-sm sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/student/simulados" aria-label="Voltar aos simulados" className="grid size-10 shrink-0 place-items-center rounded-lg border border-white/25 text-white transition hover:bg-white/10">
              <ArrowLeft className="size-5" strokeWidth={1.8} />
            </Link>
            <div className="min-w-0">
              <span className="text-xs font-semibold student-editorial-accent">Histórico de desempenho</span>
              <h1 className="mt-0.5 text-xl font-bold student-editorial-title sm:text-2xl">Suas tentativas</h1>
              <p className="mt-1 text-sm student-editorial-copy">Selecione uma tentativa para conferir a correção e o desempenho.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${theme.soft}`}>
            <History className="size-4" /> {list.total} {list.total === 1 ? "tentativa registrada" : "tentativas registradas"}
          </span>
          {canRetry && <Link to={`/student/simulados/${simulationId}`} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-white transition ${theme.button}`}><RotateCcw className="size-4" /> Refazer simulado</Link>}
          </div>
        </header>

        {attempts.length === 0 ? (
          <SimulationStateCard icon={BookOpenCheck} eyebrow="Histórico vazio" title="Sua primeira tentativa começa aqui" description="Você ainda não concluiu este simulado. Faça a prova para acompanhar seu desempenho e revisar as questões.">
            <Link to={`/student/simulados/${simulationId}`} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition ${theme.button}`}>Começar simulado <ArrowUpRight className="size-4" /></Link>
          </SimulationStateCard>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {attempts.map((attempt, index) => (
              <article key={attempt.id} className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm">
              <Link
                to={`/student/simulados/${simulationId}/${attempt.id}`}
                className={`group flex min-w-0 flex-1 flex-col rounded-xl p-4 transition hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 sm:p-5 ${theme.hover}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className={`grid size-10 place-items-center rounded-lg border ${theme.soft}`}><BookOpenCheck className="size-5" strokeWidth={1.7} /></div>
                  {index === 0 && <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${theme.soft}`}>Mais recente</span>}
                </div>
                <h2 className="mt-4 text-base font-bold text-blue-950">Tentativa {list.total - index}</h2>
                <div className={"mt-3 flex flex-wrap items-end justify-between gap-2 rounded-lg border px-3 py-3 "+theme.soft}>
                  <div><p className="text-xs font-semibold">Resultado</p><strong className="mt-1 block text-2xl font-bold tabular-nums">{Number.isFinite(attempt.percentage)?attempt.percentage.toLocaleString("pt-BR",{maximumFractionDigits:2})+"%":"—"}</strong></div>
                  <p className="text-xs font-semibold">{Number.isInteger(attempt.correctAnswers)?attempt.correctAnswers+" de "+attempt.totalQuestions+" acertos":"Resultado indisponível"}</p>
                </div>
                <div className="mt-3 space-y-2.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-slate-400" /> {new Date(attempt.finishedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })} · {new Date(attempt.finishedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p>
                  <p className="flex items-center gap-2"><Clock3 className="size-4 shrink-0 text-slate-400" /> {formatDuration(attempt.startedAt, attempt.finishedAt)}</p>
                  <p className="flex items-center gap-2"><Timer className="size-4 shrink-0 text-slate-400" /> {attempt.finishedReason === "TIMEOUT" ? "Tempo encerrado" : attempt.finishedReason === "MANUAL" ? "Entrega manual" : "Finalizado"}</p>
                </div>
                <div className={`mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm font-semibold ${theme.text}`}>Ver resultado <ArrowUpRight className="size-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></div>
              </Link>
              <div className="border-t border-slate-100 px-4 py-2.5 sm:px-5"><TicketProtocol id={attempt.id} label="ID da tentativa"/></div>
              </article>
            ))}
          </div>
        )}
        <InfiniteListFooter list={list}/>
      </section>
    );
  }

  return <><div className="flex justify-end px-4 pt-2"><ContextSupportLink category="QUESTOES">Ajuda com questões ou gabarito</ContextSupportLink></div><StudentSimulationResultContent simulationId={simulationId} attemptId={attemptId} student={student} result={result} /></>;
};

export default StudentSimulationResult;
