import ContextSupportLink from "../../../components/ui/ContextSupportLink";
import api from "../../../services/api";
import { useInfiniteList } from "../../../services/useInfiniteList";
import InfiniteListFooter from "../../../components/ui/InfiniteListFooter";
import { Link, useOutletContext } from "react-router-dom";
import { Trophy, ArrowRight, Users, Target, RefreshCw } from "lucide-react";
import MediaImage from "../../../components/ui/MediaImage";
import { planThemes, formatPercent } from "../../../services/performace/servicesPerformace";

const card = "rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm shadow-slate-950/[.025]";
const rankStyle = {1: "bg-amber-100 text-amber-800 ring-amber-200",2: "bg-slate-100 text-slate-700 ring-slate-200",3:"bg-orange-100 text-orange-800 ring-orange-200"};
const initials = name => (String(name || "Estudante").trim().split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0]).join("") || "E").toLocaleUpperCase("pt-BR");

function RankingAvatar({entry,large=false}){
  const size=large?"size-16 text-lg":"size-9 text-xs";
  const style=large?(rankStyle[entry.rank] || "bg-white text-slate-700 ring-slate-200"):"bg-white text-slate-700 ring-slate-200";
  return <MediaImage rankingAvatar src={entry.avatarUrl} alt="" fallback={initials(entry.displayName)} className={["shrink-0 overflow-hidden rounded-full object-cover font-bold ring-1",size,style].join(" ")}/>;
}

function Podium({ ranking, theme }) {
  return <div className="grid gap-3 sm:grid-cols-3">
    {ranking.slice(0,3).map((entry, index) => <article key={`${entry.rank}-${entry.displayName}-${index}`} className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center" style={entry.isCurrentStudent ? {borderColor:theme.color,backgroundColor:theme.tint} : undefined}>
      <div className="flex justify-center"><RankingAvatar entry={entry} large /></div>
      <p className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-500">{entry.rank}º lugar</p>
      <h3 className="mt-1 truncate font-bold text-slate-900">{entry.displayName}{entry.isCurrentStudent && " (você)"}</h3>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{formatPercent(entry.accuracy)}</p><p className="text-xs text-slate-500">média de acertos</p>
      <div className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-500"><span>{entry.totalCorrect} acertos</span><span>·</span><span>{entry.attempts} simulados</span></div>
    </article>)}
  </div>;
}

