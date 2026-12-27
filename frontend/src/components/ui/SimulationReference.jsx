/* eslint-disable react-refresh/only-export-components */
import MediaImage from "./MediaImage";
const range=note=>note.to===note.from?"Questão "+note.from:note.to==null?"Questões "+note.from+" em diante":"Questões "+note.from+" a "+note.to;
export const applicableReferences=(notes,order)=>Array.isArray(notes)?notes.filter(n=>n.from<=order&&(n.to==null||n.to>=order)):[];
export default function SimulationReference({note,collapsed=false,api,context="student",simulationId}){
 const content=<div className="space-y-3">{note.text&&<p className="whitespace-pre-wrap break-words text-sm sm:text-base leading-relaxed text-slate-800">{note.text}</p>}{note.imageUrl&&<figure className="overflow-x-auto"><MediaImage key={note.imageUrl} src={note.imageUrl} alt={note.imageAlt||"Imagem de referência da prova"} className={(note.imageAlt?.startsWith("Referência original do ENEM")||note.imageAlt?.startsWith("Referência original do caderno"))?"block max-w-full max-h-none object-contain rounded-lg":"block max-w-full max-h-[65dvh] object-contain rounded-lg"} api={api} context={context} simulationId={simulationId}/>{note.imageAlt&&<figcaption className="mt-2 text-xs text-slate-500">{note.imageAlt}</figcaption>}</figure>}</div>;
 return <aside className="min-w-0 rounded-xl border border-slate-200 border-l-4 border-l-teal-600 bg-[#f5f9f8] px-4 py-3.5 sm:px-5 sm:py-4" aria-label="Nota de referência">
 {collapsed?<details><summary className="cursor-pointer text-sm font-semibold text-[#17332f]"><span>{note.title||"Nota de referência"}</span><span className="ml-2 text-xs font-normal text-slate-500">· {range(note)}</span></summary><div className="mt-3 border-t border-slate-200 pt-3">{content}</div></details>:<><div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h4 className="font-semibold text-[#17332f]">{note.title||"Nota de referência"}</h4><span className="text-xs font-medium text-slate-500">{range(note)}</span></div>{content}</>}
 </aside>;
}
