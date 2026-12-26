import {Link} from "react-router-dom";
const number=n=>Number(n).toLocaleString("pt-BR",{maximumFractionDigits:0});
const card="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
function Area({area,history,detail=false,color="#087E76"}){
 const prev=history?.length>1?history.at(-2):null;
 const comparable=prev&&prev.questions>=45&&area.questions>=45;
 const delta=comparable?area.score-prev.score:null;
 return <article className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/45 p-4">
  <h3 className="text-sm font-bold text-blue-950">{area.label}</h3>
  <div className="mt-2 flex flex-wrap items-baseline gap-2"><strong className="text-3xl font-extrabold tabular-nums" style={{color}}>{number(area.score)}</strong><span className="text-xs font-medium text-slate-500">pontos estimados</span></div>
  <p className="mt-1 text-xs text-slate-600">{area.correct}/{area.questions} acertos · {area.partial?"Amostra parcial":"Área completa"}</p>
  {detail&&area.uncertainty!=null&&<p className="mt-2 text-xs leading-5 text-slate-500">Incerteza estimada: ± {number(area.uncertainty)} pontos (1 desvio-padrão).</p>}
  {detail&&Array.isArray(area.difficulty)&&<div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3">{area.difficulty.filter(x=>x.questions>0).map(x=><div key={x.label}><div className="mb-1 flex justify-between gap-2 text-xs"><span className="text-slate-600">{x.label}</span><span className="font-bold text-slate-800">{x.correct}/{x.questions}</span></div><div className="h-1.5 rounded-full bg-slate-200"><div className="h-full rounded-full" style={{width:(100*x.correct/x.questions)+"%",backgroundColor:color}}/></div></div>)}</div>}
  {detail&&history?.length>1&&<div className="mt-3 border-t border-slate-200 pt-3"><p className="text-xs font-semibold text-slate-700">Últimas estimativas</p><div className="mt-2 flex flex-wrap gap-2">{history.map(value=><span key={value.attemptId} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600" title={new Date(value.finishedAt).toLocaleDateString("pt-BR")}>{number(value.score)}{value.partial?"*":""}</span>)}</div><p className="mt-2 text-xs text-slate-500">{delta==null?"* Amostras parciais não são comparadas diretamente.":(delta>0?"+":"")+delta+" pontos em relação à tentativa anterior completa."}</p></div>}
 </article>;
}
export function TriResult({tri,detail,color}){
 if(!tri)return null;
 const areas=tri.areas||[];
 return <section className={card} aria-label="Nota TRI estimada"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide" style={{color}}>ENEM {tri.year}</p><h2 className="mt-1 text-lg font-bold text-blue-950">Nota TRI estimada</h2><p className="mt-1 text-sm text-slate-500">Calculada com parâmetros oficiais dos itens do INEP.</p></div><a href="https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/enem" target="_blank" rel="noreferrer" className="text-xs font-semibold underline" style={{color}}>Fonte dos parâmetros</a></div>
 {areas.length?<div className={"mt-4 grid gap-3 "+(areas.length>1?"sm:grid-cols-2 ":"")+(areas.length>2?(areas.length===3?"xl:grid-cols-3":"xl:grid-cols-4"):"")}>{areas.map(area=><Area key={area.area} area={area} detail={detail} color={color}/>)}</div>:<p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">São necessárias pelo menos {tri.minimumItems} questões com parâmetros oficiais na mesma área para estimar a nota.</p>}
 <p className="mt-3 text-xs leading-5 text-slate-500">Estimativa para fins de estudo, não uma nota oficial do ENEM. Questões não calibradas ou anuladas não entram na estimativa.</p></section>;
}
export function TriPerformance({series=[],detail,color}){
 return <section className={card} aria-label="Evolução TRI"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide" style={{color}}>ENEM</p><h2 className="mt-1 text-xl font-bold text-blue-950">Sua evolução na TRI</h2><p className="mt-1 text-sm text-slate-500">Última nota estimada por área de conhecimento.</p></div><Link to="/student/simulados" className="text-sm font-semibold" style={{color}}>Praticar simulados</Link></div>
 {series.length?<div className={"mt-4 grid gap-3 "+(series.length>1?"sm:grid-cols-2 ":"")+(series.length>2?(series.length===3?"xl:grid-cols-3":"xl:grid-cols-4"):"")}>{series.map(x=><Area key={x.latest.area} area={x.latest} detail={detail} history={x.history} color={color}/>)}</div>:<div className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-600">Conclua um simulado ENEM com pelo menos 10 questões calibradas por área para acompanhar sua nota estimada.</div>}
 <p className="mt-3 text-xs text-slate-500">Estimativas baseadas nos parâmetros oficiais do INEP. Não substituem a nota oficial do exame.</p></section>;
}
