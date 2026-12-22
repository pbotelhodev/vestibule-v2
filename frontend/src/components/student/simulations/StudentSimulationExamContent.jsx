import { useState, useEffect } from "react";
import { ArrowLeft, CheckCircle2, Flag, Timer, Play, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { simulationTheme } from "../../../services/simulations/planTheme";
import { timePerQuestions } from "../../../services/simulations/timePerQuestions";

const StudentSimulationContent = ({ simulation, student }) => {
  const [instructions, setInstructions] = useState(true);
  const [answers, setAnswers] = useState({});
  const [review, setReview] = useState({});

  const navigate = useNavigate();

  const theme =
    simulationTheme[simulation?.requiredPlan?.toLowerCase()] ??
    simulationTheme.free;
  const plan = simulation?.requiredPlan?.toLowerCase();
  const studentPlan = student.planActive;
  const title = simulation?.title;
  const subject = simulation?.subject?.toLowerCase();
  const quantQuestions = simulation?.questions?.length;

  const duration = timePerQuestions(
    simulation?.timePerQuestionsSecond,
    quantQuestions,
  );
  const totalSeconds =
    duration.hours * 3600 + duration.minutes * 60 + duration.seconds;

  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);

  const questions = simulation?.questions;
  const progress =
    quantQuestions > 0
      ? (Object.keys(answers).length / quantQuestions) * 100
      : 0;
  const quantAnswers = quantQuestions > 0 ? Object.keys(answers).length : 0;
  const quantReview =
    quantQuestions > 0
      ? Object.values(review).filter((value) => value === true).length
      : 0;

  const alternativeIndex = ["A", "B", "C", "D", "E"];

  useEffect(() => {
    if (instructions || remainingSeconds <= 0) return;

    const interval = setInterval(() => {
      setRemainingSeconds((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => clearInterval(interval);
  }, [instructions, remainingSeconds]);

  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  const formattedTime = [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");

  /* Funções */

  const handleSelectAnswer = (questionId, alternativSelected) => {
    setAnswers((previousAlt) => ({
      ...previousAlt,
      [questionId]: alternativSelected,
    }));
  };

  const handleSelectReview = (questionId) => {
    setReview((previousReview) => ({
      ...previousReview,
      [questionId]: !previousReview[questionId],
    }));
  };

  return (
    <section className="mx-auto flex w-full max-w-450 flex-col gap-4 px-3 py-3 sm:gap-5 sm:px-5 sm:py-4 md:px-6 lg:px-6 lg:py-5 xl:gap-6 2xl:px-8 2xl:py-6 min-[1920px]:max-w-480 min-[1920px]:px-10">
      {/* Cabeçalho */}

      <header className="sticky top-0 z-50 rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm sm:px-5 sm:py-4 lg:px-6 2xl:px-7 2xl:py-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-6 2xl:gap-8">
          {/* Identificação e cronômetro mobile/tablet */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            {/* Voltar */}
            <button
              onClick={() => navigate(-1)}
              type="button"
              aria-label="Voltar para simulados"
              className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 transition-colors sm:size-10 2xl:size-11 ${theme.buttonBack}`}
            >
              <ArrowLeft className="size-4.5 sm:size-5" strokeWidth={1.8} />
            </button>

            {/* Identificação */}
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2 xl:flex-wrap">
                <h1 className="min-w-0 truncate text-sm font-bold tracking-tight text-blue-950 sm:text-lg 2xl:text-xl min-[1920px]:text-2xl">
                  {title}
                </h1>

                <span
                  className={`hidden shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold capitalize sm:inline-flex 2xl:text-xs ${theme.badge}`}
                >
                  Plano {plan}
                </span>
              </div>

              <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-slate-500 sm:mt-2 sm:gap-2 sm:text-xs 2xl:text-sm">
                <span className="truncate capitalize">{subject}</span>

                <span className="size-1 shrink-0 rounded-full bg-slate-300" />

                <span className="shrink-0">{quantQuestions} questões</span>

                <span className="hidden size-1 shrink-0 rounded-full bg-slate-300 sm:block" />

                <span className="hidden shrink-0 gap-1 sm:flex">
                  {duration.hours > 0 && <span>{duration.hours}h</span>}
                  {duration.minutes > 0 && <span>{duration.minutes}m</span>}
                  {(duration.seconds > 0 ||
                    (duration.hours === 0 && duration.minutes === 0)) && (
                    <span>{duration.seconds}s</span>
                  )}
                </span>
              </div>
            </div>

            {/* Cronômetro mobile/tablet — estático */}
            <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2 text-slate-700 sm:gap-2 sm:px-3 sm:py-2.5 xl:hidden">
              <Timer
                className="size-4 shrink-0 text-slate-600"
                strokeWidth={1.8}
              />

              <span className="text-xs font-semibold tabular-nums sm:text-sm">
                {formattedTime}
              </span>
            </div>
          </div>

          {/* Indicadores */}
          <div className="flex min-w-0 items-center gap-3 border-t border-slate-100 pt-3 sm:gap-5 sm:pt-4 xl:shrink-0 xl:border-0 xl:pt-0 2xl:gap-6">
            {/* Progresso */}
            <div className="min-w-0 flex-1 xl:w-40 xl:flex-none 2xl:w-52 min-[1920px]:w-60">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] sm:mb-2 sm:text-xs">
                <span className="font-medium text-slate-500">Progresso</span>

                <span className="font-semibold tabular-nums text-slate-700">
                  {progress}%
                </span>
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 2xl:h-2">
                <div
                  style={{ width: `${progress}%` }}
                  className={`h-full rounded-full ${theme.progressBar} transition-[width] duration-300`}
                />
              </div>
            </div>

            <div className="hidden h-8 w-px bg-slate-200 xl:block" />

            <div
              title="Questões respondidas"
              className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600 sm:gap-2 sm:text-sm"
            >
              <CheckCircle2
                className="size-4 shrink-0 text-emerald-600"
                strokeWidth={1.8}
              />

              <span className="tabular-nums">
                {/* Questões respondidas */}
                {quantAnswers}/{quantQuestions}
              </span>
            </div>

            <div
              title="Questões marcadas para revisão"
              className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600 sm:gap-2 sm:text-sm"
            >
              <Flag
                className="size-4 shrink-0 text-amber-500"
                strokeWidth={1.8}
              />

              <span className="tabular-nums">{quantReview}</span>
            </div>

            <div className="hidden shrink-0 items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-4 py-2.5 text-slate-700 xl:inline-flex 2xl:px-5 2xl:py-3">
              <Timer
                className="size-4 shrink-0 text-slate-600"
                strokeWidth={1.8}
              />

              <span className="text-sm font-semibold tabular-nums 2xl:text-base">
                <span>{formattedTime}</span>
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Área central */}
      <main className="flex w-full min-w-0 flex-col gap-4 sm:gap-5 xl:gap-6">
        {/* Instruções iniciais */}
        {instructions === true && (
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-5 sm:px-6 lg:px-8 2xl:px-10 2xl:py-6">
              <h2 className="text-lg font-bold tracking-tight text-blue-950 sm:text-xl 2xl:text-2xl">
                Instruções do simulado
              </h2>

              <p className="mt-1.5 text-sm leading-6 text-slate-500 2xl:text-base">
                Leia as orientações antes de iniciar sua prova.
              </p>
            </div>

            <div className="px-4 py-5 sm:px-6 sm:py-6 lg:px-8 2xl:px-10 2xl:py-8">
              {/* Informações gerais */}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-b border-slate-200 pb-6 sm:grid-cols-3 sm:gap-6 2xl:pb-8">
                <div>
                  <dt className="text-xs font-medium text-slate-500 2xl:text-sm">
                    Total de questões
                  </dt>

                  <dd className="mt-1.5 text-lg font-semibold text-blue-950 2xl:text-xl">
                    {quantQuestions}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-slate-500 2xl:text-sm">
                    Tempo disponível
                  </dt>

                  <dd className="mt-1.5 text-lg flex gap-1 font-semibold text-blue-950 2xl:text-xl">
                    {duration.hours > 0 && <span>{duration.hours} h</span>}
                    <span>{duration.minutes} min</span>
                    <span>{duration.seconds} s</span>
                  </dd>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs font-medium text-slate-500 2xl:text-sm">
                    Área de conhecimento
                  </dt>

                  <dd className="mt-1.5 capitalize text-lg font-semibold text-blue-950 2xl:text-xl">
                    {subject}
                  </dd>
                </div>
              </dl>

              {/* Orientações */}
              <div className="mt-6 2xl:mt-8">
                <h3 className="text-sm font-semibold text-blue-950 2xl:text-base">
                  Orientações gerais
                </h3>

                <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-slate-600 marker:font-semibold marker:text-slate-400 2xl:space-y-4 2xl:text-base 2xl:leading-7">
                  <li className="pl-1">
                    Leia atentamente o enunciado de cada questão.
                  </li>

                  <li className="pl-1">
                    Selecione apenas uma alternativa por questão.
                  </li>

                  {plan === "premium" ? (
                    <li className="pl-1">
                      Utilize a opção de revisão para sinalizar questões que
                      deseja conferir posteriormente.
                    </li>
                  ) : null}

                  <li className="pl-1">
                    Acompanhe o tempo disponível durante a realização do
                    simulado.
                  </li>

                  <li className="pl-1">
                    Revise suas respostas antes de finalizar a prova.
                  </li>
                  <li className="pl-1">
                    Caso saia desta página, todo o progresso do simulado será
                    perdido.
                  </li>
                </ol>
              </div>
            </div>

            {/* Iniciar simulado */}
            <div className="flex flex-col gap-4 border-t border-slate-200 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 2xl:px-10 2xl:py-6">
              <p className="max-w-sm text-xs leading-5 text-slate-500 2xl:text-sm">
                A contagem do tempo começa ao iniciar o simulado.
              </p>

              {/* TODO: THEME - Botão principal */}
              <button
                onClick={() => {
                  setInstructions(false);
                }}
                type="button"
                className={`inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg  px-6 py-3 text-sm font-semibold text-white transition-colors sm:w-auto 2xl:px-8 2xl:py-3.5 ${theme.button}`}
              >
                <Play className="size-4" strokeWidth={1.8} />
                Iniciar simulado
              </button>
            </div>
          </section>
        )}

        {/* Caderno de prova */}
        {instructions === false && (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {/* Identificação do caderno */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-4 sm:px-6 lg:px-8 2xl:px-10 2xl:py-5">
              <h2 className="text-sm font-semibold text-blue-950 2xl:text-base">
                Caderno de questões
              </h2>

              <span className="text-xs font-medium text-slate-500 2xl:text-sm">
                {quantQuestions} questões
              </span>
            </div>

            {/* Questões */}
            <div className="divide-y divide-slate-200">
              {questions.map((question) => {
                const isSelectedReview = review[question.id] === true;
                return (
                  <article
                    key={question?.id}
                    className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 md:px-8 lg:px-10 lg:py-9 2xl:px-12 2xl:py-10 min-[1920px]:px-14 min-[1920px]:py-12"
                  >
                    {/* Cabeçalho da questão */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                        <h3 className="text-sm font-bold uppercase tracking-wide text-blue-950 2xl:text-base">
                          Questão {question?.order}
                        </h3>

                        <span className="h-4 w-px bg-slate-200" />

                        <span className="text-xs capitalize font-medium text-slate-500 2xl:text-sm">
                          {question?.subject?.toLowerCase()}
                        </span>

                        <span className="text-xs text-slate-400 2xl:text-sm">
                          {question?.topic}
                        </span>
                      </div>

                      {/* Marcar questão para revisão */}
                      {studentPlan === "premium" && (
                        <button
                          onClick={() => handleSelectReview(question?.id)}
                          type="button"
                          className={`inline-flex min-h-10 w-fit shrink-0 cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors 2xl:text-sm ${
                            isSelectedReview
                              ? "bg-amber-100 text-amber-700 hover:bg-amber-200"
                              : "text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                          }`}
                        >
                          <Flag className="size-4 shrink-0" strokeWidth={1.8} />
                          Marcar para revisar
                        </button>
                      )}
                    </div>

                    {/* Enunciado */}
                    <div className="mt-4 sm:mt-6 2xl:mt-7">
                      <p className="whitespace-pre-wrap wrap-break-word text-[15px] leading-7 text-slate-800 sm:text-base sm:leading-8 2xl:text-[17px] 2xl:leading-8 min-[1920px]:text-lg min-[1920px]:leading-9">
                        {/* Enunciado da questão */}
                        {question?.statement}
                      </p>

                      {/* Se houver imagem exibe */}
                      {question?.imageUrl && (
                        <figure className="my-5 flex justify-center sm:my-7 2xl:my-8">
                          <div className="inline-flex max-w-full flex-col items-center gap-2">
                            <img
                              src={question?.imageUrl}
                              alt={question?.imageAlt || "Imagem da questão"}
                              className="max-h-60 max-w-full rounded-md object-contain"
                            />

                            {question?.imageCaption && (
                              <figcaption className="max-w-full text-center text-xs leading-5 italic text-slate-500 sm:text-sm">
                                {question.imageCaption}
                              </figcaption>
                            )}
                          </div>
                        </figure>
                      )}
                      {/* Caso haja um segundo enunciado após as imagens */}
                      {question?.statementAfterImage ?? (
                        <p className="whitespace-pre-wrap wrap-break-word text-[15px] leading-7 text-slate-800 sm:text-base sm:leading-8 2xl:text-[17px] 2xl:leading-8 min-[1920px]:text-lg min-[1920px]:leading-9">
                          {/* Enunciado da questão */}
                          {question?.statementAfterImage}
                        </p>
                      )}
                    </div>

                    {/* Alternativas */}
                    {question?.alternatives?.map((alternative, index) => {
                      const isSelected =
                        answers[question.id] === alternative.id;
                      return (
                        <div
                          key={alternative.id}
                          className="mt-5 space-y-1 sm:mt-7 sm:space-y-2 2xl:mt-8"
                        >
                          <button
                            onClick={() =>
                              handleSelectAnswer(question?.id, alternative.id)
                            }
                            type="button"
                            className={`group flex min-h-12 w-full cursor-pointer items-start gap-3 rounded-lg border px-2 py-3 text-left transition-colors sm:gap-4 sm:px-3 lg:px-4 2xl:gap-5 2xl:py-3.5 ${
                              isSelected
                                ? theme.selectedAlternative
                                : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <span
                              className={`grid size-8 shrink-0 place-items-center rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-600 transition-colors group-hover:border-slate-400 2xl:size-9 2xl:text-sm ${
                                isSelected
                                  ? theme.selectedLetter
                                  : "bg-white text-slate-600"
                              }`}
                            >
                              {alternativeIndex[index]}
                            </span>

                            <span className="min-w-0 flex-1 pt-0.5 2xl:pt-1">
                              {alternative?.imageUrl && (
                                <figure className="my-5 inline-flex max-w-full flex-col items-start gap-2 sm:my-7 2xl:my-8">
                                  {/* Imagem da alternativa caso exista */}
                                  <img
                                    src={alternative.imageUrl}
                                    alt={
                                      alternative?.imageAlt ||
                                      "Imagem da alternativa"
                                    }
                                    className="max-h-30 max-w-full rounded-md object-contain sm:max-h-40 2xl:max-h-50"
                                  />

                                  {/* Caso exista uma legenda da foto da alternativa */}
                                  {alternative?.imageCaption && (
                                    <figcaption className="max-w-full text-left text-xs leading-4 italic text-slate-500 sm:text-xs">
                                      {alternative.imageCaption}
                                    </figcaption>
                                  )}
                                </figure>
                              )}

                              <span className="block whitespace-pre-wrap wrap-break-word text-sm leading-7 text-slate-700 sm:text-[15px] 2xl:text-base 2xl:leading-8 min-[1920px]:text-[17px]">
                                {/* Texto da alternativa */}
                                {alternative?.text}
                              </span>
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </article>
                );
              })}
            </div>

            {/* Finalização */}
            <footer className="border-t border-slate-200 bg-slate-50/60 px-4 py-6 sm:px-6 lg:px-10 2xl:px-12 2xl:py-8 min-[1920px]:px-14">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-semibold text-blue-950 2xl:text-lg">
                    Finalização do simulado
                  </h3>

                  <p className="mt-1 text-sm leading-6 text-slate-500 2xl:text-base">
                    Confira suas respostas antes de entregar a prova.
                  </p>
                </div>

                {/* TODO: ACTION - Finalizar simulado */}
                {/* TODO: THEME - Botão principal */}
                <button
                  type="button"
                  className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-700 sm:w-auto 2xl:px-8 2xl:py-3.5"
                >
                  Finalizar simulado
                  <Send className="size-4" strokeWidth={1.8} />
                </button>
              </div>
            </footer>
          </section>
        )}
      </main>
    </section>
  );
};

export default StudentSimulationContent;
