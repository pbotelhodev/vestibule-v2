import {useEffect,useState} from "react";

import {RefreshCw} from "lucide-react";
import api from "../../services/api";
import Logo from "../../components/ui/Logo";
import Loading from "../../components/ui/Loading";

import {InstitutionTenantContext} from "./institutionTenantContext";
import {mainSiteUrl} from "../../services/institutionHost";
import {themeVariables} from "../../services/institutionBrandPalette";
function useSchoolFavicon(logo){
 useEffect(()=>{
  if(!logo)return;
  const link=document.querySelector('link[rel="icon"]');
  if(!link)return;
  const original=link.getAttribute("href"),originalType=link.getAttribute("type");
  let active=true;
  const image=new Image();image.crossOrigin="anonymous";
  image.onload=()=>{
   if(!active||!image.naturalWidth||!image.naturalHeight)return;
   try{
    const canvas=document.createElement("canvas");canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d");if(!ctx)return;
    const scale=Math.min(60/image.naturalWidth,60/image.naturalHeight);
    const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    ctx.drawImage(image,(64-width)/2,(64-height)/2,width,height);
    const icon=canvas.toDataURL("image/png");
    if(active&&icon.startsWith("data:image/png")){link.href=icon;link.type="image/png";}
   }catch{/* Keep the default Vestibule icon if the logo cannot be decoded. */}
  };
  image.src=logo;
  return()=>{active=false;image.onload=null;if(original!==null)link.setAttribute("href",original);else link.removeAttribute("href");if(originalType!==null)link.setAttribute("type",originalType);else link.removeAttribute("type");};
 },[logo]);
}
export default function InstitutionTenantShell({code,children}){
 const [state,setState]=useState({tenant:null,error:""}),[retry,setRetry]=useState(0);
 useEffect(()=>{const refresh=()=>setRetry(x=>x+1);window.addEventListener("vestibule:institution-brand-changed",refresh);return()=>window.removeEventListener("vestibule:institution-brand-changed",refresh);},[]);
 const logo=state.tenant?.hasLogo?api.defaults.baseURL+"/tenant/"+encodeURIComponent(code)+"/logo?v="+retry:null;
 useSchoolFavicon(logo);
 useEffect(()=>{let active=true;api.get("/tenant/"+encodeURIComponent(code)).then(({data})=>{if(active)setState({tenant:data,error:""});}).catch(e=>{if(active)setState({tenant:null,error:e.response?.status===404?"Este endereço institucional não está disponível. Confira o código com a escola.":"Não foi possível conectar ao portal. Tente novamente."});});return()=>{active=false;};},[code,retry]);
 if(!state.tenant)return state.error?<main className="grid min-h-dvh place-items-center bg-[#f7faf9] p-6"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"><div className="mx-auto mb-5 w-fit"><Logo variant="teal"/></div><h1 className="text-xl font-bold text-slate-900">Portal indisponível</h1><p className="mt-3 text-sm leading-6 text-slate-600">{state.error}</p><button onClick={()=>{setState({tenant:null,error:""});setRetry(x=>x+1);}} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white"><RefreshCw size={16}/>Tentar novamente</button><a className="mt-4 block text-sm font-semibold text-teal-700" href={mainSiteUrl()}>Ir para Vestibule</a></section></main>:<Loading/>;
 return <InstitutionTenantContext.Provider value={{...state.tenant,logo}}><div style={themeVariables(state.tenant.color)}>{children}</div></InstitutionTenantContext.Provider>;
}
