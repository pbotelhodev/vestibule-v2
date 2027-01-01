import BrandLoading from "../../components/ui/Loading";
import ActionSpinner from "../../components/ui/ActionSpinner";
import { useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Link } from "react-router-dom";
import { loginStudent, registerStudent, selectStudentAccount } from "../../services/authServices";
import { LEGAL_VERSION } from "../../services/legalVersion";
import {SignupPhoneField} from "../../components/ui/PhoneVerificationCard";
import AccountAccessNotice from "./AccountAccessNotice";

const field="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const action="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 text-sm font-bold text-white hover:bg-[#076961] disabled:cursor-not-allowed disabled:opacity-60";

export default function CheckoutAccount({onAuthenticated}) {
  const [mode,setMode]=useState("login"),[data,setData]=useState({email:"",password:"",name:"",confirmePass:""});
  const [phoneProof,setPhoneProof]=useState(null);
  const [visible,setVisible]=useState(false),[terms,setTerms]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [choices,setChoices]=useState(null),[access,setAccess]=useState(null);
  const guard=useRef(false),register=mode==="signup";
  const change=(key,value)=>{if(key==="email")setPhoneProof(null);setData(previous=>({...previous,[key]:value}));};
  const reset=next=>{setPhoneProof(null);setMode(next);setData(previous=>({...previous,password:"",confirmePass:""}));setChoices(null);setAccess(null);setError("");setNotice("");setVisible(false);setTerms(false)};
  const report=(e,fallback)=>{
    const a=e.response?.data?.accountAccess;
    if(e.response?.status===403&&["PENDING","SUSPENDED"].includes(a?.status)&&typeof a.supportToken==="string")setAccess(a);
    else setError(e.response?.data?.message||fallback);
  };
  async function submit(event){
    event.preventDefault();if(guard.current)return;
    if(register&&!terms){setError("Confirme os termos de uso e a política de privacidade.");return;}
    if(register&&data.password!==data.confirmePass){setError("As senhas não coincidem.");return;}
    guard.current=true;setBusy(true);setError("");setNotice("");
    const email=data.email.trim(),password=data.password;let created=false;
    try{
      if(register){await registerStudent({name:data.name,email,password,confirmePass:data.confirmePass,phoneProof,acceptedTerms:true,termsVersion:LEGAL_VERSION});created=true;setMode("login");}
      const result=await loginStudent({email,password});
      if(result.choices){
        const personal=result.choices.find(choice=>choice.type==="individual");
        if(personal){await selectStudentAccount(personal.grant);onAuthenticated();}
        else if(result.canCreateIndividual)setChoices(result);
        else setError("Não encontramos uma conta individual disponível para esta assinatura.");
      }
      else if(result.token)onAuthenticated();
      else throw new Error("Sessão indisponível.");
    }catch(e){if(created)setNotice("Sua conta foi criada. Entre para continuar.");report(e,register&&!created?"Não foi possível criar a conta. Tente novamente.":"Não foi possível entrar. Tente novamente.");}
    finally{setData(previous=>({...previous,password:"",confirmePass:""}));setBusy(false);guard.current=false;}
  }
  const alert=error&&<p role="alert" className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-800 sm:col-span-2">{error}</p>;
  if(busy&&!register)return <BrandLoading label="Entrando"/>;
  if(access)return <div className="mt-4"><AccountAccessNotice access={access} onBack={()=>reset("login")}/></div>;
  if(choices)return <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <h3 className="font-bold text-[#102b3b]">Crie sua conta Vestibule</h3>
    <p className="text-sm leading-6 text-slate-600">Para assinar um plano, você precisa de uma conta individual do Vestibule.</p>
    {choices.canCreateIndividual&&<button type="button" disabled={busy} onClick={()=>reset("signup")} className={action}>Criar conta individual <ArrowRight className="size-4"/></button>}
    {choices.canCreateIndividual&&<p className="text-xs text-slate-500">Use a senha da sua conta existente.</p>}
    {alert}<button type="button" disabled={busy} onClick={()=>reset("login")} className="text-sm font-semibold text-teal-800 hover:underline">Voltar ao login</button>
  </div>;
  return <div className="mt-4 rounded-2xl border border-slate-200 bg-[#f7fbfa] p-4 sm:p-5">
    <p className="text-sm leading-6 text-slate-600">Entre ou crie sua conta individual para continuar sem sair da assinatura.</p>
    <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Acesso à conta">
      {[["login","Já tenho conta"],["signup","Criar conta"]].map(([id,label])=><button key={id} type="button" disabled={busy} aria-pressed={mode===id} onClick={()=>reset(id)} className={"min-h-10 rounded-lg px-2 text-xs font-bold sm:text-sm "+(mode===id?"bg-[#073D3B] text-white":"text-slate-600 hover:bg-teal-50")}>{label}</button>)}
    </div>
    <form onSubmit={submit} autoComplete="on" className="mt-4 grid gap-x-3 gap-y-3 sm:grid-cols-2">
      {register&&<label className="block min-w-0 text-xs font-semibold text-slate-700">Nome completo<input required minLength={2} maxLength={120} autoComplete="name" value={data.name} onChange={e=>change("name",e.target.value)} className={field}/></label>}
      <label className="block min-w-0 text-xs font-semibold text-slate-700">E-mail<input required type="email" maxLength={254} autoComplete="email" value={data.email} onChange={e=>change("email",e.target.value)} className={field}/></label>
      <label className="block min-w-0 text-xs font-semibold text-slate-700">Senha<span className="relative block"><input required type={visible?"text":"password"} autoComplete={register?"new-password":"current-password"} minLength={register?8:undefined} maxLength={72} value={data.password} onChange={e=>change("password",e.target.value)} className={field+" pr-11"}/><button type="button" aria-label={visible?"Ocultar senha":"Mostrar senha"} onClick={()=>setVisible(value=>!value)} className="absolute inset-y-0 right-1 flex w-10 items-center justify-center text-slate-500 hover:text-teal-800">{visible?<EyeOff className="size-4"/>:<Eye className="size-4"/>}</button></span></label>
      {register?<><label className="block min-w-0 text-xs font-semibold text-slate-700">Confirmar senha<input required type={visible?"text":"password"} minLength={8} maxLength={72} autoComplete="new-password" value={data.confirmePass} onChange={e=>change("confirmePass",e.target.value)} className={field}/></label>
        <p className="text-xs leading-5 text-slate-500 sm:col-span-2">Se você já tem uma conta escolar neste e-mail, use a mesma senha.</p>
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-600 sm:col-span-2">
          <label className="flex items-start gap-2"><input type="checkbox" required checked={terms} onChange={e=>setTerms(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-teal-700"/><span>Li e aceito os <a href="/termos-e-privacidade#termos" target="_blank" rel="noopener noreferrer" className="font-bold text-teal-800 underline">Termos de uso</a> e confirmo a leitura da <a href="/termos-e-privacidade#privacidade" target="_blank" rel="noopener noreferrer" className="font-bold text-teal-800 underline">Política de privacidade</a>.</span></label>
        </div>
      </>:<Link to="/credenciais/recuperar" target="_blank" rel="noopener noreferrer" className="self-center text-xs font-semibold text-teal-800 hover:underline sm:col-span-1">Esqueci minha senha</Link>}
      {register&&<SignupPhoneField email={data.email} onProof={setPhoneProof} disabled={busy}/>}
      {notice&&<p role="status" className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800 sm:col-span-2">{notice}</p>}
      {alert}
      <button type="submit" disabled={busy||(register&&!terms)} className={action+(register?" sm:col-span-2":"")}>{busy?"Aguarde...":register?"Criar conta e continuar":"Entrar e continuar"}{busy&&register?<ActionSpinner label="Criando conta"/>:<ArrowRight className="size-4"/>}</button>
    </form>
    <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><LockKeyhole className="size-3.5 shrink-0"/> Nenhuma cobrança é feita ao entrar ou criar uma conta.</p>
  </div>;
}
