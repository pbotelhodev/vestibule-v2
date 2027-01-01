import SimulationSourceCredit from "../../components/ui/SimulationSourceCredit";
import {simulationDescriptionParts} from "../../services/simulationSourceCredit";
import {ArrowRight,Atom,BookOpenCheck,BookOpenText,Calculator,CalendarClock,CheckCircle2,Clock3,Cpu,FlaskConical,Globe2,Landmark,Languages,Lock,Microscope,Users,Brain} from "lucide-react";
import {Link} from "react-router-dom";
import MediaImage from "../../components/ui/MediaImage";
import {initials,subjectLabels,institutionMemberDisplayName,countLabel} from "./institutionTheme";
import {schoolSimulationCardState,schoolSimulationDuration} from "./schoolSimulationCardState.js";

const subjectVisual={
 MATEMATICA:[Calculator,"text-violet-600"],PORTUGUES:[BookOpenText,"text-rose-600"],FISICA:[Atom,"text-indigo-600"],
 QUIMICA:[FlaskConical,"text-teal-600"],BIOLOGIA:[Microscope,"text-lime-600"],GEOGRAFIA:[Globe2,"text-emerald-600"],
 HISTORIA:[Landmark,"text-amber-600"],INGLES:[Languages,"text-cyan-600"],ESPANHOL:[Languages,"text-orange-600"],
 FILOSOFIA:[Brain,"text-purple-600"],SOCIOLOGIA:[Users,"text-blue-600"],TECNOLOGIA:[Cpu,"text-sky-600"],GERAL:[BookOpenCheck,"text-slate-500"],
};
const statusVisual={
 available:{Icon:BookOpenCheck,badge:"bg-slate-100 text-slate-600 ring-slate-200"},
 progress:{Icon:Clock3,badge:"bg-[var(--inst-light)] text-[var(--inst-dark)] ring-[var(--inst-border)]"},
 done:{Icon:CheckCircle2,badge:"bg-emerald-50 text-emerald-700 ring-emerald-100"},
 upcoming:{Icon:CalendarClock,badge:"bg-amber-50 text-amber-800 ring-amber-100"},
 ended:{Icon:Lock,badge:"bg-slate-100 text-slate-600 ring-slate-200"},
};
const dateLabel=value=>value?new Date(value).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}):"";
const metric="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-3";
const action="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--inst-primary)]";

export default function SchoolSimulationCard({item,history=[]}){
 const state=schoolSimulationCardState(item,history);
 const {description,credits}=simulationDescriptionParts(item);
 const [Icon,iconColor]=subjectVisual[item.subject]||subjectVisual.GERAL;
 const {Icon:StatusIcon,badge}=statusVisual[state.kind];
 const CardIcon=state.disabled?Lock:Icon;
 const name=item.authorName?institutionMemberDisplayName({name:item.authorName,role:item.authorRole==="Professor(a)"?"TEACHER":undefined,jobTitle:item.authorJobTitle}):"Equipe pedagógica";
 return <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-[1.7rem] border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:border-[var(--inst-border)] hover:shadow-lg">
  <div className="flex min-h-12 min-w-0 items-start justify-between gap-2.5">
   <div className="flex min-w-0 items-center gap-2">
    <span className={"grid size-10 shrink-0 place-items-center rounded-2xl transition-transform group-hover:scale-105 "+(state.disabled?"text-slate-400":iconColor)}><CardIcon className="size-5"/></span>
    <div className="min-w-0 flex-1">
     <p title={item.origin} className="truncate text-[11px] font-medium text-slate-500">{item.origin}</p>
     {item.schoolExam&&<div className="mt-1 flex min-w-0 items-center gap-1.5">
      <span className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--inst-light)] text-[9px] font-bold text-[var(--inst-primary)]">{item.authorAvatarUrl?<MediaImage src={item.authorAvatarUrl} alt={"Foto de "+name} className="size-6 object-cover" fallback={initials(name)}/>:initials(name)}</span>
      <p title={name} className="min-w-0 truncate text-xs font-bold text-slate-800">{name}</p>
     </div>}
    </div>
   </div>
   <span className={"inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 "+badge}><StatusIcon size={13}/>{state.label}</span>
  </div>
  <div className="mt-5 min-w-0 flex-1">
   <div className="flex items-center gap-2"><span className="size-1.5 shrink-0 rounded-full bg-[var(--inst-primary)]"/><p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[var(--inst-primary)]">{subjectLabels[item.subject]||item.subject||"Geral"}</p></div>
   <h3 title={item.title} className="mt-2 line-clamp-2 wrap-break-word text-[1.05rem] font-bold leading-snug text-slate-950 sm:text-lg">{item.title}</h3>
   {(description||!credits.length)&&<p title={description} className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{description||"Avaliação disponível no acervo da sua escola."}</p>}
   <SimulationSourceCredit credits={credits} className="mt-2"/>
   {item.opensAt&&item.closesAt&&<div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs leading-5 text-slate-600">
    <p className="font-semibold text-slate-800">{state.kind==="upcoming"?"Abertura agendada":state.kind==="ended"?"Prazo encerrado":"Período de realização"}</p>
    <p>De {dateLabel(item.opensAt)} até {dateLabel(item.closesAt)}</p>
    {item.deadlineAt&&state.kind==="progress"&&<p className="font-medium">Seu prazo: {dateLabel(item.deadlineAt)}</p>}
   </div>}
  </div>
  <div className="mt-auto pt-5">
   <dl className="grid grid-cols-2 gap-2.5">
    <div className={metric}><dt className="text-xs font-bold text-slate-500">Questões</dt><dd className="mt-1 text-base font-bold tabular-nums text-slate-950">{countLabel(item.questions)}</dd></div>
    <div className={metric}><dt className="text-xs font-bold text-slate-500">Tempo</dt><dd className="mt-1 wrap-break-word text-base font-bold tabular-nums text-slate-950">{schoolSimulationDuration(item)}</dd></div>
   </dl>
   <div className="mt-4">
    {state.disabled?<button type="button" disabled className={action+" cursor-not-allowed bg-slate-100 text-slate-500"}>{state.button}</button>:<Link to={state.href} className={action+" cursor-pointer bg-[image:var(--inst-card-gradient)] text-[var(--inst-accent-fg)] hover:brightness-95 hover:shadow-md"}>{state.button}<ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5"/></Link>}
   </div>
  </div>
 </article>;
}
