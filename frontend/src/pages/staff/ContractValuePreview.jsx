import {institutionContractPricing} from "../../services/institutionContractPricing";
const money=cents=>(cents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export default function ContractValuePreview({monthlyCents,billingCycle,seatLimit}){
  const quote=institutionContractPricing(monthlyCents,billingCycle,seatLimit);
  if(!quote)return null;
  const cycle=quote.months===12?"ano":"mês";
  return <div aria-live="polite" className="min-w-0 rounded-xl border border-teal-100 bg-teal-50/80 p-4 sm:col-span-2">
    <p className="text-xs font-semibold text-teal-800">Estimativa da proposta {cycle==="ano"?"anual":"mensal"}</p>
    <div className="mt-2 grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-slate-600">Valor por aluno / {cycle}</p><p className="mt-1 break-words text-lg font-bold text-[#17332f]">{money(quote.perStudentCents)}</p></div>{quote.totalCents!==null?<div><p className="text-xs text-slate-600">Total estimado para {quote.seats.toLocaleString("pt-BR")} alunos / {cycle}</p><p className="mt-1 break-words text-lg font-bold text-teal-800">{money(quote.totalCents)}</p></div>:<p className="self-center text-xs text-slate-500">Informe a quantidade de alunos para calcular o total.</p>}</div>
    <p className="mt-3 text-xs leading-5 text-slate-600">{cycle==="ano"?money(quote.monthlyCents)+" × 12 meses por aluno. ":""}A previsão não limita matrículas. A cobrança futura acompanha os alunos ativos. Não gera cobrança.</p>
  </div>;
}
