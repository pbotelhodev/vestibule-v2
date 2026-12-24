import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BookmarkCheck, Check, CheckCircle2, Flag, RefreshCw } from "lucide-react";
import api from "../../../services/api";

const subjectLabels = { matematica:"Matemática", linguas:"Línguas", portugues:"Português", literatura:"Literatura", ingles:"Inglês", espanhol:"Espanhol", artes:"Artes", historia:"História", geografia:"Geografia", biologia:"Biologia", fisica:"Física", quimica:"Química", ciencias_humanas:"Ciências Humanas", ciencias_natureza:"Ciências da Natureza", geral:"Geral" };
const label = value => subjectLabels[String(value||"").toLowerCase()] ?? String(value||"Geral").toLowerCase().replace(/_/g," ").replace(/^./, x=>x.toUpperCase());
const ReviewQueue = ({studentId,onCountChange}) => {
  const [rows,setRows] = useState([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState(null);
  const [retry,setRetry] = useState(0);
  const [working,setWorking] = useState({});
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null); setRows([]);
    api.get("/student/review-queue").then(({data})=>{ if(active) setRows(data.questions); }).catch(()=>{ if(active) setError("Não foi possível carregar sua fila."); }).finally(()=>{ if(active) setLoading(false); });
    return ()=>{ active=false; };
  },[studentId,retry]);

  useEffect(()=>{ onCountChange(loading || (error && rows.length === 0) ? null : rows.length); },[loading,error,rows.length,onCountChange]);
  const review = async id => {
    setWorking(prev=>({...prev,[id]:true})); setError(null);
    try {
      await api.patch("/student/review-queue/"+encodeURIComponent(id));
      setRows(prev=>prev.filter(row=>row.id!==id));
    } catch {
      setError("Não foi possível registrar a revisão. A questão continua na fila; tente novamente.");
    } finally {
      setWorking(prev=>({...prev,[id]:false}));
    }
  };

  return <section className="min-w-0 space-y-4 pb-8" aria-label="Minha fila de revisão">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-100 bg-linear-to-br from-teal-50 via-white to-cyan-50 p-5 shadow-sm sm:p-6">
      <div className="min-w-0"><div><h2 className="text-xl font-bold tracking-tight text-blue-950 sm:text-2xl">Questões marcadas para revisão</h2><p className="mt-1.5 text-sm leading-6 text-slate-600">Reveja as questões que você sinalizou durante os simulados e conclua uma de cada vez.</p></div></div>
      {!loading && (!error || rows.length > 0) && <span aria-live="polite" className="rounded-full border border-teal-200 bg-white px-3 py-2 text-xs font-bold tabular-nums text-teal-800">{rows.length} {rows.length===1?"pendente":"pendentes"}</span>}
    </header>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button type="button" onClick={()=>setRetry(x=>x+1)} className="inline-flex items-center gap-1.5 font-semibold underline"><RefreshCw className="size-4"/> Recarregar</button></div>}
    {loading ? <div aria-label="Carregando revisões" aria-busy="true" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{[1,2,3].map(i=><div key={i} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 motion-safe:animate-pulse"><div className="h-6 w-32 rounded bg-slate-100"/><div className="h-5 w-2/3 rounded bg-slate-100"/><div className="h-16 rounded bg-slate-100"/><div className="h-10 rounded-lg bg-slate-100"/></div>)}</div> : rows.length ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {rows.map(row=><article key={row.id} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-200 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800"><Flag className="size-3.5"/> Questão {row.order}</span><span className="text-xs font-semibold text-slate-500">{label(row.subject)}</span></div>
        <h3 className="mt-3 text-base font-bold leading-snug text-blue-950">{row.topic || label(row.subject)}</h3><p className="mt-1 break-words text-xs text-slate-500">{row.simulationTitle}</p>
        <p className="mt-4 line-clamp-4 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-slate-600">{row.excerpt}</p>
        <div className="mt-auto pt-5"><div className="grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-2 md:grid-cols-1 2xl:grid-cols-2"><Link to={"/student/simulados/"+encodeURIComponent(row.simulationId)+"/"+encodeURIComponent(row.attemptId)+"?questao="+encodeURIComponent(row.questionId)} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-blue-950 transition hover:border-teal-300 hover:bg-teal-50"><ArrowUpRight className="size-4"/> Ver correção</Link><button type="button" disabled={working[row.id]} onClick={()=>review(row.id)} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60"><Check className="size-4"/>{working[row.id]?"Salvando...":"Revisado"}</button></div></div>
      </article>)}
    </div> : !error && <div className="rounded-2xl border border-dashed border-teal-200 bg-white p-8 text-center shadow-sm sm:p-12"><div className="mx-auto grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700"><CheckCircle2 className="size-7"/></div><h3 className="mt-4 text-lg font-bold text-blue-950">Sua fila está em dia!</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">Ao marcar uma questão para revisão durante um simulado, ela aparecerá aqui depois da entrega.</p><Link to="/student/simulados" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"><BookmarkCheck className="size-4"/> Explorar simulados</Link></div>}
  </section>;
};
export default ReviewQueue;
