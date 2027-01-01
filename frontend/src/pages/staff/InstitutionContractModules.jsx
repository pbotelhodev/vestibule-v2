import { moduleLabels,selectedSources,selectModule,selectSource,sourceLabels } from "../../services/institutionContract";
const descriptions={simulados:"Acesso ao acervo de simulados contratado.",provas:"Aplicação de avaliações da instituição.",relatorios:"Indicadores e acompanhamento de desempenho.",questoes:"Recursos do banco de questões.",redacao:"Redação com correção da equipe pedagógica.",redacao_ia:"Redação com análise por IA e correção pedagógica."};
const sourceDescriptions={simulados_vestibule:"Simulados publicados no catálogo Vestibule.",simulados_proprios:"Simulados selecionados e vinculados à instituição."};
function Checkbox({checked,onChange,label,description,disabled=false}){
 return <label className={"flex min-w-0 items-start gap-2.5 rounded-xl border p-3.5 transition "+(checked?"border-teal-200 bg-teal-50/70":"border-slate-200 bg-white hover:border-teal-200")+(disabled?" cursor-not-allowed opacity-60":" cursor-pointer")}><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-teal-700" checked={checked} onChange={onChange} disabled={disabled}/><span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{label}</span>{description&&<span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>}</span></label>;
}
export default function InstitutionContractModules({value=[],onChange,disabled=false,compact=false}){
 const sourceSelection=selectedSources(value);
 return <fieldset className="sm:col-span-2" disabled={disabled}>
 <legend className={compact?"sr-only":"text-sm font-semibold text-slate-700"}>Recursos contratados</legend>
 {!compact&&<p className="mt-1 text-xs leading-5 text-slate-500">Marque somente os recursos aceitos no contrato desta instituição.</p>}
 <div className={compact?"grid gap-2 sm:grid-cols-2 lg:grid-cols-3":"mt-3 grid gap-2 sm:grid-cols-2"}>
 {Object.entries(moduleLabels).map(([id,label])=><div key={id} className={id==="simulados"&&(value.includes(id)||!compact)?"sm:col-span-2 "+(compact?"lg:col-span-3":""):""}><Checkbox checked={value.includes(id)} onChange={()=>onChange(selectModule(value,id))} label={label} description={compact?null:descriptions[id]} disabled={disabled}/>
 {id==="simulados"&&value.includes(id)&&<div className="mt-2 rounded-xl border border-teal-100 bg-[#f4faf8] p-3"><p className="text-xs font-semibold text-teal-800">Origem dos simulados</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{Object.entries(sourceLabels).map(([source,title])=><Checkbox key={source} checked={sourceSelection.includes(source)} onChange={()=>onChange(selectSource(value,source))} label={title} description={sourceDescriptions[source]} disabled={disabled}/>)}</div><p className="mt-2 text-xs leading-5 text-slate-500">Marque uma ou ambas as opções. Os simulados da instituição são aqueles vinculados ao seu acervo.</p></div>}</div>)}
 </div></fieldset>;
}
