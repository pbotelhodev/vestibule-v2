import {useEffect,useState} from "react";
import {staffApi as api} from "../../services/staffAuth";

const requests=new Map();
function catalog(year,proof){
 const key=year+":"+(proof||"");
 if(!requests.has(key))requests.set(key,api.get("/staff/simulations/enem/catalog",{params:{year,...(proof?{proof}:{})}}).then(r=>r.data).catch(e=>{requests.delete(key);throw e;}));
 return requests.get(key);
}
const input="mt-1.5 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none disabled:bg-slate-100";
export default function EnemItemPicker({year,question,disabled,onChange}){
 const current=question.enemItemRef||"";
 const [proof,setProof]=useState(current.split(":")[1]||question.enemProofHint||"");
 const [proofs,setProofs]=useState([]),[items,setItems]=useState([]),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;catalog(year).then(d=>{if(active)setProofs(d.proofs||[]);}).catch(()=>{if(active)setError("Não foi possível carregar os cadernos do INEP.");});return()=>{active=false};},[year]);
 useEffect(()=>{let active=true;if(proof){catalog(year,proof).then(d=>{if(active){setItems(d.items||[]);setBusy(false);}}).catch(()=>{if(active){setError("Não foi possível carregar as questões.");setBusy(false);}});}return()=>{active=false};},[year,proof]);
 const selected=items.find(x=>x.ref===current);
 function selectProof(value){setProof(value);setItems([]);setError("");setBusy(Boolean(value));onChange({...question,enemItemRef:null,enemProofHint:value});}
 function selectItem(ref){const item=items.find(x=>x.ref===ref);if(!item){onChange({...question,enemItemRef:null});return;}onChange({...question,enemItemRef:ref,alternatives:question.alternatives.map(a=>({...a,isCorrect:a.letter===item.correct}))});}
 return <section className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 sm:p-4">
  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-bold text-teal-900">Questão oficial ENEM {year}</h4><span className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-teal-800">{current?"Vinculada à TRI":"Sem vínculo"}</span></div>
  <div className="mt-3 grid gap-3 sm:grid-cols-2">
   <label className="min-w-0 text-xs font-semibold text-slate-700">Caderno (área, cor e código)<select className={input} value={proof} disabled={disabled||!proofs.length} onChange={e=>selectProof(e.target.value)}><option value="">Selecione o caderno</option>{proofs.map(p=><option key={p.code} value={p.code}>{p.label}</option>)}</select></label>
   <label className="min-w-0 text-xs font-semibold text-slate-700">Número original<select className={input} value={current} disabled={disabled||!proof||busy||!items.length} onChange={e=>selectItem(e.target.value)}><option value="">{busy?"Carregando questões…":"Selecione o número"}</option>{items.map(i=><option key={i.ref} value={i.ref}>Questão {i.position}{i.language?" · "+i.language:""}</option>)}</select></label>
  </div>
  {selected?<div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600"><strong className="text-teal-800">Gabarito oficial: {selected.correct}</strong><span>· Item {selected.id}</span><span>· a {selected.a} · b {selected.b} · c {selected.c}</span></div>:<p className="mt-2 text-xs text-slate-600">Use a mesma questão e a mesma ordem das alternativas do caderno original, conferindo o código da prova.</p>}
  {error&&<p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
 </section>;
}
