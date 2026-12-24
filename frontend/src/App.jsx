import { Routes, Route, Navigate } from "react-router-dom";
import RouteScroll from "./components/ui/RouteScroll";
import GuestOnly from "./components/ui/GuestOnly";

/* Landing Page */
import LandingHome from "./pages/landing/LandingHome";
import ErrorPage from "./pages/landing/ErrorPage";
import LoginPage from "./pages/landing/Login";
import SigUpPage from "./pages/landing/SignUp";
import ForgetPass from "./pages/landing/ForgetPass";
import EmailChange from "./pages/landing/EmailChange";
import Enterprise from "./pages/landing/Enterprise";
import Plans from "./pages/landing/Plans";
import Checkout from "./pages/landing/Checkout";
import StaffPanel from "./pages/staff/StaffPanel";
import StaffLogin from "./pages/staff/StaffLogin";
/* Sobre */
/* Contato */
/* Termos e Privacidade */

/* ============= Student ============= */
import StudentPanel from "./pages/student/StudentPanel";
//Dashboard
import StudentDashboard from "./pages/student/dashboard/StudentDashboard";
import StudentRelatorio from "./pages/student/dashboard/StudentReport.jsx";
//Performance
import StudentPerformance from "./pages/student/performance/StudentPerformance";
//Profile
import StudentProfile from "./pages/student/profile/StudentProfile.jsx";
//Ranking
import StudentRanking from "./pages/student/ranking/studentRanking.jsx";
import StudentEssays from "./pages/student/special/studentEssays";
//Simulations
import StudentSimulationExam from "./pages/student/simulations/StudentSimulationExam.jsx";
import StudentSimulationCatalog from "./pages/student/simulations/StudentSimulationCatalog.jsx";
import StudentSimulationResult from "./pages/student/simulations/StudentSimulationResult";

/* ============= Teacher ============= */

/* ============= Admin ============= */

/* ============= Instituition ============= */

export default function App() {
  return (
    <>
    <RouteScroll />
    <Routes>
      {/* Landing Page */}
      <Route path="/" element={<LandingHome />} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SigUpPage />} />
      </Route>
      <Route path="/credenciais/recuperar" element={<ForgetPass />} />
      <Route path="/credenciais/trocar-email" element={<EmailChange />} />
      <Route path="/planos" element={<Plans />} />
      <Route path="/checkout/:plan" element={<Checkout />} />
      <Route path="/enterprise" element={<Enterprise />} />
      <Route path="/portal" element={<Navigate to="/student/dashboard" replace />} />
      <Route path="/faq" element={<Navigate to="/#perguntas" replace />} />

      {/* ============= Student ============= */}
      <Route path="/student" element={<StudentPanel />}>
        {/* Dashboard */}
        <Route index element={<Navigate to="/student/dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboard />}>
          <Route path="relatorio" element={<StudentRelatorio />} />
        </Route>

        {/* Simulados */}
        <Route path="simulados" element={<StudentSimulationCatalog />} />
        <Route
          path="simulados/:simulationId"
          element={<StudentSimulationExam />}
        />
        <Route
          path="simulados/:simulationId/resultado"
          element={<StudentSimulationResult />}
        />
        <Route
          path="simulados/:simulationId/:attemptId"
          element={<StudentSimulationResult />}
        />

        {/* Performance */}
        <Route path="desempenho" element={<StudentPerformance />} />

        {/* Perfil */}
        <Route path="perfil" element={<StudentProfile />} />

        {/* Ranking */}
        <Route path="ranking" element={<StudentRanking />} />
        <Route path="redação" element={<StudentEssays />} />
        <Route path="*" element={<ErrorPage inPanel />} />
      </Route>

      <Route path="/staff/login" element={<StaffLogin />} />
      <Route path="/staff" element={<StaffPanel />} />
      <Route path="/admin" element={<Navigate to="/staff" replace />} />

      {/* ============= Teacher ============= */}

      {/* Institution */}

      {/* Error Page */}
      <Route path="*" element={<ErrorPage />} />
    </Routes>
    </>
  );
}
