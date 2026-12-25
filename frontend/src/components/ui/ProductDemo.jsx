import { createElement, useEffect, useRef, useState } from "react";
import { Monitor, Tablet, Smartphone, MousePointer2, Pause, Play } from "lucide-react";
import manifest from "../../assets/product-demo/manifest.json";
import "./ProductDemo.css";

const assets=import.meta.glob("../../assets/product-demo/*.webp",{eager:true,query:"?url",import:"default"});
const devices=[
  { key:"desktop",label:"Computador",Icon:Monitor,width:960,height:540,sourceWidth:3200,sourceHeight:1800 },
  { key:"tablet",label:"Tablet",Icon:Tablet,width:420,height:560,sourceWidth:1536,sourceHeight:2048 },
  { key:"mobile",label:"Celular",Icon:Smartphone,width:288,height:640,sourceWidth:864,sourceHeight:1920 },
];
const captions={
  dashboard:"Painel Premium do Vestibule com o progresso de Lucas.",
  insights:"Desempenho por matéria, Matemática com 94% de aproveitamento e Geografia para revisar.",
  priority:"Recomendações personalizadas de Lucas: revisar Geografia.",
  catalog:"Catálogo de simulados do Vestibule.",
  instructions:"Orientações para iniciar o simulado de Geografia.",
  exam:"Questão de cartografia, com alternativas.",
  selected:"Resposta selecionada, pronta para finalizar.",
  result:"Resultado demonstrativo do simulado com a correção."
};
// Each cursor target comes from the real button bounds at capture time.
const stages=[
  {frame:"dashboard",ms:2300,zoom:1.035,focus:[55,40]},
  {frame:"dashboard",ms:1450,pointer:true,zoom:1.09},
  {frame:"dashboard",ms:520,pointer:true,click:true,zoom:1.09},
  {frame:"insights",ms:2900,zoom:1.075,focus:[56,48]},
  {frame:"priority",ms:1800,zoom:1.055,focus:[57,45]},
  {frame:"priority",ms:1450,pointer:true,zoom:1.09},
  {frame:"priority",ms:520,pointer:true,click:true,zoom:1.09},
  {frame:"catalog",ms:1600},{frame:"catalog",ms:1450,pointer:true,zoom:1.11},{frame:"catalog",ms:520,pointer:true,click:true,zoom:1.11},
  {frame:"instructions",ms:1500},{frame:"instructions",ms:1450,pointer:true,zoom:1.1},{frame:"instructions",ms:520,pointer:true,click:true,zoom:1.1},
  {frame:"exam",ms:1800},{frame:"exam",ms:1450,pointer:true,zoom:1.12},{frame:"exam",ms:520,pointer:true,click:true,zoom:1.12},
  {frame:"selected",ms:1300},{frame:"selected",ms:1450,pointer:true,zoom:1.1},{frame:"selected",ms:520,pointer:true,click:true,zoom:1.1},
  {frame:"result",ms:3400,zoom:1.055,focus:[55,30]},
];
const detectDevice=()=>typeof window==="undefined"||window.innerWidth>=1024?"desktop":window.innerWidth>=640?"tablet":"mobile";
const reducedMotion=()=>typeof window!=="undefined"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const urlFor=(mode,frame)=>assets["../../assets/product-demo/"+manifest[mode]?.[frame]?.file];

