import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight, LoaderCircle, RefreshCw, RotateCcw, Search, Trash2, X } from "lucide-react";
import PermanentDeleteButton from "./PermanentDeleteButton";
import { staffApi as api } from "../../services/staffAuth";

const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";
const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40";
const danger=secondary+" !border-rose-200 !text-rose-700 hover:!bg-rose-50";
const primary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-50";
const panel="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6";
const td="px-4 py-4 text-slate-700";
const states={ACTIVE:"Ativo",PENDING:"Pendente",SUSPENDED:"Suspenso",DELETED:"Na lixeira",APPROVED:"Aprovada",REJECTED:"Rejeitada"};
const date=v=>v?new Date(v).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"—";
const errorText=e=>e.response?.data?.message||"Não foi possível concluir a operação. Tente novamente.";
function Modal({title,body,requireReason=false,showReason=true,reasonLabel="Motivo",submitLabel,onClose,onSubmit,dangerAction=false}){
 const [reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e){e.preventDefault();if(busy||requireReason&&!reason.trim())return;setBusy(true);setError("");try{await onSubmit(reason.trim());onClose();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
 return createPortal(
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[2px] sm:p-6" onKeyDown={e=>{if(e.key==="Escape"&&!busy)onClose()}}>
   <section role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[calc(100dvh-1.5rem)] w-full min-w-0 max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:max-h-[calc(100dvh-3rem)]">
    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
     <h2 className="min-w-0 break-words text-lg font-bold tracking-tight text-[#17332f] sm:text-xl">{title}</h2>
     <button type="button" aria-label="Fechar" disabled={busy} className="shrink-0 cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40" onClick={onClose}><X className="size-5"/></button>
    </header>
    <form onSubmit={submit} className="flex min-h-0 flex-col">
     <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
      <p className="break-words text-sm leading-6 text-slate-600">{body}</p>
      {showReason&&<label className="block text-sm font-semibold text-slate-700">{reasonLabel}{!requireReason&&<span className="font-normal text-slate-400"> (opcional)</span>}<input autoFocus className={field+" mt-2"} maxLength={500} required={requireReason} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Informe a justificativa"/></label>}
      {error&&<p role="alert" className="break-words rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
     </div>
     <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end sm:px-6"><button type="button" className={secondary} disabled={busy} onClick={onClose}>Cancelar</button><button type="submit" className={dangerAction?primary+" !bg-rose-700 hover:!bg-rose-800":primary} disabled={busy||requireReason&&!reason.trim()}>{busy?"Processando…":submitLabel}</button></footer>
    </form>
   </section>
  </div>,document.body);
}
export function InstitutionRemovalAction({institution,staffRole,onChanged}){
 const [open,setOpen]=useState(false),admin=staffRole==="ADMIN";
 if(!institution?.id||!["ADMIN","SALES"].includes(staffRole)||institution.status==="DELETED")return null;
 return <><button type="button" title={admin?"Enviar instituição à lixeira":"Solicitar exclusão da instituição"} className={danger} onClick={()=>setOpen(true)}><Trash2 className="size-3.5"/>{admin?"Excluir":"Solicitar exclusão"}</button>{open&&<Modal title={admin?"Mover instituição para a lixeira?":"Solicitar exclusão da instituição?"} body={admin?("A conta de "+institution.name+" será desativada, mas alunos, contratos, código, financeiro e demais vínculos serão preservados para eventual restauração."):("A solicitação sobre "+institution.name+" será enviada ao administrador; a instituição continuará disponível até a decisão.")} requireReason={!admin} submitLabel={admin?"Mover para lixeira":"Solicitar exclusão"} onClose={()=>setOpen(false)} dangerAction onSubmit={async reason=>{const res=await api.post("/staff/institution-removals/"+encodeURIComponent(institution.id),{reason:reason||undefined});onChanged?.(res.data.queued?"Solicitação enviada para aprovação.":"Instituição movida para a lixeira.");}}/>}</>;
}
function useList(path,filters={}){
 const [input,setInput]=useState(""),[search,setSearch]=useState(""),[page,setPage]=useState(1),[revision,setRevision]=useState(0),[state,setState]=useState(null);
 const params=JSON.stringify({...filters,search,page,pageSize:20}),key=JSON.stringify([path,params,revision]);
 useEffect(()=>{let alive=true;api.get(path,{params:JSON.parse(params)}).then(r=>{if(alive)setState({key,data:r.data})}).catch(e=>{if(alive)setState({key,error:errorText(e)})});return ()=>{alive=false}},[path,params,key]);
 return {input,setInput,search:()=>{setSearch(input.trim());setPage(1)},page,setPage,reload:()=>setRevision(v=>v+1),data:state?.key===key?state.data:null,error:state?.key===key?state.error:null,loading:state?.key!==key};
}
function ListFrame({title,list,controls,notice,headers,children,empty}){
 const pages=Math.max(1,Math.ceil((list.data?.total||0)/20));
 return <section className={panel}>
  <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
   <div className="min-w-0 flex-1"><h2 className="font-semibold text-[#17332f]">{title}</h2><p className="mt-1 text-xs text-slate-500">{list.data?.total??"—"} registro(s)</p></div>
   <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto">
    {controls}
    <form onSubmit={e=>{e.preventDefault();list.search()}} className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap">
     <label className="relative min-w-40 flex-1"><span className="sr-only">Pesquisar instituição</span><Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400"/><input className={field+" pl-10"} value={list.input} onChange={e=>list.setInput(e.target.value)} placeholder="Buscar instituição" type="search"/></label>
     <button type="submit" className={primary}>Buscar</button>
    </form>
    <button type="button" className={secondary+" !min-h-11"} disabled={list.loading} aria-label="Atualizar registros" title="Atualizar" onClick={list.reload}><RefreshCw className={"size-4 "+(list.loading?"animate-spin":"")}/></button>
   </div>
  </div>
  {notice&&<p role="status" className="mb-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
  {list.loading?<div role="status" className="flex min-h-28 items-center justify-center gap-2 rounded-xl bg-slate-50/70 p-5 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin text-teal-700"/>Carregando dados…</div>:list.error?<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{list.error}<button className="ml-2 font-bold underline" onClick={list.reload}>Tentar novamente</button></p>:list.data?.items?.length?
    <div className="w-full overflow-x-auto rounded-xl border border-slate-100"><table className="w-full min-w-155 border-collapse text-left text-sm"><thead className="bg-[#f5f9f8]"><tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">{headers.map(header=><th scope="col" key={header} className="whitespace-nowrap px-4 py-3.5">{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>:
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center"><p className="text-sm leading-relaxed text-slate-500">{empty}</p></div>}
  {!list.loading&&!list.error&&list.data&&<footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><span className="text-xs font-medium text-slate-500">{list.data?.total??0} registro(s) · página {list.page} de {pages}</span><div className="flex gap-2"><button aria-label="Página anterior" className={secondary} disabled={list.page<=1} onClick={()=>list.setPage(p=>p-1)}><ChevronLeft className="size-4"/></button><button aria-label="Próxima página" className={secondary} disabled={list.page>=pages} onClick={()=>list.setPage(p=>p+1)}><ChevronRight className="size-4"/></button></div></footer>}
 </section>;
}
function InstitutionName({institution}){return <><p className="font-semibold text-[#17332f]">{institution?.name||"—"}</p>{institution?.email&&<p className="mt-1 text-xs text-slate-500">{institution.email}</p>}</>}
export function InstitutionRemovalRequests({staffRole}){
 const admin=staffRole==="ADMIN", [status,setStatus]=useState("PENDING"),[editing,setEditing]=useState(null),[notice,setNotice]=useState("");
 const list=useList("/staff/institution-removals",{status});
 return <><ListFrame title={admin?"Solicitações de exclusão":"Minhas solicitações de exclusão"} subtitle="A conta permanece disponível até uma decisão administrativa." list={list} controls={<select aria-label="Filtrar situação" className={field+" !w-auto"} value={status} onChange={e=>{setStatus(e.target.value);list.setPage(1)}}><option value="PENDING">Pendentes</option><option value="APPROVED">Aprovadas</option><option value="REJECTED">Rejeitadas</option><option value="ALL">Todas</option></select>} notice={notice} headers={["Instituição",...(admin?["Solicitante"]:[]),"Motivo","Solicitada em","Situação","Ação"]} empty="Nenhuma solicitação nesta etapa.">{list.data?.items?.map(row=><tr key={row.id} className="border-b border-slate-100 align-middle last:border-0 hover:bg-slate-50/60"><td className={td}><InstitutionName institution={row.institution}/></td>{admin&&<td className={td}>{row.requestedByName||"Colaborador"}</td>}<td className={td+" max-w-[260px] break-words"}>{row.reason}{row.reviewReason&&<p className="mt-1 text-xs text-slate-500">Decisão: {row.reviewReason}</p>}</td><td className={td+" whitespace-nowrap"}>{date(row.createdAt)}</td><td className={td}><span className={"rounded-full px-2.5 py-1 text-xs font-semibold "+(row.status==="APPROVED"?"bg-teal-50 text-teal-800":row.status==="REJECTED"?"bg-rose-50 text-rose-700":"bg-amber-50 text-amber-800")}>{states[row.status]||row.status}</span></td><td className={td}>{admin&&row.status==="PENDING"?<div className="flex gap-2"><button className={primary+" !min-h-9 !px-3 !py-2 !text-xs"} onClick={()=>setEditing({row,decision:"APPROVED"})}><Check className="size-3.5"/>Aprovar</button><button className={danger} onClick={()=>setEditing({row,decision:"REJECTED"})}>Rejeitar</button></div>:"—"}</td></tr>)}</ListFrame>{editing&&<Modal title={editing.decision==="APPROVED"?"Aprovar exclusão?":"Rejeitar exclusão?"} body={editing.decision==="APPROVED"?"A instituição irá à lixeira, preservando alunos, contratos e todo o histórico.":"O acesso da instituição permanecerá como está."} requireReason={editing.decision==="REJECTED"} reasonLabel="Justificativa da decisão" submitLabel={editing.decision==="APPROVED"?"Aprovar e enviar à lixeira":"Rejeitar"} dangerAction={editing.decision==="APPROVED"} onClose={()=>setEditing(null)} onSubmit={async reason=>{await api.post("/staff/institution-removal-decisions/"+encodeURIComponent(editing.row.id),{decision:editing.decision,reason:reason||undefined});setNotice(editing.decision==="APPROVED"?"Exclusão aprovada e instituição movida para a lixeira.":"Solicitação rejeitada.");list.reload();}}/>}</>;
}
export function InstitutionTrash(){
 const list=useList("/staff/institution-trash");const [restore,setRestore]=useState(null),[notice,setNotice]=useState("");
 return <><ListFrame title="Lixeira de instituições" subtitle="Contas desativadas com histórico preservado. A restauração recupera o status anterior." list={list} notice={notice} headers={["Instituição","Código","Data da exclusão","Status anterior","Ação"]} empty="A lixeira está vazia.">{list.data?.items?.map(row=><tr key={row.id} className="border-b border-slate-100 align-middle last:border-0 hover:bg-slate-50/60"><td className={td}><InstitutionName institution={row}/></td><td className={td}>{row.institutionCode||"—"}</td><td className={td+" whitespace-nowrap"}>{date(row.deletedAt)}</td><td className={td}>{states[row.statusBeforeDeletion]||"Pendente"}</td><td className={td}><div className="flex flex-wrap items-center gap-2"><button type="button" className={secondary} onClick={()=>setRestore(row)}><RotateCcw className="size-3.5"/>Restaurar</button><PermanentDeleteButton kind="institutions" id={row.id} trashedAt={row.deletedAt} name={row.name} onDeleted={msg=>{setNotice(msg);list.reload();}}/></div></td></tr>)}</ListFrame>{restore&&<Modal title="Restaurar conta?" body={"A conta de "+restore.name+" voltará ao status anterior. Será necessário entrar novamente."} submitLabel="Restaurar conta" showReason={false} onClose={()=>setRestore(null)} onSubmit={async ()=>{await api.post("/staff/institution-trash/"+encodeURIComponent(restore.id)+"/restore",{});setNotice("Conta restaurada.");list.reload();}}/>}</>;
}
