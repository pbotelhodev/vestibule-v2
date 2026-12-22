/* Tools */
import { useOutletContext, useParams } from "react-router-dom";
import { useEffect, useState } from "react";

/* Components */
import StudentSimulationExamContent from "../../../components/student/simulations/StudentSimulationExamContent";
import Loading from "../../../components/ui/Loading";

/* Import Service */
import { getSimulationExam } from "../../../services/simulations/serviceSimulations";

const StudentSimulationExam = () => {
  /* State */
  const [simulation, setSimulation] = useState(null);
  const [loading, setLoading] = useState(true);

  const { student } = useOutletContext();

  const { simulationId } = useParams();
  /* Effects */

  useEffect(() => {
    setLoading(true);
    const loadSimulationExam = async (publicId) => {
      try {
        const data = await getSimulationExam(publicId);
        setSimulation(data);
        console.log(data);
      } catch (error) {
        console.error("Erro ao buscar o simulado", error);
      } finally {
        setLoading(false);
      }
    };

    loadSimulationExam(simulationId);
    console.log(simulationId);
  }, [simulationId]);

  if (loading) {
    return <Loading />;
  }

  if (!simulation) {
    return <p>Não foi possível carregar o simulado.</p>;
  }

  return (
    <StudentSimulationExamContent simulation={simulation} student={student} />
  );
};

export default StudentSimulationExam;
