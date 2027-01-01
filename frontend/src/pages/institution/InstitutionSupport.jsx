import {useEffect,useRef,useState} from "react";
import {useLocation} from "react-router-dom";
import {ArrowLeft,LifeBuoy,Plus,RefreshCw,ChevronRight} from "lucide-react";
import {institutionApi,institutionError} from "./institutionAuth";
import {PageTitle,Notice,Empty,panel,field,primary,secondary} from "./InstitutionUI";
import {useInfiniteList} from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import DataSkeleton from "../../components/ui/DataSkeleton";
import ActionSpinner from "../../components/ui/ActionSpinner";
import SupportThread from "../../components/ui/SupportThread";
import TicketProtocol from "../../components/ui/TicketProtocol";
import {ticketProtocol} from "../../services/ticketProtocol";
import {EvidencePicker} from "../../components/ui/SupportEvidence";
import {supportCategoryTitle,institutionSupportSubjectsForRole,supportGuidance} from "../../services/supportCategories";
const endpoint="/institution/support",statuses={OPEN:"Aberto",IN_PROGRESS:"Em atendimento",RESOLVED:"Concluído"},date=v=>v?new Date(v).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"";
export default function InstitutionSupport({member}){
 const location=useLocation(),subjects=institutionSupportSubjectsForRole(member?.role),preselected=supportCategoryTitle(new URLSearchParams(location.search).get("suporte"),"INSTITUICAO");
 const [status,setStatus]=useState(""),[selected,setSelected]=useState(null),[show,setShow]=useState(false),[title,setTitle]=useState(""),[description,setDescription]=useState(""),[images,setImages]=useState([]),[busy,setBusy]=useState(false),[reading,setReading]=useState(false),[threadBusy,setThreadBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const requestRef=useRef(null),sendingRef=useRef(false);
 const list=useInfiniteList({api:institutionApi,path:endpoint,params:{status},errorText:institutionError,identityKey:member?.id});
 useEffect(()=>{if(preselected&&institutionSupportSubjectsForRole(member?.role).includes(preselected)){setTitle(preselected);setShow(true);}},[preselected,member?.role]);
 async function create(e){
  e.preventDefault();if(sendingRef.current||busy||reading||!subjects.includes(title))return;
  const payload={title,description:description.trim(),attachments:images};
  const signature=JSON.stringify(payload);
  if(requestRef.current?.signature!==signature){
   const key=globalThis.crypto?.randomUUID?.()||Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("");
   requestRef.current={signature,key};
  }
  sendingRef.current=true;setBusy(true);setError("");setNotice("");
  try{
   const {data}=await institutionApi.post(endpoint,{...payload,clientRequestId:requestRef.current.key});
   if(!data?.item?.id)throw Error("O servidor não confirmou o protocolo.");
   requestRef.current=null;setTitle("");setDescription("");setImages([]);setShow(false);setStatus("");setSelected(data.item);
   list.reload();setNotice("Chamado registrado. Acompanhe as respostas neste protocolo.");
  }catch(e){
   setError(!e.response||e.response.status>=500?"Não foi possível confirmar o protocolo. Tente novamente sem alterar os dados; o mesmo envio não criará outro chamado.":institutionError(e));
  }finally{sendingRef.current=false;setBusy(false);}
 }
 function back(){if(threadBusy)return;setSelected(null);list.reload();setNotice("");}
 if(selected){return <div className="space-y-5"><PageTitle title="Detalhes do chamado" description="Visível à sua conta institucional e à equipe de atendimento." back={back}/>{notice&&<Notice success>{notice}</Notice>}<section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-900">{selected.title}</h2><p className="mt-1 text-xs text-slate-500">Aberto em {date(selected.createdAt)} · {statuses[selected.status]}</p></div><TicketProtocol id={selected.id}/></div><div className="mt-4 rounded-xl bg-slate-50 p-4"><h3 className="text-sm font-semibold">Descrição original</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{selected.description}</p></div><div className="mt-4"><SupportThread api={institutionApi} endpoint={endpoint+"/"+encodeURIComponent(selected.id)+"/messages"} viewer="INSTITUTION" initialEvidence={selected.attachments} onBusyChange={setThreadBusy}/></div><button className={secondary+" mt-4"} disabled={threadBusy} onClick={back}><ArrowLeft size={16}/> Voltar aos chamados</button></section></div>;}
 return <div className="space-y-5"><PageTitle title="Suporte institucional" description="Abra e acompanhe os seus chamados. Outros membros da instituição não acessam a conversa; a equipe autorizada do Vestibule pode atendê-la." action={<button type="button" className={primary} disabled={busy||reading} onClick={()=>{setShow(v=>!v);setError("");}}><Plus size={16}/> Abrir chamado</button>}/>{notice&&<Notice success>{notice}</Notice>}{error&&<Notice>{error}</Notice>}
 {show&&<form onSubmit={create} className={panel+" space-y-4"}><h2 className="font-semibold text-slate-800">Novo chamado</h2><label className="block text-xs font-semibold text-slate-600">Assunto<select required className={field} value={title} onChange={e=>setTitle(e.target.value)} disabled={busy}><option value="">Selecione o assunto</option>{subjects.map(x=><option key={x}>{x}</option>)}</select></label><label className="block text-xs font-semibold text-slate-600">Como podemos ajudar?{title&&<span className="mt-1 block text-xs font-normal text-slate-500">{supportGuidance(title)}</span>}<textarea required rows={4} minLength={3} maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} disabled={busy} className={field}/></label><p className="text-xs text-slate-500">Não inclua senhas, códigos, documentos, notas, textos de redações ou dados pessoais de estudantes. Se anexar imagem, oculte dados de terceiros.</p><EvidencePicker images={images} onChange={setImages} disabled={busy} onBusyChange={setReading}/><div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy||reading} className={secondary} onClick={()=>setShow(false)}>Cancelar</button><button type="submit" className={primary} disabled={busy||reading||!subjects.includes(title)||description.trim().length<3}>{busy&&<ActionSpinner label="Registrando chamado"/>}Enviar chamado</button></div></form>}
 <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3 mb-4"><h2 className="font-semibold text-slate-900">Meus chamados</h2><div className="flex flex-wrap items-end gap-2"><label className="text-xs font-semibold text-slate-600">Situação<select value={status} onChange={e=>setStatus(e.target.value)} className={field}><option value="">Todas</option>{Object.entries(statuses).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><button type="button" onClick={list.reload} disabled={list.loading} className={secondary} aria-label="Atualizar chamados"><RefreshCw size={16}/></button></div></div>
 {list.loading?<DataSkeleton label="Carregando chamados"/>:list.error?<Notice>{list.error} <button type="button" onClick={list.reload} className="underline">Tentar novamente</button></Notice>:list.items.length?<div className="divide-y divide-slate-100">{list.items.map(t=><button key={t.id} className="flex w-full min-w-0 flex-wrap items-center justify-between gap-3 py-4 text-left hover:bg-slate-50" onClick={()=>{setSelected(t);setError("");setNotice("");}}><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold text-slate-900">{t.title}</p><p className="mt-1 text-xs text-slate-500">{date(t.updatedAt||t.createdAt)} · {statuses[t.status]}</p></div><code className="text-xs font-semibold text-teal-800">{ticketProtocol(t.id)}</code><ChevronRight size={16} className="text-slate-400"/></button>)}</div>:<Empty icon={LifeBuoy} title="Nenhum chamado nesta etapa" subtitle="Abra uma solicitação para falar com a equipe."/>}<InfiniteListFooter list={list} buttonClass={secondary}/></section></div>;
}
