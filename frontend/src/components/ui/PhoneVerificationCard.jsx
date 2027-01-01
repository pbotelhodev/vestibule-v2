import ActionSpinner from "./ActionSpinner";
import {useEffect,useState} from "react";
import {CheckCircle2,Phone,ShieldCheck} from "lucide-react";
import personalApi from "../../services/api";
import {formatPhone} from "../../services/formatters";
const field="mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600";
const btn="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl bg-[var(--inst-primary,#087e76)] px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50";
const err=e=>e?.response?.data?.message||"Não foi possível verificar. Tente novamente.";
function OTPForm({api,endpoint,binding={},onProof,initialPhone="",disabled=false}){
 const [phone,setPhone]=useState(initialPhone),[challenge,setChallenge]=useState(null),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[verified,setVerified]=useState(false);
 async function send(){
  setBusy(true);setError("");setVerified(false);onProof(null);
  try{const {data}=await api.post(endpoint+"/start",{...binding,phone});setChallenge(data);setCode("");}catch(e){setError(err(e));}finally{setBusy(false);}
 }
 async function verify(){
  setBusy(true);setError("");
  try{const {data}=await api.post(endpoint+"/verify",{...binding,challengeId:challenge.challengeId,code});if(typeof data.proof!=="string")throw Error("Verificação indisponível.");await onProof(data.proof);setVerified(true);}
  catch(e){setError(err(e));}finally{setBusy(false);}
 }
 return <div className="space-y-3"><label className="block text-xs font-semibold text-slate-700">Telefone com DDD<input type="tel" autoComplete="tel" className={field} value={phone} onChange={e=>{setPhone(e.target.value);setChallenge(null);setCode("");setVerified(false);onProof(null);}} placeholder="(00) 00000-0000" disabled={busy||disabled}/></label>
 {challenge&&!verified&&<><p className="text-xs text-slate-500">Código enviado por SMS para {challenge.maskedPhone}. Expira em 5 minutos.</p><label className="block text-xs font-semibold text-slate-700">Código de 6 dígitos<input className={field} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} disabled={busy||disabled}/></label></>}
 {error&&<p role="alert" className="break-words rounded-xl bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
 {verified?<p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16}/>Telefone confirmado</p>:<div className="flex flex-wrap gap-2">{challenge?<><button type="button" className={btn} disabled={busy||disabled||code.length!==6} onClick={verify}>{busy?"Verificando…":"Verificar código"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button><button type="button" className={secondary} disabled={busy||disabled} onClick={send}>Reenviar SMS</button></>:<button type="button" className={btn} disabled={busy||disabled||phone.replace(/\D/g,"").length<10} onClick={send}>{busy?"Enviando…":"Enviar código por SMS"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button>}</div>}</div>;
}
export function SignupPhoneField({email,institutionCode="",onProof,disabled=false,existingIdentityHint=false}){
 const [available,setAvailable]=useState(null);
 useEffect(()=>{let active=true;personalApi.get("/auth/phone/signup/status").then(({data})=>{if(active)setAvailable(data.available===true);}).catch(()=>{if(active)setAvailable(false);});return()=>{active=false;};},[]);
 if(!available)return null;
 return <section className="min-w-0 rounded-xl border border-teal-100 bg-teal-50/40 p-4 sm:col-span-2"><div className="mb-3 flex items-center gap-2"><ShieldCheck size={17} className="text-teal-700"/><div><h3 className="text-sm font-bold text-slate-900">Confirme seu telefone</h3><p className="mt-1 text-xs text-slate-500">Usaremos um SMS para comprovar que você tem acesso ao número. O telefone não substitui sua senha. Perfis vinculados à mesma identidade compartilham a confirmação.</p></div></div>{existingIdentityHint&&<p className="mb-3 text-xs leading-5 text-teal-800">Se você já confirmou o telefone em outro ambiente do Vestibule, use a mesma senha de acesso. Não precisa confirmar novamente.</p>}<OTPForm key={email.trim().toLowerCase()+"|"+institutionCode} api={personalApi} endpoint="/auth/phone/signup" binding={{email,institutionCode}} disabled={disabled||!email.includes("@")} onProof={onProof}/></section>;
}
export default function PhoneVerificationCard({api=personalApi,endpoint="/student/phone",phone="",onVerified,onStatus,variant}){
 const [status,setStatus]=useState(null),[editing,setEditing]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true;api.get(endpoint).then(({data})=>{if(active){setStatus(data);onStatus?.(data);}}).catch(e=>{if(active)setError(err(e));});return()=>{active=false;};},[api,endpoint,onStatus]);
 async function apply(proof){if(!proof)return;const {data}=await api.post(endpoint+"/confirm",{proof});setStatus(old=>({...old,...data}));onStatus?.({...status,...data});setEditing(false);await onVerified?.(data);}
 const checkout=variant==="checkout";
 const profile=variant==="profile";
 if(profile)return <div className="min-w-0 space-y-1.5">
  <div className="flex items-center justify-between gap-1 text-xs font-semibold text-slate-600"><span>Telefone</span><span className={status?.verified?"inline-flex items-center gap-1 text-emerald-700":"font-medium text-amber-700"}>{status?.verified?<><CheckCircle2 size={12}/>Verificado</>:status?"Pendente":"Conferindo…"}</span></div>
  <div className="flex min-h-10 items-center break-words rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">{formatPhone(status?.phone||phone)||"Não informado"}</div>
  {status?.available&&!editing&&<button type="button" className="cursor-pointer text-xs font-semibold text-teal-800 hover:underline" onClick={()=>setEditing(true)}>{status.verified?"Alterar telefone":"Confirmar telefone"}</button>}
  {status&&!status.available&&<p className="text-xs text-slate-500">SMS temporariamente indisponível.</p>}
  {error&&<p role="alert" className="text-xs leading-5 text-rose-700">{error}</p>}
  {editing&&<div className="mt-2 space-y-2 rounded-lg border border-slate-200 p-3"><p className="text-xs leading-5 text-slate-500">O número não substitui sua senha. A confirmação vale para seus perfis vinculados. Outro titular só pode reivindicar o número após confirmar sua posse.</p><OTPForm api={api} endpoint={endpoint} initialPhone={status?.phone||phone||""} onProof={apply}/><button type="button" className="cursor-pointer text-xs font-semibold text-slate-500 underline" onClick={()=>setEditing(false)}>Cancelar</button></div>}
 </div>;
 return <section className={checkout?"min-w-0 border-t border-slate-100 pt-3":"min-w-0 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5"}><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className={checkout?"flex items-center gap-1.5 text-[11px] font-semibold text-slate-500":"flex items-center gap-2 text-sm font-semibold text-slate-800"}><Phone size={checkout?13:16} className="text-[var(--inst-primary,#087e76)]"/>Telefone</h3><p className={checkout?"mt-0.5 break-words text-sm font-semibold text-[#102b3b]":"mt-1 break-words text-xs text-slate-600"}>{formatPhone(status?.phone||phone)||"Não informado"} <span className={checkout?"ml-1 text-[11px] font-medium text-slate-500":""}>· {status?.verified?"Verificado":"Não verificado"}</span></p></div>{status?.available&&!editing&&<button type="button" className={secondary+" text-xs"} onClick={()=>setEditing(true)}>{status.verified?"Alterar telefone":"Verificar telefone"}</button>}</div>
 {status?.verified&&<p className="mt-2 text-xs text-emerald-700">Posse do número confirmada.</p>}
 {status&&!status.available&&<p className="mt-2 text-xs text-slate-500">A verificação SMS está indisponível no momento. Seu número atual permanece como contato.</p>}
 {error&&<p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
 {editing&&<div className="mt-3"><OTPForm api={api} endpoint={endpoint} initialPhone={status?.phone||phone||""} onProof={apply}/><button type="button" className="mt-3 text-xs font-semibold text-slate-500 underline" onClick={()=>setEditing(false)}>Cancelar</button></div>}
 <p className="mt-2 text-[11px] leading-5 text-slate-500">O número não é utilizado para login nem para recuperar senha. A confirmação é compartilhada entre seus perfis vinculados.</p></section>;
}
