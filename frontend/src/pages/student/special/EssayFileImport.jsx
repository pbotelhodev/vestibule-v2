import {useEffect,useRef,useState} from "react";
import {Camera,FileUp,Image as ImageIcon,X,Check,LoaderCircle} from "lucide-react";
import {ESSAY_MAX_CHARS,fileKind,decodeText,composeImportedText,recognizeImage,verifyImageSignature} from "./essayImport";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--inst-primary,#0d9488)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";

export default function EssayFileImport({body,onApply,disabled=false}){
 const [open,setOpen]=useState(false),[file,setFile]=useState(null),[photo,setPhoto]=useState(""),[text,setText]=useState(""),[confidence,setConfidence]=useState(null),[marginRemoved,setMarginRemoved]=useState(false),[inkEnhanced,setInkEnhanced]=useState(false),[progress,setProgress]=useState(null),[error,setError]=useState(""),[reviewed,setReviewed]=useState(false),[mode,setMode]=useState("replace"),[ready,setReady]=useState(false);
 const dialog=useRef(null),worker=useRef(null),operation=useRef(0),previewUrl=useRef("");
 function revokePhoto(){if(previewUrl.current){URL.revokeObjectURL(previewUrl.current);previewUrl.current="";}}
 function reset(){operation.current++;worker.current?.terminate().catch(()=>{});worker.current=null;revokePhoto();setFile(null);setPhoto("");setText("");setConfidence(null);setMarginRemoved(false);setInkEnhanced(false);setProgress(null);setError("");setReviewed(false);setReady(false);setMode("replace");}
 useEffect(()=>()=>{operation.current++;worker.current?.terminate().catch(()=>{});if(previewUrl.current)URL.revokeObjectURL(previewUrl.current);},[]);
 useEffect(()=>{const el=dialog.current;if(open&&el&&!el.open)el.showModal();if(!open&&el?.open)el.close();},[open]);
 function close(){reset();setOpen(false);}
 async function select(e){
  const chosen=e.target.files?.[0];e.target.value="";if(!chosen)return;await processFile(chosen);
 }
 async function processFile(chosen,enhanceInk=true){
  reset();const id=operation.current;setFile(chosen);setProgress(0);
  try{
   const kind=fileKind(chosen);
   if(kind==="text"){
    const value=decodeText(await chosen.arrayBuffer());if(operation.current!==id)return;
    setText(value);setReady(true);
   }else{
    await verifyImageSignature(chosen);if(operation.current!==id)return;
    const url=URL.createObjectURL(chosen);previewUrl.current=url;setPhoto(url);
    const result=await recognizeImage(chosen,{enhanceInk,onProgress:p=>{if(operation.current===id)setProgress(p);},onWorker:w=>{if(operation.current===id)worker.current=w;else w?.terminate().catch(()=>{});},isCancelled:()=>operation.current!==id});
    if(operation.current!==id)return;
    setText(result.text);setConfidence(result.confidence);setMarginRemoved(result.marginRemoved===true);setInkEnhanced(result.inkEnhanced===true);setReady(true);
    if(!result.text.trim())setError("Não foi possível ler o texto. Você pode transcrevê-lo manualmente ou tentar outra foto.");
   }
  }catch(err){if(operation.current===id){setError(err instanceof Error?err.message:"Não foi possível ler o arquivo. Tente outra imagem ou digite o texto.");setReady(true);}}
  finally{if(operation.current===id)setProgress(null);}
 }
 function apply(){
  if(!reviewed||disabled||progress!=null||!ready)return;
  try{onApply(composeImportedText(body,text,mode));close();}catch(err){setError(err.message);}
 }
 const finalLength=(mode==="append"&&body?body.length+2:0)+text.length;
 return <><section aria-label="Importar redação escrita no papel" className="w-full rounded-2xl border border-teal-200 bg-teal-50/70 p-4 sm:p-5">
  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
   <div className="flex min-w-0 items-start gap-3 sm:items-center">
    <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-white text-teal-700 ring-1 ring-teal-100"><Camera size={24} aria-hidden="true"/></div>
    <div className="min-w-0"><h3 className="font-bold text-slate-900 sm:text-lg">Já escreveu no papel?</h3><p className="mt-1 text-sm leading-6 text-slate-600">Escolha uma foto, confira o texto e continue no editor.</p></div>
   </div>
   <button type="button" disabled={disabled} className={primary+" w-full shrink-0 sm:w-auto"} onClick={()=>{reset();setOpen(true);}}><FileUp size={18} aria-hidden="true"/> Importar texto de arquivo</button>
  </div>
 </section>
 <dialog ref={dialog} aria-labelledby="essay-import-title" onCancel={e=>{e.preventDefault();close();}} className="m-auto w-[calc(100%-1.5rem)] max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/45">
  <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white p-4 sm:p-6"><div><h2 id="essay-import-title" className="text-lg font-bold text-slate-900 sm:text-xl">Importar texto de arquivo</h2><p className="mt-1 text-sm text-slate-500">Leia uma foto ou carregue um TXT e revise antes de usar no editor.</p></div><button className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-600 hover:bg-slate-100" type="button" aria-label="Fechar importação" onClick={close}><X size={19}/></button></div>
  <div className="space-y-4 p-4 sm:p-6"><div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-sm leading-6 text-slate-700"><p>O processamento acontece neste dispositivo. A foto ou arquivo não é enviado ao Vestibule nem a outros serviços.</p><p className="mt-1 font-semibold">Compare com o original e revise a leitura, principalmente em letra cursiva. A transcrição pode errar ou omitir palavras; preserve a escrita original, inclusive eventuais erros de ortografia.</p></div>
   <div className="flex flex-wrap gap-2"><label className={secondary+" cursor-pointer"}><FileUp size={16}/> Escolher arquivo<input className="sr-only" type="file" aria-label="Escolher arquivo de redação" accept="image/jpeg,image/png,image/webp,.txt,text/plain" onChange={select}/></label><label className={secondary+" cursor-pointer sm:hidden"}><Camera size={16}/> Tirar foto<input className="sr-only" type="file" aria-label="Tirar foto da redação" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={select}/></label></div>
   <p className="text-xs text-slate-500">JPG, PNG, WEBP ou TXT, até 10 MB. Para melhor leitura, enquadre a folha inteira, com boa luz, sem sombras e em posição vertical.</p>
   {file&&<p className="flex items-center gap-2 break-all text-sm font-medium text-slate-700"><ImageIcon size={16}/>{file.name}</p>}
   {progress!=null&&<div role="status" className="rounded-xl border border-slate-200 p-4"><p className="flex items-center gap-2 text-sm font-semibold"><LoaderCircle size={17} className="animate-spin"/> Lendo arquivo no dispositivo… {progress}%</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-600 transition-all" style={{width:progress+"%"}}/></div><button type="button" className="mt-3 text-sm font-semibold text-slate-600 underline" onClick={reset}>Cancelar leitura</button></div>}
   {error&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
   {marginRemoved&&<p role="status" className="rounded-xl bg-teal-50 p-3 text-sm text-teal-800">Numeração de linhas detectada na margem e ignorada. Confira se o texto está completo.</p>}
   {inkEnhanced&&<div className="space-y-2 rounded-xl bg-teal-50 p-3 text-sm text-teal-800"><p role="status">A escrita azul foi realçada para reduzir a interferência das pautas. Confira o texto com a foto original.</p><button type="button" className="font-semibold underline" onClick={()=>{if(window.confirm("Reler a foto sem realçar a tinta? O texto desta prévia será substituído."))void processFile(file,false);}}>Reler sem realçar a tinta</button></div>}
   {(photo||ready)&&<div className="grid min-w-0 gap-4 md:grid-cols-2">{photo&&<div className="min-w-0"><p className="mb-2 text-sm font-semibold text-slate-700">Arquivo original</p><img src={photo} alt="Foto original da redação" className="max-h-[420px] w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"/></div>}{ready&&<label className={"block min-w-0 text-sm font-semibold text-slate-700 "+(!photo?"md:col-span-2":"")}>Texto para revisar{confidence!=null&&confidence<70&&<span className="mt-1 block text-xs font-normal text-amber-800">Leitura com baixa confiança. Compare cuidadosamente com a foto.</span>}<textarea className="mt-2 min-h-64 w-full resize-y rounded-xl border border-slate-200 p-3 text-base leading-6 outline-none focus:border-teal-600" value={text} spellCheck={false} autoCorrect="off" autoCapitalize="off" onChange={e=>{setText(e.target.value);setReviewed(false);}} placeholder="Digite ou corrija apenas falhas da transcrição."/><span className="mt-1 block text-xs font-normal text-slate-500">{text.length.toLocaleString("pt-BR")} caracteres</span></label>}</div>}
   {ready&&<div className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4">{body.trim()&&<fieldset className="flex flex-wrap gap-3 text-sm text-slate-700"><legend className="mb-2 font-semibold">Você já tem texto no editor</legend><label className="flex items-center gap-2"><input type="radio" checked={mode==="replace"} onChange={()=>{setMode("replace");setReviewed(false);}} name="essay-import-mode"/> Substituir texto atual</label><label className="flex items-center gap-2"><input type="radio" checked={mode==="append"} onChange={()=>{setMode("append");setReviewed(false);}} name="essay-import-mode"/> Acrescentar ao final</label></fieldset>}<label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)} className="mt-1 size-4 accent-teal-700"/> Conferi a transcrição e quero usar este texto no editor{mode==="replace"&&body.trim()?", substituindo o texto atual.":"."}</label><p className="text-xs text-slate-500">O texto seguirá editável. Nenhuma redação será enviada automaticamente para correção.</p>{finalLength>ESSAY_MAX_CHARS&&<p className="text-sm text-rose-700">O limite do editor é 18.000 caracteres. Reduza o texto ou escolha substituir.</p>}</div>}
  </div><div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-white p-4 sm:px-6"><button type="button" className={secondary} onClick={close}>Cancelar</button><button type="button" className={primary} disabled={!ready||!reviewed||!text.trim()||progress!=null||finalLength>ESSAY_MAX_CHARS||disabled} onClick={apply}><Check size={16}/> Usar texto no editor</button></div>
 </dialog></>;
}
