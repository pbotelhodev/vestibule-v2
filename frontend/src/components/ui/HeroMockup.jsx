import { useState } from "react";
import { BarChart3, Clock3, Pause, Play, Sparkles } from "lucide-react";
import "./HeroMockup.css";

import SimulationCard from "../student/simulations/SimulationCard";

const examTitles = [
  "Simulados ENEM — 2025",
  "Simulados FUVEST",
  "Simulados ITA",
  "Simulados UERJ",
  "Concurso Banco do Brasil",
  "Concurso Caixa",
  "Provas Cebraspe",
  "Provas FGV",
];

const demoSimulation = {
  publicId: "demo-acervo",
  title: examTitles[0],
  description: "Pratique com provas e acompanhe sua preparação.",
  originCode: null,
  subject: "geral",
  requiredPlan: "free",
  questionCount: 0,
  canStart: true,
};

function ExamTitleCarousel({ paused }) {
  return (
    <span className={"hero-exam-title" + (paused ? " hero-exam-title-paused" : "")}>
      <span className="sr-only">Demonstração de provas e simulados</span>
      {examTitles.map((title, index) => (
        <span className="hero-exam-title-slide" style={{ "--exam-index": index }} key={title} aria-hidden="true">
          {title}
        </span>
      ))}
    </span>
  );
}

const HeroMockup = () => {
  const [paused, setPaused] = useState(false);
  return (
    <div className="relative mx-auto w-full max-w-2xl">
      {/* Card flutuante mobile */}
      <div className="pointer-events-none absolute -top-3 right-2 z-40 flex motion-safe:animate-[floatSoft_8s_ease-in-out_infinite] items-center gap-2 rounded-2xl border border-teal-100 bg-white px-3 py-2 shadow-xl shadow-teal-950/10 backdrop-blur-md sm:hidden md:-top-1">
        <div className="grid size-8 place-items-center rounded-xl bg-teal-50 text-teal-700">
          <BarChart3 className="size-4" />
        </div>

        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-teal-700">
            Evolução
          </p>
          <p className="text-xs font-bold text-slate-700">+12% na semana</p>
        </div>
      </div>
      {/* Card flutuante inferior mobile/tablet — Desafio do dia */}
      <div className="pointer-events-none absolute -bottom-2 left-2 z-40 flex motion-safe:animate-[floatReverse_9s_ease-in-out_infinite] items-center gap-2 rounded-2xl border border-amber-100 bg-white/95 px-3 py-2 shadow-xl shadow-amber-950/10 backdrop-blur-md sm:-bottom-3 sm:left-4 xl:hidden md:hidden">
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
      <div className="relative z-20 mx-auto w-full max-w-2xl pt-11 pb-12 sm:pt-8 sm:pb-16 md:pt-24 md:pb-20">
        <div className="motion-safe:animate-[heroCardFloat_9s_ease-in-out_infinite]">
          <SimulationCard studentPlan="free" simulation={demoSimulation} preview previewPresentation={{ title: <ExamTitleCarousel paused={paused} />, subjectLabel: "Provas e simulados", statusLabel: "Exemplo", questionText: "Conforme prova", timeText: "Cronometrado" }} />
        </div>
        <div className="mt-1 flex items-center justify-center gap-1 text-[10px] font-medium text-teal-50/85">
          <span>Demonstração</span>
          <button type="button" className="hero-exam-motion-button" onClick={() => setPaused(value => !value)} aria-pressed={paused} aria-label={paused ? "Retomar carrossel de títulos" : "Pausar carrossel de títulos"}>
            {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Card flutuante superior/entre centro e direita — Taxa de Acerto */}
      <div className="pointer-events-none absolute -top-4 right-3 z-30 hidden w-48 motion-safe:animate-[floatSoft_8s_ease-in-out_infinite] rounded-3xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-950/10 sm:hidden md:block md:-top-4 lg:block lg:-top-4">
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
          <span className="h-4 w-7 rounded-sm bg-teal-100" />
          <span className="h-6 w-7 rounded-sm bg-teal-200" />
          <span className="h-5 w-7 rounded-sm bg-teal-300" />
          <span className="h-8 w-7 rounded-sm bg-teal-400" />
          <span className="h-7 w-7 rounded-sm bg-teal-600" />
          <span className="h-10 w-7 rounded-sm bg-teal-700" />
        </div>
      </div>

      {/* Card flutuante inferior/direita — Evolução */}
      <div className="pointer-events-none absolute right-2 -bottom-4 z-30 hidden w-40 motion-safe:animate-[floatReverse_9s_ease-in-out_infinite] rounded-3xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-950/10 sm:block md:-bottom-4">
        <div className="flex size-8 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
          <BarChart3 className="size-5" />
        </div>

        <p className="mt-1.5 text-sm font-bold text-slate-800">Evolução</p>

        <p className="mt-1 text-xs leading-5 text-slate-500">
          Seu desempenho subiu nos últimos simulados.
        </p>
      </div>

      {/* Card flutuante inferior/esquerda — Revisão */}
      <div className="pointer-events-none absolute -bottom-1 left-3 z-30 hidden motion-safe:animate-[floatSoft_10s_ease-in-out_infinite_reverse] rounded-3xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-950/10 md:flex md:items-center md:gap-3">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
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
