import { lazy, Suspense } from "react";
import Loading from "./components/ui/Loading";
import CardSkeleton from "./components/ui/CardSkeleton";
import { Routes, Route, Navigate,useLocation } from "react-router-dom";
import RouteScroll from "./components/ui/RouteScroll";
import GuestOnly from "./components/ui/GuestOnly";
import {currentTenantCode} from "./services/institutionHost";

const InstitutionEntry=lazy(()=>import("./pages/institution/InstitutionEntry"));
const InstitutionTenantLogin=lazy(()=>import("./pages/institution/InstitutionTenantLogin"));
const InstitutionSessionBridge=lazy(()=>import("./pages/institution/InstitutionSessionBridge"));
const SchoolStudentPortal=lazy(()=>import("./pages/institution/SchoolStudentPortal"));
const InstitutionTenantShell=lazy(()=>import("./pages/institution/InstitutionTenantShell"));

/* Landing Page */
import LandingHome from "./pages/landing/LandingHome";
const publicPage=name=>lazy(()=>import('./pages/landing/PublicPages').then(module=>({default:module[name]})));
const HelpCenter=lazy(()=>import("./pages/help/HelpCenter"));
const SupportPage=publicPage('SupportPage'),TermsAndPrivacyPage=publicPage('TermsAndPrivacyPage'),AboutPage=publicPage('AboutPage'),ContactPage=publicPage('ContactPage');
import ErrorPage from "./pages/landing/ErrorPage";
const LoginPage=lazy(()=>import("./pages/landing/Login"));
const SigUpPage=lazy(()=>import("./pages/landing/SignUp"));
const ForgetPass=lazy(()=>import("./pages/landing/ForgetPass"));
const InstitutionMemberEmailConfirm=lazy(()=>import("./pages/institution/InstitutionMemberEmailConfirm"));
const EmailChange=lazy(()=>import("./pages/landing/EmailChange"));
const Enterprise=lazy(()=>import("./pages/landing/Enterprise"));
const Advertise=lazy(()=>import("./pages/landing/Advertise"));
const Plans=lazy(()=>import("./pages/landing/Plans"));
const AffiliateProgram=lazy(()=>import("./pages/landing/AffiliateProgram"));
const Checkout=lazy(()=>import("./pages/landing/Checkout"));
const StaffPanel=lazy(()=>import("./pages/staff/StaffPanel"));
const StaffLogin=lazy(()=>import("./pages/staff/StaffLogin"));

const InstitutionPortal=lazy(()=>import("./pages/institution/InstitutionPortal"));
/* Sobre */
/* Contato */
/* Termos e Privacidade */

/* ============= Student ============= */
const StudentPanel=lazy(()=>import("./pages/student/StudentPanel"));
//Dashboard
const StudentDashboard=lazy(()=>import("./pages/student/dashboard/StudentDashboard"));
const StudentRelatorio=lazy(()=>import("./pages/student/dashboard/StudentReport.jsx"));
//Performance
const StudentPerformance=lazy(()=>import("./pages/student/performance/StudentPerformance"));
//Profile
const StudentProfile=lazy(()=>import("./pages/student/profile/StudentProfile.jsx"));
//Ranking
const StudentRanking=lazy(()=>import("./pages/student/ranking/studentRanking.jsx"));
const StudentEssays=lazy(()=>import("./pages/student/special/studentEssays"));
//Simulations
const StudentSimulationExam=lazy(()=>import("./pages/student/simulations/StudentSimulationExam.jsx"));
const StudentSimulationCatalog=lazy(()=>import("./pages/student/simulations/StudentSimulationCatalog.jsx"));
const StudentSimulationResult=lazy(()=>import("./pages/student/simulations/StudentSimulationResult"));

/* ============= Teacher ============= */

/* ============= Admin ============= */

/* ============= Instituition ============= */

const page=(Component,props,layout=null)=><Suspense fallback={layout?<CardSkeleton layout={layout}/>:<Loading/>}><Component {...props}/></Suspense>;

function TenantLoginRedirect(){const location=useLocation();return <Navigate to={{pathname:"/login",search:location.search,hash:location.hash}} state={location.state} replace/>;}

