import {useId} from "react";
import {CalendarDays} from "lucide-react";
const presets=[7,14,30,60,90];
import {trialDurationDays} from "./trialDuration";
export default function TrialDurationPicker({value,onChange,disabled=false,optional=true,startsOnApproval=false,compact=false}){
 const name=useId(),days=trialDurationDays(value),choices=optional?["none",...presets,"custom"]:[...presets,"custom"];
 return <fieldset disabled={disabled} className="min-w-0">
  <legend className="text-sm font-semibold text-slate-700">Período de teste {optional?"(opcional)":""}</legend>
  {optional&&<p className="mt-1 text-xs leading-5 text-slate-500">O teste gratuito libera os recursos institucionais disponíveis sem alterar o contrato.</p>}
  <div className="mt-2 flex flex-wrap gap-2">{choices.map(option=><label key={option} className={"flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold "+(value.choice===String(option)?"border-teal-600 bg-teal-50 text-teal-800":"border-slate-200 bg-white text-slate-600 hover:border-teal-300")}><input className="accent-teal-700" type="radio" name={name} value={option} checked={value.choice===String(option)} onChange={e=>onChange({...value,choice:e.target.value})}/>{option==="none"?"Sem teste":option==="custom"?"Personalizado":option+" dias"}</label>)}</div>
  {value.choice==="custom"&&<label className="mt-3 block text-sm font-semibold text-slate-700">Dias (1 a 365)<input required className="mt-1 block min-h-11 w-full max-w-40 rounded-xl border border-slate-300 px-3 text-sm" type="number" min="1" max="365" step="1" value={value.custom} onChange={e=>onChange({...value,custom:e.target.value})}/></label>}
  {!compact&&<p className="mt-3 flex items-start gap-2 rounded-xl border border-teal-100 bg-teal-50 p-3 text-xs leading-5 text-teal-900"><CalendarDays size={16} className="mt-0.5 shrink-0"/>{days===0?"Cadastro sem período de teste. Nenhuma contratação ou cobrança automática.":Number.isFinite(days)?(startsOnApproval?"O teste começa após a aprovação e dura ":"O teste começa no momento da concessão e dura ")+days+" "+(days===1?"dia.":"dias.")+" Ao terminar, a instituição escolhe os recursos que deseja contratar.":optional?"Informe um período válido de 1 a 365 dias ou selecione Sem teste.":"Selecione a duração. O teste é concedido uma única vez e não inicia cobrança."}</p>}
 </fieldset>;
}
