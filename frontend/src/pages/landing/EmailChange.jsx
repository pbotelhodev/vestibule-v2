import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck, ArrowRight, LoaderCircle, ShieldCheck } from "lucide-react";
import Logo from "../../components/ui/Logo";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import api from "../../services/api";
import { clearSessionToken } from "../../services/authSession";

const parseLink=()=>{const match=location.hash.match(/^#(current|new):([a-f0-9]{64})$/);return match?{stage:match[1],token:match[2]}:null;};
export default function EmailChange(){
 usePageTitle("Trocar e-mail");
 const [link,setLink]=useState(parseLink);
 useEffect(()=>{if(link)window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);},[link]);
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState("");
 useEffect(()=>{const changed=()=>{if(location.hash){setLink(parseLink());setDone(false);setError("");setPassword("");}};window.addEventListener("hashchange",changed);return()=>window.removeEventListener("hashchange",changed);},[]);
 async function submit(e){
  e.preventDefault();if(busy||!link)return;
  setBusy(true);setError("");
  try{
   if(link.stage==="current")await api.post("/email-change/choose",{token:link.token,newEmail:email,password});
   else{await api.post("/email-change/confirm",{token:link.token});clearSessionToken();}
   setPassword("");setDone(true);window.history.replaceState(null,"",window.location.pathname);
  }catch(e){setError(e.response?.data?.message||"Não foi possível concluir a troca.");}
  finally{setBusy(false);}
 }
 const field="mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
 return <main className="relative isolate grid min-h-dvh place-items-center bg-[#f4f8f7] px-4 pb-12 pt-28">
  <BrandMotionLines className="-z-10 opacity-60"/><Link to="/" className="absolute left-6 top-6"><Logo variant="teal"/></Link>
  <section className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
   <header className="student-editorial-header p-7 sm:p-9"><MailCheck className="mb-5 size-8 text-[#9DEBDD]"/><h1 className="text-2xl font-semibold tracking-tight student-editorial-title">{done?"Tudo certo":link?.stage==="new"?"Confirme seu novo e-mail":"Atualize seu e-mail"}</h1><p className="mt-2 text-sm leading-relaxed student-editorial-copy">Protegemos sua conta em duas etapas. Seus estudos e histórico permanecem intactos.</p></header>
   <div className="p-7 sm:p-9">
    {!link?<p className="text-sm text-slate-600">Este link não é válido. Solicite um novo pelo seu perfil ou fale com o suporte.</p>:done?<div className="space-y-4"><p className="text-sm leading-relaxed text-slate-700">{link.stage==="current"?"Confira a caixa de entrada do novo endereço e confirme a segunda mensagem. Até lá, seu login continua o mesmo.":"Seu novo endereço foi confirmado. Entre novamente usando o novo e-mail e sua senha habitual."}</p>{link.stage==="new"&&<Link to="/login" className="inline-flex items-center gap-2 rounded-xl bg-[#087E76] px-4 py-3 text-sm font-semibold text-white">Ir para o login <ArrowRight className="size-4"/></Link>}</div>:<form onSubmit={submit} className="space-y-4">
     {link.stage==="current"?<><label className="block text-sm font-semibold text-slate-700">Novo e-mail<input type="email" autoComplete="email" className={field} maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} required/></label><label className="block text-sm font-semibold text-slate-700">Senha atual<input type="password" autoComplete="current-password" className={field} value={password} onChange={e=>setPassword(e.target.value)} required/></label></>:<p className="text-sm text-slate-700">Ao confirmar, seu novo e-mail será usado nos próximos acessos. As sessões anteriores serão encerradas.</p>}
     {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
     <button type="submit" disabled={busy} className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 text-sm font-semibold text-white hover:bg-[#076862] disabled:opacity-50">{busy?<LoaderCircle className="size-4 animate-spin"/>:<ShieldCheck className="size-4"/>}{link.stage==="current"?"Enviar confirmação ao novo e-mail":"Confirmar alteração"}</button>
     <p className="text-xs leading-5 text-slate-500">Não reconhece a solicitação? Feche esta página. Nada será alterado.</p>
    </form>}
   </div>
  </section>
 </main>;
}
