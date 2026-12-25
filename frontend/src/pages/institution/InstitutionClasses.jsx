import {useEffect,useState} from "react";
import {Plus,Users} from "lucide-react";
import {institutionApi,institutionError} from "./institutionAuth";
import {Actions,Dialog,Empty,Field,Notice,Loading,field,panel,primary} from "./InstitutionUI";

export function InstitutionClasses(){
 const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[name,setName]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let live=true;institutionApi.get("/institution/classes").then(({data})=>{if(live)setItems(data.items||[])}).catch(e=>{if(live)setError(institutionError(e))}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[]);
 async function create(e){e.preventDefault();if(busy)return;setBusy(true);setError("");try{const {data}=await institutionApi.post("/institution/classes",{name});setItems(old=>[...old,data.item].sort((a,b)=>a.name.localeCompare(b.name)));setName("");}catch(e){setError(institutionError(e));}finally{setBusy(false)}}
 return <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-slate-900">Turmas</h2><p className="mt-1 text-sm text-slate-500">Organize os estudantes e direcione avaliações por turma.</p></div></div>
 {loading?<Loading/>:<div className="mt-4 grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">{items.map(c=><div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"><span className="min-w-0 break-words text-sm font-semibold text-slate-700">{c.name}</span><span className="flex shrink-0 items-center gap-1 text-xs text-slate-500"><Users size={14}/>{c._count?.enrollments||0}</span></div>)}{!items.length&&<p className="text-sm text-slate-500">Nenhuma turma criada.</p>}</div>}
 <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={create}><div className="min-w-0 flex-1"><Field label="Nome da nova turma"><input required value={name} minLength={2} maxLength={100} onChange={e=>setName(e.target.value)} className={field} placeholder="Ex.: 3º ano A"/></Field></div><button type="submit" disabled={busy||loading} className={primary}><Plus size={16}/>Criar turma</button></form>{error&&<div className="mt-3"><Notice>{error}</Notice></div>}</section>
}
export function StudentClassesDialog({person,onClose,onSaved}){
 const [items,setItems]=useState([]),[selected,setSelected]=useState([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const path="/institution/students/"+encodeURIComponent(person.id)+"/classes";
 useEffect(()=>{let live=true;Promise.all([institutionApi.get("/institution/classes"),institutionApi.get(path)]).then(([classes,current])=>{if(live){setItems(classes.data.items||[]);setSelected((current.data.items||[]).map(c=>c.classId));}}).catch(e=>{if(live)setError(institutionError(e))}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[path]);
 async function save(e){e.preventDefault();if(busy||loading||error)return;setBusy(true);try{await institutionApi.put(path,{classIds:selected});onSaved("Turmas do estudante atualizadas.");}catch(e){setError(institutionError(e));}finally{setBusy(false)}}
 return <Dialog title="Turmas do estudante" subtitle={person.name} onClose={onClose} busy={busy}><form className="space-y-4 p-5 sm:p-6" onSubmit={save}>
 <p className="text-sm text-slate-600">Selecione uma ou mais turmas da escola.</p>
 {loading?<Loading/>:items.length?<div className="max-h-72 space-y-2 overflow-y-auto">{items.map(c=><label key={c.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-medium"><input type="checkbox" checked={selected.includes(c.id)} onChange={()=>{setError("");setSelected(old=>old.includes(c.id)?old.filter(id=>id!==c.id):[...old,c.id]);}} className="size-4 accent-[var(--inst-primary)]"/>{c.name}</label>)}</div>:<Empty title="Nenhuma turma" subtitle="Crie uma turma na página de estudantes primeiro."/>}
 {error&&<Notice>{error}</Notice>}<Actions onClose={onClose} busy={busy} disabled={loading||!!error} label="Salvar turmas"/></form></Dialog>
}