export default function App() {
  const tenant=currentTenantCode();
  if(tenant)return <Suspense fallback={<Loading/>}><InstitutionTenantShell code={tenant}><RouteScroll/><Routes>
    <Route path="/" element={<TenantLoginRedirect/>}/>
    <Route path="/login" element={page(InstitutionTenantLogin)}/>
    <Route path="/instituicao/login" element={<TenantLoginRedirect/>}/>
    <Route element={<GuestOnly/>}><Route path="/signup" element={page(SigUpPage)}/></Route>
    <Route path="/credenciais/recuperar" element={page(ForgetPass)}/>
    <Route path="/credenciais/trocar-email" element={page(EmailChange)}/>
    <Route path="/credenciais/trocar-email-institucional" element={page(InstitutionMemberEmailConfirm)}/>
    <Route path="/ajuda/guias" element={page(HelpCenter)}/>
    <Route path="/aluno/*" element={page(SchoolStudentPortal)}/>

    <Route path="/instituicao/*" element={page(InstitutionPortal)}/>
    <Route path="/student/*" element={<Navigate to="/aluno" replace/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></InstitutionTenantShell></Suspense>;
  const routes=(
    <>
    <RouteScroll />
    <Routes>
      {/* Landing Page */}
      <Route path="/" element={<LandingHome />} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={page(LoginPage)} />
        <Route path="/signup" element={page(SigUpPage)} />
      </Route>
      <Route path="/acesso-institucional" element={page(InstitutionSessionBridge)}/>
      <Route path="/credenciais/recuperar" element={page(ForgetPass)} />
      <Route path="/credenciais/trocar-email" element={page(EmailChange)} />
      <Route path="/planos" element={page(Plans)} />
      <Route path="/divulgadores" element={page(AffiliateProgram)} />
      <Route path="/checkout/:plan" element={page(Checkout)} />
      <Route path="/anunciar" element={page(Advertise)} />
      <Route path="/enterprise" element={page(Enterprise)} />
      <Route path="/portal" element={<Navigate to="/student/dashboard" replace />} />
      <Route path="/faq" element={<Navigate to="/#perguntas" replace />} />
      <Route path="/ajuda" element={page(SupportPage)}/>
      <Route path="/ajuda/guias" element={page(HelpCenter)}/>
      <Route path="/termos-e-privacidade" element={page(TermsAndPrivacyPage)}/>
      <Route path="/sobre" element={page(AboutPage)}/>
      <Route path="/contato" element={page(ContactPage)}/>

      {/* ============= Student ============= */}
      <Route path="/encontrar-escola" element={page(InstitutionEntry,{path:"/signup"})}/>
      <Route path="/aluno/*" element={page(InstitutionEntry,{path:"/aluno"})}/>
      <Route path="/student" element={page(StudentPanel)}>
        {/* Dashboard */}
        <Route index element={<Navigate to="/student/dashboard" replace />} />
        <Route path="dashboard" element={page(StudentDashboard,undefined,"dashboard")}>
          <Route path="relatorio" element={page(StudentRelatorio,undefined,"performance")} />
        </Route>

        {/* Simulados */}
        <Route path="simulados" element={page(StudentSimulationCatalog,undefined,"catalog")} />
        <Route
          path="simulados/:simulationId"
          element={page(StudentSimulationExam,undefined,"exam")}
        />
        <Route
          path="simulados/:simulationId/resultado"
          element={page(StudentSimulationResult,undefined,"result")}
        />
        <Route
          path="simulados/:simulationId/:attemptId"
          element={page(StudentSimulationResult,undefined,"result")}
        />

        {/* Performance */}
        <Route path="desempenho" element={page(StudentPerformance,undefined,"performance")} />

        {/* Perfil */}
        <Route path="perfil" element={page(StudentProfile,undefined,"profile")} />

        {/* Ranking */}
        <Route path="ranking" element={page(StudentRanking,undefined,"ranking")} />
        <Route path="redação" element={page(StudentEssays,undefined,"history")} />
        <Route path="*" element={<ErrorPage inPanel />} />
      </Route>

      <Route path="/instituicao/login" element={page(InstitutionEntry,{path:"/login"})} />
      <Route path="/instituicao/*" element={page(InstitutionEntry,{path:"/login"})} />
      <Route path="/staff/login" element={page(StaffLogin)} />
      <Route path="/staff" element={page(StaffPanel)} />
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
