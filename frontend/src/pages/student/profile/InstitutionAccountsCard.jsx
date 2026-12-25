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
 const [accounts,setAccounts]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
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
   setNotice("Solicitação enviada à "+item.name+". Depois da aprovação, acesse a conta escolar com seu e-mail e senha para concluir o perfil.");
  }catch(e){setError(e.response?.data?.message||(e.response||!e.request?e.message:null)||"Verifique sua conexão e tente novamente. Se o pedido já tiver sido enviado, ele será preservado.");}
  finally{setBusy(false);}
 }
 return <article className={cardClass+" xl:col-span-2"}>
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><School className={"size-5 "+theme.color}/> Minhas instituições</h2><p className="mt-1 text-xs text-slate-500">Suas contas por escola ou cursinho são independentes do plano individual.</p></div>{!loading&&<span className="text-xs font-semibold text-slate-500">{accounts.length} {accounts.length===1?"instituição":"instituições"}</span>}</div>
  <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
   <div className="space-y-2">
    {loading?<div className="space-y-2" aria-label="Carregando instituições" role="status">{[1,2].map(i=><div key={i} className="h-14 rounded-xl bg-slate-100 motion-safe:animate-pulse"/>)}</div>:accounts.length?accounts.map(a=>{const [label,cls]=labels[a.status]||labels.UNAVAILABLE;return <div key={a.code} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"><span className={"grid size-10 shrink-0 place-items-center rounded-lg border "+theme.soft}><GraduationCap size={19}/></span><div className="min-w-0 flex-1"><p className="break-words text-sm font-bold text-blue-950">{a.name}</p><span className={"mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold "+cls}>{label}</span></div><button type="button" onClick={()=>open(a)} className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100" aria-label={"Acessar "+a.name}>Acessar <ArrowUpRight size={14}/></button></div>}):<div className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">{error?"Não foi possível carregar suas contas.":"Você ainda não possui uma conta institucional com este e-mail."}</div>}
    {error&&<button type="button" className="text-xs font-semibold underline text-slate-600" onClick={()=>setRetry(x=>x+1)}>Atualizar instituições</button>}
   </div>
   <form onSubmit={add} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
    <p className="flex items-center gap-1.5 text-sm font-bold text-blue-950"><Plus size={16} className={theme.color}/> Adicionar instituição</p><p className="mt-1 text-xs leading-5 text-slate-500">Digite o código da escola ou do cursinho. Envie uma solicitação à escola. Se o vínculo for aprovado, finalize seu perfil no portal institucional. Se já possui conta, acesse o login existente.</p>
    <label className="mt-3 block text-xs font-semibold text-slate-600">Código institucional<input className={inputClass} value={code} onChange={e=>setCode(e.target.value)} required minLength={3} maxLength={64} autoComplete="off" autoCapitalize="none" placeholder="Ex.: colegiofoco"/></label>
    <button type="submit" disabled={busy||code.trim().length<3} className={"mt-3 w-full rounded-lg px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-60 "+theme.button}>{busy?"Verificando…":"Continuar"}</button>
    {notice&&<p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 font-semibold text-emerald-800">{notice}</p>}
    {error&&<p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{error}</p>}
   </form>
  </div>
 </article>
}
