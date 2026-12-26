import { createElement } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { userPlansData } from "../../services/userPlans";
import { withReferral } from "../../services/referral";
import { usePublicFeatures } from "../../services/usePublicFeatures";

const variants = {
  Free: { accent: "text-[#7C3AED]", line: "bg-[#7C3AED]", border: "border-violet-200", button: "bg-violet-600 text-white hover:bg-violet-700" },
  Pro: { accent: "text-[#2563EB]", line: "bg-[#2563EB]", border: "border-blue-200", button: "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100" },
  Premium: { accent: "text-teal-800", line: "bg-[#14B8A6]", border: "border-teal-300", button: "border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100" },
};

export default function IndividualPlanCards({ landing = false, referral = "" }) {
  const {essayAiAvailable,verified} = usePublicFeatures();
  return (
    <div className="grid items-stretch gap-5 lg:grid-cols-3">
      {userPlansData.map(({ name, price, period, description, Icon, buttonLabel, buttonTo, features }) => {
        const color = variants[name];
        const pro = name === "Pro";
        const premium = name === "Premium";
        const target = buttonTo || (landing ? "/planos?view=user" : null);
        return (
          <article key={name} className={"relative flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-white shadow-sm " + (landing ? "p-5 sm:p-6 " : "p-6 sm:p-7 ") + color.border + (pro ? " ring-2 ring-blue-500/25 shadow-blue-950/10" : premium ? " shadow-teal-900/10" : "")}>
            <div className={"absolute inset-x-0 top-0 h-1 " + color.line} />
            <div className={"flex items-center gap-3 " + color.accent}>
              {createElement(Icon,{className:"size-6","aria-hidden":true})}
              <h3 className="text-xl font-bold text-[#102b3b]">{name}</h3>
            </div>
            <p className={"mt-3 text-xs font-semibold " + color.accent}>
              {pro ? "Recomendado para estudar com frequência" : premium ? "O plano mais completo" : "Essencial para começar"}
            </p>
            <p className={(landing ? "mt-3 min-h-12 " : "mt-4 min-h-12 ") + "text-sm leading-6 text-slate-600"}>{description}</p>
            <div className={(landing ? "my-4 " : "my-6 ") + "flex items-baseline gap-1"}>
              <span className={(landing ? "text-3xl " : "text-4xl ") + "font-extrabold tracking-tight " + color.accent}>{price}</span>
              <span className="text-sm text-slate-500">{period}</span>
            </div>
            <div className={"border-t border-slate-100 " + (landing ? "pt-4" : "pt-5")}>
              <p className={(landing ? "mb-3 " : "mb-4 ") + "text-xs font-bold uppercase tracking-wider text-slate-500"}>O que inclui</p>
              <ul className={(landing ? "space-y-2.5 " : "space-y-3.5 ") + "text-sm text-slate-700"}>
                {features.map(feature => <li key={feature} className="flex items-start gap-3"><Check className={"mt-0.5 size-4 shrink-0 " + color.accent} aria-hidden="true" /><span>{feature}</span></li>)}
                {premium && <li className="flex items-start gap-3">{essayAiAvailable?<Check aria-hidden="true" className={"mt-0.5 size-4 shrink-0 "+color.accent}/>:<span className="mt-1.5 size-2 shrink-0 rounded-full bg-slate-300" aria-hidden="true"/>}<span className={essayAiAvailable?"":"text-slate-500"}>{essayAiAvailable?"Correção de redação com IA":verified?"Correção por IA indisponível no momento":"Correção por IA: disponibilidade não confirmada"}</span></li>}
              </ul>
            </div>
            <div className={"mt-auto " + (landing ? "pt-6" : "pt-8")}>
              {target ? (
                <Link to={withReferral(target,referral)} state={{ view: "user" }} className={"flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition " + color.button}>
                  {buttonTo ? buttonLabel : "Conhecer " + name}<ArrowRight className="size-4" />
                </Link>
              ) : (
                <button type="button" disabled title="Contratação indisponível" className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold text-slate-500">{buttonLabel}</button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
