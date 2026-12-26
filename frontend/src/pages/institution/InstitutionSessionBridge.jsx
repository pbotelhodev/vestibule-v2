import {useEffect,useRef} from "react";
import {useLocation,Link} from "react-router-dom";
import Loading from "../../components/ui/Loading";
import {getSessionToken} from "../../services/authSession";
import {requestInstitutionSession} from "../../services/authServices";
import {institutionPageUrl} from "../../services/institutionHost";
import {SESSION_BRIDGE_READY,SESSION_BRIDGE_REQUEST,SESSION_BRIDGE_RESULT,validInstitutionGrant,trustedBridgeMessage} from "../../services/institutionSessionExchange";

// The primary JWT stays on the main origin. Only a one-use school-scoped
// grant may be delivered to the exact authorized school origin.
export default function InstitutionSessionBridge(){
 const location=useLocation(),started=useRef(false);
 const params=new URLSearchParams(location.search),code=params.get("codigo")||"",embedded=params.get("modo")==="incorporado";
 const schoolUrl=institutionPageUrl(code,"/login");
 useEffect(()=>{
  if(!schoolUrl)return;
  if(embedded){
   if(window.parent===window)return;
   const origin=new URL(schoolUrl).origin;
   let active=true;
   const respond=grant=>{if(active)window.parent.postMessage({type:SESSION_BRIDGE_RESULT,code,grant},origin);};
   const receive=event=>{
    if(started.current||!trustedBridgeMessage(event,window.parent,origin,code)||event.data.type!==SESSION_BRIDGE_REQUEST)return;
    started.current=true;
    if(!getSessionToken()){respond(null);return;}
    requestInstitutionSession(code).then(result=>respond(result.schoolCode===code&&validInstitutionGrant(result.grant)?result.grant:null)).catch(()=>respond(null));
   };
   window.addEventListener("message",receive);
   window.parent.postMessage({type:SESSION_BRIDGE_READY,code},origin);
   return()=>{active=false;window.removeEventListener("message",receive);};
  }
  if(started.current)return;
  started.current=true;
  const fallback=()=>window.location.replace(schoolUrl+"?sessao=verificada");
  if(!getSessionToken()){fallback();return;}
  requestInstitutionSession(code).then(result=>{
   const destination=institutionPageUrl(result.schoolCode,"/login");
   if(!destination||destination!==schoolUrl||!validInstitutionGrant(result.grant)){fallback();return;}
   window.location.replace(destination+"#conta:"+result.grant);
  }).catch(fallback);
 },[code,schoolUrl,embedded]);
 if(embedded)return null;
 if(!schoolUrl)return <main className="grid min-h-dvh place-items-center p-6"><div className="text-center"><h1 className="font-bold text-slate-900">Instituição indisponível</h1><Link to="/" className="mt-4 block font-semibold text-teal-700">Voltar ao Vestibule</Link></div></main>;
 return <Loading/>;
}
