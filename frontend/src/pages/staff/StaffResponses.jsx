import {useState} from "react";
import {Check,Clipboard,Copy,FileText,Info,MessageSquareText,PenLine,Plus,Search,Trash2,X} from "lucide-react";
import {responseCategories,responseTemplates,searchResponses,validateCustomResponse,loadCustomResponses} from "../../services/staffResponses";

const panel="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";
const primary="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800";
const categoryColors=["bg-indigo-50 text-indigo-700","bg-blue-50 text-blue-700","bg-cyan-50 text-cyan-800","bg-violet-50 text-violet-700","bg-teal-50 text-teal-800","bg-amber-50 text-amber-800","bg-slate-100 text-slate-700"];
const badge=category=>categoryColors[responseCategories.indexOf(category)]||categoryColors[6];
const blank=()=>({id:null,title:"",text:"",category:responseCategories[0]});
const storageKey=id=>id?"vestibule.staff-responses."+id:null;
const readLocal=key=>{try{return key?loadCustomResponses(window.localStorage.getItem(key)):[];}catch{return [];}};

export default function StaffResponses({staffId}){
 const key=storageKey(staffId),[custom,setCustom]=useState(()=>readLocal(key)),[query,setQuery]=useState(""),[category,setCategory]=useState(""),[selectedId,setSelectedId]=useState(responseTemplates[0].id),[draft,setDraft]=useState(null),[notice,setNotice]=useState(""),[failure,setFailure]=useState(""),[confirmDelete,setConfirmDelete]=useState(false);
 const all=[...responseTemplates,...custom],matches=searchResponses(all,category,query),selected=matches.find(item=>item.id===selectedId)||matches[0]||null;
 const choose=item=>{setSelectedId(item.id);setDraft(null);setConfirmDelete(false);setNotice("");setFailure("");};
 const reset=()=>{setQuery("");setCategory("");setNotice("");setFailure("");setConfirmDelete(false);};
 const edit=item=>{setDraft(item?{id:item.custom?item.id:null,title:item.title+(item.custom?"":" (meu modelo)"),category:item.category,text:item.text}:blank());setNotice("");setFailure("");setConfirmDelete(false);};
 function persist(next){
   if(!key){setFailure("Não foi possível identificar a conta para guardar modelos neste navegador.");return false;}
   try{window.localStorage.setItem(key,JSON.stringify(next));setCustom(next);return true;}
   catch{setFailure("O navegador não conseguiu salvar. Verifique o armazenamento local.");return false;}
 }
 function save(e){
   e.preventDefault();setFailure("");
   const value=validateCustomResponse(draft);if(!value){setFailure("Informe título, categoria e texto.");return;}
   if(!draft.id&&custom.length>=100){setFailure("Limite de 100 modelos próprios neste navegador.");return;}
   const item={...value,id:draft.id||"custom-"+crypto.randomUUID(),custom:true};
   const next=draft.id?custom.map(row=>row.id===draft.id?item:row):[...custom,item];
   if(persist(next)){setDraft(null);reset();setSelectedId(item.id);setNotice("Modelo salvo neste navegador.");}
 }
 async function copy(item){
   setFailure("");setNotice("");
   try{await navigator.clipboard.writeText(item.text);setNotice("Texto copiado. Confira o caso e personalize antes de enviar.");}
   catch{setFailure("Não foi possível copiar automaticamente. Selecione o texto na prévia e copie manualmente.");}
 }
 function remove(){
   if(selected?.custom&&persist(custom.filter(row=>row.id!==selected.id))){reset();setDraft(null);setSelectedId(responseTemplates[0].id);setNotice("Modelo próprio removido.");}
 }
 return <div className="space-y-5">
   <header className="flex flex-wrap items-end justify-between gap-4">
     <div><h1 className="text-[clamp(1.65rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-.04em] text-[#17332f]">Respostas prontas</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Mensagens revisáveis para responder dúvidas sem começar do zero. Copie, personalize e confira o caso antes de enviar.</p></div>
     <button type="button" className={primary} onClick={()=>edit(null)}><Plus className="size-4"/>Novo modelo</button>
   </header>
   <div className="flex items-start gap-3 rounded-2xl border border-teal-100 bg-teal-50/70 p-4 text-sm text-teal-900"><Info className="mt-0.5 size-5 shrink-0 text-teal-700"/><p><strong>Conteúdo de apoio.</strong> Nenhuma mensagem é enviada automaticamente. Modelos próprios ficam apenas neste navegador, vinculados à sua conta; não inclua senhas, dados pessoais ou informações de pagamento nos modelos.</p></div>
   <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
     <section className={panel}>
       <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-[#17332f]">Biblioteca</h2><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{matches.length} modelos</span></div>
       <label className="relative mt-4 block"><span className="sr-only">Pesquisar modelos</span><Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400"/><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setNotice("");}} className={field+" pl-10"} placeholder="Ex.: senha, pagamento, TRI"/></label>
       <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Categorias de respostas">
         {["",...responseCategories].map(name=><button key={name||"all"} type="button" aria-pressed={name===category} onClick={()=>{setCategory(name);setDraft(null);setNotice("");}} className={"rounded-full border px-3 py-1.5 text-xs font-semibold "+(name===category?"border-teal-600 bg-teal-700 text-white":"border-slate-200 bg-slate-50 text-slate-600 hover:bg-teal-50 hover:text-teal-800")}>{name||"Todas"}</button>)}
       </div>
       <div className="mt-4 max-h-[32rem] space-y-1.5 overflow-y-auto overscroll-contain pr-1">
         {matches.map(item=><button type="button" key={item.id} aria-pressed={!draft&&selected?.id===item.id} onClick={()=>choose(item)} className={"block w-full min-w-0 rounded-xl border p-3 text-left transition "+(!draft&&selected?.id===item.id?"border-teal-200 bg-teal-50/60":"border-slate-100 hover:border-teal-200 hover:bg-slate-50")}><span className="flex flex-wrap items-center gap-1.5"><span className={"rounded-full px-2 py-0.5 text-[10px] font-semibold "+badge(item.category)}>{item.category}</span>{item.custom&&<span className="text-[10px] font-semibold text-slate-500">Próprio</span>}</span><strong className="mt-1.5 block break-words text-sm text-slate-800">{item.title}</strong></button>)}
         {!matches.length&&<p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">Nenhum modelo encontrado. Tente outra palavra ou categoria.</p>}
       </div>
     </section>
     <section className={panel} aria-label={draft?"Editor de modelo":"Prévia da resposta"}>
       {notice&&<p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-teal-50 p-3 text-sm font-medium text-teal-900"><Check className="size-4 shrink-0"/>{notice}</p>}
       {failure&&<p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{failure}</p>}
       {draft?<form onSubmit={save} className="space-y-4">
         <div className="flex items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold text-[#17332f]"><PenLine className="size-5 text-teal-700"/>{draft.id?"Editar modelo próprio":"Criar modelo próprio"}</h2><p className="mt-1 text-xs text-slate-500">Somente texto simples. Use marcadores como [nome] e [protocolo].</p></div><button type="button" onClick={()=>setDraft(null)} className={secondary} aria-label="Cancelar edição"><X className="size-4"/></button></div>
         <label className="block text-sm font-semibold">Título<input required maxLength={100} className={field+" mt-1.5"} value={draft.title} onChange={e=>setDraft(v=>({...v,title:e.target.value}))}/></label>
         <label className="block text-sm font-semibold">Categoria<select className={field+" mt-1.5"} value={draft.category} onChange={e=>setDraft(v=>({...v,category:e.target.value}))}>{responseCategories.map(name=><option key={name}>{name}</option>)}</select></label>
         <label className="block text-sm font-semibold">Mensagem<textarea required rows={7} maxLength={2000} className={field+" mt-1.5 resize-y"} value={draft.text} onChange={e=>setDraft(v=>({...v,text:e.target.value}))}/><span className="mt-1 block text-right text-xs font-normal text-slate-400">{draft.text.length}/2000</span></label>
         <div className="flex flex-wrap justify-end gap-2"><button type="button" className={secondary} onClick={()=>setDraft(null)}>Cancelar</button><button className={primary}>Salvar neste navegador</button></div>
       </form>:selected?<>
         <div className="flex flex-wrap items-start justify-between gap-3"><div><span className={"rounded-full px-2.5 py-1 text-xs font-semibold "+badge(selected.category)}>{selected.category}</span><h2 className="mt-3 break-words text-xl font-semibold text-[#17332f]">{selected.title}</h2></div><MessageSquareText className="size-6 shrink-0 text-teal-700" aria-hidden="true"/></div>
         <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-500"><FileText className="size-4"/>Mensagem para copiar</div><p className="select-text whitespace-pre-wrap break-words text-sm leading-7 text-slate-800">{selected.text}</p></div>
         {selected.check&&<div className="mt-4 rounded-xl border border-amber-100 bg-amber-50/80 p-3 text-xs leading-5 text-amber-950"><strong className="block">Antes de enviar</strong>{selected.check}</div>}
         <div className="mt-5 flex flex-wrap justify-end gap-2">
           {selected.custom&&<button type="button" className={secondary+" text-rose-700"} onClick={()=>setConfirmDelete(true)}><Trash2 className="size-4"/>Remover</button>}
           <button type="button" className={secondary} onClick={()=>edit(selected)}>{selected.custom?<PenLine className="size-4"/>:<Copy className="size-4"/>}{selected.custom?"Editar":"Criar cópia própria"}</button>
           <button type="button" className={primary} onClick={()=>void copy(selected)}><Clipboard className="size-4"/>Copiar resposta</button>
         </div>
         {confirmDelete&&selected.custom&&<div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3"><p className="text-sm text-rose-900">Remover este modelo próprio deste navegador?</p><div className="mt-2 flex justify-end gap-2"><button className={secondary} type="button" onClick={()=>setConfirmDelete(false)}>Cancelar</button><button className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white" type="button" onClick={remove}>Remover modelo</button></div></div>}
       </>:<p className="py-8 text-center text-sm text-slate-500">Selecione ou crie um modelo para visualizar.</p>}
     </section>
   </div>
 </div>;
}
