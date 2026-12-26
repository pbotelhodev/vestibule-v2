import {useEffect,useState} from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, LoaderCircle, Eye, EyeOff } from "lucide-react";
import Logo from "../../components/ui/Logo";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import {useInstitutionTenant} from "../institution/institutionTenantContext";
import api from "../../services/api";
import {clearSessionToken} from "../../services/authSession";
import {clearPersonalSpace} from "../../services/studentSpace";

const field="mt-2 block min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 pr-12 text-sm text-slate-900 outline-none focus:border-[var(--inst-primary,#087E76)] focus:ring-2 focus:ring-teal-100";
const parseLink=()=>{const m=window.location.hash.match(/^#(reset|password-reset|verify-email):([a-f0-9]{64})$/);return m?{mode:m[1],token:m[2]}:null;};
const action="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--inst-primary,#087E76)] px-4 text-sm font-bold text-white disabled:opacity-70";
export default function ForgotPasswordPage(){
 const tenant=useInstitutionTenant();
 const [link,setLink]=useState(parseLink);
 const verify=link?.mode==="verify-email",masterReset=link?.mode==="reset";
 usePageTitle(verify?"Verificar e-mail":"Recuperar senha");
 const [email,setEmail]=useState(""),[newPassword,setNewPassword]=useState(""),[confirmPassword,setConfirmPassword]=useState(""),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState("");
 useEffect(()=>{const changed=()=>{const next=parseLink();if(window.location.hash){setLink(next);setDone(false);setError("");setNewPassword("");setConfirmPassword("");}};window.addEventListener("hashchange",changed);return()=>window.removeEventListener("hashchange",changed);},[]);
 useEffect(()=>{if(link)window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);},[link]);
 async function submit(e){
  e.preventDefault();if(busy)return;setError("");
  if(masterReset&&!tenant){setError("Abra o link no portal da sua instituição.");return;}
  if(link&&!verify&&(newPassword!==confirmPassword||newPassword.length<8||new TextEncoder().encode(newPassword).length>72)){setError("Informe senhas iguais, com no mínimo 8 caracteres e no máximo 72 bytes.");return;}
  setBusy(true);
  try{
   if(!link){const {data}=await api.post("/auth/password-reset/request",{email});if(!data.accepted)throw Error();}
   else if(verify){const {data}=await api.post("/auth/email-verification/confirm",{token:link.token});if(!data.verified)throw Error();}
   else{const {data}=await api.post(masterReset?"/auth/institution-password-reset/confirm":"/auth/password-reset/confirm",{token:link.token,newPassword,confirmPassword});if(!data.changed)throw Error();clearSessionToken();clearPersonalSpace();setNewPassword("");setConfirmPassword("");}
   setDone(true);
  }catch(e){setError(e.response?.data?.message||"Não foi possível concluir esta solicitação. Tente novamente.");}finally{setBusy(false);}
 }
 const title=verify?(done?"E-mail confirmado":"Confirme seu e-mail"):done?(link?"Senha redefinida":"Confira seu e-mail"):"Recuperar senha";
 return <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-[#f7faf9] px-4 pb-12 pt-24"><BrandMotionLines className="-z-10 opacity-60"/><Link to="/" className="absolute left-6 top-6">{tenant?.logo?<img alt={tenant.name} src={tenant.logo} className="max-h-12 max-w-36 object-contain"/>:<Logo variant="teal"/>}</Link>
 <section className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><header className="px-6 py-6 text-white sm:px-8 sm:py-7" style={{background:"var(--inst-dark,#073D3B)"}}><p className="mb-2 text-xs font-semibold text-white/70">{tenant?.name||"Vestibule"}</p><h1 className="text-2xl font-bold tracking-tight">{title}</h1><p className="mt-2 text-sm leading-relaxed text-white/85">{done?verify?"Seu e-mail está protegido.":link?"Você já pode acessar sua conta.":"Siga as instruções para recuperar seu acesso.":verify?"Valide seu endereço para proteger seu acesso.":link?"Escolha uma nova senha segura.":"Informe o e-mail da conta que deseja recuperar."}</p></header>
 <div className="space-y-5 px-6 py-6 sm:px-8 sm:py-7">{done?<><p role="status" className="text-sm leading-6 text-slate-700">{verify?"Seu endereço foi confirmado nesta conta.":link?"As sessões anteriores foram encerradas. Entre de novo com sua nova senha.":"Se o e-mail estiver vinculado a uma conta, procure o link de redefinição na caixa de entrada ou no spam. Se não o receber, solicite novamente."}</p><div className={link?"grid":"grid grid-cols-1 gap-3 sm:grid-cols-2"}>{!link&&<button type="button" className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[var(--inst-primary,#087E76)] transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600" onClick={()=>{setDone(false);setError("");}}>Solicitar novamente</button>}<Link to="/login" className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--inst-primary,#087E76)] px-3 text-sm font-bold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">Voltar ao login</Link></div></>:<form onSubmit={submit} className="space-y-4">
 {!link?<><label className="block text-sm font-semibold text-slate-700">E-mail<input className={field} type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="Seu e-mail cadastrado"/></label><p className="text-xs leading-5 text-slate-500">{tenant?"O link é válido exclusivamente para sua conta nesta instituição.":"Este pedido recupera sua conta individual. Para contas escolares, utilize o portal da instituição."}</p></>:verify?<p className="text-sm text-slate-700">Confirme que este endereço pertence a você. O link só pode ser utilizado uma vez.</p>:<><label className="block text-sm font-semibold text-slate-700">Nova senha<div className="relative"><input className={field} type={show?"text":"password"} autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/><button type="button" aria-label={show?"Ocultar senha":"Mostrar senha"} onClick={()=>setShow(x=>!x)} className="absolute inset-y-0 right-1 flex w-10 items-center justify-center text-slate-500">{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label><label className="block text-sm font-semibold text-slate-700">Confirme a nova senha<input className={field} type={show?"text":"password"} autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label><p className="text-xs leading-5 text-slate-500">Use no mínimo 8 caracteres. O link é válido por 30 minutos e só pode ser utilizado uma vez.</p></>}
 {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}<button type="submit" disabled={busy} className={action}>{busy&&<LoaderCircle className="size-4 animate-spin"/>}{busy?"Aguarde...":verify?"Confirmar e-mail":link?"Redefinir minha senha":"Enviar link de recuperação"}</button><Link to="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:underline"><ArrowLeft size={16}/> Voltar ao login</Link></form>}</div></section></main>;
}
