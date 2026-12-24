/* Tools */
import { useOutletContext } from "react-router-dom";
import { useEffect, useState } from "react";

/* Components */
import StudentSimulationCatalogContent from "../../../components/student/simulations/StudentSimulationCatalogContent";
import CardSkeleton from "../../../components/ui/CardSkeleton";

/* Import Service */
import { getSimulations, getAttemptOverview } from "../../../services/simulations/serviceSimulations";

const StudentSimulationCatalog = () => {
  const { student } = useOutletContext();
  /* State */
  const [simulations, setSimulations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [attemptError, setAttemptError] = useState(false);
  const [quota, setQuota] = useState(null);

  /* Effects */

  useEffect(() => {
    setLoading(true);
    const loadSimulations = async () => {
      try {
        const data = await getSimulations();
        try {
          const overview = await getAttemptOverview();
          setQuota(overview);
          setSimulations(data.map(simulation => ({
            ...simulation,
            ...overview.perSimulation?.[simulation.publicId],
            attemptsUsed: overview.counts[simulation.publicId] ?? 0,
            canStart: overview.canStart[simulation.publicId] ?? false,
            monthlyBlocked: overview.perSimulation?.[simulation.publicId]?.blockedReason === 'FREE_LIMIT' || (!overview.perSimulation && !simulation.institutional && overview.plan === 'free' && overview.remaining === 0),
            attemptPlan: overview.plan,
            alreadyDone: (overview.counts[simulation.publicId] ?? 0) > 0,
          })));
        } catch (error) {
          console.error("Erro ao carregar o histórico de tentativas", error);
          setAttemptError(true);
          setSimulations(data);
        }
      } catch (error) {
        console.error("Erro ao buscar os simulados", error);
      } finally {
        setLoading(false);
      }
    };

    loadSimulations();
  }, [student?.planActive]);

  if (loading) {
    return <CardSkeleton layout="catalog" count={8} />;
  }

  return (
    <>
      {attemptError && <p className="mb-3 text-sm text-red-600">Não foi possível consultar o histórico de tentativas.</p>}
      <StudentSimulationCatalogContent student={student} simulations={simulations} quota={quota} />
    </>
  );
};

export default StudentSimulationCatalog;
