import { createElement, useEffect, useRef, useState } from "react";
import { Monitor, Tablet, Smartphone, MousePointer2, Pause, Play } from "lucide-react";
import manifest from "../../assets/institution-demo/manifest.json";
import "./InstitutionProductDemo.css";

const assets=import.meta.glob("../../assets/institution-demo/*.webp",{eager:true,query:"?url",import:"default"});
const devices=[
 {key:"desktop",label:"Computador",Icon:Monitor,width:960,height:540,sourceWidth:3200,sourceHeight:1800},
 {key:"tablet",label:"Tablet",Icon:Tablet,width:420,height:560,sourceWidth:1536,sourceHeight:2048},
 {key:"mobile",label:"Celular",Icon:Smartphone,width:288,height:640,sourceWidth:864,sourceHeight:1920},
];
const captions={
 gestao:"Painel real de gestão escolar, com dados fictícios de matrículas, professores, avaliações e solicitações.",
 "gestao-desempenho":"Acompanhamento pedagógico da escola: entregas, aproveitamento e desempenho por matéria.",
 docencia:"Painel real do professor, com indicadores fictícios de participação e resultados.",
 "docencia-mapa":"Mapa de aprendizagem por assunto e pontos que precisam de reforço.",
 estudo:"Painel real do estudante Lucas no ambiente escolar de demonstração.",
 "estudo-catalogo":"Catálogo de avaliações disponíveis na escola de demonstração."
};
const stages=[
 {frame:"gestao",ms:2800},{frame:"gestao",ms:1300,pointer:true,zoom:1.06},{frame:"gestao",ms:450,pointer:true,click:true,zoom:1.06},{frame:"gestao-desempenho",ms:3600,zoom:1.025,focus:[55,40]},
 {frame:"docencia",ms:2800},{frame:"docencia",ms:1300,pointer:true,zoom:1.06},{frame:"docencia",ms:450,pointer:true,click:true,zoom:1.06},{frame:"docencia-mapa",ms:3600,zoom:1.025,focus:[55,44]},
 {frame:"estudo",ms:2800},{frame:"estudo",ms:1300,pointer:true,zoom:1.08},{frame:"estudo",ms:450,pointer:true,click:true,zoom:1.08},{frame:"estudo-catalogo",ms:3600,zoom:1.025,focus:[54,44]},
];
const profiles=[{key:"gestao",label:"Gestão",start:0},{key:"docencia",label:"Professores",start:4},{key:"estudo",label:"Estudantes",start:8}];
const detectDevice=()=>typeof window==="undefined"||window.innerWidth>=1024?"desktop":window.innerWidth>=640?"tablet":"mobile";
const reducedMotion=()=>typeof window!=="undefined"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const urlFor=(mode,frame)=>assets["../../assets/institution-demo/"+manifest[mode]?.[frame]?.file];

