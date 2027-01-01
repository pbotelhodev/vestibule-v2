import ExpandableMediaImage from "./ExpandableMediaImage";
import {useEffect,useRef,useState} from "react";
import studentApi from "../../services/api";
import {staffApi} from "../../services/staffAuth";
const mediaRef=/^\/api\/media\/([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i;
const isSafeSource=src=>typeof src==="string"&&(/^(?:https:\/\/[^\s]+|\/(?:assets|images|uploads)\/[A-Za-z0-9/_%.-]+|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2})$/.test(src))&&!src.includes("..")&&!/%(?:2e|2f|5c)/i.test(src);
const allowedMimes=new Set(["image/png","image/jpeg","image/webp"]);

/** Opaque local references never become img URLs until the API authorizes a blob. */
export default function MediaImage({src,api,context="student",simulationId,rankingAvatar=false,alt="",fallback,loading="lazy",onError,className="",expandable=false,caption,externalTrigger=false,triggerTarget,zoomLabel,...props}){
 const match=typeof src==="string"?src.match(mediaRef):null;
 const id=match?.[1];
 const client=api||(context==="staff"?staffApi:context==="student"?studentApi:null);
 const requestKey=id?context+":"+id+":"+String(simulationId||"")+":"+String(rankingAvatar):"";
 const [entry,setEntry]=useState(null),[failed,setFailed]=useState(null);
 const target=useRef(null);
 useEffect(()=>{
  if(!id||!client||!["student","staff","institution"].includes(context))return;
  const controller=new AbortController();
  let observer=null,objectUrl=null,active=true,started=false;
  function load(){
   if(started||!active)return;started=true;observer?.disconnect();
   client.get("/"+context+"/media/"+(rankingAvatar&&context==="student"?"ranking-avatar/":"")+encodeURIComponent(id),{params:simulationId?{simulationId}:undefined,responseType:"blob",signal:controller.signal})
    .then(({data})=>{
     if(!(data instanceof Blob)||!allowedMimes.has(data.type))throw new Error("Imagem inválida");
     if(!active)return;objectUrl=URL.createObjectURL(data);setEntry({key:requestKey,url:objectUrl});
    }).catch(()=>{if(active)setEntry({key:requestKey,error:true});});
  }
  if(loading==="lazy"&&typeof IntersectionObserver!=="undefined"&&target.current){
   observer=new IntersectionObserver(items=>{if(items.some(item=>item.isIntersecting))load();},{rootMargin:"600px"});observer.observe(target.current);
  }else load();
  return ()=>{active=false;observer?.disconnect();controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[id,requestKey,context,client,simulationId,loading,rankingAvatar]);
 const errorKey=id?requestKey:src;
 const resolved=id?(entry?.key===requestKey?entry.url:null):!rankingAvatar&&isSafeSource(src)?src:null;
 if(!resolved||failed===errorKey){
  const unavailable=failed===errorKey||entry?.key===requestKey&&entry.error||Boolean(src&&!id&&!isSafeSource(src));
  return <span ref={target} className={"inline-flex items-center justify-center "+className} style={props.style}>
   {fallback||(id&&!unavailable?<span data-loading-kind="skeleton" role="status" aria-label="Carregando imagem" className="block h-full w-full min-h-8 motion-safe:animate-pulse rounded bg-slate-200"/>:<span className="text-xs font-medium text-slate-500">{unavailable?"Imagem indisponível":alt}</span>)}
  </span>;
 }
 const failImage=event=>{setFailed(errorKey);onError?.(event);};
 if(expandable&&!rankingAvatar)return <ExpandableMediaImage key={resolved} {...props} src={resolved} alt={alt} caption={caption} externalTrigger={externalTrigger} triggerTarget={triggerTarget} zoomLabel={zoomLabel} loading={loading} className={className} onError={failImage}/>;
 return <img {...props} src={resolved} alt={alt} className={className} loading={loading} referrerPolicy="no-referrer" onError={failImage}/>;
}
