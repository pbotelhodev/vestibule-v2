import {useState} from "react";
import {CheckCircle2,Clock3} from "lucide-react";
import {staffApi} from "../../services/staffAuth";
import {contractedModuleLabels} from "../../services/institutionContract";
import ActionSpinner from "../../components/ui/ActionSpinner";
const dateTime=value=>value&&Number.isFinite(+new Date(value))?new Date(value).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"—";
import TrialDurationPicker from "./TrialDurationPicker";
import {trialDurationDays} from "./trialDuration";
const button="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-50";
export default function StaffInstitutionTrial({profile,staffRole,institution,path,onChanged}){
 const trial=profile.trial||{status:"NONE"};
 const [duration,setDuration]=useState({choice:"",custom:""}),[busy,setBusy]=useState(false),[error,setError]=useState(""),[submitted,setSubmitted]=useState(false);
 const days=trialDurationDays(duration);
 const valid=Number.isInteger(days)&&days>=1&&days<=365;
 const paidContract=profile.planStatus==="ACTIVE"&&new Date(profile.planEndsAt)>new Date();
 const eligible=trial.status==="NONE"&&staffRole==="ADMIN"&&institution.status==="ACTIVE"&&!paidContract;
 async function submit(e){
  e.preventDefault();if(!eligible||!valid||busy||submitted)return;
  setBusy(true);setError("");
  try{await staffApi.patch(path+"/trial",{durationDays:days});setSubmitted(true);onChanged("Período de teste concedido sem cobrança.");}
  catch(err){setError(err?.response?.data?.message||"Não foi possível conceder o período de teste. Atualize e tente novamente.");}
  finally{setBusy(false);}
 }
 const selection=contractedModuleLabels(trial.selectedModuleIds||[]);
 return <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6" aria-label="Período de teste institucional">
  <header className="mb-4 flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800"><Clock3 size={20}/></span><div><h2 className="font-semibold text-[#17332f]">Período de teste</h2><p className="mt-1 text-xs leading-5 text-slate-500">Acesso temporário aos recursos institucionais disponíveis, sem cobrança ou alteração de contratos.</p></div></div><span className={"rounded-full px-3 py-1 text-xs font-semibold "+(trial.status==="ACTIVE"?"bg-teal-50 text-teal-800":trial.status==="EXPIRED"?"bg-amber-50 text-amber-800":"bg-slate-100 text-slate-600")}>{trial.status==="ACTIVE"?"Em teste":trial.status==="EXPIRED"?"Teste encerrado":"Não concedido"}</span></header>
  {trial.status!=="NONE"?<div className="space-y-3"><dl className="grid gap-3 sm:grid-cols-2"><div><dt className="text-xs text-slate-500">Início (Brasília)</dt><dd className="mt-1 font-semibold text-slate-800">{dateTime(trial.startsAt)}</dd></div><div><dt className="text-xs text-slate-500">Término (Brasília)</dt><dd className="mt-1 font-semibold text-slate-800">{dateTime(trial.endsAt)}</dd></div></dl>{trial.status==="ACTIVE"&&<p className="text-sm font-semibold text-teal-800">{trial.remainingDays} {trial.remainingDays===1?"dia restante":"dias restantes"}</p>}
   {trial.status==="EXPIRED"&&<div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">{trial.requestedAt?<><p className="flex items-center gap-2 font-semibold text-slate-800"><CheckCircle2 size={16} className="text-teal-700"/>Recursos solicitados em {dateTime(trial.requestedAt)}</p><p className="mt-2 leading-6">{selection.length?selection.join(" • "):"Nenhum recurso selecionado."}</p><p className="mt-2 text-xs">A seleção não ativa um contrato. Negocie e registre as condições no fluxo comercial.</p></>:"A instituição ainda não enviou a seleção de recursos. Dados preservados; não haverá contratação automática."}</div>}
  </div>:eligible?<form onSubmit={submit} className="space-y-4"><TrialDurationPicker value={duration} onChange={setDuration} disabled={busy||submitted} optional={false}/>{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}<button type="submit" disabled={busy||!valid||submitted} className={button}>{busy?"Concedendo...":"Conceder teste gratuito"}{busy&&<ActionSpinner label="Concedendo período de teste"/>}</button>
  </form>:<p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">{staffRole!=="ADMIN"?"Somente o administrador do Vestibule pode conceder o período de teste.":paidContract?"Já existe contrato vigente ou futuro. O teste não pode sobrepor esse contrato.":"Ative a instituição para conceder o período de teste."}</p>}
 </section>;
}
