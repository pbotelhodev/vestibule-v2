import AcademicText from "../../components/ui/AcademicText";
import { StaffRecordRow } from "./AttemptManagement";
import { useInfiniteList } from "../../services/useInfiniteList";
import InfiniteListFooter, { InfinitePageSize } from "../../components/ui/InfiniteListFooter";
import { Fragment,useState } from "react";
import SimulationReferencesEditor,{normalizeEditorNotes,serializeReferenceNotes,validateNotes} from "./SimulationReferencesEditor";
import SimulationReference,{applicableReferences} from "../../components/ui/SimulationReference";
import ImageUpload from "../../components/ui/ImageUpload";
import MediaImage from "../../components/ui/MediaImage";
import EnemItemPicker from "./EnemItemPicker";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Eye,
  FilePlus2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";

const subjects = {
  GERAL: "Geral",
  MATEMATICA: "Matemática",
  PORTUGUES: "Português",
  FISICA: "Física",
  QUIMICA: "Química",
  BIOLOGIA: "Biologia",
  FILOSOFIA: "Filosofia",
  SOCIOLOGIA: "Sociologia",
  TECNOLOGIA: "Tecnologia",
  INGLES: "Inglês",
  ESPANHOL: "Espanhol",
  HISTORIA: "História",
  GEOGRAFIA: "Geografia",
};
const plans = { FREE: "Free", PRO: "Pro", PREMIUM: "Premium" };
const inputClass =
  "mt-1.5 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:bg-slate-50 disabled:text-slate-500";
const primary =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondary =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const planColor = {
  FREE: "border-violet-100 bg-violet-50 text-violet-700",
  PRO: "border-blue-100 bg-blue-50 text-blue-700",
  PREMIUM: "border-teal-100 bg-teal-50 text-teal-800",
};
const errorText = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  "Não foi possível concluir a operação. Tente novamente.";
const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Date.now() + "-" + Math.random();
const alternative = (letter, correct = false) => ({
  key: uid(),
  letter,
  text: "",
  imageUrl: "",
  imageCaption: "",
  isCorrect: correct,
});
const newQuestion = (subject) => ({
  key: uid(),
  statement: "",
  subject,
  topic: "",
  imageUrl: "",
  imageCaption: "",
  imageAlt: "",
  statementAfterImage: "",
  alternatives: "ABCDE"
    .split("")
    .map((letter, i) => alternative(letter, i === 0)),
});
const newForm = () => ({
  title: "",
  description: "",
  enemYear: null,
  subject: "GERAL",
  requiredPlan: "FREE",
  timePerQuestionsSecond: 120,
  published: false,
  reviewStatus: "DRAFT",
  questions: [],
  references: [],
});
const toEditor = (simulation) => ({
  ...simulation,
  description: simulation.description ?? "",
  references:normalizeEditorNotes(simulation.references),
  questions: [...(simulation.questions ?? [])]
    .sort((a, b) => a.order - b.order)
    .map((q) => ({
      ...q,
      key: q.id ?? uid(),
      alternatives: [...(q.alternatives ?? [])]
        .sort((a, b) => a.letter.localeCompare(b.letter))
        .map((a) => ({ ...a, key: a.id ?? uid() })),
    })),
});
const clean = (value) => String(value ?? "").trim();
const optional = (value) => clean(value) || null;
function payload(form, published) {
  return {
    title: clean(form.title),
    description: optional(form.description),
    enemYear: form.enemYear?Number(form.enemYear):null,
    subject: form.subject,
    requiredPlan: form.requiredPlan,
    timePerQuestionsSecond: Number(form.timePerQuestionsSecond),
    ...(typeof published === "boolean" ? { published } : {}),
    references:serializeReferenceNotes(form.references||[]),
    questions: form.questions.map((q, i) => ({
      order: i + 1,
      ...(form.enemYear&&q.enemItemRef?{enemItemRef:q.enemItemRef}:{}),
      statement: clean(q.statement),
      subject: q.subject,
      topic: clean(q.topic),
      imageUrl: optional(q.imageUrl),
      imageCaption: optional(q.imageCaption),
      imageAlt: optional(q.imageAlt),
      statementAfterImage: optional(q.statementAfterImage),
      alternatives: q.alternatives.map((a, n) => ({
        letter: String.fromCharCode(65 + n),
        text: clean(a.text),
        imageUrl: optional(a.imageUrl),
        imageCaption: optional(a.imageCaption),
        isCorrect: !!a.isCorrect,
      })),
    })),
  };
}
function validate(form, published) {
  if (!clean(form.title)) return "Informe o título do simulado.";
  const time = Number(form.timePerQuestionsSecond);
  if (!Number.isInteger(time) || time < 1 || time > 3600)
    return "Informe um tempo inteiro entre 1 e 3.600 segundos por questão.";
  if (form.questions.length > 300)
    return "O simulado pode ter até 300 questões.";
  if (published && !form.questions.length)
    return "Adicione pelo menos uma questão antes de enviar ou publicar.";
  const noteError=validateNotes(form.references||[],form.questions.length);
  if(noteError)return noteError;
  if(form.questions.some(q=>q.enemItemRef)&&(![2020,2021,2022,2023,2024,2025].includes(Number(form.enemYear))||form.requiredPlan==="FREE"||form.questions.some(q=>q.alternatives.length!==5)))return "A TRI oficial exige ENEM, plano Pro ou Premium e cinco alternativas em todas as questões. Desvincule os itens TRI para usar quatro alternativas.";
  for (const [index, q] of form.questions.entries()) {
    if (!clean(q.statement) || !clean(q.topic))
      return "Questão " + (index + 1) + ": informe enunciado e assunto.";
    if (q.alternatives.length < 2 || q.alternatives.length > 8)
      return (
        "Questão " + (index + 1) + ": informe de duas a oito alternativas."
      );
    if (q.alternatives.some((a) => !clean(a.text) && !clean(a.imageUrl)))
      return (
        "Questão " +
        (index + 1) +
        ": preencha todas as alternativas com texto ou imagem."
      );
    if (q.alternatives.filter((a) => a.isCorrect).length !== 1)
      return (
        "Questão " +
        (index + 1) +
        ": selecione exatamente uma resposta correta."
      );
  }
  return null;
}

