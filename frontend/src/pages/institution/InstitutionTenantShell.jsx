import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {ArrowRight,Building2,GraduationCap,Users,RefreshCw,ShieldCheck} from "lucide-react";
import api from "../../services/api";
import Logo from "../../components/ui/Logo";
import Loading from "../../components/ui/Loading";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import {InstitutionTenantContext,useInstitutionTenant} from "./institutionTenantContext";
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
export function InstitutionTenantHome(){
 const tenant=useInstitutionTenant();
 useEffect(()=>{if(tenant)document.title=tenant.name+" | Vestibule";},[tenant]);
 if(!tenant)return null;
 const initials=tenant.name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
 return <main className="min-h-dvh bg-[#f7faf9] text-slate-900 lg:grid lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]">
 <aside className="relative isolate flex min-h-[320px] flex-col overflow-hidden px-7 py-8 text-white sm:px-12 lg:min-h-dvh xl:px-16" style={{background:"var(--inst-dark)"}}><BrandMotionLines dark className="-z-10"/><div className="flex items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-xl border border-white/25 bg-white/10 text-lg font-bold">{tenant.logo?<img className="size-12 rounded-xl bg-white object-contain p-1" src={tenant.logo} alt="" referrerPolicy="no-referrer"/>:initials}</span><span className="min-w-0 max-w-lg break-words text-lg font-bold leading-tight">{tenant.name}</span></div><div className="my-auto py-12"><p className="text-sm font-semibold tracking-wide text-white/70">Seu ambiente de aprendizagem</p><h1 className="mt-4 max-w-xl text-4xl font-bold leading-[1.05] tracking-[-.04em] sm:text-5xl xl:text-6xl">O futuro se constrói aqui.</h1><p className="mt-5 max-w-md text-base leading-7 text-white/80">Estude, acompanhe seu desempenho e participe das avaliações da sua instituição em um único espaço.</p></div><div className="flex items-center gap-2 text-xs text-white/70"><ShieldCheck size={16}/> Portal institucional • Powered by Vestibule</div></aside>
 <section className="flex flex-col justify-center px-6 py-10 sm:px-12 xl:px-20"><div className="mx-auto w-full max-w-[500px]"><div className="mb-8 w-fit"><Logo variant="teal"/></div><h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Como você vai acessar?</h2><p className="mt-3 text-sm leading-6 text-slate-500">Escolha seu perfil para continuar no ambiente de {tenant.name}.</p><div className="mt-8 space-y-4"><Link to="/login" className="group flex min-w-0 items-center gap-3 sm:gap-4 rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md" style={{borderColor:"var(--inst-border)"}}><span className="grid size-12 shrink-0 place-items-center rounded-xl" style={{background:"var(--inst-light)",color:"var(--inst-primary)"}}><GraduationCap size={24}/></span><span className="min-w-0 flex-1"><span className="block text-lg font-bold">Sou aluno</span><span className="mt-1 block text-sm leading-5 text-slate-600">Entrar para estudar e fazer simulados.</span></span><ArrowRight size={19} className="shrink-0" style={{color:"var(--inst-primary)"}}/></Link><Link to="/instituicao/login" className="group flex min-w-0 items-center gap-3 sm:gap-4 rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md" style={{borderColor:"var(--inst-border)"}}><span className="grid size-12 shrink-0 place-items-center rounded-xl" style={{background:"var(--inst-light)",color:"var(--inst-primary)"}}><Users size={24}/></span><span className="min-w-0 flex-1"><span className="block text-lg font-bold">Sou colaborador da escola</span><span className="mt-1 block text-sm leading-5 text-slate-600">Master, gestor ou professor: administrar alunos e avaliações.</span></span><ArrowRight size={19} className="shrink-0" style={{color:"var(--inst-primary)"}}/></Link></div><p className="mt-7 text-sm text-slate-500">Novo aluno? <Link className="font-semibold hover:underline" style={{color:"var(--inst-primary)"}} to="/signup">Criar conta e solicitar vínculo</Link></p><a href={mainSiteUrl()} className="mt-8 flex items-center gap-2 text-xs text-slate-500 hover:underline"><Building2 size={14}/> Site principal da Vestibule</a></div></section>
 </main>;
}
