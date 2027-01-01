import {useState} from "react";
import {KeyRound,ShieldCheck} from "lucide-react";
import {institutionPasswordChange,institutionError} from "./institutionAuth";
import {themeVariables} from "./institutionTheme";

const field="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100";
export default function RequiredPasswordChange({onSessionEnd,onLogout}){
 const [currentPassword,setCurrentPassword]=useState(""),[newPassword,setNewPassword]=useState(""),[confirmPassword,setConfirmPassword]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e){
  e.preventDefault();if(busy)return;setError("");
  if(newPassword===currentPassword){setError("Escolha uma senha diferente da temporária.");return;}
  if(newPassword!==confirmPassword){setError("As senhas não coincidem.");return;}
  setBusy(true);
  try{await institutionPasswordChange({currentPassword,newPassword,confirmPassword});setCurrentPassword("");setNewPassword("");setConfirmPassword("");onSessionEnd();}
  catch(e){setError(institutionError(e));}
  finally{setBusy(false);}
 }
 return <main style={themeVariables("teal")} className="grid min-h-dvh place-items-center bg-slate-50 p-4"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
  <div className="grid size-12 place-items-center rounded-xl bg-teal-50 text-teal-700"><ShieldCheck size={26}/></div>
  <h1 className="mt-4 text-2xl font-bold text-slate-900">Troque sua senha temporária</h1>
  <p className="mt-2 text-sm leading-6 text-slate-600">Para proteger sua instituição, defina uma senha exclusiva antes de acessar o painel. Você entrará novamente com a nova senha.</p>
  <form onSubmit={submit} className="mt-5 space-y-4">
   <label className="block text-sm font-semibold text-slate-700">Senha temporária<input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} className={field} required autoComplete="current-password" maxLength={72}/></label>
   <label className="block text-sm font-semibold text-slate-700">Nova senha<input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} className={field} autoComplete="new-password" required minLength={8} maxLength={72}/></label>
   <label className="block text-sm font-semibold text-slate-700">Confirme a nova senha<input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className={field} autoComplete="new-password" required minLength={8} maxLength={72}/></label>
   {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
   <button type="submit" disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"><KeyRound size={18}/>{busy?"Salvando...":"Alterar senha e entrar novamente"}</button>
   <button type="button" disabled={busy} onClick={onLogout} className="min-h-11 w-full rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Sair</button>
  </form>
 </section></main>;
}