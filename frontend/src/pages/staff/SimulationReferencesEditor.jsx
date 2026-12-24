/* eslint-disable react-refresh/only-export-components */
import {useState} from "react";
import { Plus, Trash2, ImagePlus, ChevronDown } from "lucide-react";
import SimulationReference from "../../components/ui/SimulationReference";
const field="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const button="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-teal-50 disabled:opacity-50 disabled:cursor-not-allowed";
export const normalizeEditorNotes=notes=>(Array.isArray(notes)?notes:[]).map(note=>({...note,key:globalThis.crypto?.randomUUID?.()??Math.random().toString(),title:note.title??"",text:note.text??"",imageUrl:note.imageUrl??"",imageAlt:note.imageAlt??""}));
export const serializeReferenceNotes=notes=>notes.map(({from,to,title,text,imageUrl,imageAlt})=>({from:Number(from),to:to==null||to===""?null:Number(to),title:title.trim()||null,text:text.trim()||null,imageUrl:imageUrl.trim()||null,imageAlt:imageAlt.trim()||null}));
export function validateNotes(notes,count){
 if(notes.length>40)return "Cadastre até 40 notas de referência.";
 for(const [index,n] of notes.entries()){
  if(!Number.isInteger(Number(n.from))||Number(n.from)<1||Number(n.from)>count||(n.to!=null&&n.to!==""&&(!Number.isInteger(Number(n.to))||Number(n.to)<Number(n.from)||Number(n.to)>count)))return "Nota "+(index+1)+": confira o intervalo de questões.";
  if(!n.text.trim()&&!n.imageUrl.trim())return "Nota "+(index+1)+": adicione texto ou imagem.";
 }
 return null;
}
function NoteEditor({note,index,count,disabled,onChange,onRemove}){
 const [error,setError]=useState("");
 const [open,setOpen]=useState(true);
 const update=(key,value)=>onChange({...note,[key]:value});
 async function upload(e){
  const file=e.target.files?.[0];e.target.value="";if(!file)return;
  setError("");
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>600*1024){setError("Use PNG, JPG ou WebP de até 600 KB.");return;}
  const reader=new FileReader();reader.onload=()=>update("imageUrl",String(reader.result));reader.onerror=()=>setError("Não foi possível ler a imagem.");reader.readAsDataURL(file);
 }
 return <article className="rounded-xl border border-slate-200 bg-white">
  <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 sm:px-4"><button type="button" className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-sm font-semibold text-slate-800" onClick={()=>setOpen(v=>!v)} aria-expanded={open}><ChevronDown className={"size-4 text-slate-400 "+(open?"":"-rotate-90")}/>Nota {index+1} · {note.title||"Referência"}</button><span className="text-xs text-slate-500">Q{note.from}–{note.to??"fim"}</span><button type="button" className={button+" !text-rose-700"} disabled={disabled} onClick={onRemove} aria-label={"Remover nota "+(index+1)}><Trash2 className="size-3.5"/>Remover</button></div>
  {open&&<div className="space-y-3 border-t border-slate-100 p-4"><div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_9rem]"><label className="text-xs font-semibold text-slate-600">Título opcional<input value={note.title} maxLength={120} disabled={disabled} onChange={e=>update("title",e.target.value)} placeholder="Ex.: Convenções" className={field}/></label><label className="text-xs font-semibold text-slate-600">A partir da questão<select value={note.from} disabled={disabled} className={field} onChange={e=>update("from",Number(e.target.value))}>{Array.from({length:Math.max(count,Number(note.from)||1)},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label><label className="text-xs font-semibold text-slate-600">Até a questão<select value={note.to??""} disabled={disabled} className={field} onChange={e=>update("to",e.target.value===""?null:Number(e.target.value))}><option value="">Até o fim</option>{Array.from({length:Math.max(count,Number(note.to)||0)},(_,i)=><option key={i+1} value={i+1} disabled={i+1<note.from}>{i+1}</option>)}</select></label></div>
    <label className="block text-xs font-semibold text-slate-600">Texto de referência<textarea className={field+" resize-y"} value={note.text} rows={4} maxLength={30000} disabled={disabled} onChange={e=>update("text",e.target.value)} placeholder="Texto-base, convenções, fórmulas, instruções, fonte…"/></label>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label className="text-xs font-semibold text-slate-600">Imagem por endereço (opcional)<input type="text" value={note.imageUrl.startsWith("data:")?"":note.imageUrl} disabled={disabled} className={field} onChange={e=>update("imageUrl",e.target.value)} placeholder="https://…"/></label><label className={button+" min-h-10"}><ImagePlus className="size-4"/>Carregar imagem<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={disabled} onChange={upload}/></label></div>
    {error&&<p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
    {note.imageUrl&&<div className="flex flex-wrap items-center gap-3"><span className="text-xs font-semibold text-teal-700">Imagem adicionada</span><button type="button" disabled={disabled} className={button} onClick={()=>update("imageUrl","")}>Remover imagem</button></div>}
    {note.imageUrl&&<label className="text-xs font-semibold text-slate-600">Descrição da imagem<input value={note.imageAlt} className={field} maxLength={500} disabled={disabled} placeholder="Descreva o conteúdo visual" onChange={e=>update("imageAlt",e.target.value)}/></label>}
    {(note.text||note.imageUrl)&&<SimulationReference note={note}/>}
  </div>}
 </article>;
}
export default function SimulationReferencesEditor({notes,count,preview,disabled,onChange}){
 const add=()=>onChange([...notes,...normalizeEditorNotes([{from:notes.length?Math.min(count,(notes.at(-1).to??(count-1))+1):1,to:null,title:"",text:"",imageUrl:"",imageAlt:""}])]);
 if(preview)return null;
 return <section className="min-w-0 rounded-2xl border border-slate-200 bg-[#f5f9f8] p-4 sm:p-5">
 <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-[#17332f]">Notas de referência <span className="text-sm font-normal text-slate-500">({notes.length})</span></h2><p className="mt-1 text-xs leading-relaxed text-slate-500">Associe texto, imagem ou ambos às posições das questões. As notas não contam como questões.</p></div><button type="button" className={button+" !border-teal-200 !text-teal-800"} disabled={disabled||notes.length>=40||!count} onClick={add}><Plus className="size-4"/>Adicionar nota</button></div>
 {!count?<p className="mt-3 text-xs text-slate-500">Cadastre a primeira questão para definir o intervalo da nota.</p>:null}
 {notes.length>0&&<div className="mt-4 space-y-3">{notes.map((note,i)=><NoteEditor key={note.key} note={note} index={i} count={count} disabled={disabled} onChange={next=>onChange(notes.map((n,j)=>j===i?next:n))} onRemove={()=>onChange(notes.filter((_,j)=>j!==i))}/>)}</div>}
 </section>;
}
