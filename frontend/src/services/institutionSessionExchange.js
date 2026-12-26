import {mainSiteUrl} from "./institutionHost.js";

export const SESSION_BRIDGE_READY="vestibule:school-session-ready";
export const SESSION_BRIDGE_REQUEST="vestibule:school-session-request";
export const SESSION_BRIDGE_RESULT="vestibule:school-session-result";
export const validInstitutionGrant=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
export const trustedBridgeMessage=(event,source,origin,code)=>event.source===source&&event.origin===origin&&event.data?.code===code;

export function embeddedInstitutionGrant(code,{signal,timeout=6500}={}){
 return new Promise(resolve=>{
  if(signal?.aborted){resolve(null);return;}
  const src=mainSiteUrl("/acesso-institucional?"+new URLSearchParams({codigo:code,modo:"incorporado"}));
  const origin=new URL(src).origin,frame=document.createElement("iframe");
  frame.hidden=true;frame.title="Verificação de sessão";frame.setAttribute("aria-hidden","true");frame.tabIndex=-1;
  let finished=false,timer;
  function finish(grant=null){
   if(finished)return;finished=true;
   clearTimeout(timer);window.removeEventListener("message",receive);signal?.removeEventListener("abort",abort);frame.remove();resolve(grant);
  }
  function abort(){finish();}
  function receive(event){
   if(!trustedBridgeMessage(event,frame.contentWindow,origin,code))return;
   if(event.data.type===SESSION_BRIDGE_READY){frame.contentWindow?.postMessage({type:SESSION_BRIDGE_REQUEST,code},origin);return;}
   if(event.data.type===SESSION_BRIDGE_RESULT)finish(validInstitutionGrant(event.data.grant)?event.data.grant:null);
  }
  window.addEventListener("message",receive);signal?.addEventListener("abort",abort,{once:true});
  timer=setTimeout(finish,timeout);frame.src=src;document.body.appendChild(frame);
 });
}
