import {useEffect,useState} from "react";
import {Check,ChevronLeft,ChevronRight,FilePlus2,RefreshCw,ShieldCheck} from "lucide-react";
import {institutionApi,institutionError} from "./institutionAuth";
import {Badge,Field,Notice,PageTitle,SectionTitle,field,panel,primary,secondary} from "./InstitutionUI";
import {countLabel,dateLabel,moneyLabel} from "./institutionTheme";
import {contractedModuleLabels,moduleLabels,selectedSources,sourceIds,sourceLabels,selectModule,selectSource} from "../../services/institutionContract";

const explicitModules=ids=>[...new Set([...(ids||[]).filter(k=>!sourceIds.includes(k)),...selectedSources(ids||[])])];
const optional=value=>String(value||"").trim()||null;
export function InstitutionAccount(){
 const [state,setState]=useState({loading:true,account:null,error:""}),[revision,setRevision]=useState(0);
 const [responsibleName,setResponsibleName]=useState(""),[phone,setPhone]=useState(""),[city,setCity]=useState("");
 const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState(null);
 useEffect(()=>{
  const controller=new AbortController();
  institutionApi.get("/institution/account",{signal:controller.signal}).then(({data})=>{
   if(controller.signal.aborted)return;
   setState({account:data,loading:false,error:""});
   setResponsibleName(data.contact?.responsibleName||"");setPhone(data.contact?.phone||"");setCity(data.contact?.city||"");
  }).catch(e=>{if(!controller.signal.aborted)setState({loading:false,account:null,error:institutionError(e)});});
  return()=>controller.abort();
 },[revision]);
 function reload(){setState({loading:true,account:null,error:""});setRevision(n=>n+1);setFeedback(null);}
 async function save(e){
  e.preventDefault();if(busy||!state.account)return;
  setBusy(true);setFeedback(null);
  try{
   const {data}=await institutionApi.patch("/institution/account",{version:state.account.contact.version,responsibleName:optional(responsibleName),phone:optional(phone),city:optional(city)});
   if(!data.contact)throw Error("O servidor não confirmou a alteração.");
   setState(s=>({...s,account:{...s.account,contact:data.contact}}));setResponsibleName(data.contact.responsibleName||"");setPhone(data.contact.phone||"");setCity(data.contact.city||"");setFeedback({success:true,message:"Dados da instituição atualizados."});
  }catch(e){setFeedback({message:institutionError(e),conflict:e.response?.status===409});}
  finally{setBusy(false);}
 }
 const account=state.account,contact=account?.contact,institution=account?.institution;
 return <div className="space-y-6"><PageTitle title="Dados da instituição" description="Atualize os contatos que a Vestibule utiliza para atender sua instituição."/>
  {state.loading?<section className={panel}><div role="status" className="h-28 animate-pulse rounded-xl bg-slate-100"/></section>:state.error?<Notice>{state.error} <button type="button" className="font-semibold underline" onClick={reload}>Tentar novamente</button></Notice>:account&&<div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,.82fr)]">
   <section className={panel}><SectionTitle title="Dados para contato" subtitle="Estas informações podem ser alteradas pelo gestor."/>
    <form onSubmit={save} className="grid gap-4"><Field label="Responsável institucional"><input className={field} maxLength={180} value={responsibleName} onChange={e=>setResponsibleName(e.target.value)} placeholder="Nome do responsável"/></Field>
     <Field label="Cidade / UF"><input className={field} maxLength={120} value={city} onChange={e=>setCity(e.target.value)} placeholder="Ex.: Montes Claros / MG"/></Field>
     <Field label="Telefone / WhatsApp"><input className={field} type="tel" maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="(00) 00000-0000"/></Field>
     {feedback&&<Notice success={feedback.success}>{feedback.message}{feedback.conflict&&<button type="button" className="ml-2 font-semibold underline" onClick={reload}>Atualizar dados</button>}</Notice>}
     <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" className={secondary} disabled={busy} onClick={reload}><RefreshCw size={15}/> Atualizar</button><button type="submit" className={primary} disabled={busy||optional(responsibleName)===(contact?.responsibleName??null)&&optional(phone)===(contact?.phone??null)&&optional(city)===(contact?.city??null)}><Check size={16}/>{busy?"Salvando…":"Salvar alterações"}</button></div>
    </form>
   </section>
   <section className={panel}><SectionTitle title="Identificação oficial" subtitle="Identificadores vinculados ao cadastro e contrato."/><dl className="divide-y divide-slate-100 text-sm">{[["Nome cadastral",institution.name],["E-mail cadastral",institution.email],["CNPJ",contact.cnpj],["Código institucional",institution.code]].map(([label,value])=><div key={label} className="flex flex-wrap items-center justify-between gap-2 py-3.5"><dt className="text-slate-500">{label}</dt><dd className="break-all font-semibold text-slate-800">{value||"—"}</dd></div>)}</dl><div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--inst-border)] bg-[var(--inst-light)] p-3 text-xs leading-5 text-[var(--inst-muted)]"><ShieldCheck size={17} className="shrink-0"/>Para alterar os identificadores oficiais, fale com o comercial da Vestibule. A identidade visual pode ser ajustada no menu de personalização.</div></section>
  </div>}
 </div>;
}
export function InstitutionAddenda({contract,refresh}){
 const current=explicitModules(contract.moduleIds),limit=Number(contract.seatLimit);
 const [seats,setSeats]=useState(Number.isFinite(limit)&&limit>0?String(limit):""),[modules,setModules]=useState(current),[reason,setReason]=useState("");
 const [page,setPage]=useState(1),[revision,setRevision]=useState(0),[response,setResponse]=useState({page:0,revision:-1,data:null,error:""});
 const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState(null);
 const loading=response.page!==page||response.revision!==revision,data=loading?null:response.data;
 useEffect(()=>{const controller=new AbortController();institutionApi.get("/institution/contract-addenda",{signal:controller.signal,params:{page}}).then(({data})=>{if(!controller.signal.aborted)setResponse({page,revision,data,error:""});}).catch(e=>{if(!controller.signal.aborted)setResponse({page,revision,data:null,error:institutionError(e)});});return()=>controller.abort();},[page,revision]);
 const pending=(data?.pending||0)>0,disabled=loading||!!response.error||pending||!contract.active||!Number.isSafeInteger(limit)||limit<1||busy;
 const changed=Number(seats)>limit||modules.some(id=>!current.includes(id));
 function toggle(id){
  if(current.includes(id))return;
  setModules(previous=>sourceIds.includes(id)?selectSource(previous,id):selectModule(previous,id));
 }
 function reload(){setPage(1);setRevision(n=>n+1);refresh?.();}
 async function submit(e){
  e.preventDefault();if(disabled||!changed)return;setFeedback(null);
  if(!Number.isSafeInteger(Number(seats))||Number(seats)<limit||Number(seats)>100000||!reason.trim()){setFeedback({message:"Confira a nova capacidade e informe o motivo do aditivo."});return;}
  if(!window.confirm("Enviar a solicitação de aditivo para análise? Os recursos e o contrato atual não serão alterados agora."))return;
  setBusy(true);
  try{
   const {data:result}=await institutionApi.post("/institution/contract-addenda",{seatLimit:Number(seats),moduleIds:explicitModules(modules),requestReason:reason.trim()});
   if(result.request?.status!=="PENDING")throw Error("O envio não foi confirmado. Atualize o histórico.");
   setFeedback({success:true,message:"Solicitação de aditivo enviada! Aguarde a análise da Vestibule."});setReason("");setSeats(String(limit));setModules(current);reload();
  }catch(e){setFeedback({message:institutionError(e)});if(e.response?.status===409)reload();}
  finally{setBusy(false);}
 }
 const last=Math.max(1,Math.ceil((data?.total||0)/(data?.pageSize||20)));
 return <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,.85fr)]">
  <section className={panel}><SectionTitle title="Solicitar aditivo de contrato" subtitle="Amplie a capacidade ou adicione recursos ao seu plano vigente." action={<FilePlus2 className="size-5 text-[var(--inst-muted)]"/>}/>
   {!contract.active?<p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Para ajustar um contrato sem vigência, entre em contato com o comercial.</p>:pending?<p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Há uma solicitação pendente. Aguarde a análise antes de enviar outro aditivo.</p>:null}
   <form onSubmit={submit} className="grid gap-4">
    <Field label={"Capacidade proposta (atual: "+countLabel(limit)+")"}><input className={field} type="number" min={Math.max(limit||1,1)} max={100000} step={1} required disabled={disabled} value={seats} onChange={e=>setSeats(e.target.value)}/></Field>
    <fieldset disabled={disabled} className="space-y-2"><legend className="mb-2 text-xs font-semibold text-slate-700">Recursos desejados · os atuais serão preservados</legend>
     {Object.entries(moduleLabels).map(([id,label])=><div key={id} className="rounded-xl border border-slate-200 p-3"><label className="flex items-center gap-3 text-sm text-slate-700"><input type="checkbox" className="size-4 accent-[var(--inst-primary)]" checked={modules.includes(id)} onChange={()=>toggle(id)} disabled={current.includes(id)||disabled}/><span className="min-w-0 flex-1 font-medium">{label}</span>{current.includes(id)&&<span className="text-[10px] font-semibold text-slate-500">Contratado</span>}</label>
      {id==="simulados"&&modules.includes(id)&&<div className="mt-3 space-y-2 border-t border-slate-100 pl-7 pt-3">{sourceIds.map(source=><label key={source} className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" className="size-3.5 accent-[var(--inst-primary)]" checked={selectedSources(modules).includes(source)} onChange={()=>toggle(source)} disabled={current.includes(source)||disabled}/>{sourceLabels[source]} {current.includes(source)&&<span className="ml-auto text-[10px] text-slate-500">Contratado</span>}</label>)}</div>}
     </div>)}
    </fieldset>
    <Field label="Motivo da alteração"><textarea className={field+" min-h-24 resize-y"} maxLength={500} required disabled={disabled} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Ex.: abertura de novas turmas ou necessidade de novos recursos."/></Field>
    <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">A solicitação será analisada pelo comercial. O preço final será negociado e confirmado pelo administrador; o contrato só será alterado após a aprovação. Não há cobrança automática.</p>
    {feedback&&<Notice success={feedback.success}>{feedback.message}</Notice>}
    <button type="submit" className={primary} disabled={disabled||!changed||!reason.trim()}><FilePlus2 size={16}/>{busy?"Enviando…":"Solicitar aditivo"}</button>
   </form>
  </section>
  <section className={panel}><SectionTitle title="Histórico de aditivos" subtitle="Acompanhe solicitações enviadas e respostas." action={<button className={secondary+" !min-h-8 !px-2"} type="button" disabled={loading} onClick={reload} aria-label="Atualizar solicitações"><RefreshCw size={15}/></button>}/>
   {loading?<div role="status" className="h-28 animate-pulse rounded-xl bg-slate-100"/>:response.error?<Notice>{response.error} <button type="button" className="font-semibold underline" onClick={reload}>Tentar novamente</button></Notice>:!data?.items?.length?<div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">Nenhum aditivo solicitado.</div>:<div className="space-y-3">{data.items.map(item=><article key={item.id} className="rounded-xl border border-slate-200 p-3.5"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-500">{dateLabel(item.createdAt)}</span><Badge value={item.status}/></div><p className="mt-2 text-sm font-semibold text-slate-800">{countLabel(item.payload.seatLimit)} estudantes</p><p className="mt-1 text-xs leading-5 text-slate-600">{contractedModuleLabels(item.payload.moduleIds).join(" • ")||"Nenhum recurso"}</p><p className="mt-3 whitespace-pre-wrap break-words text-xs leading-5 text-slate-500">{item.payload.requestReason}</p>{item.reason&&<p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs leading-5 text-rose-800"><strong>Motivo da decisão:</strong> {item.reason}</p>}{item.approvedProfile&&<p className="mt-3 rounded-lg bg-[var(--inst-light)] p-2.5 text-xs font-semibold text-[var(--inst-muted)]">Valor mensal por aluno aprovado: {moneyLabel(item.approvedProfile.pricePerStudentCents)}</p>}</article>)}{last>1&&<div className="flex justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500"><button type="button" className={secondary} disabled={page<=1} onClick={()=>setPage(n=>n-1)}><ChevronLeft size={15}/></button><span className="self-center">Página {page} de {last}</span><button type="button" className={secondary} disabled={page>=last} onClick={()=>setPage(n=>n+1)}><ChevronRight size={15}/></button></div>}</div>}
  </section>
 </div>;
}
