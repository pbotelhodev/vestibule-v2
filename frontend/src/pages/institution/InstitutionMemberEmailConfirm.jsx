import ActionSpinner from "../../components/ui/ActionSpinner";
import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {MailCheck,CheckCircle2} from "lucide-react";
import {institutionApi,institutionError,clearInstitutionSession} from "./institutionAuth";
import {useInstitutionTenant} from "./institutionTenantContext";
import {usePageTitle} from "../../components/hooks/usePageTitle";
export default function InstitutionMemberEmailConfirm(){
 usePageTitle("Confirmar novo e-mail");const tenant=useInstitutionTenant();
 const [token]=useState(()=>window.location.hash.match(/^#confirm:([a-f0-9]{64})$/)?.[1]||null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
 useEffect(()=>{if(token)window.history.replaceState(window.history.state,"",window.location.pathname);},[token]);
 async function confirm(){if(busy||!token||!tenant)return;setBusy(true);setError("");try{const {data}=await institutionApi.post("/institution-auth/email-change/confirm",{token});if(!data.changed)throw Error();clearInstitutionSession();setDone(true);}catch(e){setError(institutionError(e));}finally{setBusy(false);}}
 return <main className="grid min-h-dvh place-items-center bg-[#f7faf9] p-5"><section className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><header className="bg-[var(--inst-dark)] p-7 text-white">{done?<CheckCircle2 size={30}/>:<MailCheck size={30}/>}<p className="mt-3 text-sm text-white/70">{tenant?.name}</p><h1 className="mt-2 text-2xl font-bold">{done?"E-mail atualizado":"Confirme seu novo e-mail"}</h1></header><div className="space-y-4 p-7">{done?<p className="text-sm leading-6 text-slate-600">Entre novamente com seu novo e-mail e a senha habitual. As sessões anteriores foram encerradas.</p>:token&&tenant?<><p className="text-sm leading-6 text-slate-600">Ao confirmar, seu novo endereço passa a ser usado no acesso à instituição.</p>{error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<button type="button" onClick={confirm} disabled={busy} className="w-full rounded-xl bg-[var(--inst-primary)] px-4 py-3 text-sm font-bold text-white">{busy?"Confirmando…":"Confirmar novo e-mail"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button></>:<p className="text-sm text-slate-600">Link inválido. Solicite outra alteração pelo seu perfil.</p>}<Link className="block text-center text-sm font-semibold text-[var(--inst-primary)]" to="/login?sessao=verificada">Voltar ao login institucional</Link></div></section></main>;
}
