import {simulationDescriptionParts} from "../../services/simulationSourceCredit";

/** Plain, untruncated attribution, not an official-partnership badge. */
export default function SimulationSourceCredit({simulation,credits,tone="light",className=""}){
 const values=credits??simulationDescriptionParts(simulation).credits;
 if(!values.length)return null;
 return <div data-simulation-source-credit className={"min-w-0 max-w-full space-y-0.5 text-[11px] font-medium leading-4 [overflow-wrap:anywhere] sm:text-xs sm:leading-5 "+(tone==="editorial"?"student-editorial-copy":"text-slate-600")+" "+className}>
  {values.map(value=><p key={value}>{value}</p>)}
 </div>;
}