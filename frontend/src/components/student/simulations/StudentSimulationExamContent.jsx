import {revisionDraftKey,readRevisionDraft,writeRevisionDraft,clearRevisionDraft} from "../../../services/simulations/contentRevisionDraft";
import SimulationSourceCredit from "../../ui/SimulationSourceCredit";
/* eslint-disable no-unused-vars */
import { useState, useEffect, useRef } from "react";
import SimulationReference,{applicableReferences} from "../../ui/SimulationReference";
import AcademicText from "../../ui/AcademicText";
import MediaImage from "../../ui/MediaImage";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flag,
  Timer,
  Play,
  Send,
  LockKeyhole,
  Check,
} from "lucide-react";
import { useNavigate, Link } from "react-router-dom";

import { userPlansData } from "../../../services/userPlans";
import { simulationTheme } from "../../../services/simulations/planTheme";
import { timePerQuestions } from "../../../services/simulations/timePerQuestions";

import { setAttemptExam } from "../../../services/simulations/serviceSimulations";

function ExamAlternative({alternative,letter,isSelected,onSelect,theme,simulationId,question}){
  const [zoomTarget,setZoomTarget]=useState(null);
  return (
    <div
      data-exam-alternative={letter}
      className="mt-5 space-y-1 sm:mt-7 sm:space-y-2 2xl:mt-8"
    >
      <button
        onClick={onSelect}
        type="button" aria-pressed={isSelected}
        className={`group flex min-h-12 w-full cursor-pointer items-start gap-3 rounded-lg border px-2 py-3 text-left transition-colors sm:gap-4 sm:px-3 lg:px-4 2xl:gap-5 2xl:py-3.5 ${
          isSelected
            ? theme.selectedAlternative
            : "border-transparent hover:border-slate-200 hover:bg-slate-50"
        }`}
      >
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-full border text-xs font-semibold transition-colors 2xl:size-9 2xl:text-sm ${
            isSelected
              ? theme.selectedLetter
              : "border-slate-300 bg-white text-slate-600 group-hover:border-slate-400"
          }`}
        >
          {letter}
        </span>

        <span className="min-w-0 flex-1 pt-0.5 2xl:pt-1">
          {alternative?.imageUrl && (
            <figure className="my-5 inline-flex max-w-full flex-col items-start gap-2 sm:my-7 2xl:my-8">
              {/* Imagem da alternativa caso exista */}
              <MediaImage
                simulationId={simulationId}
                expandable externalTrigger triggerTarget={zoomTarget}
                zoomLabel={"Ampliar alternativa "+letter} caption={alternative.imageCaption}
                src={alternative.imageUrl}
                alt={
                  alternative?.imageAlt ||
                  "Imagem da alternativa "+letter
                }
                className="max-h-[min(45dvh,28rem)] max-w-full rounded-md object-contain"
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
            <AcademicText text={alternative?.text} question={question}/>
          </span>
        </span>
      </button>
      {alternative.imageUrl&&<div ref={setZoomTarget} className="ml-12 sm:ml-15 2xl:ml-16"/>}
    </div>
  );
}

const StudentSimulationContent = ({ simulation, student, schoolMode=false, submitAttempt=setAttemptExam, basePath="/student" }) => {
  const serverRun=schoolMode&&simulation?.attemptStartedAt&&simulation?.deadlineAt;
  const versioned=Boolean(simulation?.contentRevisionId&&simulation?.contentRevisionToken);
  const draftKey=versioned?revisionDraftKey(student?.id,simulation.publicId,schoolMode):null;
  const [pinnedDraft]=useState(()=>{const d=readRevisionDraft(draftKey);return d?.revisionId===simulation.contentRevisionId&&d?.token===simulation.contentRevisionToken?d:null;});
  const [instructions, setInstructions] = useState(!serverRun&&!pinnedDraft);
  // Unversioned institutional behavior remains unchanged; never mix an old unpinned school's answers with a revision.
  const runStorageKey=serverRun&&!versioned?"vestibule.exam:"+student?.id+":"+simulation.publicId+":"+simulation.attemptStartedAt:null;
  const [answers, setAnswers] = useState(()=>{try{return pinnedDraft?.answers??(runStorageKey?JSON.parse(sessionStorage.getItem(runStorageKey)||"{}"):{});}catch{return {};}});
  useEffect(()=>{if(runStorageKey){try{sessionStorage.setItem(runStorageKey,JSON.stringify(answers))}catch{/* local storage unavailable */}}},[answers,runStorageKey]);
  const [review, setReview] = useState(pinnedDraft?.review||{});
  const [checkout, setCheckout] = useState(false);
  const [startedAt, setStartedAt] = useState(serverRun?simulation.attemptStartedAt:pinnedDraft?.startedAt??null);
  useEffect(()=>{if(draftKey&&startedAt)writeRevisionDraft(draftKey,{revisionId:simulation.contentRevisionId,token:simulation.contentRevisionToken,startedAt,answers,review});},[draftKey,startedAt,answers,review,simulation.contentRevisionId,simulation.contentRevisionToken]);
  const clockOffset=useRef(serverRun?Date.parse(simulation.serverNow)-Date.now():0);
  const sendingRef = useRef(false);
  const [sending, setSending] = useState(false);

  const navigate = useNavigate();

  const theme =
    simulationTheme[schoolMode?"institutional":student?.planActive?.toLowerCase()] ??
    simulationTheme.free;
  const plan = simulation?.requiredPlan?.toLowerCase();
  const studentPlan = schoolMode?"institutional":student?.planActive?.toLowerCase() ?? "free";
  const title = simulation?.title;
  const subject = simulation?.subject?.toLowerCase();
  const quantQuestions = simulation?.questions?.length;
  const publicId = simulation?.publicId;

  const duration = timePerQuestions(
    simulation?.timePerQuestionsSecond,
    quantQuestions,
    simulation?.totalTimeSeconds,
  );
  const totalSeconds =
    duration.hours * 3600 + duration.minutes * 60 + duration.seconds;

  const [remainingSeconds, setRemainingSeconds] = useState(()=>serverRun?Math.max(0,Math.ceil((Date.parse(simulation.deadlineAt)-Date.now()-clockOffset.current)/1000)):totalSeconds);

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


  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;
  const formattedTime = [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");

  useEffect(() => {
    if (instructions || !startedAt) return;
    const deadline = serverRun?Date.parse(simulation.deadlineAt):new Date(startedAt).getTime() + totalSeconds * 1000;
    const tick = () => setRemainingSeconds(Math.max(0, Math.ceil((deadline - Date.now()-clockOffset.current) / 1000)));
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [instructions, startedAt, totalSeconds,serverRun,simulation.deadlineAt]);

  useEffect(() => {
    if (!instructions && remainingSeconds === 0) {
      handleSendData("timeout");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instructions, remainingSeconds]);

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

  const handleSendData = async (reason) => {
    if (sendingRef.current || !startedAt) return;
    sendingRef.current = true;
    setSending(true);
    const dataExam = {
      answers,
      review,
      startedAt,
      finishedAt: new Date().toISOString(),
      finishReason: reason,
      ...(simulation.contentRevisionToken?{contentRevisionToken:simulation.contentRevisionToken}:{}),
    };

    try {
      const response = await submitAttempt(publicId, dataExam);
      if(runStorageKey){try{sessionStorage.removeItem(runStorageKey)}catch{/* no local draft */}}
      clearRevisionDraft(draftKey);

      // Navega somente após o banco confirmar o registro
      navigate(`${basePath}/simulados/${publicId}/${response.attemptId}`, {
        state: { dataExam:{answers,review,startedAt,finishedAt:dataExam.finishedAt,finishReason:reason} },
        replace: true,
      });
    } catch (error) {
      console.error("Erro na entrega:",error.response?.status);
      console.error("Status HTTP:", error.response?.status);
      console.error("Resposta do backend:", error.response?.data);

      sendingRef.current = false;
      setSending(false);
      alert(error.response?.data?.error || "Erro ao registrar a tentativa. Tente novamente.");
    }
  };

  const planIsBlocked = () => {
    if (simulation?.institutional === true) return false;
    if (studentPlan === "free" && plan !== "free") {
      return true;
    }

    if (studentPlan === "pro" && plan === "premium") {
      return true;
    }

    return false;
  };

  /* Verificador de an */
  if (planIsBlocked()) {
    const availableUpgrades = userPlansData.filter(({ name }) => {
      const planName = name.toLowerCase();

      return studentPlan === "free"
        ? planName === "pro" || planName === "premium"
        : planName === "premium";
    });

    return (
      <section className="mx-auto flex min-h-[calc(100dvh-8rem)] w-full max-w-6xl flex-col justify-center px-3 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10 xl:py-6 2xl:py-8">
        <button
          type="button"
          onClick={() => navigate(basePath+"/simulados")}
          className="top-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-700 sm:left-6 sm:top-5"
        >
          <ArrowLeft className="size-4" strokeWidth={1.8} />
          <span>Voltar</span>
        </button>
        {/* Mensagem principal */}
        <div className="mx-auto w-full max-w-2xl shrink-0 text-center">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-700 sm:mb-5 sm:size-14">
            <LockKeyhole className="size-5 sm:size-6" strokeWidth={1.7} />
          </div>

          <h1 className="min-w-0 wrap-break-word text-xl font-bold tracking-tight text-blue-950 sm:text-2xl xl:text-3xl">
            Desbloqueie este simulado
          </h1>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500 sm:mt-3 sm:leading-7 xl:text-base">
            Seu plano atual não inclui o acesso a esta prova. Escolha um plano
            compatível para continuar sua preparação no Vestibule.
          </p>
        </div>

        {/* Planos disponíveis */}
        <div className="mx-auto mt-7 w-full max-w-4xl sm:mt-9 lg:mt-10 xl:mt-9">
          <div
            className={`grid items-stretch gap-3 sm:gap-4 ${
              availableUpgrades.length === 2
                ? "md:grid-cols-2"
                : "mx-auto max-w-md"
            }`}
          >
            {availableUpgrades.map(
              ({
                name,
                badge,
                price,
                period,
                description,
                Icon,
                iconClass,
                badgeClass,
                priceClass,
                buttonLabel,
                buttonTo,
                buttonClass,
                features,
              }) => {
                const planName = name.toLowerCase();

                const unlocksSimulation =
                  planName === "premium" || plan === "pro";

                const isPremium = planName === "premium";

                return (
                  <article
                    key={name}
                    className={`relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-white p-4 transition-shadow duration-200 hover:shadow-lg sm:rounded-3xl sm:p-5 lg:p-6 ${
                      isPremium
                        ? "border-amber-200 bg-linear-to-b from-amber-50/60 via-white to-white shadow-md shadow-amber-500/5"
                        : "border-violet-200 shadow-md shadow-violet-950/5"
                    }`}
                  >
                    {/* Identidade visual do plano */}
                    <div
                      className={`absolute inset-x-0 top-0 h-1 ${
                        isPremium
                          ? "bg-linear-to-r from-amber-300 via-amber-400 to-amber-500"
                          : "bg-linear-to-r from-violet-700 via-violet-500 to-amber-400"
                      }`}
                    />

                    {/* Identificação */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`grid size-10 shrink-0 place-items-center rounded-xl sm:size-11 ${iconClass}`}
                        >
                          <Icon className="size-5" />
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
                            {name}
                          </h3>

                          <p className="mt-0.5 text-xs font-medium text-slate-400">
                            Vestibule {name}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold sm:px-3 sm:text-[11px] ${badgeClass}`}
                      >
                        {badge}
                      </span>
                    </div>

                    {/* Descrição e preço */}
                    <div className="mt-4 sm:mt-5 lg:mt-6">
                      <p className="text-sm leading-6 text-slate-500 sm:min-h-10">
                        {description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-end gap-1.5 sm:mt-5">
                        <strong
                          className={`text-3xl font-bold tracking-tight sm:text-4xl ${priceClass}`}
                        >
                          {price}
                        </strong>

                        <span className="pb-1 text-sm font-medium text-slate-400">
                          {period}
                        </span>
                      </div>
                    </div>

                    {/* Benefícios */}
                    <div className="mt-5 flex-1 border-t border-slate-100 pt-4 sm:mt-6 sm:pt-5">
                      <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 sm:mb-4">
                        O que está incluído
                      </p>

                      <ul className="space-y-2.5 sm:space-y-3">
                        {features.map((feature) => (
                          <li
                            key={feature}
                            className="flex items-start gap-2.5 text-sm leading-5 text-slate-600 sm:leading-6"
                          >
                            <Check
                              className={`mt-0.5 size-4 shrink-0 sm:mt-1 ${
                                isPremium ? "text-amber-600" : "text-violet-600"
                              }`}
                              strokeWidth={2.2}
                            />

                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Compatibilidade */}
                    <div
                      className={`mt-5 flex items-start gap-2.5 rounded-xl border px-3 py-2.5 sm:mt-6 sm:px-3.5 sm:py-3 ${
                        unlocksSimulation
                          ? "border-emerald-100 bg-emerald-50/70"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      {unlocksSimulation ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      ) : (
                        <LockKeyhole className="mt-0.5 size-4 shrink-0 text-slate-400" />
                      )}

                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold ${
                            unlocksSimulation
                              ? "text-emerald-800"
                              : "text-slate-600"
                          }`}
                        >
                          {unlocksSimulation
                            ? "Desbloqueia este simulado"
                            : "Este simulado exige Premium"}
                        </p>

                        <p className="mt-0.5 text-xs leading-5 text-slate-500">
                          {unlocksSimulation
                            ? "Compatível com o nível exigido por esta prova."
                            : "Disponível ao contratar o plano Premium."}
                        </p>
                      </div>
                    </div>

                    {/* Ação comercial */}
                    <Link
                      to={buttonTo}
                      className={`mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors sm:mt-5 sm:min-h-12 sm:py-3 ${buttonClass}`}
                    >
                      {buttonLabel}

                      <ArrowRight
                        className="size-4 shrink-0"
                        strokeWidth={1.8}
                      />
                    </Link>
                  </article>
                );
              },
            )}
          </div>

          {/* Observação */}
          <p className="mt-5 text-center text-xs leading-5 text-slate-400 sm:mt-6">
            Consulte as condições e os recursos de cada plano antes de
            contratar.
          </p>
        </div>
      </section>
    );
  }

  /* Modal de checkout da prova */
  if (checkout) {
    return (
      <div className="fixed inset-0 z-9999 flex items-center justify-center bg-slate-950/50 px-4 py-6 backdrop-blur-sm">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-modal-title"
          className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8"
        >
          {/* Cabeçalho */}
          <h2
            id="finish-modal-title"
            className="text-xl font-bold tracking-tight text-blue-950"
          >
            Finalizar simulado?
          </h2>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            Confira sua situação antes de entregar a prova. Depois de confirmar,
            suas respostas não poderão ser alteradas.
          </p>

          {/* Resumo da prova */}
          <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50 px-2 py-3 text-center">
              <p className="text-xl font-bold tabular-nums text-blue-950">
                {quantAnswers}
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                Respondidas
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 px-2 py-3 text-center">
              <p className="text-xl font-bold tabular-nums text-blue-950">
                {quantQuestions - quantAnswers}
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                Em branco
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 px-2 py-3 text-center">
              <p className="text-xl font-bold tabular-nums text-blue-950">
                {formattedTime}
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                Tempo restante
              </p>
            </div>
          </div>

          {/* Ações */}
          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row">
            <button
              onClick={() => setCheckout(false)}
              type="button"
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Continuar prova
            </button>

            <button
              onClick={() => {
                handleSendData("manual");
              }}
              type="button"
              disabled={sending}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-800"
            >
              {sending ? "Registrando..." : "Confirmar entrega"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-450 flex-col gap-4 px-3 py-3 sm:gap-5 sm:px-5 sm:py-4 md:px-6 lg:px-6 lg:py-5 xl:gap-6 2xl:px-8 2xl:py-6 min-[1920px]:max-w-480 min-[1920px]:px-10">
      {/* Cabeçalho */}

      <header className="student-focus-header sticky top-0 z-50 rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm sm:px-5 sm:py-4 lg:px-6 2xl:px-7 2xl:py-5">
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
                  {simulation?.institutional ? "Institucional" : `Plano ${plan}`}
                </span>
              </div>

              <SimulationSourceCredit simulation={simulation} className="mt-1"/>
              <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-slate-500 sm:mt-2 sm:gap-2 sm:text-xs 2xl:text-sm">
                <span className="truncate capitalize">{subject}</span>

                <span className="size-1 shrink-0 rounded-full bg-slate-300" />

                <span className="shrink-0">{quantQuestions} {quantQuestions===1?"questão":"questões"}</span>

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
                  {progress.toLocaleString("pt-BR",{maximumFractionDigits:1})}%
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

            {studentPlan === "premium" && (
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
            )}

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
                  setStartedAt(new Date().toISOString());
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
                {quantQuestions} {quantQuestions===1?"questão":"questões"}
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
                    {applicableReferences(simulation?.references,question.order).length>0&&<div className="mb-5 space-y-2">{applicableReferences(simulation.references,question.order).map((note,i)=><SimulationReference key={i} note={note} question={question} simulationId={simulation?.publicId||simulation?.id} collapsed={note.from!==question.order}/>)}</div>}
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
                        <AcademicText text={question?.statement} question={question}/>
                      </p>

                      {/* Se houver imagem exibe */}
                      {question?.imageUrl && (
                        <figure className="my-5 flex justify-center sm:my-7 2xl:my-8">
                          <div className="inline-flex max-w-full flex-col items-center gap-2">
                            <MediaImage
                              simulationId={simulation?.publicId||simulation?.id}
                              src={question?.imageUrl} expandable caption={question?.imageCaption}
                              alt={question?.imageAlt || "Imagem da questão"}
                              className={(question?.imageCaption?.startsWith("Caderno oficial do ENEM")||/^Enunciado e alternativas (?:originais .*? )?da quest[aã]o/i.test(question?.imageAlt||""))?"w-full max-w-[50rem] max-h-none rounded-md object-contain":"max-h-[min(65dvh,38rem)] max-w-full rounded-md object-contain"}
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
                      {question?.statementAfterImage && (
                        <p className="whitespace-pre-wrap wrap-break-word text-[15px] leading-7 text-slate-800 sm:text-base sm:leading-8 2xl:text-[17px] 2xl:leading-8 min-[1920px]:text-lg min-[1920px]:leading-9">
                          {/* Enunciado da questão */}
                          <AcademicText text={question?.statementAfterImage} question={question}/>
                        </p>
                      )}
                    </div>

                    {/* Alternativas */}
                    {question?.alternatives?.map((alternative, index) => (
                      <ExamAlternative
                        key={alternative.id}
                        alternative={alternative}
                        question={question}
                        letter={alternative.letter || String.fromCharCode(65 + index)}
                        isSelected={answers[question.id]===alternative.id}
                        onSelect={()=>handleSelectAnswer(question?.id,alternative.id)}
                        theme={theme}
                        simulationId={simulation?.publicId||simulation?.id}
                      />
                    ))}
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
                    Confira suas respostas antes de finalizar a prova.
                  </p>
                </div>

                {/* TODO: THEME - Botão principal */}
                <button
                  onClick={() => setCheckout(true)}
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
