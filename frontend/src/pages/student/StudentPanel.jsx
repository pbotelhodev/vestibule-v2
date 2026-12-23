import { Outlet, Navigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { getMe } from "../../services/authServices";
import { getSessionToken, clearSessionToken } from "../../services/authSession";
import CardSkeleton from "../../components/ui/CardSkeleton";

import PanelAside from "../../components/student/panelAside/StudentPanelAside";

const StudentPanel = () => {
  const location = useLocation();
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(Boolean(getSessionToken()));
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const onExpired = () => { clearSessionToken(); setStudent(null); setLoading(false); setFailed(false); };
    window.addEventListener("vestibule:session-expired", onExpired);
    const verifyLocalExpiry = () => { if (!getSessionToken()) onExpired(); };
    window.addEventListener("focus", verifyLocalExpiry);
    const expiryTimer = setInterval(verifyLocalExpiry, 15000);
    const loadStudent = async () => {
      if (!getSessionToken()) { onExpired(); return; }
      setLoading(true);
      setFailed(false);
      try {
        const account = await getMe();
        if (active) setStudent(account);
      } catch (error) {
        if (!active) return;
        if (error.response?.status === 401) { clearSessionToken(); setStudent(null); }
        else setFailed(true);
      } finally { if (active) setLoading(false); }
    };
    loadStudent();
    return () => { active = false; clearInterval(expiryTimer); window.removeEventListener("focus", verifyLocalExpiry); window.removeEventListener("vestibule:session-expired", onExpired); };
  }, [retry]);

  useEffect(() => {
    if (!student?.id) return;
    let active = true;
    if (!getSessionToken()) { setStudent(null); return; }
    getMe().then(account => { if (active) setStudent(account); }).catch(error => {
      if (active && error.response?.status === 401) { clearSessionToken(); setStudent(null); }
    });
    return () => { active = false; };
  }, [location.pathname, student?.id]);

  useEffect(() => {
    if (!student) return;
    const root = document.documentElement;
    root.dataset.studentPlan = student.planActive ?? "free";
    return () => { delete root.dataset.studentPlan; };
  }, [student?.planActive]);

  if (loading) return (
    <main className="min-h-dvh bg-slate-50 px-4 py-6 md:pl-24 md:pr-6">
      <div aria-hidden="true" className="fixed inset-y-0 left-0 hidden w-20 border-r border-slate-200 bg-white p-3 md:block"><div className="mx-auto size-10 rounded-xl bg-slate-100" /><div className="mt-8 space-y-4">{Array.from({length:5},(_,i)=><div key={i} className="h-12 rounded-lg bg-slate-100 motion-safe:animate-pulse" />)}</div></div>
      <CardSkeleton layout={location.pathname.includes("/simulados") ? "catalog" : location.pathname.includes("/desempenho") ? "performance" : location.pathname.includes("/ranking") ? "ranking" : location.pathname.includes("/perfil") ? "profile" : "dashboard"} student={student} />
    </main>
  );
  if (failed) return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <h1 className="text-xl font-bold text-blue-950">Não foi possível carregar sua conta</h1>
        <p className="mt-3 text-sm text-slate-500">Confira a conexão e tente novamente.</p>
        <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white">Tentar novamente</button>
      </div>
    </main>
  );
  if (!student) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <main className="relative min-h-dvh bg-white text-blue-950">
      {/* Fundo fixo */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-white">
        {/* Fundo quadriculado suave */}
        <div className="absolute inset-0 student-grid-bg bg-size-[56px_56px] opacity-45" />

        {/* Pontinhos sutis */}
        <div className="absolute inset-0 student-dot-bg bg-size-[28px_28px] opacity-10" />

        {/* Bolas sólidas grandes */}
        <div className="absolute -top-28 right-10 size-72 rounded-full bg-(--student-orb-a) md:size-88 2xl:size-104 animate-[floatSoft_9s_ease-in-out_infinite]" />
        <div className="absolute top-1/3 -left-36 size-72 rounded-full bg-(--student-orb-b) md:size-88 2xl:size-100 animate-[floatReverse_11s_ease-in-out_infinite]" />
        <div className="absolute right-87 bottom-12 size-60 rounded-full bg-(--student-orb-c) md:size-76 2xl:size-88 animate-[floatSoft_10s_ease-in-out_infinite]" />

        {/* Bolinhas pequenas */}
        <div className="absolute top-24 left-28 hidden size-3 rounded-full bg-(--student-dot-a) md:block animate-[dotFloat_6s_ease-in-out_infinite]" />
        <div className="absolute top-40 right-44 hidden size-2.5 rounded-full bg-(--student-dot-b) lg:block animate-[dotFloat_7s_ease-in-out_infinite]" />
        <div className="absolute top-[46%] left-[34%] hidden size-2 rounded-full bg-(--student-dot-c) md:block animate-[dotFloat_8s_ease-in-out_infinite]" />
      </div>

      <PanelAside student={student} />

      {/* Conteúdo rolável */}
      <section className="relative min-h-dvh px-4 py-4 pt-20 md:pl-24 md:pt-4 lg:pr-8 xl:pl-28 2xl:px-10 2xl:pl-32">
        <div className="mx-auto w-full max-w-7xl 2xl:max-w-430">
          <Outlet context={{ student, setStudent }} />
        </div>
      </section>
    </main>
  );
};

export default StudentPanel;
