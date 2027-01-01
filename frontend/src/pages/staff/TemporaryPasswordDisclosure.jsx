import {useEffect,useRef,useState} from "react";
import {Copy,KeyRound,Check,ExternalLink} from "lucide-react";
import {institutionLoginDisclosureUrl} from "../../services/institutionHost";

export default function TemporaryPasswordDisclosure({credentials,onDone}){
 const dialog=useRef(null),secretRef=useRef(null);
 const loginUrl=institutionLoginDisclosureUrl(credentials.institutionCode);
 const [copied,setCopied]=useState(false);
 useEffect(()=>{dialog.current?.showModal();},[]);
 async function copy(){
  try{await navigator.clipboard.writeText(credentials.temporaryPassword);setCopied(true);}
  catch{secretRef.current?.select();}
 }
 return <dialog data-staff-modal="compact" ref={dialog} onCancel={e=>e.preventDefault()} aria-labelledby="temporary-password-title" className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-6 shadow-2xl backdrop:bg-slate-950/50">
  <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><KeyRound size={22}/></span><h2 id="temporary-password-title" className="text-xl font-bold text-slate-900">Senha temporária gerada</h2></div>
  <p className="mt-4 text-sm leading-6 text-slate-600">Repasse ao responsável da instituição por um canal seguro. A senha será exibida apenas nesta tela e deverá ser trocada no primeiro acesso.</p>
  {loginUrl&&<div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-3"><p className="text-sm font-semibold text-teal-900">Endereço correto para o primeiro acesso</p><a href={loginUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1.5 break-all text-sm font-semibold text-teal-800 underline">{loginUrl}<ExternalLink size={14} className="shrink-0"/></a><p className="mt-1 text-xs leading-5 text-teal-800">Use este login institucional com o e-mail master cadastrado; o login principal é destinado aos alunos.</p></div>}
  <label className="mt-4 block text-sm font-semibold text-slate-700" htmlFor="temporary-password-value">Senha temporária</label>
  <div className="mt-2 flex gap-2"><input ref={secretRef} id="temporary-password-value" autoComplete="off" readOnly value={credentials.temporaryPassword} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-sm"/><button type="button" onClick={copy} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal-200 px-3 text-sm font-semibold text-teal-800">{copied?<Check size={16}/>:<Copy size={16}/>} {copied?"Copiada":"Copiar"}</button></div>
  {credentials.temporaryPasswordExpiresAt&&<p className="mt-3 text-xs text-slate-500">Válida até {new Date(credentials.temporaryPasswordExpiresAt).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"})} (horário de Brasília).</p>}
  <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-medium leading-5 text-amber-900">Ao concluir, não será possível recuperar esta senha. Se necessário, gere outra no gerenciamento de acesso.</p>
  <div className="mt-5 flex justify-end"><button type="button" onClick={onDone} className="min-h-11 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white">Concluir</button></div>
 </dialog>;
}