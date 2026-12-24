import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Clock3, FilePlus2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";

const subjects = { GERAL: "Geral", MATEMATICA: "Matemática", PORTUGUES: "Português", FISICA: "Física", QUIMICA: "Química", BIOLOGIA: "Biologia", FILOSOFIA: "Filosofia", SOCIOLOGIA: "Sociologia", TECNOLOGIA: "Tecnologia", INGLES: "Inglês", ESPANHOL: "Espanhol", HISTORIA: "História", GEOGRAFIA: "Geografia" };
const plans = { FREE: "Free", PRO: "Pro", PREMIUM: "Premium" };
const inputClass = "mt-1.5 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:bg-slate-50 disabled:text-slate-500";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const planColor = {FREE:"border-violet-100 bg-violet-50 text-violet-700",PRO:"border-blue-100 bg-blue-50 text-blue-700",PREMIUM:"border-teal-100 bg-teal-50 text-teal-800"};
const errorText = error => error?.response?.data?.message || error?.response?.data?.error || "Não foi possível concluir a operação. Tente novamente.";
const uid = () => globalThis.crypto?.randomUUID?.() ?? Date.now()+"-"+Math.random();
const alternative = (letter, correct=false) => ({key:uid(),letter,text:"",imageUrl:"",imageCaption:"",isCorrect:correct});
const newQuestion = (subject) => ({key:uid(),statement:"",subject,topic:"",imageUrl:"",imageCaption:"",imageAlt:"",statementAfterImage:"",alternatives:"ABCDE".split("").map((letter,i)=>alternative(letter,i===0))});
const newForm = () => ({title:"",description:"",subject:"GERAL",requiredPlan:"FREE",timePerQuestionsSecond:120,published:false,questions:[]});
const toEditor = simulation => ({...simulation,description:simulation.description??"",questions:[...(simulation.questions??[])].sort((a,b)=>a.order-b.order).map(q=>({...q,key:q.id??uid(),alternatives:[...(q.alternatives??[])].sort((a,b)=>a.letter.localeCompare(b.letter)).map(a=>({...a,key:a.id??uid()}))}))});
const clean = value => String(value??"").trim();
const optional = value => clean(value)||null;
function payload(form,published) {
  return {
    title:clean(form.title),description:optional(form.description),subject:form.subject,requiredPlan:form.requiredPlan,
    timePerQuestionsSecond:Number(form.timePerQuestionsSecond),published,
    questions:form.questions.map((q,i)=>({order:i+1,statement:clean(q.statement),subject:q.subject,topic:clean(q.topic),imageUrl:optional(q.imageUrl),imageCaption:optional(q.imageCaption),imageAlt:optional(q.imageAlt),statementAfterImage:optional(q.statementAfterImage),alternatives:q.alternatives.map((a,n)=>({letter:String.fromCharCode(65+n),text:clean(a.text),imageUrl:optional(a.imageUrl),imageCaption:optional(a.imageCaption),isCorrect:!!a.isCorrect}))})),
  };
}
function validate(form,published){
  if(!clean(form.title))return "Informe o título do simulado.";
  const time=Number(form.timePerQuestionsSecond);
  if(!Number.isInteger(time)||time<1||time>3600)return "Informe um tempo inteiro entre 1 e 3.600 segundos por questão.";
  if(form.questions.length>180)return "O simulado pode ter até 180 questões.";
  if(published&&!form.questions.length)return "Adicione pelo menos uma questão antes de publicar.";
  for(const [index,q] of form.questions.entries()){
    if(!clean(q.statement)||!clean(q.topic))return "Questão "+(index+1)+": informe enunciado e assunto.";
    if(q.alternatives.length<2||q.alternatives.length>8)return "Questão "+(index+1)+": informe de duas a oito alternativas.";
    if(q.alternatives.some(a=>!clean(a.text)&&!clean(a.imageUrl)))return "Questão "+(index+1)+": preencha todas as alternativas com texto ou imagem.";
    if(q.alternatives.filter(a=>a.isCorrect).length!==1)return "Questão "+(index+1)+": selecione exatamente uma resposta correta.";
  }
  return null;
}

