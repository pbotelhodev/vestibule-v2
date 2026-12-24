import {useEffect,useState} from "react";
import {ArrowDownRight,ArrowUpRight,Minus,RefreshCw} from "lucide-react";
import {staffApi as api} from "../../services/staffAuth";

const num=value=>Number(value||0).toLocaleString("pt-BR");
const monthName=key=>new Date(key+"-15T12:00:00Z").toLocaleDateString("pt-BR",{month:"long",year:"numeric",timeZone:"America/Sao_Paulo"});
const monthShort=key=>new Date(key+"-15T12:00:00Z").toLocaleDateString("pt-BR",{month:"short",timeZone:"America/Sao_Paulo"}).replace(".","");
const card="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
function Delta({current,previous}){
 const difference=current-previous;
 const text=previous===0?(current>0?"+"+num(current)+" vs. mês anterior":"Sem variação"):(difference>0?"+":"")+num(Math.round(difference/previous*100))+"% vs. mês anterior";
 const Icon=difference>0?ArrowUpRight:difference<0?ArrowDownRight:Minus;
 return <span className={"inline-flex items-center gap-1 text-xs font-semibold "+(difference>0?"text-teal-700":difference<0?"text-slate-600":"text-slate-500")}><Icon className="size-3.5"/>{text}</span>;
}
function MonthlyChart({months}){
 const current=months.at(-1),previous=months.at(-2);
 if(!current||!previous)return null;
 const max=Math.max(1,...months.flatMap(m=>[m.received,m.closed]));
 return <article className={card}>
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold tracking-tight text-[#17332f]">Movimentação mensal</h3><p className="mt-1 text-xs text-slate-500">Chamados recebidos e concluídos nos últimos seis meses.</p></div><span className="rounded-lg border border-teal-100 bg-teal-50 px-2.5 py-1 text-xs font-semibold capitalize text-teal-800">{monthName(current.month)}</span></div>
  <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-[#f3f8f7] p-3.5 sm:p-4">
   <div className="min-w-0 border-r border-slate-200 pr-3"><p className="text-xs font-semibold text-slate-600">Recebidos no mês</p><p className="mt-1 text-3xl font-bold tracking-tight text-[#17332f] tabular-nums">{num(current.received)}</p><p className="mt-1"><Delta current={current.received} previous={previous.received}/></p><p className="mt-1 text-[11px] text-slate-500">Anterior: {num(previous.received)}</p></div>
   <div className="min-w-0"><p className="text-xs font-semibold text-slate-600">Concluídos no mês</p><p className="mt-1 text-3xl font-bold tracking-tight text-teal-800 tabular-nums">{num(current.closed)}</p><p className="mt-1"><Delta current={current.closed} previous={previous.closed}/></p><p className="mt-1 text-[11px] text-slate-500">Anterior: {num(previous.closed)}</p></div>
  </div>
  <div className="mt-5 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-slate-300"/>Recebidos</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#087E76]"/>Concluídos</span></div>
  <div className="mt-3 grid grid-cols-6 gap-2 sm:gap-4">
   {months.map(m=><div key={m.month} className="min-w-0" aria-label={monthName(m.month)+": "+m.received+" recebidos, "+m.closed+" concluídos"}>
    <div className="relative flex h-36 items-end justify-center gap-1 border-b border-slate-200 bg-[repeating-linear-gradient(to_top,transparent,transparent_34px,#f1f5f9_35px)] px-0.5 sm:h-44">
     <div title={num(m.received)+" recebidos"} style={{height:m.received?Math.max(3,m.received/max*100)+"%":"2px"}} className="w-[40%] max-w-9 rounded-t-md bg-slate-300"/>
     <div title={num(m.closed)+" concluídos"} style={{height:m.closed?Math.max(3,m.closed/max*100)+"%":"2px"}} className="w-[40%] max-w-9 rounded-t-md bg-[#087E76]"/>
    </div><p className={"mt-2 text-center text-xs "+(m.month===current.month?"font-bold text-teal-800":"font-medium text-slate-500")}>{monthShort(m.month)}</p><p className="mt-0.5 text-center text-[10px] font-semibold tabular-nums text-slate-500">{num(m.received)} / <span className="text-teal-800">{num(m.closed)}</span></p>
   </div>)}
  </div>
 </article>;
}
function CollaboratorChart({collaborators}){
 const max=Math.max(1,...collaborators.flatMap(a=>[a.closed,a.previousClosed]));
 return <article className={card+" flex flex-col"}>
  <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-lg font-bold tracking-tight text-[#17332f]">Desempenho da equipe</h3><p className="mt-1 text-xs text-slate-500">Conclusões por responsável, comparadas ao mês anterior.</p></div><span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{num(collaborators.filter(a=>a.active).length)} ativos</span></div>
  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#087E76]"/>Este mês</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-slate-300"/>Mês anterior</span></div>
  <div className="mt-3 max-h-[330px] flex-1 divide-y divide-slate-100 overflow-y-auto pr-1">
   {collaborators.length?collaborators.map(a=><article key={a.id} className="py-3 first:pt-1 last:pb-0"><div className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 break-words text-sm font-semibold text-slate-800">{a.name}{a.isMine&&<span className="ml-1 text-xs font-medium text-teal-700">(Você)</span>}{!a.active&&<span className="ml-1 text-xs font-medium text-slate-500">(Inativo)</span>}</span><span className="rounded-md bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800">{num(a.pending)} pend.</span></div>
    <div className="mt-2 grid gap-1.5"><div className="flex items-center gap-2"><div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#087E76]" style={{width:(a.closed/max*100)+"%"}}/></div><span className="w-8 text-right text-xs font-bold tabular-nums text-teal-800">{num(a.closed)}</span></div><div className="flex items-center gap-2"><div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-300" style={{width:(a.previousClosed/max*100)+"%"}}/></div><span className="w-8 text-right text-xs font-semibold tabular-nums text-slate-500">{num(a.previousClosed)}</span></div></div>
   </article>):<div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">Sem colaboradores com atendimentos.</div>}
  </div>
  <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] leading-relaxed text-slate-500">As conclusões são atribuídas ao responsável pelo chamado. Pendências correspondem à fila atual.</p>
 </article>;
}
function PersonalMetrics({data}){
 const current=data.months?.at(-1),previous=data.months?.at(-2),own=data.collaborators?.[0];
 if(!current||!previous)return null;
 return <section className={card}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold text-[#17332f]">Meu desempenho no mês</h3><span className="text-xs capitalize text-slate-500">{monthName(current.month)}</span></div><div className="mt-3 grid gap-3 sm:grid-cols-3">{[["Atribuídos",current.received],["Concluídos",current.closed],["Pendentes agora",own?.pending??0]].map(([label,value])=><div key={label} className="rounded-xl bg-slate-50 p-3.5"><p className="text-xs font-semibold text-slate-600">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums text-teal-800">{num(value)}</p></div>)}</div><p className="mt-3 text-xs text-slate-500">Concluídos no mês anterior: {num(previous.closed)}.</p></section>;
}
export default function SupportAnalytics({version,isAdmin}){
 const [state,setState]=useState(null),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;api.get("/staff/support/dashboard").then(r=>{if(active){setState(r.data);setError("");}}).catch(e=>{if(active)setError(e?.response?.data?.message||"Não foi possível carregar as métricas.");});return()=>{active=false;};},[version,retry]);
 if(!state)return error?<div role="alert" className={card+" text-sm text-rose-700"}>{error} <button type="button" className="cursor-pointer font-semibold underline" onClick={()=>setRetry(v=>v+1)}>Tentar novamente</button></div>:<div aria-label="Carregando métricas" className="grid gap-4 xl:grid-cols-2"><div className="h-80 animate-pulse rounded-2xl bg-slate-200/80"/><div className="h-80 animate-pulse rounded-2xl bg-slate-200/80"/></div>;
 return <div className="space-y-3">{error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}<div className="flex items-center justify-end"><button type="button" className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline" onClick={()=>setRetry(v=>v+1)}><RefreshCw className="size-3.5"/>Atualizar indicadores</button></div>{isAdmin&&state.isAdmin?<div className="grid items-start gap-4 xl:grid-cols-[1.25fr_1fr]"><MonthlyChart months={state.months||[]}/><CollaboratorChart collaborators={state.collaborators||[]}/></div>:<PersonalMetrics data={state}/>}</div>;
}
