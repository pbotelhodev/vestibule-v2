import { createElement } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChartNoAxesCombined, FileDown } from "lucide-react";
import InstitutionDiagnostics from "./InstitutionDiagnostics";
import InstitutionReports from "./InstitutionReports";

export default function InstitutionReportsHub(){
 const [search]=useSearchParams();
 const active=search.get("view")==="exportar"?"exportar":"diagnostico";
 const tabs=[{id:"diagnostico",label:"Diagnóstico pedagógico",Icon:ChartNoAxesCombined},{id:"exportar",label:"Relatórios exportáveis",Icon:FileDown}];
 return <div className="min-w-0 space-y-5">
  <nav aria-label="Relatórios pedagógicos" className="grid grid-cols-1 gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:w-fit sm:grid-cols-2">
    {tabs.map(({id,label,Icon})=><Link key={id} to={"/instituicao/relatorios?view="+id} aria-current={active===id?"page":undefined} className={"flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition "+(active===id?"bg-[var(--inst-light)] text-[var(--inst-muted)]":"text-slate-600 hover:bg-slate-50")}>{createElement(Icon,{size:17,"aria-hidden":true})}{label}</Link>)}
  </nav>
  {active==="diagnostico"?<InstitutionDiagnostics/>:<InstitutionReports/>}
 </div>;
}
