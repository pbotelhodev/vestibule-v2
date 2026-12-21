/* Tools */
import { useOutletContext } from "react-router-dom";
import { useEffect, useState } from "react";

/* Components */
import StudentSimulationCatalogContent from "../../../components/student/simulations/StudentSimulationCatalogContent";
import Loading from "../../../components/ui/Loading";

/* Import Service */
import { getSimulations } from "../../../services/simulations/serviceSimulations";

const StudentSimulationCatalog = () => {
  /* State */
  const [simulations, setSimulations] = useState([]);
  const [loading, setLoading] = useState(true);

  /* Effects */

  useEffect(() => {
    setLoading(true);
    const loadSimulations = async () => {
      try {
        const data = await getSimulations();
        setSimulations(data);
      } catch (error) {
        console.error("Erro ao buscar os simulados", error);
      } finally {
        setLoading(false);
      }
    };

    loadSimulations();
  }, []);

  const { student } = useOutletContext();

  if (loading) {
    return <Loading />;
  }

  return (
    <StudentSimulationCatalogContent student={student} simulations={simulations} />
  );
};

export default StudentSimulationCatalog;
