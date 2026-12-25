import { Trophy, Check, Sparkles } from "lucide-react";
import "./goal-achievement.css";

export default function GoalAchievement({score,goal}){
 const difference=score-goal;
 return <div role="status" className="goal-celebration relative mt-3 overflow-hidden rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-4">
  <Sparkles className="pointer-events-none absolute -right-1 -top-1 size-20 text-emerald-200/50" aria-hidden="true"/>
  <div className="relative flex items-center gap-3">
   <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#0f9b76] to-[#087e76] text-white shadow-sm shadow-emerald-200"><Trophy size={25} strokeWidth={1.8}/></span>
   <div className="min-w-0"><span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700"><Check size={13}/> CONQUISTA DESBLOQUEADA</span><p className="mt-1 text-lg font-extrabold tracking-tight text-[#12493e]">Meta alcançada!</p><p className="mt-1 text-xs text-emerald-800">{difference>0?`Você superou sua meta em ${difference} pontos estimados.`:"Você chegou à sua meta de pontuação estimada."} Parabéns pela evolução!</p></div>
  </div>
 </div>
}