function Field({ label, hint, children, className = "" }) {
  return (
    <label className={"block min-w-0 " + className}>
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
      {hint && (
        <span className="mt-1 block text-xs leading-5 text-slate-500">
          {hint}
        </span>
      )}
    </label>
  );
}
function Select({ value, onChange, options, disabled }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={inputClass}
    >
      {Object.entries(options).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}
const reviewLabels = {
  DRAFT: "Rascunho",
  PENDING: "Aguardando aprovação",
  APPROVED: "Aprovado",
  REJECTED: "Rejeitado",
};
const reviewColors = {
  DRAFT: "border-slate-200 bg-slate-50 text-slate-700",
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  APPROVED: "border-emerald-100 bg-emerald-50 text-emerald-700",
  REJECTED: "border-rose-200 bg-rose-50 text-rose-700",
};
const reviewDots = {
  DRAFT: "bg-slate-400",
  PENDING: "bg-amber-500",
  APPROVED: "bg-emerald-500",
  REJECTED: "bg-rose-500",
};
const reviewOf = (simulation) =>
  simulation?.reviewStatus ?? (simulation?.published ? "APPROVED" : "DRAFT");
const editable = (item, admin) =>
  Boolean(item) &&
  (admin
    ? reviewOf(item) !== "PENDING"
    : !item.published && ["DRAFT", "REJECTED"].includes(reviewOf(item)));
const dateText = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(date);
};
function Status({ simulation }) {
  const status = reviewOf(simulation),
    label =
      status === "APPROVED" && simulation.published
        ? "Aprovado e publicado"
        : (reviewLabels[status] ?? "Situação desconhecida");
  return (
    <span
      className={
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold " +
        (reviewColors[status] ?? reviewColors.DRAFT)
      }
    >
      <span
        className={
          "size-1.5 rounded-full " + (reviewDots[status] ?? reviewDots.DRAFT)
        }
      />
      {label}
    </span>
  );
}
function SafeImage({url,alt,caption}){if(!url)return null;return <figure className="mt-3"><MediaImage api={api} context="staff" src={url} alt={alt??caption??"Imagem da questão"} className="max-h-72 max-w-full rounded-lg border border-slate-100 bg-slate-50 object-contain"/>{caption&&<figcaption className="mt-1 text-xs text-slate-500">{caption}</figcaption>}</figure>;}
function QuestionPreview({ question, index }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <span className="grid size-9 place-items-center rounded-lg bg-teal-50 text-sm font-bold text-teal-800">
          {index + 1}
        </span>
        <div>
          <h3 className="text-sm font-bold text-slate-950">
            {question.topic || "Questão " + (index + 1)}
          </h3>
          <p className="text-xs text-slate-500">
            {subjects[question.subject] ?? question.subject}
          </p>{question.enemItemRef&&<p className="text-xs font-semibold text-teal-700">TRI · ENEM {question.enemItemRef.replaceAll(":"," / ")}</p>}
        </div>
      </header>
      <p className="whitespace-pre-wrap wrap-break-word text-sm leading-6 text-slate-800">
        <AcademicText text={question.statement || "Enunciado ainda não preenchido."} question={question}/>
      </p>
      <SafeImage
        url={question.imageUrl}
        alt={question.imageAlt}
        caption={question.imageCaption}
      />
      {question.statementAfterImage && (
        <p className="mt-3 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-slate-800">
          <AcademicText text={question.statementAfterImage} question={question}/>
        </p>
      )}
      <div className="mt-5 space-y-2">
        {question.alternatives.map((a, i) => (
          <div
            key={a.key}
            className={
              "rounded-lg border p-3 text-sm " +
              (a.isCorrect
                ? "border-teal-200 bg-teal-50/60"
                : "border-slate-200 bg-slate-50/50")
            }
          >
            <div className="flex gap-3">
              <span className="font-bold text-slate-700">
                {String.fromCharCode(65 + i)}.
              </span>
              <div className="min-w-0 flex-1 whitespace-pre-wrap wrap-break-word leading-6 text-slate-700">
                <AcademicText text={a.text || (!a.imageUrl ? "Sem resposta" : "")} question={question}/>
                <SafeImage url={a.imageUrl} caption={a.imageCaption} />
              </div>
              {a.isCorrect && (
                <span className="flex shrink-0 items-start gap-1 font-semibold text-teal-800">
                  <Check className="size-4" />{" "}
                  <span className="hidden sm:inline">Gabarito</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}
function QuestionEditor({
  question,
  index,
  enemYear,
  allowTriLink,
  disabled,
  onChange,
  onRemove,
  onMove,
  total,
}) {
  const [expanded, setExpanded] = useState(true);
  const update = (key, value) => onChange({ ...question, [key]: value });
  const updateAlt = (i, key, value) =>
    update(
      "alternatives",
      question.alternatives.map((a, n) =>
        n === i ? { ...a, [key]: value } : a,
      ),
    );
  const removeAlt = (i) => {
    const next = question.alternatives.filter((_, n) => n !== i);
    if (!next.some((a) => a.isCorrect) && next.length)
      next[0] = { ...next[0], isCorrect: true };
    update(
      "alternatives",
      next.map((a, n) => ({ ...a, letter: String.fromCharCode(65 + n) })),
    );
  };
  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="group flex min-w-0 basis-full flex-1 cursor-pointer items-center gap-3 text-left sm:basis-auto"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-teal-50 text-sm font-bold tabular-nums text-teal-800">
            {index + 1}
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-sm text-slate-900">
              {clean(question.topic) || "Nova questão"}
            </strong>
            <span className="block truncate text-xs text-slate-500">
              {subjects[question.subject]} · {question.alternatives.length}{" "}
              alternativas
            </span>
          </span>
          <span className="ml-auto shrink-0 text-xs font-semibold text-slate-500 group-hover:text-teal-800">{expanded?"Recolher":"Expandir"}</span>
        </button>
        {!disabled && (
          <div className="ml-auto flex shrink-0 gap-1">
            <button
              type="button"
              aria-label="Mover questão para cima"
              onClick={() => onMove(-1)}
              disabled={index === 0}
              className="grid size-8 cursor-pointer place-items-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft className="size-4 rotate-90" />
            </button>
            <button
              type="button"
              aria-label="Mover questão para baixo"
              onClick={() => onMove(1)}
              disabled={index === total - 1}
              className="grid size-8 cursor-pointer place-items-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight className="size-4 rotate-90" />
            </button>
            <button
              type="button"
              aria-label={"Remover questão " + (index + 1)}
              onClick={onRemove}
              className="grid size-8 cursor-pointer place-items-center rounded-md border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        )}
      </header>
      {expanded && (
        <div className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Matéria">
              <Select
                value={question.subject}
                onChange={(v) => update("subject", v)}
                options={subjects}
                disabled={disabled}
              />
            </Field>
            <Field label="Assunto">
              <input
                disabled={disabled}
                value={question.topic}
                maxLength={200}
                onChange={(e) => update("topic", e.target.value)}
                placeholder="Ex.: funções quadráticas"
                className={inputClass}
              />
            </Field>
          </div>
          {enemYear>=2020&&enemYear<=2025&&(allowTriLink?<EnemItemPicker key={enemYear+":"+question.key} year={enemYear} question={question} disabled={disabled} onChange={onChange}/>:question.enemItemRef?<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><span>A TRI exige plano Pro ou Premium e cinco alternativas na prova inteira.</span>{!disabled&&<button type="button" className={secondary} onClick={()=>update("enemItemRef",null)}>Desvincular TRI</button>}</div>:null)}
          <Field label="Enunciado">
            <textarea
              rows={4}
              maxLength={30000}
              disabled={disabled}
              value={question.statement}
              onChange={(e) => update("statement", e.target.value)}
              placeholder="Escreva a questão completa..."
              className={inputClass + " resize-y"}
            />
          </Field>
          <details className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-600">
              Imagem do enunciado e texto complementar
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="URL da imagem" className="sm:col-span-2">
                <input
                  disabled={disabled}
                  value={question.imageUrl ?? ""}
                  onChange={(e) => update("imageUrl", e.target.value)}
                  placeholder="https://..."
                  className={inputClass}
                />
              </Field><ImageUpload className="sm:col-span-2" api={api} endpoint="/staff/media/exam" context="staff" value={question.imageUrl||""} onChange={url=>update("imageUrl",url)} disabled={disabled} preview/>
              <Field label="Legenda">
                <input
                  disabled={disabled}
                  value={question.imageCaption ?? ""}
                  maxLength={500}
                  onChange={(e) => update("imageCaption", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Descrição acessível da imagem">
                <input
                  disabled={disabled}
                  value={question.imageAlt ?? ""}
                  maxLength={500}
                  onChange={(e) => update("imageAlt", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Texto após imagem" className="sm:col-span-2">
                <textarea
                  rows={2}
                  disabled={disabled}
                  value={question.statementAfterImage ?? ""}
                  onChange={(e) =>
                    update("statementAfterImage", e.target.value)
                  }
                  className={inputClass}
                />
              </Field>
            </div>
          </details>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Alternativas</h4>
              <p className="mt-0.5 text-xs text-slate-500">
                Marque a alternativa correta.
              </p>
            </div>
            {!disabled && question.alternatives.length < 8 && (
              <button
                type="button"
                className={secondary}
                onClick={() =>
                  update("alternatives", [
                    ...question.alternatives,
                    alternative(
                      String.fromCharCode(65 + question.alternatives.length),
                    ),
                  ])
                }
              >
                <Plus className="size-4" /> {question.alternatives.length === 4 ? "Adicionar E" : "Alternativa"}
              </button>
            )}
          </div>
          <div className="space-y-3">
            {question.alternatives.map((a, i) => (
              <div
                key={a.key}
                className={
                  "rounded-lg border p-3 " +
                  (a.isCorrect
                    ? "border-teal-300 bg-teal-50/50"
                    : "border-slate-200 bg-white")
                }
              >
                <div className="flex items-center gap-2">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
                    <input
                      type="radio"
                      disabled={disabled}
                      name={"correct-" + question.key}
                      className="accent-teal-700"
                      checked={a.isCorrect}
                      onChange={() =>
                        update(
                          "alternatives",
                          question.alternatives.map((item, n) => ({
                            ...item,
                            isCorrect: n === i,
                          })),
                        )
                      }
                    />
                    <span className="flex items-center gap-2">
                      Alternativa {String.fromCharCode(65 + i)}{" "}
                      {a.isCorrect && (
                        <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                          Correta
                        </span>
                      )}
                    </span>
                  </label>
                  {!disabled && !question.enemItemRef && question.alternatives.length > 2 && (
                    <button
                      type="button"
                      aria-label={
                        "Remover alternativa " + String.fromCharCode(65 + i)
                      }
                      onClick={() => removeAlt(i)}
                      className="grid size-7 shrink-0 place-items-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </div>
                <textarea
                  aria-label={
                    "Texto da alternativa " + String.fromCharCode(65 + i)
                  }
                  disabled={disabled}
                  rows={2}
                  maxLength={10000}
                  value={a.text}
                  onChange={(e) => updateAlt(i, "text", e.target.value)}
                  placeholder="Texto da alternativa"
                  className={inputClass + " resize-y"}
                />
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-500">
                    Imagem opcional
                  </summary>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <Field label="URL">
                      <input
                        disabled={disabled}
                        value={a.imageUrl ?? ""}
                        onChange={(e) =>
                          updateAlt(i, "imageUrl", e.target.value)
                        }
                        className={inputClass}
                        placeholder="https://..."
                      />
                    </Field><ImageUpload className="sm:col-span-2" api={api} endpoint="/staff/media/exam" context="staff" value={a.imageUrl||""} onChange={url=>updateAlt(i,"imageUrl",url)} disabled={disabled} preview/>
                    <Field label="Legenda">
                      <input
                        disabled={disabled}
                        value={a.imageCaption ?? ""}
                        maxLength={500}
                        onChange={(e) =>
                          updateAlt(i, "imageCaption", e.target.value)
                        }
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </details>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

export default function StaffSimulations({staff,role,navigation}) {
  const roleSet = Array.isArray(staff?.roles)
    ? staff.roles
    : [staff?.role ?? role].filter(Boolean);
  const isAdmin = roleSet.length === 1 && roleSet[0] === "ADMIN",
    isContent = roleSet.includes("CONTENT"),
    mayManage = isAdmin || isContent;
  const [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [reviewFilter,setReviewFilter]=useState("ALL");
  const list=useInfiniteList({api,path:"/staff/simulations",params:{query:search,...(reviewFilter==='ALL'?{}:{reviewStatus:reviewFilter})},errorText});
  const {loading,page,setPage,reload:setRevision}=list;
  const catalog=list.data||{items:[],total:0};
  const [actionListError,setListError]=useState("");
  const listError=actionListError||list.error;
  const [editor, setEditor] = useState(null),
    [form, setForm] = useState(null),
    [attemptCount, setAttemptCount] = useState(0),
    [detailLoading, setDetailLoading] = useState(false),
    [operation, setOperation] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [changed, setChanged] = useState(false),
    [preview, setPreview] = useState(false),
    [rejecting, setRejecting] = useState(false),
    [rejectionReason, setRejectionReason] = useState("");
  const saving = Boolean(operation);
  const locked = attemptCount > 0,
    review = reviewOf(form),
    canEdit = mayManage && editable(form, isAdmin),
    showPreview = preview || !canEdit;
  const canSubmit =
    canEdit && !form?.published && ["DRAFT", "REJECTED"].includes(review);
  const canReview = isAdmin && editor !== "new" && review === "PENDING";
  const canUnpublish = isAdmin && editor !== "new" && Boolean(form?.published);
  const canPublish = isAdmin && canEdit && !form?.published;
  const resetReviewForm = () => {
    setRejecting(false);
    setRejectionReason("");
  };
  const applySimulation = (simulation) => {
    if (!simulation?.id)
      throw Error(
        "O servidor não retornou o simulado. Atualize o acervo para confirmar o resultado.",
      );
    setEditor(simulation.id);
    setForm(toEditor(simulation));
    setAttemptCount(simulation._count?.attempts ?? 0);
    setChanged(false);
    return simulation;
  };
  const update = (name, value) => {
    if (!canEdit || saving) return;
    setForm((old) => ({ ...old, [name]: value }));
    setChanged(true);
  };
  const changeQuestion = (index, next) =>
    update(
      "questions",
      form.questions.map((q, i) => (i === index ? next : q)),
    );
  const moveQuestion = (index, delta) => {
    const next = [...form.questions];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    update("questions", next);
  };
  const startNew = () => {
    if (!mayManage) return;
    setEditor("new");
    setForm(newForm());
    setAttemptCount(0);
    setError("");
    setNotice("");
    setChanged(false);
    setPreview(false);
    resetReviewForm();
  };
  const open = async (item) => {
    setEditor(item.id);
    setForm(null);
    setError("");
    setNotice("");
    setChanged(false);
    setPreview(false);
    resetReviewForm();
    setDetailLoading(true);
    setAttemptCount(item._count?.attempts ?? 0);
    try {
      const { data } = await api.get(
        "/staff/simulations/" + encodeURIComponent(item.id),
      );
      applySimulation(data.simulation);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setDetailLoading(false);
    }
  };
  const close = () => {
    if (saving || detailLoading) return;
    if (changed && !window.confirm("Descartar as alterações não salvas?"))
      return;
    setEditor(null);
    setForm(null);
    setChanged(false);
    setError("");
    setPreview(false);
    resetReviewForm();
  };
  const refreshCatalog = () => {
    setListError("");
    setRevision((value) => value + 1);
  };
  const refreshDetail = () => {
    if (
      !saving &&
      editor !== "new" &&
      (!changed ||
        window.confirm("Descartar alterações locais e atualizar o registro?"))
    )
      open({ id: editor, _count: { attempts: attemptCount } });
  };
  const persist = async (publication) => {
    const body = locked
      ? {
          title: clean(form.title),
          description: optional(form.description),
          ...(typeof publication === "boolean"
            ? { published: publication }
            : {}),
        }
      : payload(form, publication);
    const response =
      editor === "new"
        ? await api.post("/staff/simulations", body)
        : await api.patch(
            "/staff/simulations/" + encodeURIComponent(editor),
            body,
          );
    return applySimulation(response.data.simulation);
  };
  const checkForm = (requiresQuestions = false) => {
    if (locked) {
      if (!clean(form.title)) return "Informe o título do simulado.";
      if (requiresQuestions && !form.questions.length)
        return "O simulado precisa de pelo menos uma questão.";
      return null;
    }
    return validate(form, requiresQuestions);
  };
  const showError = (message) => {
    setError(message);
    document
      .getElementById("staff-editor-error")
      ?.scrollIntoView({ block: "center" });
  };
  const perform = async (action) => {
    if (saving || !form) return;
    const permitted = {
      save: canEdit,
      submit: canSubmit,
      publish: canPublish,
      unpublish: canUnpublish,
      approve: canReview,
      reject: canReview,
    };
    if (!permitted[action]) return;
    if (["save", "submit", "publish"].includes(action)) {
      const problem = checkForm(action !== "save");
      if (problem) {
        showError(problem);
        return;
      }
    }
    const reason = clean(rejectionReason);
    if (action === "reject" && (!reason || reason.length > 500)) {
      showError("Informe o motivo da rejeição, com até 500 caracteres.");
      return;
    }
    const confirms = {
      ...(action === "save" && form.published
        ? {
            save: "Salvar as alterações neste simulado publicado? As atualizações serão disponibilizadas aos alunos.",
          }
        : {}),
      submit:
        "Enviar este simulado para aprovação? Após o envio, a edição fica bloqueada até a análise.",
      publish: "Publicar este simulado diretamente no catálogo dos alunos?",
      approve:
        "Aprovar e publicar este simulado para os alunos do plano selecionado?",
      reject: "Rejeitar a solicitação e devolver o simulado para ajustes?",
      unpublish: changed
        ? "Retirar do catálogo e descartar alterações locais não salvas?"
        : "Retirar este simulado do catálogo e devolvê-lo ao estado de rascunho?",
    };
    if (confirms[action] && !window.confirm(confirms[action])) return;
    setOperation(action);
    setError("");
    setNotice("");
    let savedBeforeSubmit = false;
    try {
      let simulation;
      if (action === "save" || action === "publish") {
        simulation = await persist(
          action === "publish" || form.published
            ? true
            : editor === "new"
              ? false
              : undefined,
        );
        setNotice(
          simulation.published
            ? "Alterações salvas. Simulado publicado no catálogo."
            : "Simulado salvo com sucesso.",
        );
      } else if (action === "submit") {
        let id = editor;
        if (editor === "new" || changed) {
          const saved = await persist(editor === "new" ? false : undefined);
          id = saved.id;
          savedBeforeSubmit = true;
        }
        const { data } = await api.post(
          "/staff/simulations/" + encodeURIComponent(id) + "/submit",
          {},
        );
        simulation = applySimulation(data.simulation);
        if (reviewOf(simulation) !== "PENDING" || simulation.published)
          throw Error(
            "O servidor não confirmou o envio. Atualize o simulado para verificar.",
          );
        setNotice("Simulado enviado e aguardando aprovação.");
      } else if (action === "unpublish") {
        const { data } = await api.patch(
          "/staff/simulations/" + encodeURIComponent(editor),
          { published: false },
        );
        simulation = applySimulation(data.simulation);
        if (simulation.published || reviewOf(simulation) !== "DRAFT")
          throw Error(
            "O servidor não confirmou a retirada. Atualize a situação.",
          );
        setNotice("Simulado retirado do catálogo e devolvido ao rascunho.");
      } else {
        const { data } = await api.post(
          "/staff/simulations/" + encodeURIComponent(editor) + "/" + action,
          action === "reject" ? { reason } : {},
        );
        simulation = applySimulation(data.simulation);
        if (
          action === "approve"
            ? reviewOf(simulation) !== "APPROVED" || !simulation.published
            : reviewOf(simulation) !== "REJECTED" || simulation.published
        )
          throw Error(
            "O servidor não confirmou a decisão. Atualize o simulado para verificar.",
          );
        setNotice(
          action === "approve"
            ? "Simulado aprovado e publicado no catálogo."
            : "Simulado rejeitado e devolvido para ajustes.",
        );
      }
      setPreview(action === "submit" || action === "approve");
      resetReviewForm();
      refreshCatalog();
    } catch (e) {
      if (savedBeforeSubmit) {
        setNotice("O rascunho foi salvo, mas o envio não foi concluído.");
        refreshCatalog();
      }
      showError(e?.response ? errorText(e) : e?.message || errorText(e));
    } finally {
      setOperation("");
    }
  };
  const submitSearch = (e) => {
    e.preventDefault();
    setListError("");
    if (query.trim() === search && page === 1) setRevision((x) => x + 1);
    else {
      setPage(1);
      setSearch(query.trim());
    }
  };
  const filterReview = (next) => {
    if (next === reviewFilter) return;
    setListError("");
    setPage(1);
    setReviewFilter(next);
  };
  const retryList = () => refreshCatalog();
    const trashAction = async (item, action) => {
    if (!isAdmin || saving) return;
    const messages = {
      archive: "Mover o simulado para a lixeira? Ele sairá do catálogo e as tentativas já registradas serão preservadas.",
      restore: "Restaurar este simulado como rascunho? Ele poderá ser publicado novamente após sua revisão.",
      purge: "Excluir definitivamente este simulado e suas questões? Esta ação não pode ser desfeita.",
    };
    if (!window.confirm(messages[action])) return;
    setOperation(action);
    setNotice("");
    setListError("");
    try {
      const url = "/staff/simulations/" + encodeURIComponent(item.id);
      if (action === "restore") await api.post(url + "/restore", {});
      else await api.delete(url + (action === "purge" ? "/permanent" : ""));
      setNotice({archive:"Simulado movido para a lixeira.",restore:"Simulado restaurado como rascunho.",purge:"Simulado excluído definitivamente."}[action]);
      setPage(1);
      refreshCatalog();
    } catch (e) {
      setListError(errorText(e));
    } finally {
      setOperation("");
    }
  };
const noticeBanner = notice && (
    <div
      role="status"
      className="flex items-center justify-between gap-2 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm font-medium text-teal-800"
    >
      <span className="flex items-center gap-2">
        <Check className="size-4 shrink-0" />
        {notice}
      </span>
      <button
        type="button"
        onClick={() => setNotice("")}
        aria-label="Dispensar aviso"
      >
        <X className="size-4" />
      </button>
    </div>
  );
  if (editor)
    return (
      <section className="w-full min-w-0 space-y-4 pb-8">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 flex-1 basis-full md:basis-64">
            <h1 className="break-words text-[clamp(1.65rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-.04em] text-[#17332f]">{editor==="new"?"Novo simulado":form?.title||"Simulado"}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">{editor==="new"?"Cadastre as informações, organize as questões e prepare o simulado.":"Gerencie o conteúdo, confira as questões e acompanhe a publicação."}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {form&&<Status simulation={form}/>}
            <button type="button" onClick={close} disabled={saving||detailLoading} className={secondary} aria-label="Voltar para simulados"><ArrowLeft className="size-4"/>Voltar</button>
            {editor!=="new"&&<button type="button" onClick={refreshDetail} disabled={saving||detailLoading} className={secondary}>Atualizar</button>}
            {form&&canEdit&&<button type="button" onClick={()=>setPreview(value=>!value)} disabled={saving} className={secondary}><Eye className="size-4"/>{preview?"Voltar à edição":"Prévia"}</button>}
          </div>
        </header>
        {noticeBanner}
        {error && (
          <div
            id="staff-editor-error"
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}
        {detailLoading ? (
          <div
            aria-busy="true"
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 motion-safe:animate-pulse"
          >
            <div className="h-8 w-1/2 rounded bg-slate-100" />
            <div className="h-12 rounded bg-slate-100" />
            <div className="h-36 rounded bg-slate-100" />
          </div>
        ) : !form ? null : (
          <>
            <section
              className={
                "rounded-xl border p-4 sm:p-5 " +
                (review === "PENDING"
                  ? "border-amber-200 bg-amber-50/70"
                  : review === "REJECTED"
                    ? "border-rose-200 bg-rose-50/70"
                    : "border-slate-200 bg-white")
              }
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Fluxo de publicação
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-950">
                    {review === "PENDING"
                      ? isAdmin
                        ? "Revisão pendente"
                        : "Enviado para aprovação"
                      : review === "REJECTED"
                        ? "Ajustes solicitados"
                        : review === "APPROVED"
                          ? "Revisão aprovada"
                          : "Em preparação"}
                  </h2>
                  <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
                    {review === "PENDING"
                      ? isAdmin
                        ? "Confira a prova, as alternativas e os gabaritos abaixo antes de decidir. A edição fica bloqueada durante a análise."
                        : "O simulado permanece fora do catálogo até a aprovação de um administrador."
                      : review === "REJECTED"
                        ? "Veja o motivo da rejeição, ajuste o conteúdo e envie uma nova solicitação."
                        : review === "APPROVED"
                          ? form.published
                            ? "Este simulado está disponível aos alunos do plano indicado."
                            : "A revisão foi concluída; o simulado não está publicado."
                          : "Finalize as questões e o gabarito antes de enviar o material para aprovação."}
                  </p>
                </div>
                <Status simulation={form} />
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 text-xs font-semibold text-slate-500 min-[480px]:grid-cols-3">
                <div
                  className={
                    "rounded-lg border p-2.5 " +
                    (["DRAFT", "REJECTED"].includes(review)
                      ? "border-teal-200 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white/70")
                  }
                >
                  1. Preparar
                </div>
                <div
                  className={
                    "rounded-lg border p-2.5 " +
                    (review === "PENDING"
                      ? "border-amber-200 bg-amber-100 text-amber-800"
                      : "border-slate-200 bg-white/70")
                  }
                >
                  2. Revisar
                </div>
                <div
                  className={
                    "rounded-lg border p-2.5 " +
                    (review === "APPROVED"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white/70")
                  }
                >
                  3. Publicar
                </div>
              </div>
              {(form.submittedAt || form.reviewedAt) && (
                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                  {form.submittedAt && (
                    <span>Enviado em: {dateText(form.submittedAt)}</span>
                  )}
                  {form.reviewedAt && (
                    <span>Revisado em: {dateText(form.reviewedAt)}</span>
                  )}
                </p>
              )}
              {form.rejectionReason && review === "REJECTED" && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-white/80 p-3 text-sm text-rose-900">
                  <p className="font-semibold">Motivo da rejeição</p>
                  <p className="mt-1 whitespace-pre-wrap wrap-break-word leading-6">
                    {form.rejectionReason}
                  </p>
                </div>
              )}
            </section>
            {locked && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <CircleAlert className="mt-0.5 size-4 shrink-0" />
                <p>
                  Este simulado tem {attemptCount}{" "}
                  {attemptCount === 1
                    ? "tentativa registrada"
                    : "tentativas registradas"}
                  . As questões e seus gabaritos estão protegidos para manter o
                  histórico.
                  {canEdit
                    ? " É permitido alterar apenas o título e a descrição."
                    : ""}
                </p>
              </div>
            )}
            {showPreview ? (
              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <h2 className="text-lg font-bold text-slate-950">
                  Informações do simulado
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-slate-500">
                      Matéria
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-800">
                      {subjects[form.subject] ?? form.subject}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-slate-500">
                      Plano mínimo
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-800">
                      {plans[form.requiredPlan] ?? form.requiredPlan}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-slate-500">
                      Tempo por questão
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-800">
                      {form.timePerQuestionsSecond} segundos
                    </p>
                  </div>
                </div>
                {form.description && (
                  <p className="mt-4 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-slate-700">
                    {form.description}
                  </p>
                )}
              </section>
            ) : (
              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <h2 className="text-lg font-bold text-slate-950">
                  Informações do simulado
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Defina a identificação, o tempo por questão e os alunos que
                  podem ter acesso.
                </p>
                <fieldset
                  disabled={saving}
                  className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  <Field label="Título" className="sm:col-span-2 lg:col-span-3">
                    <input
                      value={form.title}
                      onChange={(e) => update("title", e.target.value)}
                      placeholder="Ex.: Simulado ENEM – Matemática"
                      className={inputClass}
                      maxLength={200}
                    />
                  </Field>
                  <Field
                    label="Descrição"
                    className="sm:col-span-2 lg:col-span-3"
                  >
                    <textarea
                      value={form.description}
                      onChange={(e) => update("description", e.target.value)}
                      rows={3}
                      maxLength={10000}
                      placeholder="Apresente o objetivo do simulado..."
                      className={inputClass + " resize-y"}
                    />
                  </Field>
                  <Field label="Origem da prova" hint="A TRI exige plano Pro ou Premium, ENEM com parâmetros oficiais e cinco alternativas em todas as questões.">
                    <Select value={form.enemYear?String(form.enemYear):"other"} disabled={locked||saving} options={{other:"Outro vestibular, concurso ou simulado próprio",...Object.fromEntries(Array.from({length:27},(_,i)=>[i+2000,"ENEM "+(i+2000)]))}} onChange={v=>{setForm(old=>({...old,enemYear:v==="other"?null:Number(v),questions:old.questions.map(q=>({...q,enemItemRef:null,enemProofHint:""}))}));setChanged(true);}}/>
                  </Field>
                  <Field label="Matéria">
                    <Select
                      value={form.subject}
                      onChange={(v) => update("subject", v)}
                      options={subjects}
                      disabled={locked}
                    />
                  </Field>
                  <Field label="Plano mínimo">
                    <Select
                      value={form.requiredPlan}
                      onChange={(v) => update("requiredPlan", v)}
                      options={plans}
                      disabled={locked}
                    />
                  </Field>
                  <Field
                    label="Tempo por questão (segundos)"
                    hint={
                      "Tempo total: " +
                      Math.round(
                        ((Number(form.timePerQuestionsSecond) || 0) *
                          form.questions.length) /
                          60,
                      ) +
                      " min"
                    }
                  >
                    <input
                      type="number"
                      min={1}
                      max={3600}
                      step={1}
                      disabled={locked}
                      value={form.timePerQuestionsSecond}
                      onChange={(e) =>
                        update("timePerQuestionsSecond", e.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                </fieldset>
              </section>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-950">
                  Questões{" "}
                  <span className="text-sm font-semibold text-slate-500">
                    ({form.questions.length})
                  </span>
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {showPreview
                    ? "Prévia do enunciado, alternativas e gabarito."
                    : "Organize enunciados e gabaritos antes de enviar para aprovação."}
                </p>
              </div>
              {!showPreview && !locked && (
                <button
                  type="button"
                  disabled={saving || form.questions.length >= 300}
                  onClick={() =>
                    update("questions", [
                      ...form.questions,
                      {...newQuestion(form.subject),enemProofHint:form.enemYear?(form.questions.at(-1)?.enemItemRef?.split(":")[1]||form.questions.at(-1)?.enemProofHint||""):""},
                    ])
                  }
                  className={primary}
                >
                  <Plus className="size-4" /> Adicionar questão
                </button>
              )}
            </div>
            <SimulationReferencesEditor notes={form.references||[]} count={form.questions.length} preview={showPreview||locked} disabled={saving||locked} onChange={notes=>update("references",notes)}/>
            {locked&&!showPreview&&form.references?.length>0&&<div className="space-y-2">{form.references.map((note,i)=><SimulationReference key={i} note={note} api={api} context="staff" collapsed/>)}</div>}
            {form.questions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <BookOpen className="mx-auto size-7 text-slate-400" />
                <p className="mt-3 font-semibold text-slate-800">
                  Nenhuma questão cadastrada
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {canEdit
                    ? "Você pode salvar o rascunho e completar as questões depois."
                    : "Não há questões disponíveis para revisão."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {form.questions.map((q, i) =>
                  showPreview ? (
                    <Fragment key={q.key}>{applicableReferences(form.references,i+1).filter(note=>note.from===i+1).map((note,n)=><SimulationReference key={n} note={note} question={q} api={api} context="staff"/>)}<QuestionPreview question={q} index={i}/></Fragment>
                  ) : (
                    <QuestionEditor
                      key={q.key}
                      question={q}
                      enemYear={form.enemYear}
                      allowTriLink={form.requiredPlan!=="FREE"&&form.questions.every(item=>item.alternatives.length===5)}
                      index={i}
                      total={form.questions.length}
                      disabled={locked || saving}
                      onChange={(next) => changeQuestion(i, next)}
                      onRemove={() => {
                        if (
                          window.confirm(
                            "Remover a questão " + (i + 1) + " deste simulado?",
                          )
                        )
                          update(
                            "questions",
                            form.questions.filter((_, n) => n !== i),
                          );
                      }}
                      onMove={(delta) => moveQuestion(i, delta)}
                    />
                  ),
                )}
              </div>
            )}
            {canReview && rejecting && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  perform("reject");
                }}
                className="rounded-xl border border-rose-200 bg-rose-50 p-4 sm:p-5"
              >
                <h3 className="text-base font-bold text-rose-900">
                  Solicitar ajustes
                </h3>
                <p className="mt-1 text-sm text-rose-800">
                  Descreva o que precisa ser corrigido pela equipe de conteúdo.
                </p>
                <Field label="Motivo da rejeição">
                  <textarea
                    required
                    value={rejectionReason}
                    maxLength={500}
                    rows={3}
                    disabled={saving}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className={inputClass + " resize-y"}
                    placeholder="Ex.: Questão 4 está com o gabarito incorreto."
                  />
                </Field>
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetReviewForm}
                    disabled={saving}
                    className={secondary}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !clean(rejectionReason)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {operation === "reject"
                      ? "Rejeitando..."
                      : "Confirmar rejeição"}
                  </button>
                </div>
              </form>
            )}
            <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-md sm:p-4">
              {error && (
                <p
                  role="alert"
                  className="w-full text-sm font-medium text-rose-700"
                >
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={close}
                disabled={saving}
                className={secondary}
              >
                {canEdit ? "Voltar" : "Fechar prévia"}
              </button>
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <button
                    type="button"
                    disabled={saving || (!changed && editor !== "new")}
                    onClick={() => perform("save")}
                    className={secondary}
                  >
                    {operation === "save"
                      ? "Salvando..."
                      : form.published
                        ? "Salvar alterações"
                        : "Salvar rascunho"}
                  </button>
                )}
                {canSubmit && (
                  <button
                    type="button"
                    disabled={saving || !form.questions.length}
                    onClick={() => perform("submit")}
                    className={primary}
                  >
                    <Send className="size-4" />
                    {operation === "submit"
                      ? "Enviando..."
                      : "Enviar para aprovação"}
                  </button>
                )}
                {canPublish && (
                  <button
                    type="button"
                    disabled={saving || !form.questions.length}
                    onClick={() => perform("publish")}
                    className={secondary}
                  >
                    <ShieldCheck className="size-4" />
                    {operation === "publish"
                      ? "Publicando..."
                      : "Publicar diretamente"}
                  </button>
                )}
                {canUnpublish && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => perform("unpublish")}
                    className={secondary}
                  >
                    {operation === "unpublish"
                      ? "Retirando..."
                      : "Retirar do catálogo"}
                  </button>
                )}
                {canReview && !rejecting && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setRejecting(true)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                  >
                    <CircleAlert className="size-4" /> Rejeitar
                  </button>
                )}
                {canReview && !rejecting && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => perform("approve")}
                    className={primary}
                  >
                    <ShieldCheck className="size-4" />
                    {operation === "approve"
                      ? "Aprovando..."
                      : "Aprovar e publicar"}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    );
  return <>
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0"><h1 className="text-[clamp(1.65rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-.04em] text-[#17332f]">Simulados</h1><p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">{isAdmin?"Gerencie o acervo, aprove publicações e acompanhe as tentativas dos alunos.":"Crie provas, organize questões e envie simulados para aprovação."}</p></div>
      {mayManage&&<button type="button" onClick={startNew} className={primary}><FilePlus2 className="size-4"/>Novo simulado</button>}
    </header>
    {navigation}
    <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1"><h2 className="font-semibold text-[#17332f]">{reviewFilter==="TRASH"?"Lixeira de simulados":"Acervo de simulados"}</h2><p className="mt-1 text-xs text-slate-500">{loading?"—":catalog.total} simulado(s)</p></div>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto">
          <select aria-label="Filtrar por situação de revisão" value={reviewFilter} onChange={e=>filterReview(e.target.value)} className="min-h-11 w-auto max-w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15">
            {[["ALL","Todos"],["PENDING",isAdmin?"Pendentes para aprovação":"Aguardando aprovação"],["DRAFT","Rascunhos"],["APPROVED","Aprovados"],["REJECTED","Rejeitados"],...(isAdmin?[["TRASH","Lixeira"]]:[])].map(([id,label])=><option key={id} value={id}>{label}{id!=="ALL"&&Number.isInteger(catalog.stats?.[id])?" ("+catalog.stats[id]+")":""}</option>)}
          </select>
          <form onSubmit={submitSearch} className="flex w-full min-w-0 basis-full flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:basis-auto sm:flex-nowrap">
            <label className="relative min-w-0 basis-full flex-1 sm:min-w-40 sm:basis-auto"><span className="sr-only">Buscar simulados</span><Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400"/><input aria-label="Buscar simulados" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome ou identificação" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"/></label>
            <button type="submit" className={primary}>Buscar</button>
            <InfinitePageSize list={list}/>
            {(query||search)&&<button type="button" className={secondary} onClick={()=>{setQuery("");setSearch("");setPage(1);refreshCatalog();}}>Limpar</button>}
          </form>
          <button type="button" className={secondary+" !min-h-11"} aria-label="Atualizar simulados" title="Atualizar" disabled={loading} onClick={retryList}><RefreshCw className="size-4"/></button>
        </div>
      </div>
      {noticeBanner&&<div className="mb-4">{noticeBanner}</div>}
      {listError?<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{listError} <button type="button" className="font-bold underline" onClick={retryList}>Tentar novamente</button></div>:
        loading?<div data-loading-kind="skeleton" role="status" aria-label="Carregando simulados" aria-busy="true" className="space-y-3 motion-safe:animate-pulse">{[1,2,3,4].map(i=><div key={i} className="h-14 rounded-xl bg-slate-100"/>)}</div>:
        !catalog.items.length?<div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center"><p className="text-sm leading-relaxed text-slate-500">{reviewFilter==="TRASH"?"Nenhum simulado na lixeira.":reviewFilter==="PENDING"?"Nenhuma solicitação pendente.":"Nenhum simulado encontrado."}</p></div>:
        <div className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-slate-100"><table className="w-full min-w-155 border-collapse text-left text-sm"><thead className="bg-[#f5f9f8]"><tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">{["Simulado","Matéria","Plano","Status","Detalhes"].map(label=><th key={label} scope="col" className="whitespace-nowrap px-4 py-3.5">{label}</th>)}</tr></thead><tbody>
          {catalog.items.map(item=>{
            const itemReview=reviewOf(item),canEditItem=mayManage&&editable(item,isAdmin),reviewing=isAdmin&&itemReview==="PENDING";
            return <StaffRecordRow title={item.title} labels={["Simulado","Matéria","Plano","Status"]} key={item.id} className="border-b border-slate-100 align-middle last:border-0 hover:bg-slate-50/60">
              <td className="min-w-44 px-4 py-4"><p className="font-semibold text-[#17332f]">{item.title}</p><div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500"><span>{item._count?.questions??0} questões</span><span>{item._count?.attempts??0} tentativas</span><span>{Math.round(((item.timePerQuestionsSecond??0)*(item._count?.questions??0))/60)} min</span></div>{item.reviewStatus==="PENDING"&&item.submittedAt&&<p className="mt-1 text-xs text-amber-700">Enviado em {dateText(item.submittedAt)}</p>}{itemReview==="REJECTED"&&item.rejectionReason&&<p className="mt-1 max-w-64 truncate text-xs text-rose-700" title={item.rejectionReason}>Motivo: {item.rejectionReason}</p>}</td>
              <td className="px-4 py-4 text-slate-700">{subjects[item.subject]??item.subject}</td>
              <td className="px-4 py-4"><span className={"whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold "+(planColor[item.requiredPlan]??"border-slate-200 bg-slate-50")}>{plans[item.requiredPlan]??item.requiredPlan}</span></td>
              <td className="px-4 py-4">{item.deletedAt?<span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Na lixeira</span>:<Status simulation={item}/>}</td>
              <td className="px-4 py-4"><div className="flex flex-wrap items-center gap-2">{item.deletedAt?<>{isAdmin&&<><button type="button" disabled={saving} onClick={()=>trashAction(item,"restore")} className={secondary}>Restaurar</button><button type="button" disabled={saving||Boolean(item._count?.attempts||item._count?.institutions)} title={item._count?.attempts||item._count?.institutions?"Histórico ou vínculo existente; exclusão definitiva indisponível":"Excluir definitivamente"} onClick={()=>trashAction(item,"purge")} className={secondary+" !border-rose-200 !text-rose-700 hover:!bg-rose-50"}><Trash2 className="size-3.5"/>Excluir definitivamente</button></>}</>:<><button type="button" disabled={saving} onClick={()=>open(item)} className={reviewing?primary:secondary}>{reviewing?<ShieldCheck className="size-3.5"/>:canEditItem?<Pencil className="size-3.5"/>:<Eye className="size-3.5"/>}{reviewing?"Revisar":canEditItem?"Editar":"Visualizar"}</button>{isAdmin&&<button type="button" disabled={saving} title="Mover para a lixeira" onClick={()=>trashAction(item,"archive")} className={secondary+" !border-rose-200 !text-rose-700 hover:!bg-rose-50"}><Trash2 className="size-3.5"/>Excluir</button>}</>}</div></td>
            </StaffRecordRow>;
          })}
        </tbody></table></div>}
      {!loading&&!listError&&<InfiniteListFooter list={list} buttonClass={secondary} showPageSize={false}/>}
    </section>
  </>;
}
