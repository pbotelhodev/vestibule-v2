/* Tools */
import { Link, useOutletContext, useParams } from "react-router-dom";
import { History, FileSearch, LockKeyhole, RotateCcw, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";

/* Components */
import StudentSimulationExamContent from "../../../components/student/simulations/StudentSimulationExamContent";
import CardSkeleton from "../../../components/ui/CardSkeleton";
import SimulationStateCard from "../../../components/student/simulations/SimulationStateCard";

/* Import Service */
import {revisionDraftKey,revisionHeaders,clearRevisionDraft} from "../../../services/simulations/contentRevisionDraft";
import { getSimulationExam, getAttemptOverview } from "../../../services/simulations/serviceSimulations";

const StudentSimulationExam = () => {
  /* State */
  const [simulation, setSimulation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [limitReached, setLimitReached] = useState(false);
  const [completedBlocked, setCompletedBlocked] = useState(false);
  const [plan, setPlan] = useState(null);
  const [resetDate, setResetDate] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [retry, setRetry] = useState(0);

  const { student } = useOutletContext();

  const { simulationId } = useParams();
  /* Effects */

  useEffect(() => {
    setLoading(true);
    setLimitReached(false);
    setCompletedBlocked(false);
    setLoadError(null);
    const loadSimulationExam = async (publicId) => {
      try {
        const data = await getSimulationExam(publicId,revisionHeaders(revisionDraftKey(student?.id,publicId)));
        const overview = await getAttemptOverview();
        const reason=data?.attemptAccess?.blockedReason??overview.perSimulation?.[publicId]?.blockedReason;
        const institution=data?.institutional===true;
        setLimitReached(reason==="FREE_LIMIT" || (!data?.attemptAccess&&!institution&&overview.plan==="free"&&overview.remaining===0));
        setCompletedBlocked(reason==="ALREADY_COMPLETED" || (!data?.attemptAccess&&(institution||overview.plan!=="premium")&&Number(overview.counts?.[publicId]??0)>0));
        setPlan(overview.plan);
        setResetDate(overview.resetsAt);
        setSimulation(data);
      } catch (error) {
        setSimulation(null);
        setLoadError(error.response?.status === 404 ? "not-found" : error.response?.status===409?"revision":"load");
        console.error("Erro ao buscar o simulado",error.response?.status);
      } finally {
        setLoading(false);
      }
    };

    loadSimulationExam(simulationId);
  }, [simulationId, student?.id, student?.planActive, retry]);

  if (loading) {
    return <CardSkeleton layout="exam" />;
  }

  if (completedBlocked) {
    return (
      <SimulationStateCard icon={LockKeyhole} eyebrow="Simulado concluído" title="Você já concluiu este simulado" description={simulation?.institutional?"A avaliação institucional aceita uma única entrega. Seu resultado continua disponível.":"Refazer um simulado é exclusivo do plano Premium. Seu resultado continua disponível."}>
        <Link className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800" to={`/student/simulados/${simulationId}/resultado`}><History className="size-4" /> Ver tentativas anteriores</Link>
      </SimulationStateCard>
    );
  }

  if (simulation?.attemptAccess?.blockedReason === "PLAN_REQUIRED") {
    const required=String(simulation.requiredPlan||"").toLowerCase();
    const name=required==="premium"?"Premium":required==="pro"?"Pro":"necessário";
    return <SimulationStateCard icon={LockKeyhole} eyebrow="Simulado bloqueado" title={`Disponível no plano ${name}`} description={`Seu plano atual não libera este simulado. Confira os planos ou escolha outra prova no catálogo.`}><Link className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800" to="/planos">Comparar planos <ArrowRight className="size-4" /></Link></SimulationStateCard>;
  }

  if (limitReached) {
    return (
      <SimulationStateCard icon={LockKeyhole} eyebrow="Limite atingido" title="Você já usou suas duas tentativas mensais" description={`Confira as opções de tentativa extra ou aguarde a renovação em ${resetDate ? new Date(resetDate).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "próximo mês"}. Seus resultados anteriores continuam disponíveis.`}>
        <Link className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-700" to="/student/simulados#tentativas-extras">
          Obter tentativa extra <ArrowRight className="size-4" />
        </Link>
      </SimulationStateCard>
    );
  }
  if (simulation?.attemptAccess?.canStart===false) return <SimulationStateCard icon={LockKeyhole} eyebrow="Simulado indisponível" title="Simulado não liberado" description="Esta avaliação não está liberada para sua conta no momento. Volte ao catálogo para escolher outra prova."/>;
  if (!simulation) {
    const notFound = loadError === "not-found" || !loadError;
    return (
      <SimulationStateCard icon={notFound ? FileSearch : RotateCcw} eyebrow={notFound ? "Simulado indisponível" : "Falha ao carregar"} title={notFound ? "Simulado não encontrado" : "Não foi possível carregar o simulado"} description={notFound ? "Este simulado não está disponível. Volte ao catálogo para encontrar outra prova." : "Não conseguimos buscar a prova agora. Tente novamente em instantes."}>
        {loadError==="revision"&&<button type="button" className="rounded-lg border px-4 py-2 text-sm" onClick={()=>{if(window.confirm("Descartar o rascunho da edição anterior e abrir uma nova prova?")){clearRevisionDraft(revisionDraftKey(student?.id,simulationId));setRetry(value=>value+1);}}}>Descartar rascunho e atualizar</button>}
        {!notFound && <button onClick={() => setRetry(value => value + 1)} type="button" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"><RotateCcw className="size-4" /> Tentar novamente</button>}
      </SimulationStateCard>
    );
  }

  return (
    <StudentSimulationExamContent key={student?.id+":"+simulation.publicId+":"+(simulation.contentRevisionId||"legacy")} simulation={simulation} student={{ ...student, planActive: plan ?? student?.planActive }} />
  );
};

export default StudentSimulationExam;
