import { useEffect, useState } from "react";
import { ArrowUpRight, GraduationCap, Plus, School } from "lucide-react";
import { getInstitutionAccounts, requestInstitutionAccount } from "../../../services/authServices";
import { institutionPageUrl } from "../../../services/institutionHost";

const labels={
 APPROVED:["Vínculo ativo","bg-emerald-50 text-emerald-700"],
 PENDING:["Aguardando aprovação","bg-amber-50 text-amber-800"],
 UNAVAILABLE:["Acesso indisponível","bg-slate-100 text-slate-600"],
};

export default function InstitutionAccountsCard({student,theme,cardClass,inputClass}){
 const [accounts,setAccounts]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[adding,setAdding]=useState(false);
 useEffect(()=>{
  let active=true;setLoading(true);setError("");
  getInstitutionAccounts().then(items=>{if(active)setAccounts(items||[]);}).catch(()=>{if(active)setError("Não foi possível consultar suas instituições.");}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false};
 },[student.id,student.email,retry]);
 useEffect(()=>{
  if(!accounts.some(a=>a.status==="PENDING"))return;
  let active=true;const refresh=()=>getInstitutionAccounts().then(items=>{if(active)setAccounts(items||[]);}).catch(()=>{});
  const timer=setInterval(refresh,30000);window.addEventListener("focus",refresh);return()=>{active=false;clearInterval(timer);window.removeEventListener("focus",refresh);};
 },[accounts,student.id,student.email]);
 function open(account){const url=institutionPageUrl(account.code,"/login");if(url)window.location.assign(url);}
 async function add(e){
  e.preventDefault();if(busy)return;setBusy(true);setError("");setNotice("");
  try{
   const slug=code.trim().toLowerCase();
   if(!institutionPageUrl(slug,"/login"))throw new Error("Informe um código institucional válido.");
   const result=await requestInstitutionAccount(slug);
   const item=result?.item;
   if(!item?.code)throw new Error("Não foi possível consultar a instituição.");
   setAccounts(current=>[...current.filter(a=>a.code.toLowerCase()!==item.code.toLowerCase()),item].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")));
   setCode("");
   if(!result.created){open(item);return;}
   setAdding(false);setNotice("Solicitação enviada à "+item.name+". Você poderá completar seu perfil quando a instituição aprovar.");
  }catch(e){setError(e.response?.data?.message||(e.response||!e.request?e.message:null)||"Verifique sua conexão e tente novamente. Se o pedido já tiver sido enviado, ele será preservado.");}
  finally{setBusy(false);}
 }
 return <article className={cardClass+" xl:col-span-2"}>
  <header className="flex flex-wrap items-center justify-between gap-3">
   <div><h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><School className={"size-5 "+theme.color}/> Minhas instituições</h2><p className="mt-1 text-xs text-slate-500">Acesse suas escolas e cursinhos sem alterar seu plano individual.</p></div>
   <div className="flex flex-wrap items-center gap-3">{!loading&&<span className="text-xs font-semibold text-slate-500">{accounts.length} {accounts.length===1?"instituição":"instituições"}</span>}<button type="button" aria-expanded={adding||(!loading&&!accounts.length&&!error)} onClick={()=>{setAdding(v=>!v);setNotice("");setError("");}} className={"inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold text-white "+theme.button}><Plus size={16}/>Adicionar instituição</button></div>
  </header>
  {loading?<div className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Carregando instituições" role="status">{[1,2].map(i=><div key={i} className="h-20 rounded-xl bg-slate-100 motion-safe:animate-pulse"/>)}</div>:accounts.length>0?<div className={"mt-4 grid gap-3 "+(accounts.length===1?"grid-cols-1":accounts.length===2?"sm:grid-cols-2":"sm:grid-cols-2 xl:grid-cols-3")}>{accounts.map(a=>{
    const [label,cls]=labels[a.status]||labels.UNAVAILABLE;
    return <button type="button" key={a.code} onClick={()=>open(a)} className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-teal-200 hover:bg-teal-50/30 focus-visible:outline-2 focus-visible:outline-teal-700">
      <span className={"grid size-10 shrink-0 place-items-center rounded-lg border "+theme.soft}><GraduationCap size={19}/></span><div className="min-w-0 flex-1"><p className="break-words text-sm font-bold text-blue-950">{a.name}</p><span className={"mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold "+cls}>{label}</span></div><ArrowUpRight size={17} className="shrink-0 text-slate-400" aria-hidden="true"/><span className="sr-only">Acessar</span>
    </button>;
  })}</div>:!error&&<p className="mt-4 text-sm text-slate-500">Você ainda não possui contas institucionais.</p>}
  {(adding||(!loading&&!accounts.length&&!error))&&<form onSubmit={add} className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end"><div className="min-w-0 flex-1"><label className="block text-xs font-semibold text-slate-600">Código da escola ou cursinho<input className={inputClass} value={code} onChange={e=>setCode(e.target.value)} required minLength={3} maxLength={64} autoComplete="off" autoCapitalize="none" placeholder="Ex.: colegiofoco"/></label></div><div className="flex shrink-0 flex-wrap gap-2"><button type="submit" disabled={busy||code.trim().length<3} className={"min-h-11 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 "+theme.button}>{busy?"Enviando…":"Solicitar acesso"}</button>{accounts.length>0&&<button type="button" disabled={busy} onClick={()=>setAdding(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-white">Cancelar</button>}</div></div>
    <p className="mt-2 text-xs leading-5 text-slate-500">A escola aprovará sua solicitação. Se já tem conta, você irá direto ao login.</p>
  </form>}
  {notice&&<p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs leading-5 font-semibold text-emerald-800">{notice}</p>}
  {error&&<div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700"><span>{error}</span><button type="button" className="font-semibold underline" onClick={()=>setRetry(x=>x+1)}>Atualizar instituições</button></div>}
 </article>
}
