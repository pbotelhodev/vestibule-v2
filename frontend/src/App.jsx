import { lazy, Suspense } from "react";
import Loading from "./components/ui/Loading";
import { Routes, Route, Navigate,useLocation } from "react-router-dom";
import RouteScroll from "./components/ui/RouteScroll";
import GuestOnly from "./components/ui/GuestOnly";
import {currentTenantCode} from "./services/institutionHost";
import ExternalRedirect from "./components/ui/ExternalRedirect";
import InstitutionEntry from "./pages/institution/InstitutionEntry";
import InstitutionTenantLogin from "./pages/institution/InstitutionTenantLogin";
import InstitutionSessionBridge from "./pages/institution/InstitutionSessionBridge";
import SchoolStudentPortal from "./pages/institution/SchoolStudentPortal";
import InstitutionTenantShell from "./pages/institution/InstitutionTenantShell";

/* Landing Page */
import LandingHome from "./pages/landing/LandingHome";
import { SupportPage, TermsAndPrivacyPage, AboutPage, ContactPage } from "./pages/landing/PublicPages";
import ErrorPage from "./pages/landing/ErrorPage";
import LoginPage from "./pages/landing/Login";
import SigUpPage from "./pages/landing/SignUp";
import ForgetPass from "./pages/landing/ForgetPass";
import InstitutionMemberEmailConfirm from "./pages/institution/InstitutionMemberEmailConfirm";
import EmailChange from "./pages/landing/EmailChange";
import Enterprise from "./pages/landing/Enterprise";
import Advertise from "./pages/landing/Advertise";
import Plans from "./pages/landing/Plans";
import AffiliateProgram from "./pages/landing/AffiliateProgram";
import Checkout from "./pages/landing/Checkout";
import StaffPanel from "./pages/staff/StaffPanel";
import StaffLogin from "./pages/staff/StaffLogin";

const InstitutionPortal=lazy(()=>import("./pages/institution/InstitutionPortal"));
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

function TenantLoginRedirect(){const location=useLocation();return <Navigate to={{pathname:"/login",search:location.search,hash:location.hash}} state={location.state} replace/>;}

export default function App() {
  const tenant=currentTenantCode();
  if(tenant)return <InstitutionTenantShell code={tenant}><RouteScroll/><Routes>
    <Route path="/" element={<TenantLoginRedirect/>}/>
    <Route path="/login" element={<InstitutionTenantLogin/>}/>
    <Route path="/instituicao/login" element={<TenantLoginRedirect/>}/>
    <Route element={<GuestOnly/>}><Route path="/signup" element={<SigUpPage/>}/></Route>
    <Route path="/credenciais/recuperar" element={<ForgetPass/>}/>
    <Route path="/credenciais/trocar-email" element={<EmailChange/>}/>
    <Route path="/credenciais/trocar-email-institucional" element={<InstitutionMemberEmailConfirm/>}/>
    <Route path="/aluno/*" element={<SchoolStudentPortal/>}/>

    <Route path="/instituicao/*" element={<Suspense fallback={<Loading/>}><InstitutionPortal/></Suspense>}/>
    <Route path="/student/*" element={<Navigate to="/aluno" replace/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></InstitutionTenantShell>;
  const routes=(
    <>
    <RouteScroll />
    <Routes>
      {/* Landing Page */}
      <Route path="/" element={<LandingHome />} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SigUpPage />} />
      </Route>
      <Route path="/acesso-institucional" element={<InstitutionSessionBridge/>}/>
      <Route path="/credenciais/recuperar" element={<ForgetPass />} />
      <Route path="/credenciais/trocar-email" element={<EmailChange />} />
      <Route path="/planos" element={<Plans />} />
      <Route path="/divulgadores" element={<AffiliateProgram />} />
      <Route path="/checkout/:plan" element={<Checkout />} />
      <Route path="/anunciar" element={<Advertise />} />
      <Route path="/enterprise" element={<Enterprise />} />
      <Route path="/portal" element={<Navigate to="/student/dashboard" replace />} />
      <Route path="/faq" element={<Navigate to="/#perguntas" replace />} />
      <Route path="/ajuda" element={<SupportPage/>}/>
      <Route path="/termos-e-privacidade" element={<TermsAndPrivacyPage/>}/>
      <Route path="/sobre" element={<AboutPage/>}/>
      <Route path="/contato" element={<ContactPage/>}/>

      {/* ============= Student ============= */}
      <Route path="/encontrar-escola" element={<InstitutionEntry path="/signup"/>}/>
      <Route path="/aluno/*" element={<InstitutionEntry path="/aluno"/>}/>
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

      <Route path="/instituicao/login" element={<InstitutionEntry path="/login"/>} />
      <Route path="/instituicao/*" element={<InstitutionEntry path="/login"/>} />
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
  return routes;
}
