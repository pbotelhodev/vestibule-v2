import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Trophy, Medal, ArrowRight, Users, Target, Crown, RefreshCw } from "lucide-react";
import CardSkeleton from "../../../components/ui/CardSkeleton";
import { getStudentRanking, planThemes, formatPercent } from "../../../services/performace/servicesPerformace";

const card = "rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm shadow-slate-950/[.025]";
const rankStyle = {1: "bg-amber-100 text-amber-800 ring-amber-200",2: "bg-slate-100 text-slate-700 ring-slate-200",3:"bg-orange-100 text-orange-800 ring-orange-200"};
const initial = (name) => (String(name || "Estudante").trim()[0] || "E").toLocaleUpperCase("pt-BR");

function Podium({ ranking, theme }) {
  return <div className="grid gap-3 sm:grid-cols-3">
    {ranking.slice(0,3).map((entry) => <article key={entry.rank} className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center" style={entry.isCurrentStudent ? {borderColor:theme.color,backgroundColor:theme.tint} : undefined}>
      <div className={`mx-auto grid size-12 place-items-center rounded-2xl ring-1 ${rankStyle[entry.rank] || "bg-white text-slate-700 ring-slate-200"}`}>{entry.rank === 1 ? <Crown className="size-6" /> : <Medal className="size-6" />}</div>
      <p className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-500">{entry.rank}º lugar</p>
      <h3 className="mt-1 truncate font-bold text-slate-900">{entry.displayName}{entry.isCurrentStudent && " (você)"}</h3>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{entry.totalCorrect}</p><p className="text-xs text-slate-500">acertos válidos</p>
      <div className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-500"><span>{formatPercent(entry.accuracy)} de acerto</span><span>·</span><span>{entry.attempts} simulados</span></div>
    </article>)}
  </div>;
}

