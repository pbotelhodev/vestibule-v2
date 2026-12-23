import { BarChart3, Clock3, Sparkles } from "lucide-react";

import SimulationCard from "../student/simulations/SimulationCard";

const demoSimulation = { publicId: "demo-enem-matematica", title: "Simulado ENEM: Matemática", description: "Pratique questões de matemática e refine sua preparação para o ENEM.", originCode: "ENEM", subject: "matematica", requiredPlan: "free", questions: Array.from({length:45}, () => ({})), timePerQuestionsSecond: 200, canStart: true };

const HeroMockup = () => {
  return (
    <div className="relative mx-auto w-full max-w-2xl">
      {/* Card flutuante mobile */}
      <div className="pointer-events-none absolute -top-2 right-0 z-40 flex animate-[floatSoft_8s_ease-in-out_infinite] items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-xl shadow-violet-950/10 backdrop-blur-md sm:hidden md:-top-1">
        <div className="grid size-8 place-items-center rounded-xl bg-violet-50 text-violet-600">
          <BarChart3 className="size-4" />
        </div>

        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-violet-600">
            Evolução
          </p>
          <p className="text-xs font-bold text-slate-700">+12% na semana</p>
        </div>
      </div>
      {/* Card flutuante inferior mobile/tablet — Desafio do dia */}
      <div className="pointer-events-none absolute -bottom-1 left-0 z-40 flex animate-[floatReverse_9s_ease-in-out_infinite] items-center gap-2 rounded-2xl border border-amber-100 bg-white/95 px-3 py-2 shadow-xl shadow-amber-950/10 backdrop-blur-md sm:-bottom-6 sm:left-6 xl:hidden md:hidden">
        <div className="grid size-8 place-items-center rounded-xl bg-amber-50 text-amber-500">
          <Clock3 className="size-4" />
        </div>

        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-amber-600">
            Desafio do dia
          </p>

          <p className="text-xs font-bold text-slate-700">
            20 questões rápidas
          </p>
        </div>
      </div>
      {/* Card real do catálogo, com dados ilustrativos */}
      <div className="relative z-20 mx-auto w-full max-w-2xl pt-12 pb-14 sm:pt-14 sm:pb-20 md:pt-28 md:pb-24">
        <div className="motion-safe:animate-[heroCardFloat_9s_ease-in-out_infinite]">
          <SimulationCard studentPlan="free" simulation={demoSimulation} preview />
        </div>
        <p className="mt-1 text-center text-[10px] font-medium text-slate-500">Prévia demonstrativa do simulado</p>
      </div>

      {/* Card flutuante superior/entre centro e direita — Taxa de Acerto */}
      <div className="pointer-events-none absolute -top-10 right-0 z-30 hidden w-48 animate-[floatSoft_8s_ease-in-out_infinite] rounded-3xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-950/10 sm:hidden md:block md:-top-4 lg:block lg:-top-8">
        <p className="text-sm font-semibold text-slate-500">
          Taxa de Acerto Geral
        </p>

        <div className="mt-2 flex items-center gap-3">
          <strong className="text-2xl font-bold tracking-tight text-slate-800">
            76%
          </strong>

          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-600">
            +2% hoje
          </span>
        </div>

        <div className="mt-3 flex items-end gap-2">
          <span className="h-4 w-7 rounded-sm bg-violet-100" />
          <span className="h-6 w-7 rounded-sm bg-violet-200" />
          <span className="h-5 w-7 rounded-sm bg-violet-300" />
          <span className="h-8 w-7 rounded-sm bg-violet-400" />
          <span className="h-7 w-7 rounded-sm bg-violet-500" />
          <span className="h-10 w-7 rounded-sm bg-violet-600" />
        </div>
      </div>

      {/* Card flutuante inferior/direita — Evolução */}
      <div className="pointer-events-none absolute -right-3 -bottom-8 z-30 hidden w-36 animate-[floatReverse_9s_ease-in-out_infinite] rounded-3xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-950/10 sm:block md:-bottom-8">
        <div className="flex size-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
          <BarChart3 className="size-5" />
        </div>

        <p className="mt-4 text-sm font-bold text-slate-800">Evolução</p>

        <p className="mt-1 text-xs leading-5 text-slate-500">
          Seu desempenho subiu nos últimos simulados.
        </p>
      </div>

      {/* Card flutuante inferior/esquerda — Revisão */}
      <div className="pointer-events-none absolute -bottom-8 left-0 z-30 hidden animate-[floatSoft_10s_ease-in-out_infinite_reverse] rounded-3xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-950/10 md:flex md:items-center md:gap-3">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
          <Sparkles className="size-5" />
        </div>

        <div>
          <p className="text-sm font-bold text-slate-800">
            Revisão recomendada
          </p>
          <p className="text-xs text-slate-500">Matemática · Funções</p>
        </div>
      </div>
    </div>
  );
};

export default HeroMockup;
