import { useOutletContext } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  FileQuestion,
  Flag,
  Send,
} from "lucide-react";
import { useState } from "react";

const themes = {
  free: {
    name: "Free",
    text: "text-violet-700",
    icon: "text-violet-600",
    soft: "bg-violet-50",
    border: "border-violet-200",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
    progress: "bg-violet-600",
    button: "bg-violet-600 text-white hover:bg-violet-700",
  },
  pro: {
    name: "Pro",
    text: "text-blue-700",
    icon: "text-blue-600",
    soft: "bg-blue-50",
    border: "border-blue-200",
    badge: "border-blue-200 bg-blue-50 text-blue-700",
    progress: "bg-blue-600",
    button: "bg-blue-600 text-white hover:bg-blue-700",
  },
  premium: {
    name: "Premium",
    text: "text-purple-700",
    icon: "text-purple-700",
    soft: "bg-purple-50",
    border: "border-purple-200",
    badge: "border-purple-200 bg-purple-50 text-purple-700",
    progress: "bg-linear-to-r from-purple-800 via-blue-700 to-teal-500",
    button:
      "bg-linear-to-r from-purple-800 via-blue-700 to-teal-500 text-white hover:opacity-90",
  },
};

const instructions = [
  "Leia atentamente o enunciado de cada questão antes de responder.",
  "Cada questão possui cinco alternativas, sendo apenas uma correta.",
  "O tempo da prova começará a contar quando você iniciar o simulado.",
  "Você poderá alterar suas respostas enquanto a prova estiver em andamento.",
  "Utilize a opção de revisão para identificar questões que deseja conferir novamente.",
  "Ao terminar, confira suas respostas antes de finalizar o simulado.",
  "Após a finalização, suas respostas serão enviadas para correção.",
];

const letters = ["A", "B", "C", "D", "E"];
const visualQuestions = [1, 2, 3];

