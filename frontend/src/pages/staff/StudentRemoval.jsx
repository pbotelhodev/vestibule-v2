import ActionSpinner from "../../components/ui/ActionSpinner";
import DataSkeleton from "../../components/ui/DataSkeleton";
import { StaffRecordRow } from "./AttemptManagement";
import { useInfiniteList } from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import { useState } from "react";
import { Check, RefreshCw, RotateCcw, Search, Trash2, X } from "lucide-react";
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
 return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" onKeyDown={e=>{if(e.key==="Escape"&&!busy)onClose()}}><section role="dialog" data-staff-modal="compact" aria-modal="true" aria-label={title} className="max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-lg overflow-y-auto overscroll-contain rounded-2xl bg-white p-4 shadow-xl sm:p-6"><header className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-[#17332f]">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{body}</p></div><button type="button" aria-label="Fechar" disabled={busy} className={secondary} onClick={onClose}><X className="size-4"/></button></header><form onSubmit={submit} className="mt-4 space-y-4">{showReason&&<label className="block text-sm font-semibold text-slate-700">{reasonLabel}{!requireReason&&<span className="font-normal text-slate-400"> (opcional)</span>}<input autoFocus className={field+" mt-2"} maxLength={500} required={requireReason} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Informe a justificativa"/></label>}{error&&<p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}<div className="flex flex-wrap justify-end gap-2"><button type="button" className={secondary} disabled={busy} onClick={onClose}>Cancelar</button><button className={dangerAction?primary+" !bg-rose-700 hover:!bg-rose-800":primary} disabled={busy||requireReason&&!reason.trim()}>{busy?"Processando…":submitLabel}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button></div></form></section></div>;
}
export function StudentRemovalAction({student,staffRole,onChanged}){
 const [open,setOpen]=useState(false),admin=staffRole==="ADMIN";
 if(!student?.id||!["ADMIN","SALES"].includes(staffRole)||student.status==="DELETED")return null;
 return <><button type="button" title={admin?"Enviar aluno à lixeira":"Solicitar exclusão do aluno"} className={danger} onClick={()=>setOpen(true)}><Trash2 className="size-3.5"/>{admin?"Excluir":"Solicitar exclusão"}</button>{open&&<Modal title={admin?"Mover aluno para a lixeira?":"Solicitar exclusão do aluno?"} body={admin?("A conta de "+student.name+" será desativada, mas notas, tentativas e vínculos serão preservados para eventual restauração."):("A solicitação sobre "+student.name+" será enviada ao administrador; o aluno continuará ativo até a decisão.")} requireReason={!admin} submitLabel={admin?"Mover para lixeira":"Solicitar exclusão"} onClose={()=>setOpen(false)} dangerAction onSubmit={async reason=>{const res=await api.post("/staff/student-removals/"+encodeURIComponent(student.id),{reason:reason||undefined});onChanged?.(res.data.queued?"Solicitação enviada para aprovação.":"Aluno movido para a lixeira.");}}/>}</>;
}
function useList(path,filters={}){
 const [input,setInput]=useState(""),[search,setSearch]=useState("");
 const list=useInfiniteList({api,path,params:{...filters,search},errorText});
 return {...list,input,setInput,search:()=>{setSearch(input.trim());list.reload();}};
}
function ListFrame({title,list,controls,notice,headers,children,empty}){
 return <section className={panel}>
  <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
   <div className="min-w-0 flex-1"><h2 className="font-semibold text-[#17332f]">{title}</h2><p className="mt-1 text-xs text-slate-500">{list.data?.total??"—"} registro(s)</p></div>
   <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto">
    {controls}
    <form onSubmit={e=>{e.preventDefault();list.search()}} className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap">
     <label className="relative min-w-40 flex-1"><span className="sr-only">Pesquisar aluno</span><Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400"/><input className={field+" pl-10"} value={list.input} onChange={e=>list.setInput(e.target.value)} placeholder="Buscar aluno" type="search"/></label>
     <button type="submit" className={primary}>Buscar</button>
    </form>
    <button type="button" className={secondary+" !min-h-11"} disabled={list.loading} aria-label="Atualizar registros" title="Atualizar" onClick={list.reload}><RefreshCw className="size-4"/></button>
   </div>
  </div>
  {notice&&<p role="status" className="mb-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
  {list.loading?<DataSkeleton label="Carregando dados…" />:list.error?<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{list.error}<button className="ml-2 font-bold underline" onClick={list.reload}>Tentar novamente</button></p>:list.data?.items?.length?
    <div className="w-full overflow-x-auto rounded-xl border border-slate-100"><table className="w-full min-w-155 border-collapse text-left text-sm"><thead className="bg-[#f5f9f8]"><tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">{headers.map(header=><th scope="col" key={header} className="whitespace-nowrap px-4 py-3.5">{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>:
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center"><p className="text-sm leading-relaxed text-slate-500">{empty}</p></div>}
  {!list.loading&&!list.error&&list.data&&<InfiniteListFooter list={list} buttonClass={secondary}/>}
 </section>;
}
function StudentName({student}){return <><p className="font-semibold text-[#17332f]">{student?.name||"—"}</p>{student?.email&&<p className="mt-1 text-xs text-slate-500">{student.email}</p>}</>}
export function StudentRemovalRequests({staffRole,institutionId}){
 const admin=staffRole==="ADMIN", [status,setStatus]=useState("PENDING"),[editing,setEditing]=useState(null),[notice,setNotice]=useState("");
 const list=useList("/staff/student-removals",{status,...(institutionId?{institutionId}:{})});
 return <><ListFrame title={admin?"Solicitações de exclusão":"Minhas solicitações de exclusão"} subtitle="A conta permanece disponível até uma decisão administrativa." list={list} controls={<select aria-label="Filtrar situação" className={field+" !w-auto"} value={status} onChange={e=>{setStatus(e.target.value);list.setPage(1)}}><option value="PENDING">Pendentes</option><option value="APPROVED">Aprovadas</option><option value="REJECTED">Rejeitadas</option><option value="ALL">Todas</option></select>} notice={notice} headers={["Aluno",...(admin?["Solicitante"]:[]),"Motivo","Solicitada em","Situação","Detalhes"]} empty="Nenhuma solicitação nesta etapa.">{list.data?.items?.map(row=><StaffRecordRow title={row.student?.name||"Solicitação de exclusão"} labels={["Aluno",...(admin?["Solicitante"]:[]),"Motivo","Solicitada em","Situação"]} key={row.id} className="border-b border-slate-100 align-middle last:border-0 hover:bg-slate-50/60"><td className={td}><StudentName student={row.student}/></td>{admin&&<td className={td}>{row.requestedByName||"Colaborador"}</td>}<td className={td+" max-w-[260px] break-words"}>{row.reason}{row.reviewReason&&<p className="mt-1 text-xs text-slate-500">Decisão: {row.reviewReason}</p>}</td><td className={td+" whitespace-nowrap"}>{date(row.createdAt)}</td><td className={td}><span className={"rounded-full px-2.5 py-1 text-xs font-semibold "+(row.status==="APPROVED"?"bg-teal-50 text-teal-800":row.status==="REJECTED"?"bg-rose-50 text-rose-700":"bg-amber-50 text-amber-800")}>{states[row.status]||row.status}</span></td><td className={td}>{admin&&row.status==="PENDING"?<div className="flex gap-2"><button className={primary+" !min-h-9 !px-3 !py-2 !text-xs"} onClick={()=>setEditing({row,decision:"APPROVED"})}><Check className="size-3.5"/>Aprovar</button><button className={danger} onClick={()=>setEditing({row,decision:"REJECTED"})}>Rejeitar</button></div>:"—"}</td></StaffRecordRow>)}</ListFrame>{editing&&<Modal title={editing.decision==="APPROVED"?"Aprovar exclusão?":"Rejeitar exclusão?"} body={editing.decision==="APPROVED"?"O aluno irá à lixeira, preservando seu histórico.":"O acesso do aluno permanecerá como está."} requireReason={editing.decision==="REJECTED"} reasonLabel="Justificativa da decisão" submitLabel={editing.decision==="APPROVED"?"Aprovar e enviar à lixeira":"Rejeitar"} dangerAction={editing.decision==="APPROVED"} onClose={()=>setEditing(null)} onSubmit={async reason=>{await api.post("/staff/student-removal-decisions/"+encodeURIComponent(editing.row.id),{decision:editing.decision,reason:reason||undefined});setNotice(editing.decision==="APPROVED"?"Exclusão aprovada e aluno movido para a lixeira.":"Solicitação rejeitada.");list.reload();}}/>}</>;
}
export function StudentTrash({institutionId}={}){
 const list=useList("/staff/student-trash",institutionId?{institutionId}:{});const [restore,setRestore]=useState(null),[notice,setNotice]=useState("");
 return <><ListFrame title="Lixeira de alunos" subtitle="Contas desativadas com histórico preservado. A restauração recupera o status anterior." list={list} notice={notice} headers={["Aluno","Plano","Data da exclusão","Status anterior","Detalhes"]} empty="A lixeira está vazia.">{list.data?.items?.map(row=><StaffRecordRow title={row.name||"Registro na lixeira"} labels={["Aluno","Plano","Data da exclusão","Status anterior"]} keepOpen key={row.id} className="border-b border-slate-100 align-middle last:border-0 hover:bg-slate-50/60"><td className={td}><StudentName student={row}/></td><td className={td}>{row.planActive||"—"}</td><td className={td+" whitespace-nowrap"}>{date(row.deletedAt)}</td><td className={td}>{states[row.statusBeforeDeletion]||"Pendente"}</td><td className={td}><div className="flex flex-wrap items-center gap-2"><button type="button" className={secondary} onClick={()=>setRestore(row)}><RotateCcw className="size-3.5"/>Restaurar</button><PermanentDeleteButton kind="students" id={row.id} trashedAt={row.deletedAt} name={row.name} onDeleted={msg=>{setNotice(msg);list.reload();}}/></div></td></StaffRecordRow>)}</ListFrame>{restore&&<Modal title="Restaurar conta?" body={"A conta de "+restore.name+" voltará ao status anterior. Será necessário entrar novamente."} submitLabel="Restaurar conta" showReason={false} onClose={()=>setRestore(null)} onSubmit={async ()=>{await api.post("/staff/student-trash/"+encodeURIComponent(restore.id)+"/restore",{});setNotice("Conta restaurada.");list.reload();}}/>}</>;
}