export default function StudentRanking() {
  const { student } = useOutletContext();
  const theme = planThemes[student?.planActive?.toLowerCase()] || planThemes.free;
  const [data,setData] = useState(null);
  const [error,setError] = useState(false);
  const [revision,setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    if (!student?.id) return;
    getStudentRanking().then(result => {if (active) {setData(result);setError(false);}}).catch(() => {if(active)setError(true);});
    return () => {active=false;};
  }, [student?.id, revision]);
  const ranking = Array.isArray(data?.ranking) ? data.ranking : [];
  const myEntry = ranking.find(entry => entry.isCurrentStudent);
  const rank = typeof data?.myRank === "object" ? data?.myRank?.rank : data?.myRank;
  const maxCorrect = Math.max(1, ...ranking.map(entry => Number(entry.totalCorrect) || 0));
  return <div className="mx-auto max-w-7xl space-y-5 pb-10">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em]" style={{color:theme.dark}}>Comunidade · {theme.name}</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">Ranking de estudantes</h1><p className="mt-1 text-sm text-slate-500">Desafie sua própria evolução e acompanhe sua posição na comunidade.</p></div><Link to="/student/simulados" className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white ${theme.button}`}>Explorar simulados <ArrowRight className="size-4" /></Link></header>
    {error ? <section className={card}><h2 className="font-bold text-slate-900">Não foi possível carregar o ranking.</h2><p className="mt-1 text-sm text-slate-500">Tente novamente em instantes.</p><button className="mt-4 flex items-center gap-2 text-sm font-bold" style={{color:theme.dark}} onClick={() => {setError(false);setRevision(n=>n+1);}}><RefreshCw className="size-4" /> Tentar novamente</button></section> : !data ? <CardSkeleton layout="ranking" /> : <>
      <section className="flex flex-col justify-between gap-5 rounded-3xl border p-6 sm:flex-row sm:items-center" style={{borderColor:theme.border,background:`linear-gradient(125deg, ${theme.tint}, white)`}}>
        <div className="flex items-center gap-4"><span className="grid size-14 shrink-0 place-items-center rounded-2xl border bg-white" style={{borderColor:theme.border,color:theme.dark}}><Trophy className="size-7" /></span><div><p className="text-sm font-semibold" style={{color:theme.dark}}>{data.period?.label || "Ranking mensal"}</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{rank != null ? `Você está em ${rank}º lugar!` : "Conquiste sua primeira posição"}</h2><p className="mt-1 text-sm text-slate-600">{rank != null ? "Continue praticando para melhorar seu resultado." : "Conclua um simulado para participar do ranking do mês."}</p></div></div>
        <div className="grid shrink-0 grid-cols-2 gap-5 rounded-2xl border bg-white p-4" style={{borderColor:theme.border}}><div><p className="text-xs text-slate-500">Seus acertos</p><strong className="mt-1 block text-2xl text-slate-900">{myEntry?.totalCorrect ?? "—"}</strong></div><div><p className="text-xs text-slate-500">Sua precisão</p><strong className="mt-1 block text-2xl text-slate-900">{formatPercent(myEntry?.accuracy)}</strong></div></div>
      </section>
      {!ranking.length ? <section className={card}><div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center"><Trophy className="size-9" style={{color:theme.dark}}/><h2 className="mt-4 font-bold text-slate-900">O pódio ainda está vazio</h2><p className="mt-1 max-w-sm text-sm text-slate-500">Assim que os primeiros resultados deste mês forem registrados, a classificação aparecerá aqui.</p><Link to="/student/simulados" className="mt-4 text-sm font-bold" style={{color:theme.dark}}>Fazer um simulado →</Link></div></section> : <>
        <section className={card}><h2 className="mb-1 text-lg font-bold text-slate-900">Destaques do mês</h2><p className="mb-5 text-sm text-slate-500">Os primeiros colocados na classificação.</p><Podium ranking={ranking} theme={theme}/></section>
        <section className={card}>
          <div className="mb-5 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-900">Classificação geral</h2><p className="mt-1 text-sm text-slate-500">A posição é atualizada a partir dos resultados registrados.</p></div><span className="flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600"><Users className="size-4" /> {ranking.length} participantes</span></div>
          <div className="space-y-2">
            {ranking.map(entry => <article key={entry.rank} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border p-3 sm:gap-5 sm:p-4" style={entry.isCurrentStudent ? {borderColor:theme.color,backgroundColor:theme.tint} : {borderColor:"#E2E8F0"}}>
              <span className="w-8 text-center text-sm font-bold text-slate-600">{entry.rank}º</span>
              <div className="min-w-0"><div className="flex items-center gap-2"><span className="grid size-8 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-700">{initial(entry.displayName)}</span><h3 className="truncate text-sm font-bold text-slate-900">{entry.displayName}</h3>{entry.isCurrentStudent && <span className="shrink-0 rounded-full px-2 py-0.5 text-xs font-bold" style={{backgroundColor:"white",color:theme.dark}}>Você</span>}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><div className="h-full rounded-full" style={{backgroundColor:theme.color,width:`${Math.min(100,Math.max(0, Number(entry.totalCorrect)/maxCorrect*100))}%`}}/></div>
              </div><div className="text-right"><p className="text-sm font-bold tabular-nums text-slate-900">{entry.totalCorrect} acertos</p><p className="mt-1 text-xs text-slate-500">{formatPercent(entry.accuracy)} · {entry.attempts} sim.</p></div>
            </article>)}
          </div>
        </section>
      </>}
      <aside className={card}><div className="flex items-start gap-3"><Target className="mt-1 size-5 shrink-0" style={{color:theme.dark}}/><div><h2 className="font-bold text-slate-900">Como funciona o ranking?</h2><p className="mt-1 text-sm leading-relaxed text-slate-600">{data.methodology || "Apenas a melhor tentativa de cada simulado neste mês conta. As posições são definidas pelo total de acertos válidos, com precisão como critério de desempate."}</p><p className="mt-2 text-xs leading-relaxed text-slate-500">As informações são exibidas com nomes de exibição para preservar a privacidade dos estudantes. O ranking não equivale à classificação oficial de nenhum vestibular.</p></div></div></aside>
    </>}
  </div>;
}