export default function StudentRanking() {
  const { student } = useOutletContext();
  const plan = student?.planActive?.toLowerCase();
  const theme = planThemes[plan] || planThemes.free;
  const reward = {
    free: "1 mês de Pro grátis",
    pro: "1 mês de Premium grátis",
    premium: "mais 1 mês de Premium grátis",
  }[plan];
  const list=useInfiniteList({api,path:student?.id?'/student/ranking':null,identityKey:JSON.stringify([student?.id,plan]),errorText:()=>"Não foi possível consultar o ranking.",rowKeys:['ranking']});
  const {data,error,retry}=list;
  const testAccount=data?.eligibility==="test_account";
  const ranking=Array.isArray(data?.ranking)?data.ranking:[];
  const myEntry=data?.myEntry||ranking.find(entry=>entry.isCurrentStudent);
  const rank = typeof data?.myRank === "object" ? data?.myRank?.rank : data?.myRank;

  return <div className="mx-auto w-full max-w-450 space-y-4 pb-10 md:space-y-5">
    <section aria-labelledby="ranking-title" className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm shadow-slate-950/[.025]">
      <header className="flex min-w-0 flex-col items-start gap-4 px-5 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pt-6">
        <div className="min-w-0">
          <h1 id="ranking-title" className="text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Ranking de estudantes</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">Veja sua posição e compare sua média de acertos no mês.</p>
        </div>
        <Link to="/student/simulados" className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.button}`}>Explorar simulados <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </header><div className="flex justify-end px-5"><ContextSupportLink category="RANKING"/></div>

      <div className={`mx-5 mt-5 grid border-t border-slate-200 sm:mx-6 sm:mt-6 ${reward && !testAccount ? "xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]" : ""}`}>
        <div className="min-w-0 py-5 sm:py-6 xl:pr-6">
          <p className="text-sm font-semibold capitalize text-slate-500">{data?.period?.label || "Ranking mensal"}</p>
          {error ? <div className="mt-3">
            <h2 className="font-semibold text-slate-900">Não foi possível carregar o ranking.</h2>
            <p className="mt-1 text-sm text-slate-500">Tente novamente em instantes.</p>
            <button className="mt-3 inline-flex items-center gap-2 text-sm font-semibold" style={{color:theme.dark}} onClick={retry}><RefreshCw className="size-4" aria-hidden="true" /> Tentar novamente</button>
          </div> : !data ? <div data-loading-kind="skeleton" role="status" aria-label="Carregando sua posição" className="mt-3 space-y-3 motion-safe:animate-pulse">
            <div className="h-8 w-40 rounded-md bg-slate-200" aria-hidden="true"/>
            <div className="h-3 w-56 max-w-full rounded-md bg-slate-100" aria-hidden="true"/>
            <div className="grid grid-cols-2 gap-4 pt-2" aria-hidden="true"><div className="h-12 rounded-lg bg-slate-100"/><div className="h-12 rounded-lg bg-slate-100"/></div>
          </div> : <>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{testAccount ? "Conta de teste" : rank != null ? <><span style={{color:theme.dark}}>{rank}º lugar</span> no ranking</> : "Ainda sem posição"}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">{testAccount ? "As tentativas desta conta de homologação não entram no ranking público nem na premiação. Veja seus acertos em Desempenho." : rank != null ? "Continue praticando para melhorar sua média." : "Conclua uma tentativa pessoal válida para participar do ranking deste mês."}</p>
            {!testAccount && <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-4 sm:gap-x-10">
              <div className="min-w-0"><dt className="text-xs font-medium text-slate-500">Sua média</dt><dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{formatPercent(myEntry?.accuracy)}</dd></div>
              <div className="min-w-0 border-l border-slate-200 pl-5 sm:pl-8"><dt className="text-xs font-medium text-slate-500">Simulados considerados</dt><dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{myEntry?.attempts ?? "-"}</dd></div>
            </dl>}
          </>}
        </div>
        {reward && !testAccount && <aside aria-label="Premiação mensal" className="min-w-0 border-t border-slate-200 py-5 sm:py-6 xl:border-t-0 xl:border-l xl:pl-6">
          <div className="flex items-start gap-3.5">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><Trophy aria-hidden="true" className="size-6"/></div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-700">Premiação do mês</p>
              <h2 className="mt-1 text-lg font-bold leading-snug text-slate-900">Ganhe {reward}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Termine o mês em primeiro lugar pela melhor média de acertos e receba o benefício.</p>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">Liberado após o fechamento e a conferência do ranking mensal.</p>
            </div>
          </div>
        </aside>}
      </div>
    </section>
    {!error && !data && <div aria-hidden="true" className={card + " space-y-4 motion-safe:animate-pulse"}><div className="h-5 w-40 rounded-md bg-slate-200"/><div className="grid gap-3 sm:grid-cols-3">{[1,2,3].map(place=><div key={place} className="h-40 rounded-2xl bg-slate-100"/>)}</div></div>}
    {!error && data && <>
      {!ranking.length ? <section className={card}><div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center"><Trophy className="size-9" style={{color:theme.dark}}/><h2 className="mt-4 font-bold text-slate-900">O pódio ainda está vazio</h2><p className="mt-1 max-w-sm text-sm text-slate-500">Assim que os primeiros resultados deste mês forem registrados, a classificação aparecerá aqui.</p><Link to="/student/simulados" className="mt-4 text-sm font-bold" style={{color:theme.dark}}>Fazer um simulado →</Link></div></section> : <>
        <section className={card}><h2 className="mb-1 text-lg font-bold text-slate-900">Destaques do mês</h2><p className="mb-5 text-sm text-slate-500">Os primeiros colocados na classificação.</p><Podium ranking={ranking} theme={theme}/></section>
        <section className={card}>
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap sm:items-center"><div><h2 className="text-lg font-bold text-slate-900">Classificação geral</h2><p className="mt-1 text-sm text-slate-500">A posição é atualizada a partir dos resultados registrados.</p></div><span className="flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600"><Users className="size-4" /> {data?.participantCount ?? list.total} participantes</span></div>
          <div className="space-y-2">
            {ranking.map((entry, index) => <article key={`${entry.rank}-${entry.displayName}-${index}`} className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-2xl border p-3 sm:grid-cols-[2rem_minmax(0,1fr)_auto] sm:gap-5 sm:p-4" style={entry.isCurrentStudent ? {borderColor:theme.color,backgroundColor:theme.tint} : {borderColor:"#E2E8F0"}}>
              <span className="w-8 text-center text-sm font-bold text-slate-600">{entry.rank}º</span>
              <div className="min-w-0"><div className="flex min-w-0 items-center gap-2"><RankingAvatar entry={entry}/><div className="min-w-0 flex-1"><h3 className="line-clamp-2 wrap-break-word text-sm font-bold text-slate-900 sm:truncate">{entry.displayName}</h3>{entry.isCurrentStudent && <span className="mt-0.5 block text-[11px] font-bold" style={{color:theme.dark}}>Você</span>}</div></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><div className="h-full rounded-full" style={{backgroundColor:theme.color,width:`${Math.min(100,Math.max(0, Number(entry.accuracy)))}%`}}/></div>
              </div><div className="col-start-2 flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 text-left sm:col-start-auto sm:block sm:text-right"><p className="text-sm font-bold tabular-nums text-slate-900">{formatPercent(entry.accuracy)}</p><p className="text-xs text-slate-500 sm:mt-1">{entry.totalCorrect} acertos · {entry.attempts} sim.</p></div>
            </article>)}
          </div>
          <InfiniteListFooter list={list}/>
        </section>
      </>}
      <aside className={card}><div className="flex items-start gap-3"><Target className="mt-1 size-5 shrink-0" style={{color:theme.dark}}/><div><h2 className="font-bold text-slate-900">Como funciona o ranking?</h2><p className="mt-1 text-sm leading-relaxed text-slate-600">{data.methodology || "Apenas a melhor tentativa de cada simulado neste mês conta. As posições são definidas pela média percentual de acertos nos simulados distintos. Médias iguais compartilham a posição, independentemente da quantidade de acertos ou tentativas."}</p><p className="mt-2 text-xs leading-relaxed text-slate-500">O ranking mostra os nomes de exibição e as fotos de perfil dos participantes, quando cadastradas. O ranking não equivale à classificação oficial de nenhum vestibular.</p></div></div></aside>
    </>}
  </div>;
}
