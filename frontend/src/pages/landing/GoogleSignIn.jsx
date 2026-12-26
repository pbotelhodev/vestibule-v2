import {useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import api from "../../services/api";
import {setSessionToken} from "../../services/authSession";
import {clearPersonalSpace} from "../../services/studentSpace";
import {checkoutAuthPath} from "../../services/checkout";
import {GOOGLE_FLOW_KEY as key,googleFlowContext,readGoogleCallback} from "../../services/googleFlow";
import {LEGAL_VERSION} from "../../services/legalVersion";
import AccountAccessNotice from "./AccountAccessNotice";
import {SignupPhoneField} from "../../components/ui/PhoneVerificationCard";


const field="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100";
const main="min-h-11 w-full rounded-xl bg-[#087E76] px-4 py-2 text-sm font-bold text-white hover:bg-[#076961] disabled:opacity-50";
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const message=e=>e.response?.data?.message||"Não foi possível entrar com Google. Tente novamente.";

function callback(){return readGoogleCallback(window.location.search,sessionStorage);}
export default function GoogleSignIn({returnTo,mode="login",callbackOnly=false}){
 const navigate=useNavigate();
 const [initial]=useState(callback),[available,setAvailable]=useState(false),[busy,setBusy]=useState(Boolean(initial)),[detail,setDetail]=useState(null),[error,setError]=useState(""),[name,setName]=useState(""),[password,setPassword]=useState(""),[terms,setTerms]=useState(false),[phoneProof,setPhoneProof]=useState(null),[accountAccess,setAccountAccess]=useState(null);
 const exchange=useRef(null),finishing=useRef(false);
 const {destination,signup}=googleFlowContext(initial,mode,returnTo);
 const buttonLabel=signup?"Cadastrar com Google":"Entrar com Google";
 function back(){window.location.replace(checkoutAuthPath(signup?"signup":"login",destination));}
 useEffect(()=>{let alive=true;api.get("/auth/google/status").then(r=>{if(alive)setAvailable(r.data.available===true);}).catch(()=>{});return()=>{alive=false;};},[]);
 useEffect(()=>{
  if(!initial)return;
  let alive=true;
  if(!exchange.current){
   sessionStorage.removeItem(key);
   // Remove the short-lived OAuth code from the address bar immediately.
   window.history.replaceState(window.history.state,"",window.location.pathname);
   exchange.current=(async()=>{
    if(initial.error||!initial.saved||!initial.code||initial.state!==initial.saved.state)throw new Error("Fluxo inválido");
    const {data}=await api.post("/auth/google/exchange",{code:initial.code,state:initial.state,verifier:initial.saved.verifier});
    return data;
   })();
  }
  exchange.current.then(data=>{
   if(!alive)return;
   if(data.token){clearPersonalSpace();setSessionToken(data.token);navigate(destination,{replace:true});return;}
   if(!["signup","link"].includes(data.flow)||typeof data.proof!=="string")throw new Error("Resposta inválida");
   setName(data.name||"");setDetail(data);
  }).catch(e=>{if(alive){const access=e.response?.data?.accountAccess;if(access?.supportToken)setAccountAccess(access);else setError(message(e));}}).finally(()=>{if(alive)setBusy(false);});
  return()=>{alive=false;};
 },[initial,navigate,destination]);
 async function begin(){
  if(busy||!available)return;setBusy(true);setError("");
  try{
   const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));
   const challenge=b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier))));
   const {data}=await api.post("/auth/google/start",{challenge});
   const url=new URL(data.url);
   if(url.origin!=="https://accounts.google.com"||url.pathname!=="/o/oauth2/v2/auth")throw new Error("URL inválida");
   sessionStorage.setItem(key,JSON.stringify({state:data.state,verifier,destination,mode:signup?"signup":"login"}));
   window.location.assign(url.href);
  }catch(e){setError(message(e));setBusy(false);}
 }
 async function finish(e){
  e.preventDefault();if(finishing.current||!detail)return;
  finishing.current=true;setBusy(true);setError("");
  try{
   const {data}=await api.post("/auth/google/complete",{proof:detail.proof,verifier:initial.saved.verifier,password,name,phoneProof,acceptedTerms:terms,termsVersion:LEGAL_VERSION});
   if(!data.token)throw new Error("Sessão indisponível");
   clearPersonalSpace();setSessionToken(data.token);navigate(destination,{replace:true});
  }catch(e){setError(message(e));}finally{setBusy(false);finishing.current=false;setPassword("");}
 }
 if(accountAccess)return <AccountAccessNotice access={accountAccess} onBack={()=>callbackOnly?back():setAccountAccess(null)}/>;
 return <div className="space-y-3">
  {!callbackOnly&&<div className="my-6 flex items-center gap-3 text-xs font-medium text-slate-400"><span className="h-px flex-1 bg-slate-200"/>ou<span className="h-px flex-1 bg-slate-200"/></div>}
  {detail?<form onSubmit={finish} className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/40 p-4"><h2 className="font-bold text-slate-900">{detail.flow==="link"?"Vincule sua conta Google":"Crie sua conta Vestibule"}</h2><p className="break-all text-xs text-slate-600">{detail.email}</p>
   {detail.flow==="link"?<><p className="text-xs text-slate-600">Confirme sua senha Vestibule uma única vez. Depois, entre diretamente com Google.</p><label className="block text-sm font-semibold">Senha atual<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} className={field}/></label></>:<>
    <label className="block text-sm font-semibold">Nome completo<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} className={field}/></label>
    <SignupPhoneField email={detail.email} onProof={setPhoneProof} disabled={busy}/>
    <label className="flex items-start gap-2 text-xs text-slate-600"><input type="checkbox" required checked={terms} onChange={e=>setTerms(e.target.checked)} className="mt-0.5 accent-teal-700"/><span>Li e aceito os <a href="/termos-e-privacidade#termos" target="_blank" rel="noopener noreferrer" className="font-bold text-teal-800 underline">Termos de uso</a> e confirmo a leitura da <a href="/termos-e-privacidade#privacidade" target="_blank" rel="noopener noreferrer" className="font-bold text-teal-800 underline">Política de privacidade</a>.</span></label>
   </>}
   <button type="submit" disabled={busy||(detail.flow==="signup"&&!terms)} className={main}>{busy?"Aguarde...":detail.flow==="link"?"Vincular e entrar":"Criar conta e entrar"}</button>
   <button type="button" disabled={busy} onClick={()=>{if(callbackOnly){back();return;}setDetail(null);setError("");}} className="text-xs font-semibold text-teal-800 underline">Cancelar</button>
  </form>:<button type="button" onClick={begin} disabled={busy||!available} aria-label={buttonLabel} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60">
   <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.38-.19-2.03H12v3.84h5.38a4.6 4.6 0 0 1-2 3.02v2.49h3.23c1.89-1.74 2.99-4.3 2.99-7.32Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.89 6.61-2.45l-3.23-2.49c-.89.6-2.04.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.06v2.56A9.99 9.99 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.39 13.89a6 6 0 0 1 0-3.78V7.55H3.06a10.01 10.01 0 0 0 0 8.9l3.33-2.56Z"/><path fill="#EA4335" d="M12 5.98c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a9.99 9.99 0 0 0-8.94 5.55l3.33 2.56C7.18 7.74 9.39 5.98 12 5.98Z"/></svg>{busy?"Conectando...":buttonLabel}</button>}
  {!available&&!busy&&!detail&&<p className="text-center text-xs text-slate-500">Acesso Google indisponível no momento.</p>}
  {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
  {callbackOnly&&!detail&&!busy&&<button type="button" onClick={back} className="block w-full text-center text-sm font-semibold text-teal-800 hover:underline">Voltar {signup?"ao cadastro":"ao login"}</button>}
 </div>;
}
