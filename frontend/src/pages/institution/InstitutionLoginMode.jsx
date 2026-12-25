import {createElement} from "react";
import {NavLink} from "react-router-dom";
import {GraduationCap,Users} from "lucide-react";

const options=[
  {to:"/login",label:"Sou aluno",description:"Estudar e fazer simulados",Icon:GraduationCap},
  {to:"/instituicao/login",label:"Sou colaborador",description:"Master, gestor ou professor",Icon:Users},
];
export default function InstitutionLoginMode(){
  return <nav aria-label="Escolha seu tipo de acesso" className="mt-6 space-y-2">
    <p className="text-sm font-semibold text-slate-700">Escolha como deseja entrar:</p>
    <div className="grid gap-3 sm:grid-cols-2">{options.map(({to,label,description,Icon})=><NavLink end to={to} key={to} className={({isActive})=>"flex min-h-[82px] min-w-0 items-center gap-3 rounded-xl border-2 px-3 py-3 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--inst-primary,#087E76)] "+(isActive?"border-[var(--inst-primary,#087E76)] bg-[var(--inst-light,#E6F6F3)] text-[var(--inst-dark,#073D3B)]":"border-slate-200 bg-white text-slate-800 hover:border-[var(--inst-primary,#087E76)] hover:bg-slate-50")}>
      {createElement(Icon,{size:24,className:"shrink-0","aria-hidden":true})}<span className="min-w-0"><span className="block text-[15px] leading-tight font-bold sm:text-base">{label}</span><span className="mt-1 block text-xs leading-4 text-slate-600">{description}</span></span>
    </NavLink>)}</div>
  </nav>;
}
