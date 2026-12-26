import {useEffect,useRef} from "react";
import {useLocation,Link} from "react-router-dom";
import Loading from "../../components/ui/Loading";
import {getSessionToken} from "../../services/authSession";
import {requestInstitutionSession} from "../../services/authServices";
import {institutionPageUrl} from "../../services/institutionHost";

// This page is a transient, first-party session exchange. No primary JWT is
// passed through a URL, cookie shared with subdomains, or another origin.
export default function InstitutionSessionBridge(){
 const location=useLocation(),started=useRef(false);
 const code=new URLSearchParams(location.search).get("codigo")||"";
 const schoolUrl=institutionPageUrl(code,"/login");
 useEffect(()=>{
  if(!schoolUrl||started.current)return;
  started.current=true;
  const fallback=()=>window.location.replace(schoolUrl+"?sessao=verificada");
  if(!getSessionToken()){fallback();return;}
  requestInstitutionSession(code).then(result=>{
   const destination=institutionPageUrl(result.schoolCode,"/login");
   if(!destination||destination!==schoolUrl||!/^[a-f0-9]{64}$/.test(result.grant)){fallback();return;}
   window.location.replace(destination+"#conta:"+result.grant);
  }).catch(fallback);
 },[code,schoolUrl]);
 if(!schoolUrl)return <main className="grid min-h-dvh place-items-center p-6"><div className="text-center"><h1 className="font-bold text-slate-900">Instituição indisponível</h1><Link to="/" className="mt-4 block font-semibold text-teal-700">Voltar ao Vestibule</Link></div></main>;
 return <Loading/>;
}
