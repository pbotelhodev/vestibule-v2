import {pricingPayload} from "../../services/institutionPricing";
import ContractValuePreview from "./ContractValuePreview";
const field="mt-1.5 min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-50";
export default function ContractPricingFields({value,onChange,billingCycle,seatLimit,disabled=false,required=false,legacyLead=false}){
 const change=(key,v)=>onChange(key==="pricingMode"&&v==="FIXED_ANNUAL"?{...value,pricingMode:v,discountMode:"NONE",percent:"",discount:""}:{...value,[key]:v});
 const mode=billingCycle==="annual"?value.pricingMode:"PER_STUDENT",parsed=pricingPayload(value,billingCycle,{required,seatLimit});
 const fixed=mode==="FIXED_ANNUAL",cycle=billingCycle==="annual"?"anual":"mensal";
 return <fieldset className="min-w-0 space-y-3 rounded-xl border border-slate-200 p-4 sm:col-span-2" disabled={disabled}>
  <legend className="px-1 text-sm font-semibold text-slate-700">Condições de preço</legend>
  {billingCycle==="annual"&&<label className="block text-sm font-semibold text-slate-700">Modelo de preço anual<select className={field} value={mode} onChange={e=>change("pricingMode",e.target.value)}><option value="PER_STUDENT">Por aluno</option><option value="FIXED_ANNUAL">Total anual fixo da instituição</option></select></label>}
  <label className="block text-sm font-semibold text-slate-700">{fixed?"Valor anual final da instituição (R$)":"Valor bruto mensal por aluno (R$)"}<input type="text" inputMode="decimal" className={field} value={fixed?value.fixed:value.unit} required={required||fixed} onChange={e=>change(fixed?"fixed":"unit",e.target.value)} placeholder="0,00" maxLength={24}/></label>
  {legacyLead&&<p className="text-xs leading-5 text-slate-500">O valor preenchido pela proposta já inclui o desconto original. Sem novo desconto, o valor é preservado.</p>}
  {!fixed&&<><label className="block text-sm font-semibold text-slate-700">Desconto {cycle}<select className={field} value={value.discountMode} onChange={e=>change("discountMode",e.target.value)}><option value="NONE">Sem desconto</option><option value="PERCENT">Percentual (%)</option><option value="MONEY">Valor fixo (R$)</option></select></label>
  {value.discountMode!=="NONE"&&<label className="block text-sm font-semibold text-slate-700">{value.discountMode==="PERCENT"?"Percentual de desconto (%)":"Valor do desconto no ciclo (R$)"}<input type="text" inputMode="decimal" className={field} required value={value.discountMode==="PERCENT"?value.percent:value.discount} onChange={e=>change(value.discountMode==="PERCENT"?"percent":"discount",e.target.value)} placeholder={value.discountMode==="PERCENT"?"10,00":"0,00"} maxLength={24}/></label>}</>}
  {fixed&&<p className="text-xs leading-5 text-slate-500">Valor final fechado, sem desconto adicional.</p>}
  {parsed.payload?<ContractValuePreview terms={{...parsed.payload,billingCycle}} seatLimit={seatLimit}/>:<p role="status" className="text-xs leading-5 text-slate-500">{parsed.error}</p>}
 </fieldset>;
}
