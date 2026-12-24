import { useState } from "react";
import { Mail, LoaderCircle } from "lucide-react";

export default function EmailChangeButton({api,endpoint,staff=false,className=""}){
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(null);
 async function send(){
  if(busy)return;
  setBusy(true);setNotice(null);
  try{
   await api.post(endpoint,{});
   setNotice({ok:true,text:staff?"Link enviado ao e-mail atual do aluno. Ele próprio fará a troca.":"Link enviado ao seu e-mail atual. Abra a mensagem para continuar."});
  }catch(e){setNotice({ok:false,text:e.response?.data?.message||"Não foi possível enviar a confirmação."});}
  finally{setBusy(false);}
 }
 return <div className="mt-2 space-y-1.5">
  <button type="button" disabled={busy} onClick={send} className={"inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-2.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50 "+className}>{busy?<LoaderCircle className="size-3.5 animate-spin"/>:<Mail className="size-3.5"/>}{busy?"Enviando…":staff?"Enviar link de troca":"Solicitar troca de e-mail"}</button>
  {notice&&<p role={notice.ok?"status":"alert"} className={"text-xs leading-5 "+(notice.ok?"text-teal-700":"text-rose-700")}>{notice.text}</p>}
 </div>;
}
