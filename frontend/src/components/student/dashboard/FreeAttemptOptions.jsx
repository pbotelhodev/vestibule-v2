import { Link } from "react-router-dom";
import { ArrowRight, CirclePlay, CreditCard, Megaphone } from "lucide-react";

export default function FreeAttemptOptions({ showAd = false, quota }) {
  return <section aria-label="Opções de tentativas extras" className={"grid gap-3 "+(showAd?"xl:grid-cols-[minmax(0,.72fr)_minmax(0,1.28fr)]":"")}>
    {showAd && <article className="flex min-w-0 flex-col justify-center rounded-2xl border border-violet-100 bg-violet-50/75 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-800"><Megaphone className="size-4" aria-hidden="true"/>Publicidade</div>
      <h2 className="mt-2 text-lg font-bold leading-tight text-blue-950">Mais preparação com o Vestibule Pro.</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">Simulados distintos ilimitados, análise por matéria e uma experiência sem anúncios.</p><p className="mt-3 text-xl font-bold text-violet-800">R$ 29 <span className="text-xs font-medium text-slate-500">/mês</span></p><Link to="/planos" state={{view:"pro"}} className="mt-3 inline-flex w-fit items-center gap-2 rounded-lg bg-violet-700 px-3 py-2 text-sm font-bold text-white hover:bg-violet-800">Conhecer o Pro <ArrowRight className="size-4"/></Link><p className="mt-3 text-[10px] text-slate-500">Publicidade do Vestibule. Anúncios de parceiros em breve.</p>
    </article>}
    <article className="min-w-0 rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="text-base font-bold text-blue-950">Quer fazer mais simulados?</h2><p className="mt-1 text-xs leading-5 text-slate-500">{quota?.remaining===0?"Sua cota mensal Free terminou.":"Continue praticando além da cota mensal Free."} Conheça as opções de acesso.</p></div>
        <Link to="/planos" state={{view:"pro"}} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-violet-700 hover:underline">Conhecer Pro <ArrowRight className="size-4"/></Link>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-violet-100 bg-violet-50/55 p-3">
          <div className="flex items-start justify-between gap-1.5"><CirclePlay className="size-5 shrink-0 text-violet-700"/><span className="rounded-full bg-violet-100 px-2 py-1 text-[10px] font-bold text-violet-800">Em breve</span></div>
          <h3 className="mt-2 text-sm font-bold text-blue-950">Ver anúncio de 1 min</h3>
          <p className="mt-1 text-xs font-medium text-violet-800">+1 tentativa de simulado</p>
          <button type="button" disabled aria-label="Ver anúncio de um minuto, integração pendente" className="mt-3 w-full cursor-not-allowed rounded-lg border border-violet-100 bg-white px-3 py-2 text-xs font-semibold text-slate-500">Indisponível no momento</button>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-start justify-between gap-1.5"><CreditCard className="size-5 shrink-0 text-violet-700"/><span className="rounded-full bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700">Em breve</span></div>
          <h3 className="mt-2 text-sm font-bold text-blue-950">Comprar tentativa</h3>
          <p className="mt-1 text-xs font-medium text-violet-800">R$ 5 por tentativa</p>
          <button type="button" disabled aria-label="Comprar tentativa por cinco reais, pagamentos em breve" className="mt-3 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500">Pagamento em breve</button>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">No Pro, faça simulados distintos sem limite mensal de tentativas. As opções avulsas ainda não concedem créditos nem efetuam cobranças.</p>
    </article>
  </section>;
}
