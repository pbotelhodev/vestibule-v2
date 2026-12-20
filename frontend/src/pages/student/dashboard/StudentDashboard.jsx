/* Const Tools */
import { useOutletContext } from "react-router-dom";
import { useEffect, useState } from "react";
/* Const Assets */

/* Const components */
import FreeDashboard from "../../../components/student/dashboard/free/FreeDashboard";
import PremiumDashboard from "../../../components/student/dashboard/premium/PremiuimDashboard";
import ProDashboard from "../../../components/student/dashboard/pro/ProDashboard";

/* Import services */
import { getStudentResults } from "../../../services/dashboard/callDashboard";

const StudentDashboard = () => {
  const { student } = useOutletContext();

  const [data, setData] = useState();

  useEffect(() => {
    const dashboardData = async () => {
      try {
        const response = await getStudentResults(student.id);
        +
        
        setData(response);
        return;
      } catch (error) {
        console.error(error);
      }
    };
    dashboardData();
  }, [student.id]);

  const currentPlan = student?.planActive || "free";

  const dashboards = {
    free: <FreeDashboard data={data} student={student} />,
    pro: <ProDashboard data={data} student={student} />,
    premium: <PremiumDashboard data={data} student={student} />,
  };

  return dashboards[currentPlan] || dashboards.free;
};
export default StudentDashboard;
