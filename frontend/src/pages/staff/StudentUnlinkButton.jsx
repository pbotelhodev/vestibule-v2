import {useEffect,useId,useState} from "react";
import {createPortal} from "react-dom";
import {LoaderCircle,Unlink2,X} from "lucide-react";
import {staffApi as api} from "../../services/staffAuth";

const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40";
const danger="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-200 bg-white px-3.5 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40";

export default function StudentUnlinkButton({student,staffRole,onUnlinked,institutionName}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [target,setTarget]=useState(null);
 const titleId=useId();
 useEffect(()=>{if(!open)return;function key(e){if(e.key==="Escape"&&!busy)setOpen(false);}document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);},[open,busy]);
 if(staffRole!=="ADMIN"||!student?.id||!student?.institutionCode||student.status==="DELETED")return null;
 async function unlink(e){
  e.preventDefault();e.stopPropagation();
  if(busy||!target)return;
  setBusy(true);setError("");
  try{
   const {data}=await api.post("/staff/students/"+encodeURIComponent(target.id)+"/unlink-institution",{expectedInstitutionCode:target.code,confirmation:"DESVINCULAR"});
   if(data?.unlinked!==true)throw new Error("O servidor não confirmou a desvinculação.");
   setOpen(false);onUnlinked?.("Aluno desvinculado da instituição com sucesso.",data);
  }catch(err){setError(err.response?.data?.message||err.message||"Não foi possível desvincular o aluno.");}
  finally{setBusy(false);}
 }
 return <><button type="button" className={danger} title="Desvincular da instituição" onClick={e=>{e.stopPropagation();setTarget({id:student.id,name:student.name||student.email,code:student.institutionCode,institutionName});setError("");setOpen(true);}}><Unlink2 className="size-3.5"/>Desvincular</button>
  {open&&target&&createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"><section role="dialog" data-staff-modal="compact" aria-modal="true" aria-labelledby={titleId} className="max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
   <header className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 id={titleId} className="text-xl font-semibold text-[#17332f]">Desvincular instituição?</h2><p className="mt-1 break-words text-sm text-slate-500">{target.name}</p></div><button type="button" aria-label="Fechar" className={secondary} disabled={busy} onClick={()=>setOpen(false)}><X className="size-4"/></button></header>
   <form className="mt-5 space-y-4" onSubmit={unlink}>
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700"><p className="font-semibold">Instituição atual: {target.institutionName?target.institutionName+" ("+target.code+")":target.code}</p><p className="mt-1">O aluno voltará ao acesso individual e deixará de pertencer à instituição. Seus dados, plano, notas e tentativas serão preservados. Solicitações de vínculo em aberto serão canceladas.</p></div>
    {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" className={secondary} disabled={busy} onClick={()=>setOpen(false)}>Cancelar</button><button type="submit" disabled={busy} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-40">{busy&&<LoaderCircle className="size-4 animate-spin"/>}Confirmar desvinculação</button></footer>
   </form>
  </section></div>,document.body)}
 </>;
}
