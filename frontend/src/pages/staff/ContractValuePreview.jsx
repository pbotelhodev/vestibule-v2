import {pricingEstimate} from "../../services/institutionPricing";
const money=cents=>Number.isSafeInteger(cents)?(cents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}):"—";
export default function ContractValuePreview({terms,monthlyCents,billingCycle,seatLimit}){
 const quote=pricingEstimate(terms||{pricePerStudentCents:monthlyCents,billingCycle},seatLimit);
 if(!quote)return null;
 const cycle=quote.months===12?"ano":"mês";
 return <div aria-live="polite" className="min-w-0 rounded-xl border border-teal-100 bg-teal-50/80 p-4 sm:col-span-2">
  <p className="text-xs font-semibold text-teal-800">Estimativa da proposta {quote.months===12?"anual":"mensal"}</p>
  {!quote.fixed&&<p className="mt-2 text-xs text-slate-600">Valor bruto por aluno / {cycle}: <strong>{money(quote.unitCycle)}</strong></p>}
  {quote.fixed?<div className="mt-2"><p className="text-xs text-slate-600">Valor anual final</p><p className="mt-1 break-words text-xl font-bold text-teal-800">{money(quote.net)}</p></div>:quote.gross!==null?<dl className="mt-2 grid gap-3 sm:grid-cols-3"><div><dt className="text-xs text-slate-600">Valor bruto / {cycle}</dt><dd className="mt-1 break-words text-lg font-semibold text-[#17332f]">{money(quote.gross)}</dd></div><div><dt className="text-xs text-slate-600">Desconto / {cycle}</dt><dd className="mt-1 break-words text-lg font-semibold text-[#17332f]">{money(quote.discount)}</dd></div><div><dt className="text-xs text-slate-600">Total líquido / {cycle}</dt><dd className="mt-1 break-words text-lg font-bold text-teal-800">{money(quote.net)}</dd></div></dl>:<p className="mt-2 text-xs text-slate-500">Informe a previsão de alunos para calcular bruto, desconto e total líquido.</p>}
  <p className="mt-3 text-xs leading-5 text-slate-600">{quote.fixed?"Total anual fixo; não varia com o número de alunos.":"A previsão não limita matrículas. O total acompanha os alunos ativos."} Não gera cobrança automática.</p>
 </div>;
}
