import {useEffect,useId,useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Maximize2,Minus,Plus,X} from "lucide-react";
import {fitImageScale,nextImageScale} from "../../services/examImageZoom";
import "./ExamImageViewer.css";

function ImageViewer({src,alt,caption,dimensions,onClose,trigger}){
 const dialog=useRef(null),viewport=useRef(null),close=useRef(null),title=useId(),detail=useId();
 const [fit,setFit]=useState(1),[manual,setManual]=useState(null);
 const scale=manual??fit;
 useLayoutEffect(()=>{
  const element=dialog.current;if(!element)return;
  if(!element.open)element.showModal();
  close.current?.focus({preventScroll:true});
  return ()=>{if(element.open)element.close();};
 },[]);
 useLayoutEffect(()=>{
  const box=viewport.current;if(!box)return;
  const measure=()=>setFit(fitImageScale(dimensions.width,dimensions.height,box.clientWidth-24,box.clientHeight-24));
  measure();const observer=typeof ResizeObserver==="function"?new ResizeObserver(measure):null;observer?.observe(box);
  return ()=>observer?.disconnect();
 },[dimensions]);
 useEffect(()=>{
  const el=dialog.current;if(!el)return;
  const original=document.body.style.overflow,returnFocus=trigger.current;document.body.style.overflow="hidden";
  return ()=>{document.body.style.overflow=original;returnFocus?.focus({preventScroll:true});};
 },[trigger]);
 const change=(direction)=>setManual(value=>nextImageScale(value??fit,direction,fit));
 const width=Math.max(1,Math.round(dimensions.width*scale)),height=Math.max(1,Math.round(dimensions.height*scale));
 return <dialog ref={dialog} aria-labelledby={title} aria-describedby={detail} className="exam-image-dialog" onClose={event=>{if(!event.currentTarget.open)onClose();}}
   onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
  <section className="exam-image-panel">
   <header className="exam-image-header">
    <div className="min-w-0 flex-1"><h2 id={title} className="font-bold text-slate-900">Imagem ampliada</h2><p id={detail} className="text-xs text-slate-600 [overflow-wrap:anywhere]">{alt||"Imagem da questão"} · {dimensions.width} × {dimensions.height} px</p></div>
    <button ref={close} type="button" className="exam-image-tool" aria-label="Fechar imagem ampliada" onClick={()=>dialog.current?.close()}><X size={20}/></button>
   </header>
   <div className="exam-image-toolbar" role="group" aria-label="Controles de ampliação">
    <button type="button" className="exam-image-tool" aria-label="Diminuir ampliação" disabled={scale<=fit+0.001} onClick={()=>change(-1)}><Minus size={18}/></button>
    <output className="exam-image-percent" aria-live="polite">{Math.round(scale*100)}%</output>
    <button type="button" className="exam-image-tool" aria-label="Aumentar ampliação" disabled={scale>=4} onClick={()=>change(1)}><Plus size={18}/></button>
    <button type="button" className="exam-image-tool exam-image-text-tool" onClick={()=>setManual(null)} aria-pressed={manual===null}>Ajustar</button>
    <button type="button" className="exam-image-tool exam-image-text-tool" onClick={()=>setManual(1)} aria-pressed={manual===1}>Original 100%</button>
   </div>
   <div ref={viewport} className="exam-image-viewport" tabIndex={0} aria-label="Área da imagem; role para ver todos os detalhes">
    <div className="exam-image-stage" style={{minWidth:width+24,minHeight:height+24}}>
     <img src={src} alt={alt} width={width} height={height} style={{width,height}} className="exam-image-full" draggable={false}/>
    </div>
   </div>
   {caption&&<p className="exam-image-caption">{caption}</p>}
  </section>
 </dialog>;
}

/** Opt-in only for figures in student questions. Reuses the same authorized image URL.
 * An answer image stays inside the answer button, while its independent zoom
 * control is rendered into a sibling DOM target. No nested interactive controls. */
export default function ExpandableMediaImage({src,alt,caption,className="",loading="lazy",onError,onLoad,externalTrigger=false,triggerTarget,zoomLabel,...props}){
 const trigger=useRef(null);
 const [dimensions,setDimensions]=useState(null),[expanded,setExpanded]=useState(false);
 const image=<img {...props} src={src} alt={alt} className={className} loading={loading} referrerPolicy="no-referrer" draggable={false}
    onLoad={e=>{setDimensions({width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight});onLoad?.(e);}} onError={onError}/>;
 const viewer=expanded&&dimensions&&<ImageViewer src={src} alt={alt} caption={caption} dimensions={dimensions} trigger={trigger} onClose={()=>setExpanded(false)}/>;
 if(externalTrigger){
  return <>{image}{triggerTarget&&createPortal(
   <div className="exam-image-external-control" onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
    <button ref={trigger} type="button" className="exam-image-action exam-image-external-trigger"
     aria-label={zoomLabel||"Ampliar imagem"} disabled={!dimensions} onClick={()=>setExpanded(true)}>
     <Maximize2 size={14} aria-hidden="true"/> Ampliar
    </button>{viewer}
   </div>,triggerTarget)}</>;
 }
 return <div className="exam-image-preview">
  <button ref={trigger} type="button" className="exam-image-trigger" aria-label={"Ampliar imagem"+(alt?": "+alt:"")} disabled={!dimensions}
   onClick={()=>setExpanded(true)}>
   {image}
   <span className="exam-image-action"><Maximize2 size={14} aria-hidden="true"/> Ampliar imagem</span>
  </button>
  {viewer}
 </div>;
}