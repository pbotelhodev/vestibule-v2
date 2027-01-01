import SimulationSourceCredit from "../../ui/SimulationSourceCredit";
import {simulationDescriptionParts} from "../../../services/simulationSourceCredit";
import {
  ArrowRight,
  Atom,
  BookOpenCheck,
  BookOpenText,
  Calculator,
  CheckCircle2,
  Clock3,
  FlaskConical,
  Globe2,
  Landmark,
  Languages,
  LibraryBig,
  Lock,
  Microscope,
  Palette,
  RotateCcw,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { timePerQuestions } from "../../../services/simulations/timePerQuestions";
import { getSimulationStatus, isFreeQuotaBlocked } from "../../../services/simulations/simulationStatus";

// Ícones das matérias
const areaIcons = {
  matematica: Calculator,
  linguas: Languages,
  portugues: BookOpenText,
  literatura: LibraryBig,
  ingles: Languages,
  espanhol: Languages,
  artes: Palette,
  historia: Landmark,
  geografia: Globe2,
  biologia: Microscope,
  fisica: Atom,
  quimica: FlaskConical,
  ciencias_humanas: Globe2,
  ciencias_natureza: Atom,
  "ciencias-humanas": Globe2,
  "ciencias-natureza": Atom,
  filosofia: BookOpenText,
  sociologia: Globe2,
  tecnologia: Calculator,
  arte: Palette,
  educacao_fisica: Atom,
  ensino_religioso: LibraryBig,
  projeto_de_vida: BookOpenCheck,
  geral: BookOpenCheck,
};

// Nomes das matérias
const subjectLabel = {
  matematica: "Matemática",
  linguas: "Línguas",
  portugues: "Português",
  literatura: "Literatura",
  ingles: "Inglês",
  espanhol: "Espanhol",
  artes: "Artes",
  historia: "História",
  geografia: "Geografia",
  biologia: "Biologia",
  fisica: "Física",
  quimica: "Química",
  ciencias_humanas: "Ciências Humanas",
  ciencias_natureza: "Ciências da Natureza",
  "ciencias-humanas": "Ciências Humanas",
  "ciencias-natureza": "Ciências da Natureza",
  filosofia: "Filosofia",
  sociologia: "Sociologia",
  tecnologia: "Tecnologia",
  arte: "Arte",
  educacao_fisica: "Educação Física",
  ensino_religioso: "Ensino Religioso",
  projeto_de_vida: "Projeto de Vida",
  geral: "Geral",
};

// Cores das matérias
const subjectIconColor = {
  matematica: "text-violet-600",
  linguas: "text-sky-600",
  portugues: "text-rose-600",
  literatura: "text-fuchsia-600",
  ingles: "text-cyan-600",
  espanhol: "text-orange-600",
  artes: "text-pink-600",
  historia: "text-amber-600",
  geografia: "text-emerald-600",
  biologia: "text-lime-600",
  fisica: "text-indigo-600",
  quimica: "text-teal-600",
  ciencias_humanas: "text-blue-600",
  ciencias_natureza: "text-green-600",
  "ciencias-humanas": "text-blue-600",
  "ciencias-natureza": "text-green-600",
  filosofia: "text-fuchsia-600",
  sociologia: "text-sky-600",
  tecnologia: "text-blue-600",
  arte: "text-pink-600",
  educacao_fisica: "text-emerald-600",
  ensino_religioso: "text-amber-600",
  projeto_de_vida: "text-blue-600",
  geral: "text-slate-500",
};

// Configurações dos planos
const requiredPlanLabel = {
  free: "Free",
  pro: "Pro",
  premium: "Premium",
};

const themeByPlan = {
  free: {
    cardHover: "hover:border-violet-200 hover:shadow-violet-950/10",

    subjectText: "text-violet-600",

    dot: "bg-violet-600",

    button: "text-white bg-violet-600 shadow-violet-600/25",
  },

  pro: {
    cardHover: "hover:border-blue-200 hover:shadow-blue-950/10",

    subjectText: "text-blue-700",

    dot: "bg-blue-700",

    button: "text-white bg-blue-700 shadow-blue-700/25",
  },

  premium: {
    cardHover: "hover:border-teal-300 hover:shadow-teal-950/15",

    subjectText:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 bg-clip-text text-transparent",

    dot: "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500",

    button:
      "text-white bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 shadow-teal-700/25",
  },
};

const SimulationCard = ({ simulation, studentPlan, preview = false, previewPresentation = null }) => {
  const navigate = useNavigate();
  const presentation = preview ? previewPresentation : null;
  const {description,credits}=simulationDescriptionParts(simulation);

  const studentPlanKey = studentPlan?.toLowerCase() || "free";

  const currentTheme = themeByPlan[studentPlanKey] || themeByPlan.free;

  const requiredPlan = simulation.requiredPlan?.toLowerCase() || "free";

  const subject = (simulation.enemYear ? simulation.subject : simulation.catalogSubject || simulation.subject)?.toLowerCase() || "geral";

  const finalStatus = getSimulationStatus(simulation, studentPlanKey);

  const completed = finalStatus === "done";
  const canRetry = completed && simulation.institutional !== true && simulation.canRetry !== false && studentPlanKey === "premium" && simulation.canStart === true;
  const rank = { free: 1, pro: 2, premium: 3 };
  const upgradeNeeded = finalStatus === "locked" && simulation.institutional !== true && (rank[studentPlanKey] ?? 1) < (rank[requiredPlan] ?? 1);

  const quotaBlocked = isFreeQuotaBlocked(simulation, studentPlanKey, preview);

  // Estados do simulado
  const statusConfig = {
    available: {
      label: "Novo",
      Icon: BookOpenCheck,
      badge: "bg-slate-100 text-slate-600 ring-slate-200",
      buttonLabel: "Começar",
    },

    progress: {
      label: "Em andamento",
      Icon: Clock3,
      badge: "bg-blue-50 text-blue-700 ring-blue-100",
      buttonLabel: "Continuar",
    },

    done: {
      label: "Finalizado",
      Icon: CheckCircle2,
      badge: "bg-emerald-50 text-emerald-700 ring-emerald-100",
      buttonLabel: "Ver resultado",
    },

    locked: {
      label: upgradeNeeded ? `Plano ${requiredPlanLabel[requiredPlan]}` : simulation.monthlyBlocked ? "Limite mensal" : "Indisponível",
      Icon: Lock,
      badge: "bg-slate-100 text-slate-500 ring-slate-200",
      buttonLabel: quotaBlocked ? "Obter tentativa extra" : upgradeNeeded ? `Conhecer ${requiredPlanLabel[requiredPlan]}` : "Indisponível",
    },
  };

  const currentStatus = statusConfig[finalStatus] || statusConfig.available;

  const AreaIcon = areaIcons[subject] || BookOpenCheck;

  const CardIcon = finalStatus === "locked" ? Lock : AreaIcon;

  const iconColor =
    finalStatus === "locked"
      ? "text-slate-400"
      : subjectIconColor[subject] || subjectIconColor.geral;

  const quantQuestions = simulation?.questionCount ?? simulation?.questions?.length ?? 0;

  const duration = timePerQuestions(
    simulation?.timePerQuestionsSecond,
    quantQuestions,
    simulation?.totalTimeSeconds,
  );

  // Navegação
  const handleAction = () => {
    if (preview) { navigate("/signup"); return; }
    if (finalStatus === "locked") { if (upgradeNeeded) navigate("/planos"); else if (quotaBlocked) navigate("/student/simulados#tentativas-extras"); return; }

    if (finalStatus === "done") {
      navigate(`/student/simulados/${simulation.publicId}/resultado`, {
        state: { publicId: simulation.publicId },
      });

      return;
    }

    navigate(`/student/simulados/${simulation.publicId}`);
  };

  return (
    <article
      className={[
        "group relative flex min-h-77.5 flex-col overflow-hidden rounded-[1.7rem] border bg-white p-5 shadow-sm transition-all duration-300 xl:min-h-73 xl:p-4 2xl:min-h-80 2xl:rounded-4xl 2xl:p-5",
        finalStatus === "locked"
          ? (quotaBlocked ? "border-violet-100 hover:border-violet-300" : "border-slate-200 opacity-75")
          : `border-slate-200 -translate-y-1 hover:shadow-xl ${currentTheme.cardHover}`,
      ].join(" ")}
    >
      <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-linear-to-r from-transparent via-slate-200 to-transparent" />

      <div className="relative z-10 flex flex-1 flex-col">
        <div className="flex-1">
          {/* Ícone e status */}
          <div className="flex items-start justify-between gap-4">
            <div
              className={[
                "grid size-10 shrink-0 place-items-center rounded-2xl transition-all duration-300 group-hover:scale-105 2xl:size-11",
                iconColor,
              ].join(" ")}
            >
              <CardIcon className="size-5 xl:size-4.75 2xl:size-5" />
            </div>

            <span
              className={[
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 transition-all duration-300 xl:px-2.5 xl:text-[0.68rem] 2xl:px-3 2xl:text-xs",
                currentStatus.badge,
              ].join(" ")}
            >
              <currentStatus.Icon className="size-3.5 xl:size-3 2xl:size-3.5" />

              {presentation?.statusLabel ?? currentStatus.label}
            </span>
          </div>

          {/* Informações do simulado */}
          <div className="mt-5 xl:mt-4 2xl:mt-5">
            <div className="flex items-center gap-2">
              <span
                className={[
                  "size-1.5 shrink-0 rounded-full",
                  finalStatus === "locked" ? "bg-slate-300" : currentTheme.dot,
                ].join(" ")}
              />

              <p
                className={[
                  "line-clamp-1 text-xs font-extrabold uppercase tracking-[0.16em] xl:text-[0.68rem] 2xl:text-xs",
                  finalStatus === "locked"
                    ? "text-slate-400"
                    : currentTheme.subjectText,
                ].join(" ")}
              >
                {presentation?.subjectLabel ?? (simulation.enemYear ? "ENEM "+simulation.enemYear+" · "+(subjectLabel[subject]||"Geral") : simulation.originCode
                  ? `${simulation.originCode.toUpperCase()} · ${subjectLabel[subject] || "Geral"}`
                  : subjectLabel[subject] || "Geral")}
              </p>
            </div>

            <h3 className="mt-2 min-w-0 line-clamp-2 wrap-break-word text-[1.05rem] font-bold leading-snug text-slate-950 xl:text-[0.98rem] 2xl:text-lg">
              {presentation?.title ?? simulation.title}
            </h3>

            {description&&<p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500 xl:text-xs xl:leading-5 2xl:text-sm 2xl:leading-6">{description}</p>}
            <SimulationSourceCredit credits={credits} className="mt-2"/>
          </div>
        </div>

        {/* Informações complementares */}
        <div className="mt-5 xl:mt-4 2xl:mt-5">
          <div className="grid grid-cols-2 gap-2.5 xl:gap-2 2xl:gap-2.5">
            {/* Quantidade de questões */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-3 transition-all duration-300 xl:px-2.5 xl:py-2.5 2xl:px-3 2xl:py-3">
              <p className="text-[0.67rem] font-bold text-slate-500 2xl:text-xs">
                {quantQuestions===1?"Questão":"Questões"}
              </p>

              <p className="mt-1 text-base font-bold text-slate-950 xl:text-sm 2xl:text-base">
                {presentation?.questionText ?? quantQuestions}
              </p>
            </div>

            {/* Tempo */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-3 transition-all duration-300 xl:px-2.5 xl:py-2.5 2xl:px-3 2xl:py-3">
              <p className="text-[0.67rem] font-bold text-slate-500 2xl:text-xs">
                Tempo
              </p>

              <p className="mt-1 inline-flex flex-wrap items-baseline gap-x-1.5 text-base font-bold text-slate-950 xl:text-sm 2xl:text-base">
                {presentation?.timeText ?? <>
                  {duration.hours > 0 && <span>{duration.hours}h</span>}

                {(duration.minutes > 0 || duration.hours > 0) && (
                  <span>{duration.minutes}m</span>
                )}

                {(duration.seconds > 0 ||
                  (duration.hours === 0 && duration.minutes === 0)) && (
                  <span>{duration.seconds}s</span>
                )}
                </>}
              </p>
            </div>
          </div>

          {/* Ações do simulado */}
          {completed && simulation.monthlyBlocked && (
            <p className="mt-3 text-[11px] font-medium text-slate-500">Limite mensal atingido. Resultado disponível.</p>
          )}
          {finalStatus === "locked" && <p className="mt-3 text-xs leading-5 text-slate-600">{upgradeNeeded?`Este simulado exige o plano ${requiredPlanLabel[requiredPlan]}.`:quotaBlocked?"Você atingiu seu limite mensal Free. Use uma tentativa extra ou aguarde a renovação.":"Este simulado não está liberado para esta conta no momento."}</p>}
          <div className={`mt-4 grid gap-2 ${canRetry ? "grid-cols-1 2xl:grid-cols-2" : "grid-cols-1"}`}>
          <button
            type="button"
            onClick={handleAction}
            disabled={finalStatus === "locked" && !upgradeNeeded && !quotaBlocked}
            className={[
              "inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-bold transition-all duration-300 focus-visible:outline-2 focus-visible:outline-teal-500 xl:min-h-10 xl:text-xs 2xl:min-h-11 2xl:text-sm",
              finalStatus === "locked"
                ? quotaBlocked ? "bg-violet-600 text-white hover:bg-violet-700" : upgradeNeeded ? "bg-slate-100 text-slate-700 hover:bg-slate-200" : "bg-slate-100 text-slate-400 cursor-not-allowed"
                : `${preview ? "text-white bg-teal-700 shadow-teal-700/25" : currentTheme.button} hover:-translate-y-0.5 hover:shadow-lg`,
            ].join(" ")}
          >
            {currentStatus.buttonLabel}

            {(finalStatus !== "locked" || quotaBlocked) && (
              <ArrowRight className="size-4 transition group-hover:translate-x-0.5 xl:size-3.5 2xl:size-4" />
            )}
          </button>
          {canRetry && (
            <button
              type="button"
              aria-label="Refazer simulado"
              title="Iniciar nova tentativa"
              onClick={() => navigate(`/student/simulados/${simulation.publicId}`)}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-white px-2.5 py-2 text-sm font-bold text-teal-700 transition hover:bg-teal-50 hover:border-teal-300 focus-visible:outline-2 focus-visible:outline-teal-500 xl:min-h-10 xl:text-xs 2xl:min-h-11 2xl:text-sm"
            >
              <RotateCcw className="size-3.5 shrink-0" strokeWidth={2} /> Refazer
            </button>
          )}
          </div>
        </div>
      </div>
    </article>
  );
};

export default SimulationCard;