export default function InstitutionProductDemo(){
 const [automatic,setAutomatic]=useState(detectDevice),[selection,setSelection]=useState(null);
 const [step,setStep]=useState(0),[paused,setPaused]=useState(reducedMotion),[visible,setVisible]=useState(false);
 const [tabVisible,setTabVisible]=useState(()=>typeof document==="undefined"||!document.hidden);
 const ref=useRef(null),mode=selection||automatic,device=devices.find(d=>d.key===mode),stage=stages[step];
 const picture=manifest[mode]?.[stage.frame]?stage.frame:"gestao",group=picture.split("-")[0];
 const coords=manifest[mode]?.[picture]?.coordinate;
 useEffect(()=>{const resize=()=>setAutomatic(detectDevice());window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize);},[]);
 useEffect(()=>{const q=window.matchMedia("(prefers-reduced-motion: reduce)");const change=()=>{if(q.matches)setPaused(true);};q.addEventListener("change",change);return()=>q.removeEventListener("change",change);},[]);
 useEffect(()=>{const listener=()=>setTabVisible(!document.hidden);document.addEventListener("visibilitychange",listener);return()=>document.removeEventListener("visibilitychange",listener);},[]);
 useEffect(()=>{const node=ref.current;if(!node)return;if(!("IntersectionObserver" in window)){const id=requestAnimationFrame(()=>setVisible(true));return()=>cancelAnimationFrame(id);}const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.12});observer.observe(node);return()=>observer.disconnect();},[]);
 useEffect(()=>{if(paused||!visible||!tabVisible)return;const timer=setTimeout(()=>setStep(index=>(index+1)%stages.length),stage.ms);return()=>clearTimeout(timer);},[step,stage.ms,paused,visible,tabVisible]);
 useEffect(()=>{if(!visible)return;for(const f of Object.values(manifest[mode]||{})){const img=new Image();img.src=assets["../../assets/institution-demo/"+f.file];}},[visible,mode]);
 function selectDevice(key){setSelection(key);setStep(profiles.find(p=>p.key===group)?.start||0);}
 const previousPicture=stages.slice(0,step).reverse().find(item=>item.frame!==picture)?.frame??picture;
 const lastTarget=stages.slice(0,step+1).reverse().find(item=>item.pointer&&manifest[mode]?.[item.frame]?.coordinate);
 const pointer=lastTarget?manifest[mode][lastTarget.frame].coordinate:[48,45];
 const zoom=1+((stage.zoom??1)-1)*(mode==="mobile"?.65:mode==="tablet"?.8:1);
 const focus=stage.focus??coords??[50,50];
 const motion={transform:"translate3d("+(-(zoom-1)*focus[0])+"%, "+(-(zoom-1)*focus[1])+"%, 0) scale("+zoom+")"};
 const showPointer=Boolean(stage.pointer&&coords);
 return <figure className="institution-product-demo">
  <div className="idp-controls"><div className="idp-device-controls" role="group" aria-label="Dispositivo da demonstração institucional">{devices.map(({key,label,Icon})=><button type="button" key={key} aria-pressed={mode===key} onClick={()=>selectDevice(key)}>{createElement(Icon,{size:16})}{label}</button>)}</div><button type="button" className="idp-play-control" onClick={()=>setPaused(old=>!old)} aria-label={paused?"Reproduzir demonstração":"Pausar demonstração"} title={paused?"Reproduzir":"Pausar"}>{paused?<Play size={17}/>:<Pause size={17}/>}</button></div>
  <div className="idp-profiles" role="group" aria-label="Perfil demonstrado">{profiles.map(p=><button type="button" key={p.key} aria-pressed={group===p.key} onClick={()=>setStep(p.start)}>{p.label}</button>)}</div>
  <div ref={ref} className={"idp-frame idp-mode-"+mode} data-institution-demo-frame={picture} style={{maxWidth:device.width,aspectRatio:device.width+"/"+device.height}}>
   <div className="idp-camera" key={mode} style={motion}>
    {Object.keys(captions).filter(frame=>visible||frame===picture||frame===previousPicture).map(frame=><img key={frame} className={"idp-screen"+(frame===picture?" idp-active":frame===previousPicture?" idp-previous":"")} src={urlFor(mode,frame)} alt={frame===picture?captions[frame]:""} aria-hidden={frame!==picture} width={device.sourceWidth} height={device.sourceHeight} decoding="async" draggable="false"/>)}
    <div aria-hidden="true" className={"idp-pointer"+(showPointer?" idp-pointer-show":"")+(stage.click?" idp-pointer-click":"")+(mode!=="desktop"?" idp-touch":"")} style={{left:pointer[0]+"%",top:pointer[1]+"%"}}>{mode==="desktop"?<MousePointer2 size={23} fill="#073d3b" stroke="#fff" strokeWidth={1.6}/>:<i/>}<b key={step}/></div>
   </div>
  </div>
  <div className="idp-progress" aria-hidden="true">{profiles.map(p=><span className={group===p.key?"idp-progress-active":""} key={p.key}/>)}</div>
  <figcaption className="idp-caption">Telas reais da plataforma com dados de demonstração. A apresentação não acessa registros de alunos nem executa ações no sistema.</figcaption>
 </figure>;
}
