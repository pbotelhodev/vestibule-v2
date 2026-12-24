import {useEffect,useState} from "react";
import {RefreshCw, ArrowUpRight} from "lucide-react";
import {staffApi as api} from "../../services/staffAuth";

const num=value=>Number(value||0).toLocaleString("pt-BR");
const monthName=key=>new Date(key+"-15T12:00:00Z").toLocaleDateString("pt-BR",{month:"long",year:"numeric",timeZone:"America/Sao_Paulo"});
const monthShort=key=>new Date(key+"-15T12:00:00Z").toLocaleDateString("pt-BR",{month:"short",timeZone:"America/Sao_Paulo"}).replace(".","");
const card="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/[.035] sm:p-5";
function Legend({items}){
 return <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-500">{items.map(([label,tone])=><span key={label} className="inline-flex items-center gap-1.5"><span className={"size-2.5 rounded-sm "+tone}/>{label}</span>)}</div>;
}
function MonthlyChart({months,onRefresh}){
 const current=months.at(-1),first=months[0];
 if(!current||!first)return null;
 const rawMax=Math.max(4,...months.flatMap(m=>[m.received,m.closed]));
 const step=Math.max(1,Math.ceil(rawMax/4));
 const max=step*4;
 return <article className={card+" flex h-full flex-col"}>
  <header className="flex items-start justify-between gap-3">
   <div className="min-w-0"><p className="text-xs font-semibold text-teal-700">Histórico de atendimento</p><h3 className="mt-1 text-lg font-bold tracking-tight text-[#17332f]">Movimentação mensal</h3><p className="mt-1 text-xs leading-relaxed text-slate-500">{monthShort(first.month)} – {monthName(current.month)}</p></div>
   <button type="button" onClick={onRefresh} aria-label="Atualizar indicadores" title="Atualizar indicadores" className="inline-flex shrink-0 cursor-pointer rounded-xl border border-slate-200 p-2.5 text-teal-700 hover:bg-teal-50"><RefreshCw className="size-4"/></button>
  </header>
  <div className="mt-4"><Legend items={[["Recebidos","bg-[#A4B7BE]"],["Concluídos","bg-[#087E76]"]]}/></div>
  <div className="relative mt-4 flex min-h-[190px] flex-1 flex-col sm:min-h-[220px]">
    <div className="flex min-h-[160px] flex-1 gap-2.5">
      <div className="flex shrink-0 flex-col justify-between pb-0.5 text-right text-[10px] font-medium tabular-nums text-slate-400">{[max,step*3,step*2,step,0].map(value=><span key={value}>{num(value)}</span>)}</div>
      <div className="relative grid min-w-0 flex-1 grid-cols-6 gap-1.5 sm:gap-2.5">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between">{[0,1,2,3,4].map(i=><span key={i} className="border-t border-dashed border-slate-200"/> )}</div>
        {months.map(m=><div key={m.month} className={"relative isolate flex min-w-0 flex-col justify-end rounded-t-lg px-0.5 sm:px-1 "+(m.month===current.month?"bg-teal-50/55":"")} aria-label={monthName(m.month)+": "+m.received+" recebidos, "+m.closed+" concluídos"}>
          <div className="flex h-full min-h-0 items-end justify-center gap-1 sm:gap-1.5">
           {[["Recebidos",m.received,"bg-[#A4B7BE]"],["Concluídos",m.closed,"bg-[#087E76]"]].map(([label,value,tone])=><div key={label} className="relative flex h-full min-w-0 w-[38%] max-w-9 flex-col justify-end" title={label+": "+value}>
            <div className="relative w-full" style={{height:value?value/max*100+"%":"0px"}}><span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold tabular-nums text-slate-700">{value||""}</span><div className={"h-full rounded-t-md "+tone}/></div>
           </div>)}
          </div>
        </div>)}
      </div>
    </div>
    <div className="ml-7 mt-2 grid grid-cols-6 gap-1.5 sm:gap-2.5">{months.map(m=><p key={m.month} className={"text-center text-xs "+(m.month===current.month?"font-bold text-teal-800":"font-medium text-slate-500")}>{monthShort(m.month)}</p>)}</div>
  </div>
  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500"><ArrowUpRight className="size-4 shrink-0 text-teal-700"/><span>O mês atual é destacado para facilitar a comparação com o histórico.</span></div>
 </article>;
}
function CollaboratorChart({collaborators}){
 const max=Math.max(1,...collaborators.flatMap(a=>[a.closed,a.previousClosed]));
 const active=collaborators.filter(a=>a.active).length;
 return <article className={card+" flex h-full flex-col"}>
  <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-teal-700">Produtividade</p><h3 className="mt-1 text-lg font-bold tracking-tight text-[#17332f]">Desempenho da equipe</h3><p className="mt-1 text-xs text-slate-500">Conclusões por responsável.</p></div><span className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600">{num(active)} ativos</span></header>
  <div className="mt-4"><Legend items={[["Este mês","bg-[#087E76]"],["Mês anterior","bg-[#A4B7BE]"]]}/></div>
  <div className="mt-3 min-h-0 max-h-[264px] flex-1 divide-y divide-slate-100 overflow-y-auto pr-1">
   {collaborators.length?collaborators.map((a,index)=><article key={a.id} className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-2.5 py-2 first:pt-1 last:pb-1">
    <div aria-hidden="true" className="mt-0.5 grid size-8 place-items-center rounded-lg bg-[#edf6f4] text-xs font-bold text-teal-800">{String(index+1).padStart(2,"0")}</div>
    <div className="min-w-0"><div className="flex flex-wrap items-center justify-between gap-1.5"><p className="min-w-0 break-words text-sm font-semibold text-[#17332f]">{a.name}{a.isMine&&<span className="ml-1 text-[11px] font-medium text-teal-700">(Você)</span>}{!a.active&&<span className="ml-1 text-[11px] font-medium text-slate-500">(Inativo)</span>}</p><span className={"rounded-md px-2 py-1 text-[11px] font-semibold "+(a.pending?"bg-amber-50 text-amber-800":"bg-slate-50 text-slate-500")}>{num(a.pending)} {a.pending===1?"pendente":"pendentes"}</span></div>
    <div className="mt-1.5 grid gap-1">
     {[["Este mês",a.closed,"bg-[#087E76]","text-teal-800"],["Mês anterior",a.previousClosed,"bg-[#A4B7BE]","text-slate-500"]].map(([label,value,tone,color])=><div key={label} title={label+": "+value} className="flex items-center gap-2"><div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100"><div className={"h-full rounded-full "+tone} style={{width:value/max*100+"%"}}/></div><span className={"w-7 text-right text-xs font-bold tabular-nums "+color}>{num(value)}</span></div>)}
    </div></div>
   </article>):<div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">Sem colaboradores com atendimentos.</div>}
  </div>
  <div className="mt-auto border-t border-slate-100 pt-3"><p className="text-xs leading-relaxed text-slate-500">Conclusões atribuídas ao responsável. Pendências representam o volume atual de atendimento.</p></div>
 </article>;
}
function PersonalMetrics({data}){
 const current=data.months?.at(-1),previous=data.months?.at(-2),own=data.collaborators?.[0];
 if(!current||!previous)return null;
 return <section className={card}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold text-[#17332f]">Meu desempenho no mês</h3><span className="text-xs capitalize text-slate-500">{monthName(current.month)}</span></div><div className="mt-3 grid auto-rows-fr grid-cols-1 gap-2 sm:grid-cols-3">{[["Atribuídos",current.received],["Concluídos",current.closed],["Pendentes agora",own?.pending??0]].map(([label,value])=><div key={label} className="flex min-h-[96px] flex-col justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5"><p className="text-xs font-semibold text-slate-600">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums text-teal-800">{num(value)}</p></div>)}</div><p className="mt-3 text-xs text-slate-500">Concluídos no mês anterior: {num(previous.closed)}.</p></section>;
}
export default function SupportAnalytics({version,isAdmin}){
 const [state,setState]=useState(null),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;api.get("/staff/support/dashboard").then(r=>{if(active){setState(r.data);setError("");}}).catch(e=>{if(active)setError(e?.response?.data?.message||"Não foi possível carregar as métricas.");});return()=>{active=false;};},[version,retry]);
 if(!state)return error?<div role="alert" className={card+" text-sm text-rose-700"}>{error} <button type="button" className="cursor-pointer font-semibold underline" onClick={()=>setRetry(v=>v+1)}>Tentar novamente</button></div>:<div aria-label="Carregando métricas" className={"grid gap-4 "+(isAdmin?"xl:grid-cols-2":"")}><div className="h-64 animate-pulse rounded-2xl bg-slate-200/80"/>{isAdmin&&<div className="h-64 animate-pulse rounded-2xl bg-slate-200/80"/>}</div>;
 return <div className="space-y-2">{error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}{isAdmin&&state.isAdmin?<div className="grid items-stretch gap-4 xl:grid-cols-[1.1fr_1fr]"><MonthlyChart months={state.months||[]} onRefresh={()=>setRetry(v=>v+1)}/><CollaboratorChart collaborators={state.collaborators||[]}/></div>:<PersonalMetrics data={state}/>}</div>;
}
