import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, BookOpenCheck, Clock3, Target, BarChart3, History } from "lucide-react";
import { getStudentResults } from "../../../services/dashboard/callDashboard";
import Loading from "../../../components/ui/Loading";

const themes = {
  free: { color:"text-violet-700", soft:"bg-violet-50 border-violet-100 text-violet-700", button:"bg-violet-600 hover:bg-violet-700" },
  pro: { color:"text-blue-700", soft:"bg-blue-50 border-blue-100 text-blue-700", button:"bg-blue-700 hover:bg-blue-800" },
  premium: { color:"text-teal-700", soft:"bg-teal-50 border-teal-100 text-teal-700", button:"bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 hover:opacity-90" },
};

const StudentDashboard = () => {
  const { student } = useOutletContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const theme = themes[student.planActive] ?? themes.free;
  useEffect(() => {
    let active = true;
    setError(false);
    getStudentResults().then(results => { if(active) setData(results); }).catch(() => { if(active) setError(true); });
    return () => { active = false; };
  }, [student.id, student.planActive, retry]);

  if (!data && !error) return <Loading student={student} />;
  const quota = data?.quota ?? student.quota;
  const metrics = [
    { label:"Tentativas concluídas", value:data?.completedAttempts ?? "—", Icon:BookOpenCheck },
    { label:"Taxa de acertos", value:data?.averageHitRate == null ? "—" : `${data.averageHitRate}%`, Icon:Target },
    { label:"Questões respondidas", value:data?.totalAnswered ?? "—", Icon:BarChart3 },
    { label:"Tempo de estudo", value:data ? (data.durationSeconds < 60 ? `${data.durationSeconds}s` : `${Math.floor(data.durationSeconds/3600)}h ${Math.floor(data.durationSeconds/60)%60}min`) : "—", Icon:Clock3 },
  ];

  return (
    <section className="mx-auto w-full max-w-450 space-y-5 pb-8">
      <header className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-center">
        <div>
          <span className={`text-xs font-bold uppercase tracking-wider ${theme.color}`}>Seu espaço de estudos</span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-blue-950 sm:text-4xl">Olá, {student.name.split(" ")[0]}.</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">Acompanhe seu progresso e continue sua preparação com simulados e revisão personalizada.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/student/simulados" className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white ${theme.button}`}>Escolher simulado <ArrowRight className="size-4" /></Link>
            <Link to="/student/desempenho" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-blue-950 hover:bg-slate-50">Ver desempenho</Link>
          </div>
        </div>
        <div className={`rounded-xl border p-4 ${theme.soft}`}>
          <p className="text-xs font-semibold uppercase tracking-wider">Seu plano</p>
          <h2 className="mt-1 text-2xl font-bold capitalize text-blue-950">{student.planActive}</h2>
          {quota?.unlimited ? <p className="mt-3 text-sm font-semibold">Simulados ilimitados</p> : (
            <>
              <p className="mt-3 text-sm font-semibold">{quota?.remaining ?? "—"} de {quota?.limit ?? 2} tentativas restantes</p>
              {quota?.limit && <div className="mt-2 h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-violet-600" style={{width: `${Math.min(100,100*quota.used/quota.limit)}%`}} /></div>}
              {quota?.resetsAt && <p className="mt-2 text-xs">Renova em {new Date(quota.resetsAt).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</p>}
            </>
          )}
        </div>
      </header>
      {error && <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-100 bg-white p-4 text-sm text-rose-700">Não foi possível carregar o desempenho.<button onClick={() => setRetry(x=>x+1)} className="font-bold underline" type="button">Tentar novamente</button></div>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({label,value,Icon}) => (
          <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className={`grid size-10 place-items-center rounded-lg border ${theme.soft}`}><Icon className="size-5" /></div>
            <strong className="mt-3 block text-2xl font-bold tabular-nums text-blue-950">{value}</strong>
            <p className="mt-1 text-sm text-slate-500">{label}</p>
          </article>
        ))}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div><h2 className="text-xl font-bold text-blue-950">Tentativas recentes</h2><p className="mt-1 text-sm text-slate-500">Abra qualquer correção para revisar suas respostas.</p></div>
          <History className={`size-5 ${theme.color}`} />
        </div>
        {data?.simulationsHistory?.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.simulationsHistory.slice(0,6).map(a => (
              <Link key={a.id} to={`/student/simulados/${a.publicId}/${a.id}`} className="rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 hover:shadow-sm">
                <p className="line-clamp-2 text-sm font-bold text-blue-950">{a.title}</p>
                <p className="mt-1 text-xs text-slate-500">{new Date(a.finishedAt).toLocaleString("pt-BR")}</p>
                <div className={`mt-3 flex items-center justify-between text-sm font-semibold ${theme.color}`}><span>{a.percentage}% de acertos</span><ArrowRight className="size-4" /></div>
              </Link>
            ))}
          </div>
        ) : <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">{error ? "Histórico indisponível." : "Você ainda não concluiu nenhum simulado. Sua evolução aparecerá aqui."}</div>}
      </section>
    </section>
  );
};
export default StudentDashboard;