const StudentSimulationExam = () => {
  const outletContext = useOutletContext();
  const student = outletContext?.student;

  const planKey = student?.planActive?.toLowerCase() ?? "free";
  const theme = themes[planKey] ?? themes.free;

  const [instructionsActive, setiInstructionsActive] = useState(true)

  return instructionsActive ? (
      <section className="mx-auto w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 xl:p-8">
        <div className="flex flex-col items-center text-center">
          <div
            className={[
              "grid size-14 place-items-center rounded-2xl",
              theme.soft,
              theme.icon,
            ].join(" ")}
          >
            <BookOpen className="size-7" />
          </div>

          <span
            className={[
              "mt-5 text-xs font-bold uppercase tracking-widest",
              theme.text,
            ].join(" ")}
          >
            Antes de começar
          </span>

          <h2 className="mt-2 text-2xl font-bold tracking-tight text-blue-950 sm:text-3xl">
            Tudo pronto para o simulado?
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-7 text-slate-500">
            Confira as orientações antes de começar. Organize seu tempo e
            prepare-se para colocar seus conhecimentos à prova.
          </p>
        </div>

        <div className="mt-7 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6">
          <h3 className="text-sm font-bold text-blue-950">Instruções gerais</h3>

          <div className="mt-5 space-y-4">
            {instructions.map((instruction, index) => (
              <div key={index} className="flex items-start gap-3">
                <span
                  className={[
                    "mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg text-xs font-bold",
                    theme.soft,
                    theme.text,
                  ].join(" ")}
                >
                  {index + 1}
                </span>

                <p className="text-sm leading-6 text-slate-600">
                  {instruction}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50/70 p-4">
          <Clock3 className="mt-0.5 size-5 shrink-0 text-amber-600" />

          <div>
            <h3 className="text-sm font-bold text-amber-800">
              Atenção ao tempo
            </h3>

            <p className="mt-1 text-xs leading-6 text-amber-800/80">
              O cronômetro começará a contar após iniciar a prova. Certifique-se
              de ter tempo suficiente para concluir todas as questões.
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => setiInstructionsActive(false)}
            className={[
              "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold shadow-sm transition-all duration-200 sm:w-auto",
              theme.button,
            ].join(" ")}
          >
            Iniciar prova
            <ArrowRight className="size-4" />
          </button>

          <p className="text-center text-xs text-slate-400">
            O tempo da prova será iniciado ao continuar.
          </p>
        </div>
      </section>
  ) : (
    <div className="mx-auto w-full max-w-450 space-y-5 px-3 py-4 sm:px-5 xl:px-6 2xl:px-8">
      {/* Cabeçalho */}
      <header className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <button
              type="button"
              aria-label="Voltar aos simulados"
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="size-4" />
            </button>

            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-400">
                Simulado de preparação
              </span>

              <h1 className="mt-1 text-lg font-bold tracking-tight text-blue-950 sm:text-xl 2xl:text-2xl">
                Título do simulado
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="size-4" />
                  Matéria
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <FileQuestion className="size-4" />— questões
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="size-4" />— minutos
                </span>
              </div>
            </div>
          </div>

          <div className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 xl:w-72">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-500">
                Progresso da prova
              </span>

              <span className={["text-xs font-bold", theme.text].join(" ")}>
                —%
              </span>
            </div>

            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
              <div
                className={["h-full w-0 rounded-full", theme.progress].join(
                  " ",
                )}
              />
            </div>

            <p className="mt-2 text-xs text-slate-400">
              — de — questões respondidas
            </p>
          </div>
        </div>
      </header>


      {/* Questões */}
      <main className="min-w-0 space-y-5">
        {visualQuestions.map((number) => (
          <article
            key={number}
            id={`questao-${number}`}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:p-6 2xl:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-3">
                <div
                  className={[
                    "grid size-11 shrink-0 place-items-center rounded-xl border",
                    theme.border,
                    theme.soft,
                  ].join(" ")}
                >
                  <span className={["text-sm font-bold", theme.text].join(" ")}>
                    {String(number).padStart(2, "0")}
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-bold text-blue-950">
                    Questão {number}
                  </h2>

                  <p className="mt-1 text-xs text-slate-400">
                    Matéria · Assunto da questão
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:border-amber-200 hover:bg-amber-50 hover:text-amber-700"
              >
                <Flag className="size-3.5" />
                Marcar para revisar
              </button>
            </div>

            <div className="py-6">
              <p className="text-base leading-8 text-slate-700 sm:text-lg">
                O enunciado completo da questão será exibido neste espaço. O
                conteúdo poderá apresentar textos, fórmulas, informações
                complementares e imagens, conforme a questão.
              </p>
            </div>

            <div className="space-y-3">
              <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
                Selecione uma alternativa
              </p>

              {letters.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  className="group flex w-full cursor-pointer items-center gap-4 rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-slate-300 hover:bg-slate-50 sm:p-4"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-sm font-bold text-slate-500">
                    {letter}
                  </span>

                  <span className="min-w-0 flex-1 text-sm font-medium leading-6 text-slate-600 sm:text-base">
                    Texto da alternativa {letter}.
                  </span>

                  <span className="grid size-5 shrink-0 place-items-center rounded-full border border-slate-200 text-transparent">
                    <Check className="size-3" />
                  </span>
                </button>
              ))}
            </div>
          </article>
        ))}

        {/* Finalização */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div
                className={[
                  "grid size-11 shrink-0 place-items-center rounded-xl",
                  theme.soft,
                  theme.icon,
                ].join(" ")}
              >
                <CheckCircle2 className="size-5" />
              </div>

              <div>
                <h2 className="text-base font-bold text-blue-950">
                  Finalizar simulado
                </h2>

                <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
                  Confira suas respostas e revise as questões antes de entregar
                  a prova.
                </p>
              </div>
            </div>

            <button
              type="button"
              className={[
                "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-all",
                theme.button,
              ].join(" ")}
            >
              Finalizar simulado
              <Send className="size-4" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default StudentSimulationExam;