function Field({label,hint,children,className=""}){
  return <label className={"block min-w-0 "+className}><span className="text-sm font-semibold text-slate-700">{label}</span>{children}{hint&&<span className="mt-1 block text-xs leading-5 text-slate-500">{hint}</span>}</label>;
}
function Select({value,onChange,options,disabled}){
 return <select value={value} onChange={e=>onChange(e.target.value)} disabled={disabled} className={inputClass}>{Object.entries(options).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>;
}
function Status({published}){
  return <span className={"inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold "+(published?"border-emerald-100 bg-emerald-50 text-emerald-700":"border-amber-100 bg-amber-50 text-amber-700")}><span className={"size-1.5 rounded-full "+(published?"bg-emerald-500":"bg-amber-500")}/>{published?"Publicado":"Rascunho"}</span>;
}
function QuestionEditor({question,index,disabled,onChange,onRemove,onMove,total}){
 const [expanded,setExpanded]=useState(true);
 const update=(key,value)=>onChange({...question,[key]:value});
 const updateAlt=(i,key,value)=>update("alternatives",question.alternatives.map((a,n)=>n===i?{...a,[key]:value}:a));
 const removeAlt=i=>{
   const next=question.alternatives.filter((_,n)=>n!==i);
   if(!next.some(a=>a.isCorrect)&&next.length)next[0]={...next[0],isCorrect:true};
   update("alternatives",next.map((a,n)=>({...a,letter:String.fromCharCode(65+n)})));
 };
 return <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
   <button type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-3 text-left"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-teal-50 text-sm font-bold tabular-nums text-teal-800">{index+1}</span><span className="min-w-0"><strong className="block truncate text-sm text-slate-900">{clean(question.topic)||"Nova questão"}</strong><span className="block truncate text-xs text-slate-500">{subjects[question.subject]} · {question.alternatives.length} alternativas</span></span><ChevronDown className={"ml-auto size-4 shrink-0 text-slate-500 transition "+(expanded?"rotate-180":"")}/></button>
   {!disabled&&<div className="flex shrink-0 gap-1"><button type="button" aria-label="Mover questão para cima" onClick={()=>onMove(-1)} disabled={index===0} className="grid size-8 place-items-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><ChevronLeft className="size-4 rotate-90"/></button><button type="button" aria-label="Mover questão para baixo" onClick={()=>onMove(1)} disabled={index===total-1} className="grid size-8 place-items-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><ChevronRight className="size-4 rotate-90"/></button><button type="button" aria-label={"Remover questão "+(index+1)} onClick={onRemove} className="grid size-8 place-items-center rounded-md border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="size-4"/></button></div>}
  </header>
  {expanded&&<div className="space-y-4 p-4 sm:p-5">
   <div className="grid gap-3 sm:grid-cols-2"><Field label="Matéria"><Select value={question.subject} onChange={v=>update("subject",v)} options={subjects} disabled={disabled}/></Field><Field label="Assunto"><input disabled={disabled} value={question.topic} maxLength={200} onChange={e=>update("topic",e.target.value)} placeholder="Ex.: funções quadráticas" className={inputClass}/></Field></div>
   <Field label="Enunciado"><textarea rows={4} maxLength={30000} disabled={disabled} value={question.statement} onChange={e=>update("statement",e.target.value)} placeholder="Escreva a questão completa..." className={inputClass+" resize-y"}/></Field>
   <details className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"><summary className="cursor-pointer text-sm font-semibold text-slate-600">Imagem do enunciado e texto complementar</summary><div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="URL da imagem" className="sm:col-span-2"><input disabled={disabled} value={question.imageUrl??""} onChange={e=>update("imageUrl",e.target.value)} placeholder="https://..." className={inputClass}/></Field><Field label="Legenda"><input disabled={disabled} value={question.imageCaption??""} maxLength={500} onChange={e=>update("imageCaption",e.target.value)} className={inputClass}/></Field><Field label="Descrição acessível da imagem"><input disabled={disabled} value={question.imageAlt??""} maxLength={500} onChange={e=>update("imageAlt",e.target.value)} className={inputClass}/></Field><Field label="Texto após imagem" className="sm:col-span-2"><textarea rows={2} disabled={disabled} value={question.statementAfterImage??""} onChange={e=>update("statementAfterImage",e.target.value)} className={inputClass}/></Field></div></details>
   <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-sm font-bold text-slate-900">Alternativas</h4><p className="mt-0.5 text-xs text-slate-500">Marque a alternativa correta.</p></div>{!disabled&&question.alternatives.length<8&&<button type="button" className={secondary} onClick={()=>update("alternatives",[...question.alternatives,alternative(String.fromCharCode(65+question.alternatives.length))])}><Plus className="size-4"/> Alternativa</button>}</div>
   <div className="space-y-3">{question.alternatives.map((a,i)=><div key={a.key} className={"rounded-lg border p-3 "+(a.isCorrect?"border-teal-300 bg-teal-50/50":"border-slate-200 bg-white")}>
    <div className="flex items-center gap-2"><label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700"><input type="radio" disabled={disabled} name={"correct-"+question.key} className="accent-teal-700" checked={a.isCorrect} onChange={()=>update("alternatives",question.alternatives.map((item,n)=>({...item,isCorrect:n===i})))}/><span className="flex items-center gap-2">Alternativa {String.fromCharCode(65+i)} {a.isCorrect&&<span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">Correta</span>}</span></label>{!disabled&&question.alternatives.length>2&&<button type="button" aria-label={"Remover alternativa "+String.fromCharCode(65+i)} onClick={()=>removeAlt(i)} className="grid size-7 shrink-0 place-items-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-700"><X className="size-4"/></button>}</div>
    <textarea aria-label={"Texto da alternativa "+String.fromCharCode(65+i)} disabled={disabled} rows={2} maxLength={10000} value={a.text} onChange={e=>updateAlt(i,"text",e.target.value)} placeholder="Texto da alternativa" className={inputClass+" resize-y"}/>
    <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-slate-500">Imagem opcional</summary><div className="mt-2 grid gap-3 sm:grid-cols-2"><Field label="URL"><input disabled={disabled} value={a.imageUrl??""} onChange={e=>updateAlt(i,"imageUrl",e.target.value)} className={inputClass} placeholder="https://..."/></Field><Field label="Legenda"><input disabled={disabled} value={a.imageCaption??""} maxLength={500} onChange={e=>updateAlt(i,"imageCaption",e.target.value)} className={inputClass}/></Field></div></details>
   </div>)}</div>
  </div>}
 </article>;
}

export default function StaffSimulations(){
 const [query,setQuery]=useState(""),[search,setSearch]=useState(""),[page,setPage]=useState(1),[revision,setRevision]=useState(0);
 const [catalog,setCatalog]=useState({items:[],total:0,page:1,pageSize:20}),[loading,setLoading]=useState(true),[listError,setListError]=useState("");
 const [editor,setEditor]=useState(null),[form,setForm]=useState(null),[attemptCount,setAttemptCount]=useState(0),[detailLoading,setDetailLoading]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [changed,setChanged]=useState(false);
 useEffect(()=>{
  let active=true;
  api.get("/staff/simulations",{params:{query:search,page}}).then(({data})=>{if(active){setCatalog(data);setListError("");}}).catch(e=>{if(active)setListError(errorText(e));}).finally(()=>{if(active)setLoading(false);});
  return ()=>{active=false};
 },[search,page,revision]);
 const pages=Math.max(1,Math.ceil(catalog.total/(catalog.pageSize||20)));
 const locked=attemptCount>0;
 const update=(name,value)=>{setForm(old=>({...old,[name]:value}));setChanged(true)};
 const changeQuestion=(index,next)=>update("questions",form.questions.map((q,i)=>i===index?next:q));
 const moveQuestion=(index,delta)=>{const next=[...form.questions];[next[index],next[index+delta]]=[next[index+delta],next[index]];update("questions",next)};
 const startNew=()=>{setEditor("new");setForm(newForm());setAttemptCount(0);setError("");setNotice("");setChanged(false)};
 const open=async item=>{
  setEditor(item.id);setForm(null);setError("");setNotice("");setChanged(false);setDetailLoading(true);setAttemptCount(item._count?.attempts??0);
  try{const {data}=await api.get("/staff/simulations/"+encodeURIComponent(item.id));setForm(toEditor(data.simulation));setAttemptCount(data.simulation._count?.attempts??item._count?.attempts??0)}
  catch(e){setError(errorText(e))}finally{setDetailLoading(false)}
 };
 const close=()=>{
  if(saving||detailLoading)return;
  if(changed&&!window.confirm("Descartar as alterações não salvas?"))return;
  setEditor(null);setForm(null);setChanged(false);setError("");
 };
 const save=async published=>{
  if(saving||!form)return;
  const problem=locked?(!clean(form.title)?"Informe o título do simulado.":null):validate(form,published);
  if(problem){setError(problem);document.getElementById("staff-editor-error")?.scrollIntoView({block:"center"});return}
  if(published!==form.published&&!window.confirm(published?"Publicar este simulado para os alunos do plano selecionado?":"Retirar o simulado do catálogo dos alunos?"))return;
  setSaving(true);setError("");
  try{
   const body=locked?{published,title:clean(form.title),description:optional(form.description)}:payload(form,published);
   if(editor==="new")await api.post("/staff/simulations",body);else await api.patch("/staff/simulations/"+encodeURIComponent(editor),body);
   setChanged(false);setEditor(null);setForm(null);setNotice(published?"Simulado publicado e salvo com sucesso.":"Rascunho salvo com sucesso.");setLoading(true);setRevision(x=>x+1);
  }catch(e){setError(errorText(e))}finally{setSaving(false)}
 };
 const submitSearch=e=>{e.preventDefault();setListError("");if(query.trim()===search&&page===1){setLoading(true);setRevision(x=>x+1)}else{setLoading(true);setPage(1);setSearch(query.trim())}};
 const goPage=next=>{if(next!==page){setLoading(true);setPage(next)}};
 const retryList=()=>{setListError("");setLoading(true);setRevision(x=>x+1)};
 const stats=useMemo(()=>({published:catalog.items.filter(x=>x.published).length,drafts:catalog.items.filter(x=>!x.published).length}),[catalog.items]);
 if(editor)return <section className="mx-auto max-w-6xl space-y-4 pb-8">
  <header className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><button type="button" onClick={close} disabled={saving||detailLoading} className={secondary} aria-label="Voltar para simulados"><ArrowLeft className="size-4"/></button><div className="min-w-0"><p className="text-xs font-semibold text-teal-700">Acervo de simulados</p><h1 className="truncate text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{editor==="new"?"Novo simulado":form?.title||"Editar simulado"}</h1></div></div>{form&&<Status published={form.published}/>}</header>
  {error&&<div id="staff-editor-error" role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><CircleAlert className="mt-0.5 size-4 shrink-0"/>{error}</div>}
  {detailLoading?<div aria-busy="true" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 motion-safe:animate-pulse"><div className="h-8 w-1/2 rounded bg-slate-100"/><div className="h-12 rounded bg-slate-100"/><div className="h-36 rounded bg-slate-100"/></div>:!form?null:<>
    {locked&&<div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><CircleAlert className="mt-0.5 size-4 shrink-0"/><p>Este simulado tem {attemptCount} {attemptCount===1?"tentativa registrada":"tentativas registradas"}. O conteúdo está protegido para manter o histórico e os gabaritos. Você pode ajustar o título, a descrição ou a situação de publicação.</p></div>}
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-lg font-bold text-slate-950">Informações do simulado</h2><p className="mt-1 text-sm text-slate-500">Defina a identificação, o tempo por questão e os alunos que podem ter acesso.</p>
      <fieldset disabled={saving} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
       <Field label="Título" className="sm:col-span-2 lg:col-span-3"><input value={form.title} onChange={e=>update("title",e.target.value)} placeholder="Ex.: Simulado ENEM – Matemática" className={inputClass} maxLength={200}/></Field>
       <Field label="Descrição" className="sm:col-span-2 lg:col-span-3"><textarea value={form.description} onChange={e=>update("description",e.target.value)} rows={3} maxLength={10000} placeholder="Apresente o objetivo do simulado..." className={inputClass+" resize-y"}/></Field>
       <Field label="Matéria"><Select value={form.subject} onChange={v=>update("subject",v)} options={subjects} disabled={locked}/></Field><Field label="Plano mínimo"><Select value={form.requiredPlan} onChange={v=>update("requiredPlan",v)} options={plans} disabled={locked}/></Field>
       <Field label="Tempo por questão (segundos)" hint={"Tempo total: "+Math.round((Number(form.timePerQuestionsSecond)||0)*form.questions.length/60)+" min"}><input type="number" min={1} max={3600} step={1} disabled={locked} value={form.timePerQuestionsSecond} onChange={e=>update("timePerQuestionsSecond",e.target.value)} className={inputClass}/></Field>
      </fieldset>
    </section>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-950">Questões <span className="text-sm font-semibold text-slate-500">({form.questions.length})</span></h2><p className="mt-1 text-sm text-slate-500">Organize enunciados e gabaritos antes de publicar.</p></div>{!locked&&<button type="button" disabled={saving||form.questions.length>=180} onClick={()=>update("questions",[...form.questions,newQuestion(form.subject)])} className={primary}><Plus className="size-4"/> Adicionar questão</button>}</div>
    {form.questions.length===0?<div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center"><BookOpen className="mx-auto size-7 text-slate-400"/><p className="mt-3 font-semibold text-slate-800">Nenhuma questão cadastrada</p><p className="mt-1 text-sm text-slate-500">Você pode salvar o rascunho agora e completar as questões posteriormente.</p></div>:<div className="space-y-3">{form.questions.map((q,i)=><QuestionEditor key={q.key} question={q} index={i} total={form.questions.length} disabled={locked||saving} onChange={next=>changeQuestion(i,next)} onRemove={()=>{if(window.confirm("Remover a questão "+(i+1)+" deste simulado?"))update("questions",form.questions.filter((_,n)=>n!==i))}} onMove={delta=>moveQuestion(i,delta)}/>)}</div>}
    <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-md sm:p-4">
      {error&&<p role="alert" className="w-full text-sm font-medium text-rose-700">{error}</p>}<button type="button" onClick={close} disabled={saving} className={secondary}>Cancelar</button><div className="flex flex-wrap gap-2">
       {(!locked||form.published||changed)&&<button type="button" disabled={saving} onClick={()=>save(false)} className={secondary}>{form.published?"Retirar do catálogo":"Salvar rascunho"}</button>}
       {(!locked||!form.published||changed)&&<button type="button" disabled={saving} onClick={()=>save(true)} className={primary}><Check className="size-4"/>{saving?"Salvando...":form.published?"Salvar alterações":"Publicar simulado"}</button>}
      </div>
    </div>
  </>}
 </section>;
 return <section className="mx-auto max-w-7xl space-y-5 pb-8">
  <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold text-teal-700">Gerenciamento de conteúdo</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Simulados</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Crie provas, organize questões e publique conteúdo para os planos do Vestibule.</p></div><button type="button" onClick={startNew} className={primary}><FilePlus2 className="size-4"/> Novo simulado</button></header>
  {notice&&<div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm font-medium text-teal-800"><span className="flex items-center gap-2"><Check className="size-4"/>{notice}</span><button type="button" onClick={()=>setNotice("")} aria-label="Dispensar aviso"><X className="size-4"/></button></div>}
  <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5"><form onSubmit={submitSearch} className="flex w-full max-w-md gap-2"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 size-4 text-slate-400"/><input aria-label="Buscar simulados" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome ou identificação do simulado" className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-600/15"/></div><button type="submit" className={secondary}>Buscar</button></form><p className="text-xs font-medium text-slate-500">{catalog.total} no total{!loading&&catalog.items.length>0&&" · "+stats.published+" publicados nesta página · "+stats.drafts+" rascunhos"}</p></div>
   {listError?<div role="alert" className="p-8 text-center"><CircleAlert className="mx-auto size-6 text-rose-600"/><p className="mt-3 text-sm text-slate-600">{listError}</p><button type="button" className={secondary+" mt-3"} onClick={retryList}>Tentar novamente</button></div>:loading?<div aria-busy="true" className="space-y-3 p-5 motion-safe:animate-pulse">{[1,2,3,4].map(i=><div key={i} className="h-14 rounded-lg bg-slate-100"/>)}</div>:catalog.items.length===0?<div className="p-10 text-center"><BookOpen className="mx-auto size-8 text-slate-400"/><p className="mt-3 font-semibold text-slate-800">Nenhum simulado encontrado</p><p className="mt-1 text-sm text-slate-500">Experimente outra busca ou cadastre um novo simulado.</p><button type="button" onClick={startNew} className={primary+" mt-4"}><Plus className="size-4"/> Criar simulado</button></div>:<div className="divide-y divide-slate-100">
    <div className="hidden grid-cols-[minmax(0,2fr)_1fr_.7fr_.9fr_auto] gap-4 bg-slate-50 px-5 py-3 text-xs font-bold text-slate-500 lg:grid"><span>Simulado</span><span>Matéria</span><span>Plano</span><span>Situação</span><span>Ações</span></div>
    {catalog.items.map(item=><article key={item.id} className="grid min-w-0 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center lg:grid-cols-[minmax(0,2fr)_1fr_.7fr_.9fr_auto] lg:gap-4 lg:px-5"><div className="min-w-0"><p className="break-words text-sm font-bold text-slate-900">{item.title}</p><div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500"><span>{item._count?.questions??0} questões</span><span>{item._count?.attempts??0} tentativas</span><span className="inline-flex gap-1"><Clock3 className="size-3.5"/>{Math.round((item.timePerQuestionsSecond??0)*(item._count?.questions??0)/60)} min</span></div></div><p className="text-sm text-slate-600">{subjects[item.subject]??item.subject}</p><span className={"w-fit rounded-full border px-2.5 py-1 text-xs font-semibold "+(planColor[item.requiredPlan]??"border-slate-200 bg-slate-50")}>{plans[item.requiredPlan]??item.requiredPlan}</span><Status published={item.published}/><button type="button" onClick={()=>open(item)} className={secondary+" justify-self-start sm:justify-self-end"}><Pencil className="size-3.5"/> Editar</button></article>)}
   </div>}
   <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4 sm:p-5"><p className="text-xs text-slate-500">Página {page} de {pages}</p><div className="flex gap-2"><button type="button" disabled={page<=1||loading} onClick={()=>goPage(page-1)} className={secondary}><ChevronLeft className="size-4"/> Anterior</button><button type="button" disabled={page>=pages||loading} onClick={()=>goPage(page+1)} className={secondary}>Próxima <ChevronRight className="size-4"/></button></div></footer>
  </section>
 </section>;
}
