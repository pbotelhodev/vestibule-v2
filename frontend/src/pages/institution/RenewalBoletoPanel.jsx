import {useState} from "react";
import {Copy,FileText,Mail,RefreshCw,ExternalLink,ShieldCheck} from "lucide-react";
import DataSkeleton from "../../components/ui/DataSkeleton";
import {renewalMoney,renewalError} from "../../services/institutionRenewal";
import {boletoStatusLabels,safeSandboxBoletoUrl,boletoLine,brasiliaDay} from "../../services/institutionRenewalBoleto";
const primary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45";
const date=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value.slice(0,10))?value.slice(0,10).split("-").reverse().join("/"):"—";
function EmailBoleto({api,path,disabled}){
 const [preview,setPreview]=useState(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(""),[notice,setNotice]=useState(null),[unavailable,setUnavailable]=useState(false);
 async function load(){if(busy||disabled)return;setBusy("preview");setPreview(null);setConfirmed(false);setNotice(null);
  try{const {data}=await api.get(path+"/email-preview");
   if(!data.available){setUnavailable(true);setNotice({error:false,text:"O envio de e-mail não está disponível no momento."});return;}
   const p=data.preview;if(!p||typeof p.to!=="string"||typeof p.subject!=="string"||typeof p.text!=="string"||typeof p.previewToken!=="string")throw Error("A prévia não foi confirmada pelo servidor.");
   setPreview(p);
  }catch(e){setNotice({error:true,text:renewalError(e)});}finally{setBusy("");}
 }
 async function send(){if(!preview||!confirmed||busy||disabled)return;setBusy("send");setNotice(null);
  try{const {data}=await api.post(path+"/email-send",{confirmed:true,previewToken:preview.previewToken});if(data?.sent!==true)throw Error("O envio não foi confirmado. Confira antes de repetir.");setNotice({error:false,text:data.duplicate?"Este e-mail já havia sido encaminhado. Nenhuma duplicação foi realizada.":"O envio do e-mail de teste foi confirmado pelo servidor."});setPreview(null);setConfirmed(false);}
  catch(e){setNotice({error:true,text:renewalError(e)});}finally{setBusy("");}
 }
 return <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5"><h4 className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Mail size={17}/>E-mail institucional</h4><p className="text-xs leading-5 text-slate-600">Prévia para o endereço institucional confirmado pelo servidor. Nada é enviado sem sua aprovação explícita.</p>
 {!preview&&!unavailable&&<button type="button" disabled={Boolean(busy)||disabled} className={secondary} onClick={load}>{busy?"Carregando...":"Preparar e-mail de boleto"}</button>}
 {preview&&<><dl className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs"><div><dt className="font-semibold text-slate-500">Destinatário institucional</dt><dd className="break-all text-slate-800">{preview.to}</dd></div><div><dt className="font-semibold text-slate-500">Assunto</dt><dd className="break-words text-slate-800">{preview.subject}</dd></div><div><dt className="font-semibold text-slate-500">Mensagem exata</dt><dd className="whitespace-pre-wrap break-words text-slate-800">{preview.text}</dd></div></dl><label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1 accent-teal-700" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={Boolean(busy)||disabled}/>Revisei esta mensagem, o destinatário e autorizo o envio deste boleto de teste.</label><div className="flex gap-2"><button type="button" className={primary} disabled={!confirmed||Boolean(busy)||disabled} onClick={send}>{busy?"Enviando...":"Enviar e-mail de teste"}</button><button type="button" className={secondary} disabled={Boolean(busy)} onClick={()=>{setPreview(null);setConfirmed(false);}}>Cancelar</button></div></>}
 {notice&&<p role={notice.error?"alert":"status"} className={"rounded-lg p-2 text-xs "+(notice.error?"bg-rose-50 text-rose-800":"bg-teal-50 text-teal-800")}>{notice.text}</p>}</div>;
}
export default function RenewalBoletoPanel({state,item,staffAdmin=false,api,path,onMutation,disabled=false}){
 const [dueDate,setDueDate]=useState(()=>brasiliaDay(1)),[confirmed,setConfirmed]=useState(false),[feedback,setFeedback]=useState(""),[copied,setCopied]=useState(false);
 const {boleto,available,loading,error,busy,mutate,reload}=state;
 const awaiting=item.status==="AWAITING_PAYMENT",proofAttached=item.documents?.some(doc=>doc.kind==="PAYMENT_PROOF");
 const url=safeSandboxBoletoUrl(boleto?.bankSlipUrl),line=boletoLine(boleto?.identificationField);
 if(loading)return <section aria-label="Consulta de boleto"><DataSkeleton compact label="Consultando cobrança institucional"/></section>;
 if(error)return <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Não foi possível conferir a situação da cobrança. As ações de pagamento manual ficam bloqueadas até verificar. <button className="font-bold underline" type="button" onClick={reload}>Tentar novamente</button></div>;
 if(!boleto&&(!available||!staffAdmin||!awaiting||proofAttached))return null;
 async function create(e){e.preventDefault();if(!staffAdmin||!awaiting||!available||boleto||proofAttached||busy||disabled||!confirmed||!dueDate)return;setFeedback("");try{const data=await mutate("create",{confirmed:true,dueDate});setConfirmed(false);void onMutation?.(data);}catch(e){setFeedback(renewalError(e));}}
 async function reconcile(){if(!staffAdmin||!boleto||busy||disabled)return;setFeedback("");try{const data=await mutate("reconcile",{});void onMutation?.(data);}catch(e){setFeedback(renewalError(e));}}
 async function copy(){if(!line)return;try{await navigator.clipboard.writeText(line);setCopied(true);}catch{setCopied(false);setFeedback("Selecione a linha digitável e copie manualmente.");}}
 const payable=boleto?.status==="PENDING",hasLink=payable&&Boolean(url||line);
 return <section aria-label="Boleto de teste Asaas" className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
  <header className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="flex items-center gap-2 font-semibold text-slate-900"><FileText size={18}/>Boleto Asaas</h3><p className="mt-1 text-xs leading-5 text-slate-600">Ambiente SANDBOX · somente homologação/teste. Não é cobrança real. Não pague com dinheiro real. Este boleto não gera nota fiscal automaticamente.</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">TESTE</span></header>
  {!boleto?<form className="space-y-3" onSubmit={create}><p className="text-sm font-semibold text-slate-800">Valor aprovado: {renewalMoney(item.proposal?.totalCents)}</p><label className="block text-sm font-semibold text-slate-700">Vencimento do boleto de teste<input className="mt-1 min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm" type="date" min={brasiliaDay()} max={brasiliaDay(365)} value={dueDate} onChange={e=>{setDueDate(e.target.value);setConfirmed(false);}} disabled={Boolean(busy)||disabled} required/></label><label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={Boolean(busy)||disabled} className="mt-1 accent-teal-700"/>Confirmo a geração de um boleto de teste com o valor aprovado e o vencimento indicado. Nenhum e-mail será enviado automaticamente.</label><button type="submit" className={primary} disabled={!confirmed||!dueDate||Boolean(busy)||disabled}>{busy?"Gerando...":"Gerar boleto de teste"}</button></form>:<>
   <div className="grid gap-2 sm:grid-cols-3"><div><p className="text-xs text-slate-500">Situação</p><p className="mt-1 text-sm font-semibold text-slate-800">{boletoStatusLabels[boleto.status]}</p></div><div><p className="text-xs text-slate-500">Valor</p><p className="mt-1 text-sm font-semibold text-slate-800">{renewalMoney(boleto.amountCents)}</p></div><div><p className="text-xs text-slate-500">Vencimento</p><p className="mt-1 text-sm font-semibold text-slate-800">{date(boleto.dueDate)}</p></div></div>
   {hasLink&&<div className="space-y-3">{url&&<a href={url} target="_blank" rel="noopener noreferrer" className={secondary}>Abrir boleto de teste <ExternalLink size={15}/></a>}{line&&<div><label htmlFor={"boleto-line-"+item.id} className="text-xs font-semibold text-slate-600">Linha digitável (teste)</label><div className="mt-1 flex flex-wrap gap-2"><input id={"boleto-line-"+item.id} value={line} readOnly onFocus={e=>e.target.select()} className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs"/><button type="button" className={secondary} onClick={copy}><Copy size={16}/>{copied?"Copiada":"Copiar"}</button></div>{copied&&<span role="status" className="text-xs text-teal-800">Linha digitável copiada.</span>}</div>}</div>}
   {payable&&!hasLink&&<p className="text-sm text-amber-900">O boleto ainda não possui link ou linha digitável verificados. Solicite atualização à equipe.</p>}
   {["CREATING","UNCERTAIN","REVIEW"].includes(boleto.status)&&<p className="rounded-lg bg-white p-3 text-xs leading-5 text-amber-900"><ShieldCheck className="mr-1 inline size-4"/>Não gere outro boleto nem realize pagamento manual. Aguarde a conciliação do registro existente.</p>}
   {boleto.status==="PAID"&&<p className="rounded-lg bg-teal-50 p-3 text-sm font-semibold text-teal-900">Pagamento de teste confirmado pelo gateway. A vigência segue o registro do servidor.</p>}
   {staffAdmin&&boleto.status!=="PAID"&&<button type="button" className={secondary} disabled={Boolean(busy)||disabled} onClick={reconcile}><RefreshCw size={16}/>{busy?"Consultando...":"Consultar situação no Asaas"}</button>}
   {!staffAdmin&&<button type="button" className={secondary} onClick={()=>{reload();void onMutation?.();}} disabled={Boolean(busy)||disabled}><RefreshCw size={16}/>Atualizar situação</button>}
   {staffAdmin&&payable&&url&&<EmailBoleto api={api} path={path} disabled={Boolean(busy)||disabled}/>}
 </>}
 {feedback&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{feedback}</p>}
 </section>;
}
