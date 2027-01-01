import ActionSpinner from "./ActionSpinner";
import {useState,useEffect} from "react";
import { CheckCircle2, Mail } from "lucide-react";
import api from "../../services/api";
import {getMe} from "../../services/authServices";

export default function EmailVerificationCard({student,setStudent,onVerified,compact=false,showChange=false,inline=false}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const verified=Boolean(student?.emailVerifiedAt);
 async function requestChange(){if(busy)return;setBusy(true);setMessage("");setError("");try{const {data}=await api.post("/student/email-change",{});if(!data.sent)throw Error();setMessage("Confira a mensagem no endereço atual para iniciar a troca.");}catch(e){setError(e.response?.data?.message||"Não foi possível solicitar a troca de e-mail.");}finally{setBusy(false);}}
 useEffect(()=>{
  const refresh=()=>{if(!verified&&document.visibilityState==="visible")getMe().then(row=>{if(row.emailVerifiedAt&&row.id===student?.id){setStudent?.(row);onVerified?.(row);}}).catch(()=>{});};
  window.addEventListener("focus",refresh);return()=>window.removeEventListener("focus",refresh);
 },[student?.id,verified,setStudent,onVerified]);
 async function send(){
  if(busy||verified)return;setBusy(true);setMessage("");setError("");
  try{const {data}=await api.post("/auth/email-verification/request",{});if(data.verified){const row=await getMe();setStudent?.(row);onVerified?.(row);setMessage("E-mail já verificado.");}else if(data.sent)setMessage("Confira a caixa de entrada e abra o link de confirmação. Ele é válido por 24 horas.");else throw Error();}
  catch(e){setError(e.response?.data?.message||"Não foi possível solicitar a confirmação. Tente novamente.");}finally{setBusy(false);}
 }
 if(inline)return <div className="min-w-0 space-y-1.5">
  <div className="flex items-center justify-between gap-1 text-xs font-semibold text-slate-600"><span>E-mail</span><span className={verified?"inline-flex items-center gap-1 text-emerald-700":"font-medium text-amber-700"}>{verified?<><CheckCircle2 size={12}/>Verificado</>:"Pendente"}</span></div>
  <div className="flex min-h-10 items-center break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">{student?.email||"Não informado"}</div>
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
   {!verified&&<button type="button" disabled={busy} onClick={send} className="cursor-pointer text-teal-800 hover:underline disabled:opacity-60">{busy?"Aguarde…":"Confirmar e-mail"}{busy&&<ActionSpinner label="Enviando confirmação"/>}</button>}
   {showChange&&<button type="button" disabled={busy} onClick={requestChange} className="cursor-pointer text-slate-600 hover:text-teal-800 hover:underline disabled:opacity-60">Alterar e-mail</button>}
  </div>
  {message&&<p role="status" className="text-xs leading-5 text-emerald-700">{message}</p>}{error&&<p role="alert" className="text-xs leading-5 text-rose-700">{error}</p>}
 </div>;
 return <section className={compact?"mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3":"min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"}>
 <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><h3 className="flex items-center gap-2 font-semibold text-slate-900">{verified?<CheckCircle2 size={17} className="text-emerald-600"/>:<Mail size={17} className="text-teal-700"/>}{verified?"E-mail verificado":"Confirme seu e-mail"}</h3><p className="mt-1 break-all text-xs leading-5 text-slate-500">{student?.email}</p></div>{!verified&&<button type="button" disabled={busy} onClick={send} className="min-h-10 rounded-lg border border-teal-200 bg-teal-50 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60">{busy?"Enviando...":"Enviar link"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button>}</div>
 {!verified&&<p className="mt-2 text-xs leading-5 text-slate-600">Proteja seu acesso confirmando a caixa de entrada. Sua conta permanece disponível enquanto isso.</p>}
 {showChange&&<button type="button" disabled={busy} onClick={requestChange} className="mt-2 text-xs font-semibold text-teal-800 underline">Alterar e-mail</button>}{message&&<p role="status" className="mt-2 text-xs font-semibold text-emerald-700">{message}</p>}{error&&<p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{error}</p>}</section>;
}
