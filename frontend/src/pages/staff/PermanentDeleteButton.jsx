import {useEffect,useState,useId} from "react";
import {createPortal} from "react-dom";
import {LoaderCircle,Trash2,X} from "lucide-react";
import {staffApi as api} from "../../services/staffAuth";
const impacts={
 students:"O cadastro, tentativas, respostas, chamados e solicitações deste aluno serão apagados. As evidências financeiras não podem ser apagadas por esta ação.",
 institutions:"O cadastro, equipe, configurações e vínculos de simulados serão apagados. Os alunos e simulados não serão apagados. Instituições com alunos vinculados ou histórico de contrato/financeiro são protegidas.",
 collaborators:"O acesso interno será apagado e o usuário poderá ser cadastrado novamente. Uma conta de estudante vinculada e os chamados concluídos serão preservados. Vendas e comissões impedem a exclusão definitiva.",
 leads:"Os dados da solicitação comercial excluída serão apagados. Nenhuma instituição será apagada."
};
const danger="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40";
const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";
export default function PermanentDeleteButton({kind,id,trashedAt,name,onDeleted}){
 const [open,setOpen]=useState(false),[confirmation,setConfirmation]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const titleId=useId();
 useEffect(()=>{if(!open)return;function key(e){if(e.key==="Escape"&&!busy)setOpen(false)}document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);},[open,busy]);
 if(!id||!trashedAt||!impacts[kind])return null;
 const close=()=>{if(!busy)setOpen(false)};
 async function submit(e){
  e.preventDefault();if(busy||confirmation!=="EXCLUIR")return;
  setBusy(true);setError("");
  try{const result=await api.post("/staff/trash/"+kind+"/"+encodeURIComponent(id)+"/purge",{confirmation,trashedAt});if(result.data?.deleted!==true)throw new Error("O servidor não confirmou a exclusão.");setOpen(false);onDeleted?.("Registro excluído definitivamente.");}
  catch(e){setError(e.response?.data?.message||e.message||"Não foi possível excluir definitivamente.");}
  finally{setBusy(false);}
 }
 return <><button type="button" title="Excluir definitivamente" className={danger} onClick={()=>{setConfirmation("");setError("");setOpen(true);}}><Trash2 className="size-3.5"/>Excluir definitivamente</button>
 {open&&createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[2px] sm:p-6"><section role="dialog" data-staff-modal="compact" aria-modal="true" aria-labelledby={titleId} className="flex max-h-[calc(100dvh-1.5rem)] w-full min-w-0 max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:max-h-[calc(100dvh-3rem)]">
 <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6"><div className="min-w-0"><h2 id={titleId} className="break-words text-lg font-bold tracking-tight text-[#17332f] sm:text-xl">Excluir definitivamente?</h2><p className="mt-1 break-words text-sm text-slate-500">{name||"Registro selecionado"}</p></div><button aria-label="Fechar" type="button" className="shrink-0 cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40" disabled={busy} onClick={close}><X className="size-5"/></button></header>
 <form onSubmit={submit} className="flex min-h-0 flex-col">
 <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-relaxed text-rose-900"><p className="font-semibold">Esta ação é irreversível.</p><p className="mt-1">{impacts[kind]} Um registro de auditoria será mantido.</p></div>
  <label className="block text-sm font-semibold text-slate-700">Digite EXCLUIR para confirmar<input autoFocus autoComplete="off" spellCheck={false} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100" value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy} placeholder="EXCLUIR"/></label>
  {error&&<p role="alert" className="break-words rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
  </div>
 <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end sm:px-6"><button type="button" className={secondary} onClick={close} disabled={busy}>Cancelar</button><button type="submit" disabled={busy||confirmation!=="EXCLUIR"} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-40">{busy&&<LoaderCircle className="size-4 animate-spin"/>}Excluir definitivamente</button></footer>
 </form></section></div>,document.body)}</>;
}
