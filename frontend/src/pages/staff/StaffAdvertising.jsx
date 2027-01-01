import {useEffect,useRef,useState} from "react";
import {Check,ClipboardList,Eye,Pause,Play,ShieldCheck,X} from "lucide-react";
import {staffApi} from "../../services/staffAuth";
import {useInfiniteList} from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import {formatPhone} from "../../services/formatters";
import {adDimensions,isAdRatio16by9,safeAdvertisingDestination} from "../../services/advertisingMedia";

const panel="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
const primary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const field="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10";
const err=e=>e?.response?.data?.message||"Não foi possível concluir a operação.";
const tabs=[["PENDING","Pendentes","pending"],["ACTIVE","Em exibição","active"],["PAUSED","Pausadas","paused"],["REJECTED","Recusadas","rejected"],["EXPIRED","Encerradas","expired"],["ALL","Todas"]];
const fmt=value=>value?new Date(value).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"—";
const campaignState=campaign=>campaign.status==="APPROVED"?(Date.parse(campaign.expiresAt)<=Date.now()?"EXPIRED":Date.parse(campaign.startsAt)>Date.now()?"SCHEDULED":"ACTIVE"):campaign.status;
const statusLabel=campaign=>campaignState(campaign)==="SCHEDULED"?"Programada":tabs.find(([id])=>id===campaignState(campaign))?.[1]||campaign.status;
const mb=bytes=>(bytes/1024/1024).toLocaleString("pt-BR",{maximumFractionDigits:2})+" MB";
function Creative({id,type,onLoaded,onFailure}){
  const [src,setSrc]=useState(""),[error,setError]=useState("");
  useEffect(()=>{
    let active=true,objectUrl="";const controller=new AbortController();
    staffApi.get("/staff/advertising/"+id+"/media",{responseType:"blob",signal:controller.signal}).then(({data})=>{
      if(!active)return;objectUrl=URL.createObjectURL(data);setSrc(objectUrl);
    }).catch(()=>{if(active)setError("Não foi possível carregar a peça.");});
    return()=>{active=false;controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[id]);
  if(error)return <div role="alert" className="grid aspect-video place-items-center rounded-xl bg-rose-50 p-4 text-center text-sm text-rose-800">{error}</div>;
  if(!src)return <div role="status" aria-label="Carregando criativo" aria-busy="true" data-loading-kind="skeleton" className="aspect-video motion-safe:animate-pulse rounded-xl bg-slate-100"/>;
  return <div className="aspect-video overflow-hidden rounded-xl bg-slate-950">{type.startsWith("video/")?<video playsInline controls preload="metadata" src={src} className="size-full object-contain" onLoadedMetadata={e=>onLoaded(adDimensions(e))} onError={()=>{setError("Vídeo não pôde ser reproduzido.");onFailure();}}/>:<img src={src} alt="Material publicitário para aprovação" className="size-full object-contain" onLoad={e=>onLoaded(adDimensions(e))} onError={()=>{setError("Imagem inválida.");onFailure();}}/>}</div>;
}
function Detail({campaign,onClose,onChanged}){
  const [days,setDays]=useState(30),[note,setNote]=useState(""),[checked,setChecked]=useState(false),[loaded,setLoaded]=useState(false),[dimensions,setDimensions]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const state=campaignState(campaign),website=safeAdvertisingDestination(campaign.website);
  const dialogRef=useRef(null);
  useEffect(()=>{const dialog=dialogRef.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();};},[]);
  async function mutate(action){
    if(busy)return;
    setError("");
    if(action==="APPROVE"&&(!checked||!loaded)){setError("Verifique a peça e confirme a revisão antes de aprovar.");return;}
    if(action!=="APPROVE"&&note.trim().length<3){setError("Informe a observação ao anunciante.");return;}
    setBusy(true);
    try{await staffApi.patch("/staff/advertising/"+campaign.id,{action,days:Number(days),note,confirmed:checked});onChanged();}catch(e){setError(err(e));}finally{setBusy(false);}
  }
  return <dialog data-staff-modal="large" ref={dialogRef} aria-labelledby="campaign-heading" onCancel={e=>{e.preventDefault();if(!busy)onClose();}} onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}} className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-4xl overflow-y-auto rounded-3xl border-0 bg-white p-5 shadow-xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm sm:p-7">
    <header className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-teal-700">{campaign.company} · {statusLabel(campaign)}</p><h2 id="campaign-heading" className="mt-1 break-words text-xl font-bold text-slate-950">{campaign.title}</h2><p className="mt-1 text-xs text-slate-500">Recebida em {fmt(campaign.createdAt)}</p></div><button type="button" disabled={busy} aria-label="Fechar detalhes" onClick={onClose} className={secondary}><X className="size-5"/></button></header>
    <div className="mt-5 grid gap-5 lg:grid-cols-2"><div className="min-w-0"><Creative key={campaign.id} id={campaign.id} type={campaign.mediaType} onLoaded={metadata=>{setDimensions(metadata);setLoaded(Boolean(metadata.width&&metadata.height));}} onFailure={()=>{setLoaded(false);setChecked(false);}}/><p className="mt-2 text-xs text-slate-500">{campaign.mediaType} · {mb(campaign.mediaBytes)} · Prévia privada{dimensions&&" · "+dimensions.width+" × "+dimensions.height+" px"}</p>{dimensions&&!isAdRatio16by9(dimensions.width,dimensions.height)&&<p className="mt-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-900">Fora de 16:9: a peça será exibida inteira, com possíveis bordas. Verifique a legibilidade.</p>}{campaign.website&&<div className="mt-3 rounded-xl border border-slate-200 p-3 text-xs text-slate-600">{website?<><p className="font-semibold text-slate-800">Destino do anúncio</p><a href={website.href} rel="noopener noreferrer" referrerPolicy="no-referrer" target="_blank" className="mt-1 block break-all font-medium text-teal-800 underline">{website.href}</a><p className="mt-1">Confira se o destino corresponde à campanha antes de aprovar.</p></>:<p className="text-rose-800">Destino inválido: não será oferecido aos estudantes.</p>}</div>}<p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{campaign.description}</p></div>
    <dl className="grid min-w-0 content-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">{[["Responsável",campaign.contactName],["E-mail",campaign.email],["Telefone",formatPhone(campaign.phone)],["Site",campaign.website||"Não informado"],["Veiculação",campaign.startsAt?fmt(campaign.startsAt)+" a "+fmt(campaign.expiresAt):"Ainda não definida"],["Última análise",fmt(campaign.reviewedAt)],["Observação anterior",campaign.reviewNote||"—"]].map(([label,value])=><div key={label}><dt className="font-semibold text-slate-500">{label}</dt><dd className="mt-0.5 whitespace-pre-wrap break-words font-medium text-slate-900">{value}</dd></div>)}</dl></div>
    <div className="mt-6 rounded-xl border border-teal-100 bg-teal-50/50 p-4">
      <div className="flex gap-2"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-teal-700"/><div><h3 className="font-bold text-teal-950">Decisão da diretoria</h3><p className="mt-1 text-xs leading-5 text-slate-600">A aprovação publica o material no plano Free durante o período escolhido. Não implica faturamento ou cobrança automática.</p></div></div>
      <label className="mt-4 flex items-start gap-2 text-sm text-slate-700"><input className="mt-0.5 size-4 shrink-0 accent-teal-700" type="checkbox" checked={checked} disabled={!loaded||busy} onChange={e=>setChecked(e.target.checked)}/><span>Revisei o conteúdo e confirmo que é adequado ao ambiente educacional e ao público a partir de 13 anos, sem conteúdo impróprio, publicidade enganosa ou coleta de dados dos estudantes. Conferi também o destino, se informado.</span></label>
      <div className="mt-4 grid gap-3 sm:grid-cols-[140px_1fr]"><label className="text-xs font-semibold text-slate-600">Dias de exibição<input type="number" min={1} max={90} step={1} className={field+" mt-1"} value={days} disabled={busy} onChange={e=>setDays(e.target.value)}/></label><label className="text-xs font-semibold text-slate-600">Observação visível ao anunciante<textarea rows={2} value={note} onChange={e=>setNote(e.target.value)} maxLength={1000} disabled={busy} className={field+" mt-1 resize-y"} placeholder="Obrigatória para pausar ou recusar."/></label></div>
      {error&&<p role="alert" className="mt-3 text-sm text-rose-800">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className={primary} disabled={busy||!checked||!loaded||!Number.isInteger(Number(days))||Number(days)<1||Number(days)>90} onClick={()=>mutate("APPROVE")}>{state==="ACTIVE"?<Play className="size-4"/>:<Check className="size-4"/>}{busy?"Salvando...":state==="ACTIVE"?"Renovar campanha":"Aprovar e publicar"}</button>{state==="ACTIVE"&&<button type="button" className={secondary} disabled={busy} onClick={()=>mutate("PAUSE")}><Pause className="size-4"/>Pausar</button>}{state!=="REJECTED"&&<button type="button" className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50" disabled={busy} onClick={()=>mutate("REJECT")}><X className="size-4"/>Recusar</button>}</div>
    </div>
  </dialog>;
}
export default function StaffAdvertising(){
  const [status,setStatus]=useState("PENDING"),[selected,setSelected]=useState(null);
  const list=useInfiniteList({api:staffApi,path:"/staff/advertising",params:{status},errorText:err});
  const counts=list.data?.counts||{};
  return <div className="space-y-4">
    <section className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Gestão de campanhas</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Publicidade</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">Revise os materiais recebidos, publique campanhas aprovadas e controle o período de exposição no plano gratuito.</p></div><a href="/anunciar" target="_blank" rel="noopener noreferrer" className={secondary}>Abrir página de anunciantes</a></div>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{tabs.filter(t=>t[2]).map(([id,label,key])=><button type="button" key={id} onClick={()=>setStatus(id)} className={"min-w-0 cursor-pointer rounded-xl border p-3 text-left transition "+(status===id?"border-teal-300 bg-teal-50":"border-slate-200 bg-white hover:border-teal-200")}><span className="text-xs font-semibold text-slate-500">{label}</span><strong className="mt-1 block text-xl font-bold tabular-nums text-slate-900">{counts[key]??"—"}</strong></button>)}</div>
    </section>
    <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold text-slate-900">Campanhas {tabs.find(t=>t[0]===status)?.[1].toLowerCase()}</h3><p className="mt-1 text-xs text-slate-500">Selecione uma campanha para consultar os dados e avaliar a peça.</p></div><select aria-label="Filtrar campanhas" value={status} onChange={e=>setStatus(e.target.value)} className={field+" max-w-[180px] cursor-pointer"}>{tabs.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
      {list.error?<p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{list.error} <button type="button" onClick={list.retry} className="ml-2 cursor-pointer font-bold underline">Tentar novamente</button></p>:list.loading?<div data-loading-kind="skeleton" role="status" aria-label="Carregando campanhas" aria-busy="true" className="mt-5 grid gap-2">{Array.from({length:3},(_,i)=><div key={i} className="h-20 animate-pulse rounded-xl bg-slate-100"/>)}</div>:!list.items.length?<div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-7 text-center"><ClipboardList className="mx-auto size-7 text-slate-400"/><p className="mt-2 font-bold text-slate-800">Nenhuma campanha nesta situação.</p></div>:<div className="mt-4 grid gap-2">{list.items.map(campaign=><button type="button" key={campaign.id} onClick={()=>setSelected(campaign)} className="grid min-w-0 cursor-pointer gap-2 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-teal-300 hover:bg-teal-50/30 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-center"><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-900">{campaign.title}</p><p className="mt-1 truncate text-xs text-slate-500">{campaign.company}</p></div><div className="min-w-0"><span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">{statusLabel(campaign)}</span><p className="mt-2 text-xs text-slate-500">{fmt(campaign.createdAt)}</p></div><span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800"><Eye className="size-4"/> Ver campanha</span></button>)}</div>}
      {!list.loading&&!list.error&&<InfiniteListFooter list={list}/>}
    </section>
    {selected&&<Detail key={selected.id} campaign={selected} onClose={()=>setSelected(null)} onChanged={()=>{setSelected(null);list.reload();}}/>}
  </div>;
}