export default function ProductDemo(){
  const [automatic,setAutomatic]=useState(detectDevice),[selection,setSelection]=useState(null);
  const [step,setStep]=useState(0),[paused,setPaused]=useState(reducedMotion),[visible,setVisible]=useState(false);
  const [tabVisible,setTabVisible]=useState(()=>typeof document==="undefined"||!document.hidden);
  const frameRef=useRef(null);
  const mode=selection||automatic,device=devices.find(item=>item.key===mode),stage=stages[step];
  const picture=manifest[mode]?.[stage.frame]?stage.frame:"dashboard";
  const coords=manifest[mode]?.[picture]?.coordinate;
  useEffect(()=>{const resize=()=>setAutomatic(detectDevice());window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize);},[]);
  useEffect(()=>{const query=window.matchMedia("(prefers-reduced-motion: reduce)");const change=()=>{if(query.matches)setPaused(true);};query.addEventListener("change",change);return()=>query.removeEventListener("change",change);},[]);
  useEffect(()=>{const listener=()=>setTabVisible(!document.hidden);document.addEventListener("visibilitychange",listener);return()=>document.removeEventListener("visibilitychange",listener);},[]);
  useEffect(()=>{const el=frameRef.current;if(!el)return;if(!("IntersectionObserver" in window)){const id=requestAnimationFrame(()=>setVisible(true));return()=>cancelAnimationFrame(id);}const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.12});observer.observe(el);return()=>observer.disconnect();},[]);
  useEffect(()=>{if(paused||!visible||!tabVisible)return;const timer=setTimeout(()=>setStep(old=>(old+1)%stages.length),stage.ms);return()=>clearTimeout(timer);},[step,paused,visible,tabVisible,stage.ms]);
  useEffect(()=>{
    if(!visible)return;
    // Preload only the selected device's images when the preview becomes visible.
    for(const file of Object.values(manifest[mode]||{})){const img=new Image();img.src=assets["../../assets/product-demo/"+file.file];}
  },[visible,mode]);
  function selectMode(key){setSelection(key);setStep(0);}
  const group=picture==="dashboard"||picture==="insights"||picture==="priority"?"dashboard":picture==="catalog"?"catalog":picture==="result"?"result":"exam";
  const showPointer=Boolean(stage.pointer&&coords);
  // Retain the last pointer position while it is hidden, so the next arrival
  // travels from the previous position instead of appearing at its destination.
  const lastTarget=stages.slice(0,step+1).reverse().find(item=>item.pointer&&manifest[mode]?.[item.frame]?.coordinate);
  const pointerCoords=lastTarget?manifest[mode][lastTarget.frame].coordinate:[48,42];
  const previousPicture=stages.slice(0,step).reverse().find(item=>item.frame!==picture)?.frame ?? (step===0?"result":picture);
  const zoomMotion=mode==="mobile"?.7:mode==="tablet"?.85:1;
  const zoom=1+((stage.zoom??1)-1)*zoomMotion;
  const focus=stage.focus??coords??[50,50];
  const motionStyle={transform:`translate3d(${-(zoom-1)*focus[0]}%, ${-(zoom-1)*focus[1]}%, 0) scale(${zoom})`};

  return <figure className="product-demo">
    <div className="pd-controls"><div className="pd-device-controls" role="group" aria-label="Dispositivo da demonstração">{devices.map(({key,label,Icon})=><button type="button" key={key} aria-pressed={mode===key} onClick={()=>selectMode(key)}>{createElement(Icon,{size:16})}{label}</button>)}</div><button type="button" className="pd-play-control" onClick={()=>setPaused(old=>!old)} aria-label={paused?"Reproduzir demonstração":"Pausar demonstração"} title={paused?"Reproduzir":"Pausar"}>{paused?<Play size={17}/>:<Pause size={17}/>}</button></div>
    <div ref={frameRef} className={"pd-frame pd-mode-"+mode} data-demo-frame={picture} style={{maxWidth:device.width,aspectRatio:`${device.width}/${device.height}`}}>
      <div className="pd-camera" key={mode} style={motionStyle}>
        {Object.keys(captions).filter(frame=>visible||frame===picture||frame===previousPicture).map(frame=><img
          key={frame} className={"pd-real-screen"+(frame===picture?" pd-screen-active":frame===previousPicture?" pd-screen-previous":"")}
          src={urlFor(mode,frame)} alt={frame===picture?captions[frame]:""} aria-hidden={frame!==picture}
          width={device.sourceWidth} height={device.sourceHeight} decoding="async" draggable="false"/>)}
        <div aria-hidden="true" className={"pd-pointer"+(showPointer?" pd-pointer-show":"")+(stage.click?" pd-pointer-click":"")+(mode==="mobile"?" pd-touch":"")} style={{left:pointerCoords[0]+"%",top:pointerCoords[1]+"%"}}>{mode==="mobile"?<i/>:<MousePointer2 size={23} fill="#073d3b" stroke="#fff" strokeWidth={1.6}/>}<b key={step}/></div>
      </div>
    </div>
    <div className="pd-progress" aria-hidden="true">{["dashboard","catalog","exam","result"].map(item=><span key={item} className={group===item?"pd-progress-active":""}/>)}</div>
    <figcaption className="sr-only">Capturas da interface real com dados fictícios de Lucas, em uma demonstração em loop. Não cria tentativas nem envia dados à plataforma.</figcaption>
  </figure>;
}
