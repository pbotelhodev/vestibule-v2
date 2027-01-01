import {useState} from "react";
import {Link} from "react-router-dom";
import {ArrowRight,CheckCircle2,Clock3,FilePlus2} from "lucide-react";
import {contractedModuleLabels,moduleLabels,selectedSources,sourceLabels,selectModule,selectSource} from "../../services/institutionContract";
import {institutionApi,institutionError} from "./institutionAuth";
import {Notice,SectionTitle,panel,primary} from "./InstitutionUI";
import ActionSpinner from "../../components/ui/ActionSpinner";
const formatDate=value=>value&&Number.isFinite(+new Date(value))?new Date(value).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"—";
const supported=Object.entries(moduleLabels).filter(([id])=>id!=="redacao_ia");
const moduleDescriptions={simulados:"Acervos de simulados da plataforma e da instituição.",provas:"Aplicação de avaliações.",relatorios:"Indicadores pedagógicos e desempenho.",questoes:"Banco de questões.",redacao:"Correção pela equipe pedagógica."};
export function TrialBanner({contract,member,section}){
 const trial=contract?.trial;
 if(!trial||trial.status==="NONE"||(trial.status==="EXPIRED"&&contract.paidActive))return null;
 const active=trial.status==="ACTIVE",requested=Boolean(trial.requestedAt),destination=!active&&requested?"renovacoes":"contrato";
 return <aside aria-label="Período de teste" className={"mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 sm:p-4 "+(active?"border-[var(--inst-border)] bg-[var(--inst-light)]":"border-amber-200 bg-amber-50")}><div className="flex min-w-0 flex-1 items-start gap-3"><Clock3 size={20} className={"mt-0.5 shrink-0 "+(active?"text-[var(--inst-primary)]":"text-amber-700")}/><div className="min-w-0"><p className="text-sm font-bold text-slate-900">{active?"Período de teste ativo · "+trial.remainingDays+" "+(trial.remainingDays===1?"dia restante":"dias restantes"):"Seu período de teste terminou"}</p><p className="mt-1 text-xs leading-5 text-slate-600">{active?(contract.paidActive?"Recursos adicionais em teste até ":"Acesso gratuito aos recursos disponíveis até ")+formatDate(trial.endsAt)+" (Brasília). O teste não gera cobrança automática.":trial.requestedAt?"Recursos solicitados à equipe comercial. Acompanhe proposta e documentos em Renovações; seus dados foram preservados.":member.role==="TEACHER"?"Os dados foram preservados. Fale com a administração da instituição sobre a contratação.":"Escolha os recursos que deseja contratar. Seus dados foram preservados, sem cobrança automática."}</p></div></div>{member.role!=="TEACHER"&&section!==destination&&<Link to={"/instituicao/"+destination} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[var(--inst-muted)] ring-1 ring-inset ring-slate-200">{requested&&!active?"Acompanhar renovação":active?"Ver detalhes":member.role==="ADMIN"?"Escolher recursos":"Consultar recursos"}<ArrowRight size={14}/></Link>}</aside>;
}
function Check({label,description,checked,onChange,disabled}){
 return <label className={"flex cursor-pointer items-start gap-2 rounded-xl border p-3 "+(checked?"border-[var(--inst-border)] bg-[var(--inst-light)]":"border-slate-200 bg-white")}><input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} className="mt-0.5 size-4 shrink-0 accent-[var(--inst-primary)]"/><span><span className="block text-sm font-semibold text-slate-800">{label}</span>{description&&<span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>}</span></label>;
}
export function TrialResourceSelection({contract,member,refresh}){
 const trial=contract?.trial;
 const [ids,setIds]=useState([]),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState(null),[sent,setSent]=useState(null);
 if(!trial||trial.status!=="EXPIRED"||(contract.paidActive&&!trial.requestedAt&&!sent))return null;
 const requested=sent||trial.requestedAt&&trial;
 const canRequest=member.role==="ADMIN"&&!contract.paidActive&&!requested;
 async function send(e){
  e.preventDefault();if(busy||!canRequest||!ids.length)return;
  setBusy(true);setFeedback(null);
  try{const {data}=await institutionApi.post("/institution/trial/selection",{moduleIds:ids});if(!data?.trial?.requestedAt)throw new Error("A seleção não foi confirmada. Atualize os dados antes de tentar novamente.");setSent(data.trial);void refresh();}
  catch(error){setFeedback(institutionError(error));}
  finally{setBusy(false);}
 }
 return <section className={panel} aria-label="Escolha dos recursos após o teste"><SectionTitle title={requested?"Recursos solicitados após o teste":"Escolha o que deseja manter"} subtitle="Após o teste gratuito, solicite os módulos de interesse para nossa equipe comercial."/>
  {requested?<div role="status" className="rounded-xl border border-[var(--inst-border)] bg-[var(--inst-light)] p-4"><p className="flex items-center gap-2 text-sm font-bold text-slate-800"><CheckCircle2 size={17} className="text-[var(--inst-primary)]"/>Seleção enviada em {formatDate(requested.requestedAt)}</p><p className="mt-2 text-sm text-slate-700">{contractedModuleLabels(requested.selectedModuleIds||[]).join(" • ")||"Nenhum recurso selecionado."}</p><p className="mt-2 text-xs leading-5 text-slate-600">A solicitação não inicia contrato ou cobrança. Acompanhe a proposta e os documentos em Renovações. Se desejar ajustar os recursos, fale com nossa equipe comercial.</p><Link to="/instituicao/renovacoes" className={primary+" mt-3"}>Acompanhar renovação <ArrowRight size={16}/></Link></div>:canRequest?<form className="space-y-4" onSubmit={send}><fieldset disabled={busy}><legend className="mb-2 text-sm font-semibold text-slate-800">Recursos de interesse</legend><div className="grid gap-2 sm:grid-cols-2">{supported.map(([id,label])=><div key={id} className={id==="simulados"?"sm:col-span-2":""}><Check label={label} description={moduleDescriptions[id]} checked={ids.includes(id)} onChange={()=>setIds(old=>selectModule(old,id))} disabled={busy}/>{id==="simulados"&&ids.includes(id)&&<div className="mt-2 grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">{Object.entries(sourceLabels).map(([source,title])=><Check key={source} label={title} checked={selectedSources(ids).includes(source)} onChange={()=>setIds(old=>selectSource(old,source))} disabled={busy}/>)}</div>}</div>)}</div></fieldset>
   <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">O preço será negociado com o comercial. Nenhuma contratação ou cobrança automática será realizada. A proposta e os documentos ficarão disponíveis em Renovações. Os recursos ficam disponíveis após a confirmação do novo contrato.</p>{feedback&&<Notice>{feedback}</Notice>}<button className={primary} type="submit" disabled={busy||!ids.length}><FilePlus2 size={16}/>{busy?"Enviando...":"Enviar seleção ao comercial"}{busy&&<ActionSpinner label="Enviando seleção"/>}</button>
  </form>:<p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">Apenas o administrador da instituição pode enviar a seleção.</p>}
 </section>;
}
