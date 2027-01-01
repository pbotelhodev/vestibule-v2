import ActionSpinner from "../../../components/ui/ActionSpinner";
import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, GraduationCap, Plus, School, X } from "lucide-react";
import { getInstitutionAccounts, requestInstitutionAccount, requestInstitutionSession } from "../../../services/authServices";
import { institutionPageUrl } from "../../../services/institutionHost";

const labels={
 APPROVED:["Vínculo ativo","bg-emerald-50 text-emerald-700"],
 PENDING:["Aguardando aprovação","bg-amber-50 text-amber-800"],
 UNAVAILABLE:["Acesso indisponível","bg-slate-100 text-slate-600"],
};

export default function InstitutionAccountsCard({student,theme,cardClass,inputClass}){
 const [accounts,setAccounts]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[adding,setAdding]=useState(false),[opening,setOpening]=useState(null);
 const codeRef=useRef(null),triggerRef=useRef(null);
 useEffect(()=>{if(!adding)return;codeRef.current?.focus();const key=e=>{if(e.key==="Escape"&&!busy){setAdding(false);triggerRef.current?.focus();}};document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);},[adding,busy]);
 function close(){if(!busy){setAdding(false);setError("");triggerRef.current?.focus();}}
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
 async function open(account){
  const url=institutionPageUrl(account.code,"/login");
  if(!url||opening)return;
  setOpening(account.code);setError("");
  try{
   const result=await requestInstitutionSession(account.code);
   const destination=institutionPageUrl(result.schoolCode,"/login");
   if(!destination||!result.grant||!/^[a-f0-9]{64}$/.test(result.grant))throw new Error("Não foi possível abrir a instituição.");
   window.location.assign(destination+"#conta:"+result.grant);
  }catch(e){
   if(e.response?.status===409){window.location.assign(url+"?sessao=verificada");return;}
   setError(e.response?.data?.message||"Não foi possível abrir a instituição. Tente novamente.");
  }finally{setOpening(null);}
 }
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
   if(!result.created){setAdding(false);await open(item);return;}
   setAdding(false);setNotice("Solicitação enviada à "+item.name+". Você poderá completar seu perfil quando a instituição aprovar.");
  }catch(e){setError(e.response?.data?.message||(e.response||!e.request?e.message:null)||"Verifique sua conexão e tente novamente. Se o pedido já tiver sido enviado, ele será preservado.");}
  finally{setBusy(false);}
 }
 return <article className={cardClass+" relative flex h-[220px] min-w-0 flex-col xl:h-auto xl:min-h-[198px] xl:flex-1"}>
  <header className="flex shrink-0 items-start justify-between gap-2">
   <div className="min-w-0"><h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><School className={"size-5 "+theme.color}/> Minhas instituições</h2><p className="mt-1 text-xs text-slate-500">Acesse suas escolas e cursinhos sem alterar seu plano individual.</p></div>
   <div className="flex shrink-0 flex-col items-end gap-1.5">{!loading&&<span className="text-xs font-semibold text-slate-500">{accounts.length} {accounts.length===1?"instituição":"instituições"}</span>}<button type="button" ref={triggerRef} aria-haspopup="dialog" aria-expanded={adding} onClick={()=>{setAdding(true);setNotice("");setError("");}} className={"inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-white "+theme.button}><Plus size={15}/>Adicionar<span className="sr-only"> instituição</span></button></div>
  </header>
  <div className="relative mt-3 min-h-0 flex-1">{loading?<div className="absolute inset-0 flex items-center gap-2" aria-label="Carregando instituições" role="status">{[1,2].map(i=><div key={i} className="h-[70px] min-w-0 flex-1 rounded-xl bg-slate-100 motion-safe:animate-pulse"/>)}</div>:notice?<div role="status" className="absolute inset-0 flex items-start justify-between gap-2 overflow-y-auto rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs leading-5 font-semibold text-emerald-800"><p>{notice}</p><button type="button" aria-label="Fechar confirmação" onClick={()=>setNotice("")} className="shrink-0 cursor-pointer"><X size={16}/></button></div>:error&&!adding?<div role="alert" className="absolute inset-0 flex flex-col justify-center gap-1.5 overflow-y-auto rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700"><span>{error}</span><button type="button" className="w-fit cursor-pointer font-semibold underline" onClick={()=>setRetry(x=>x+1)}>Atualizar instituições</button></div>:accounts.length>0?<div aria-label="Instituições vinculadas" className="absolute inset-0 flex min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden pb-1 [scrollbar-width:thin] snap-x">{accounts.map(a=>{
    const [label,cls]=labels[a.status]||labels.UNAVAILABLE;
    return <button type="button" key={a.code} onClick={()=>open(a)} disabled={Boolean(opening)||a.status==="UNAVAILABLE"} title={a.name} style={{flex:accounts.length===1?"0 0 100%":"0 0 min(240px,85%)"}} className="flex h-[70px] min-w-0 snap-start disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-left transition hover:border-teal-200 hover:bg-teal-50/30 focus-visible:outline-2 focus-visible:outline-teal-700">
      <span className={"grid size-10 shrink-0 place-items-center rounded-lg border "+theme.soft}><GraduationCap size={19}/></span><div className="min-w-0 flex-1"><p className="line-clamp-2 break-words text-xs font-bold leading-4 text-blue-950">{a.name}{opening===a.code?" · Abrindo…":""}</p><span className={"mt-1 inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-4 "+cls}>{label}</span></div><ArrowUpRight size={17} className="shrink-0 text-slate-400" aria-hidden="true"/><span className="sr-only">Acessar</span>
    </button>;
  })}</div>:<div className="absolute inset-0 flex items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2"><School className={"size-5 shrink-0 "+theme.color}/><p className="text-xs leading-5 text-slate-500">Você ainda não possui contas institucionais. Use o código da sua escola ou cursinho para solicitar o vínculo.</p></div>}</div>
  {adding&&createPortal(<div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/45 p-4" onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <section role="dialog" aria-modal="true" aria-labelledby="institution-add-title" className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
     <div className="flex items-start justify-between gap-4"><div><h3 id="institution-add-title" className="text-lg font-bold text-blue-950">Adicionar instituição</h3><p className="mt-1 text-sm leading-5 text-slate-500">Informe o código da sua escola ou cursinho para solicitar o vínculo.</p></div><button type="button" aria-label="Fechar" disabled={busy} onClick={close} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={19}/></button></div>
     <form onSubmit={add} className="mt-5 space-y-4"><label className="block text-xs font-semibold text-slate-600">Código da instituição<input ref={codeRef} className={inputClass+" min-h-11"} value={code} onChange={e=>setCode(e.target.value)} required minLength={3} maxLength={64} autoComplete="off" autoCapitalize="none" placeholder="Ex.: colegiofoco"/></label>
      <p className="text-xs leading-5 text-slate-500">A escola aprovará sua solicitação. Se já tem acesso, você poderá abrir o portal sem entrar novamente.</p>
      {error&&<p role="alert" className="rounded-lg bg-rose-50 p-2 text-xs text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" disabled={busy} onClick={close} className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancelar</button><button type="submit" disabled={busy||code.trim().length<3} className={"min-h-11 cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 "+theme.button}>{busy?"Enviando…":"Solicitar acesso"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button></div>
     </form>
    </section>
   </div>,document.body)}
 </article>
}
