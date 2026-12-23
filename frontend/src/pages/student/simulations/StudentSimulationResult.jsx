import {
  useLocation,
  useParams,
  useOutletContext
} from "react-router-dom";


const StudentSimulationResult = () => {
/* Recupera dos dados da URL */

const {simulationId, attemptId} = useParams()

/* Recupera os dados do contexto */
const {student} = useOutletContext()

/* Recupera os do state */
const location = useLocation()
const dataExam = location.state?.dataExam;


console.log(simulationId, attemptId, dataExam, student)

};

export default StudentSimulationResult;
