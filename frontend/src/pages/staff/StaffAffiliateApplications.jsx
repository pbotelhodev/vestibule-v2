import ActionSpinner from "../../components/ui/ActionSpinner";
import DataSkeleton from "../../components/ui/DataSkeleton";
import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {Check,ExternalLink,RefreshCw,X} from "lucide-react";
import {staffApi as api} from "../../services/staffAuth";
import {referralUrl} from "../../services/referral";
const field="w-full min-w-0 min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700";
const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50";
const statusLabels={PENDING:"Pendentes",APPROVED:"Aprovadas",REJECTED:"Não aprovadas",ALL:"Todas"};
const errorText=err=>err.response?.data?.message||"Não foi possível concluir a operação.";
export default function StaffAffiliateApplications(){
  const [data,setData]=useState({items:[],total:0}),[status,setStatus]=useState("PENDING"),[search,setSearch]=useState(""),[page,setPage]=useState(1),[refresh,setRefresh]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(""),[success,setSuccess]=useState(""),[decision,setDecision]=useState(null),[rate,setRate]=useState(""),[reason,setReason]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{
    let cancelled=false;
    const timer=setTimeout(()=>{
      api.get("/staff/affiliate-applications",{params:{status,search,page,pageSize:30}}).then(({data})=>{if(!cancelled){setData(data);setError("");}}).catch(err=>{if(!cancelled)setError(errorText(err));}).finally(()=>{if(!cancelled)setLoading(false);});
    },250);
    return ()=>{cancelled=true;clearTimeout(timer);};
  },[status,search,page,refresh]);
  const dialogRef=useRef(null);
  useEffect(()=>{const dialog=dialogRef.current;if(decision&&dialog&&!dialog.open)dialog.showModal();},[decision]);
  const reload=()=>{setLoading(true);setRefresh(v=>v+1);};
  const open=(row,action)=>{setDecision({row,action});setRate(action==="approve"?"10":"");setReason("");setError("");setSuccess("");};
  async function submit(e){
    e.preventDefault();if(!decision?.action||busy)return;setBusy(true);setError("");
    const isApprove=decision.action==="approve";
    try{
      const {data}=await api.post("/staff/affiliate-applications/"+encodeURIComponent(decision.row.id)+"/"+decision.action,isApprove?{commissionBps:Math.round(Number(rate)*100)}:{reason:reason.trim()});
      setSuccess(isApprove?"Divulgador aprovado. Cupom "+data.promoCode+" • "+referralUrl(data.promoCode):"Inscrição não aprovada.");setDecision(null);reload();
    }catch(err){setError(errorText(err));}finally{setBusy(false);}
  }
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-semibold text-teal-800">Equipe • Programa de divulgação</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">Inscrições de divulgadores</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Analise os candidatos, escolha a comissão e libere o acesso exclusivo ao painel de divulgações. O desconto do cliente é de 5% e não depende da comissão.</p></div><Link to="/divulgadores" target="_blank" className={secondary}>Ver página pública<ExternalLink size={15}/></Link></div>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap gap-2">{Object.entries(statusLabels).map(([key,label])=><button key={key} onClick={()=>{setStatus(key);setPage(1);setLoading(true);}} className={key===status?button:secondary}>{label}</button>)}</div>
      <div className="my-5 flex gap-2"><input aria-label="Buscar inscrições" className={field} value={search} placeholder="Buscar por nome, e-mail ou usuário" onChange={e=>{setSearch(e.target.value);setPage(1);setLoading(true);}}/><button aria-label="Atualizar" className={secondary} onClick={reload}><RefreshCw size={17}/></button></div>
      {success&&<p role="status" className="mb-4 break-words rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">{success}</p>}
      {error&&!decision&&<p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {loading?<DataSkeleton label="Carregando solicitações…" />:!data.items?.length?<p className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">Nenhuma inscrição encontrada.</p>:<div className="grid gap-3 xl:grid-cols-2">{data.items.map(row=><button type="button" key={row.id} onClick={()=>open(row,null)} className="cursor-pointer text-left min-w-0 rounded-xl border border-slate-200 p-4 hover:border-teal-300 hover:bg-teal-50/40 focus-visible:outline-2 focus-visible:outline-teal-700"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h2 className="break-words text-lg font-bold text-slate-900">{row.name}</h2><p className="break-all text-xs text-slate-500">@{row.username} · {row.email}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{row.status==="PENDING"?"Pendente":row.status==="APPROVED"?"Aprovada":"Não aprovada"}</span></div>
        <p className="mt-3 truncate text-sm text-slate-600">{row.channels}</p><p className="mt-2 text-xs font-semibold text-teal-700">Ver inscrição</p></button>)}</div>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500"><p>{data.total} inscrição(ões)</p><div className="flex gap-2"><button disabled={loading||page<=1} className={secondary+" disabled:opacity-40"} onClick={()=>{setPage(v=>v-1);setLoading(true);}}>Anterior</button><button disabled={loading||page*30>=data.total} className={secondary+" disabled:opacity-40"} onClick={()=>{setPage(v=>v+1);setLoading(true);}}>Próxima</button></div></div>
    </section>
    {decision&&<dialog data-staff-modal="compact" ref={dialogRef} onCancel={e=>{e.preventDefault();if(!busy)setDecision(null);}} aria-label="Analisar inscrição" className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-6 shadow-lg backdrop:bg-slate-950/50"><form onSubmit={submit}>
      <div className="flex justify-between gap-3"><h2 className="text-xl font-bold text-slate-900">{decision.row.name}</h2><button type="button" className={secondary} aria-label="Fechar" disabled={busy} onClick={()=>setDecision(null)}><X size={18}/></button></div><p className="mt-2 break-all text-xs text-slate-500">@{decision.row.username} · {decision.row.email}</p><dl className="mt-4 space-y-3 text-sm"><div><dt className="text-xs font-semibold text-slate-500">Canal</dt><dd className="mt-1 break-words text-slate-800">{decision.row.channels}</dd></div>{decision.row.description&&<div><dt className="text-xs font-semibold text-slate-500">Sobre o público</dt><dd className="mt-1 break-words text-slate-800">{decision.row.description}</dd></div>}<div><dt className="text-xs font-semibold text-slate-500">Inscrição</dt><dd className="mt-1 text-slate-800">{new Date(decision.row.createdAt).toLocaleString("pt-BR")}</dd></div>{decision.row.status==="APPROVED"&&<div><dt className="text-xs font-semibold text-slate-500">Comissão aprovada</dt><dd>{decision.row.commissionBps/100}%</dd></div>}{decision.row.decisionReason&&<div><dt className="text-xs font-semibold text-slate-500">Motivo</dt><dd className="break-words">{decision.row.decisionReason}</dd></div>}</dl>
      {decision.action==="approve"?<label className="mt-4 block space-y-2 text-sm font-semibold text-slate-800">Comissão do divulgador (%)<input autoFocus className={field} type="number" min="0" max="100" step="0.01" value={rate} required onChange={e=>setRate(e.target.value)} placeholder="Ex.: 10"/><span className="block text-xs font-normal text-slate-500">Cupom automático com final 5 (desconto do cliente).</span></label>:decision.action==="reject"?<label className="mt-4 block space-y-2 text-sm font-semibold text-slate-800">Motivo da decisão<textarea autoFocus className={field} value={reason} minLength={3} maxLength={500} required rows={3} onChange={e=>setReason(e.target.value)}/></label>:null}
      {error&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">{decision.action?<><button type="button" disabled={busy} className={secondary} onClick={()=>open(decision.row,null)}>Voltar</button><button disabled={busy} className={button}>{busy?"Salvando…":"Confirmar"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button></>:decision.row.status==="PENDING"?<><button type="button" className={secondary} onClick={()=>open(decision.row,"reject")}><X size={15}/>Não aprovar</button><button type="button" className={button} onClick={()=>open(decision.row,"approve")}><Check size={15}/>Aprovar</button></>:null}</div>
    </form></dialog>}
  </div>;
}
