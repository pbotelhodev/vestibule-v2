/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable no-unused-vars */
import BrandMotionLines from "../../../components/ui/BrandMotionLines";
import { usePublicFeatures } from "../../../services/usePublicFeatures";
import FreeAttemptOptions from "../../../components/student/dashboard/FreeAttemptOptions";
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Clock3,
  Target,
  BarChart3,
  History,
  Sparkles,
  CalendarDays,
  CheckCircle2,
  TrendingUp,
  LockKeyhole,
  FileText,
  Crown,
  FilePenLine,
  Trophy,
} from "lucide-react";
import { getStudentResults } from "../../../services/dashboard/callDashboard";
import {
  getSimulations,
  getAttemptOverview,
} from "../../../services/simulations/serviceSimulations";
import { getStudentRanking } from "../../../services/performace/servicesPerformace";
import ReviewQueue from "../../../components/student/dashboard/ReviewQueue";
import CardSkeleton from "../../../components/ui/CardSkeleton";
import { getPlanExpiry } from "../../../services/planExpiry";

const themes = {
  free: {
    color: "text-violet-700",
    soft: "border-violet-100 bg-violet-50 text-violet-700",
    button: "bg-violet-600 hover:bg-violet-700",
    bar: "bg-violet-600",
    hero: "from-violet-50 via-white to-blue-50 border-violet-100",
    line: "border-violet-200 hover:border-violet-400",
    dot: "bg-violet-300",
    headline: "Seu próximo simulado começa aqui.",
    tagline:
      "Treine gratuitamente e conheça seu desempenho, uma questão por vez.",
  },
  pro: {
    color: "text-blue-700",
    soft: "border-blue-100 bg-blue-50 text-blue-700",
    button: "bg-blue-600 hover:bg-blue-700",
    bar: "bg-blue-600",
    hero: "from-blue-50 via-white to-indigo-50 border-blue-100",
    line: "border-blue-200 hover:border-blue-400",
    dot: "bg-blue-300",
    headline: "Transforme estudo em evolução.",
    tagline:
      "Acompanhe seu ritmo, compare resultados e concentre seus esforços nas matérias que mais precisam de atenção.",
  },
  premium: {
    color: "text-teal-800",
    soft: "border-teal-100 bg-teal-50 text-teal-800",
    button:
      "bg-linear-to-r from-teal-700 via-cyan-700 to-teal-700 hover:brightness-105",
    bar: "bg-linear-to-r from-teal-800 via-cyan-600 to-teal-500",
    hero: "from-teal-50 via-white to-cyan-50 border-teal-100",
    line: "border-teal-200 hover:border-teal-500",
    dot: "bg-teal-300",
    headline: "A próxima conquista começa agora.",
    tagline:
      "Seu centro de preparação: estratégia, resultados e recomendações orientadas pelo seu próprio desempenho.",
  },
};
const order = { free: 0, pro: 1, premium: 2 };
const norm = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();
const dateText = (value) =>
  value
    ? new Date(value).toLocaleDateString("pt-BR", {
        timeZone: "America/Sao_Paulo",
      })
    : "—";
const percent = (value) =>
  value == null
    ? "—"
    : Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const timeText = (value) => {
  if (value == null) return "—";
  const s = Math.max(0, Number(value));
  return s < 60
    ? Math.floor(s) + "s"
    : s < 3600
      ? Math.floor(s / 60) + "min"
      : Math.floor(s / 3600) + "h " + (Math.floor(s / 60) % 60) + "min";
};
const clamp = (value) => Math.min(100, Math.max(0, Number(value) || 0));
const box =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 sm:p-5";
const gridFor = (count) =>
  count <= 1
    ? "grid gap-3"
    : count === 2 || count === 4
      ? "grid gap-3 sm:grid-cols-2"
      : "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";
function Button({ to, theme, children, secondary = false }) {
  return (
    <Link
      to={to}
      className={
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 " +
        (secondary
          ? "border bg-white " + theme.line + " " + theme.color
          : "text-white shadow-sm " + theme.button)
      }
    >
      {children}
    </Link>
  );
}
function SectionHeader({ title, subtitle, Icon, theme, link, label }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <Icon
          aria-hidden="true"
          className={"mt-1 size-5 shrink-0 " + theme.color}
        />
        <div>
          <h2 className="text-xl font-bold tracking-tight text-blue-950">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-5 text-slate-500">{subtitle}</p>
        </div>
      </div>
      {link && (
        <Link
          to={link}
          className={
            "inline-flex items-center gap-1.5 text-sm font-semibold hover:underline " +
            theme.color
          }
        >
          {label}
          <ArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
function Empty({ theme, Icon = BookOpenCheck, title, description, children }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-5 text-center">
      <Icon aria-hidden="true" className={"size-7 " + theme.color} />
      <h3 className="mt-3 font-bold text-blue-950">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
        {description}
      </p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
function Quota({ quota, plan, theme, expiry }) {
  const unlimited = plan !== "free";
  const remaining = quota?.remaining;
  const monthlyRemaining=quota?.monthlyRemaining??remaining,purchased=quota?.purchasedCredits??0;
  return (
    <aside className="relative rounded-2xl border border-white bg-white/90 p-5 shadow-sm shadow-slate-900/5 backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Seu plano
          </p>
          <p className={"mt-1 text-2xl font-bold capitalize " + theme.color}>
            {plan}
          </p>
        </div>
        <div
          className={
            "grid size-12 place-items-center rounded-xl border " + theme.soft
          }
        >
          {plan === "premium" ? (
            <Crown className="size-6" />
          ) : (
            <BookOpenCheck className="size-6" />
          )}
        </div>
      </div>
      <div className="mt-5 border-t border-slate-100 pt-4">
        {unlimited ? (
          <>
            <p className="text-sm font-bold text-blue-950">
              Simulados ilimitados
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              {plan === "premium"
                ? "Refaça suas provas e acompanhe cada evolução."
                : "Acesse os simulados Free e Pro, sem limite mensal."}
            </p>
            {expiry && <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-600"><CalendarDays className="size-4 shrink-0" aria-hidden="true"/>Vigência até {expiry.date}</p>}
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-slate-600">
                {purchased>0?"Cota mensal restante":quota?.institutionSimulationSource&&quota.institutionSimulationSource!=="NONE"?"Tentativas pessoais restantes":"Tentativas restantes"}
              </span>
              <strong className={"text-lg tabular-nums " + theme.color}>
                {remaining == null ? "—" : monthlyRemaining + "/" + quota.limit}
              </strong>
            </div>
            {quota?.limit > 0 && (
              <div
                className="mt-3 flex gap-2"
                aria-label={monthlyRemaining + " tentativas da cota mensal disponíveis"}
              >
                {Array.from({ length: quota.limit }, (_, index) => (
                  <span
                    key={index}
                    className={
                      "h-2 flex-1 rounded-full " +
                      (index < monthlyRemaining ? theme.bar : "bg-slate-200")
                    }
                  />
                ))}
              </div>
            )}
            <p className="mt-3 text-xs leading-5 text-slate-500">
              {remaining === 0
                ? "Limite mensal pessoal atingido."
                : "A cota é compartilhada por todos os simulados gratuitos."}{" "}
              {quota?.resetsAt && "Renova em " + dateText(quota.resetsAt) + "."}{quota?.institutionSimulationSource&&quota.institutionSimulationSource!=="NONE"&&" Os simulados disponibilizados pela escola não consomem esta cota."}
            </p>
            {purchased>0&&<p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700">+{purchased} {purchased===1?"tentativa extra":"tentativas extras"}</p>}
            {remaining === 0 && (
              <Link to="/student/dashboard#tentativas-extras" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-violet-700 hover:underline">
                Obter tentativa extra <ArrowRight className="size-4" />
              </Link>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
function HistoryCards({ data, theme, plan, error }) {
  const history = Array.isArray(data?.simulationsHistory)
    ? data.simulationsHistory
    : [];
  return (
    <section className={box}>
      <SectionHeader
        title={plan === "free" ? "Suas tentativas" : "Atividade recente"}
        subtitle="Revise os resultados reais de cada simulado concluído."
        Icon={History}
        theme={theme}
      />
      {history.length ? (
        <div
          className={gridFor(
            Math.min(history.length, plan === "premium" ? 6 : 4),
          )}
        >
          {history.slice(0, plan === "premium" ? 6 : 4).map((attempt) => (
            <Link
              key={attempt.id}
              to={"/student/simulados/" + attempt.publicId + "/" + attempt.id}
              className={
                "group flex min-w-0 flex-col rounded-xl border bg-white p-3.5 sm:p-4 transition hover:shadow-sm " +
                theme.line
              }
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={
                    "rounded-lg border px-2.5 py-1 text-[11px] font-bold " +
                    theme.soft
                  }
                >
                  Concluído
                </span>
                <CheckCircle2 className={"size-4 shrink-0 " + theme.color} />
              </div>
              <h3 className="mt-3 line-clamp-2 font-bold text-blue-950">
                {attempt.title}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {dateText(attempt.finishedAt)}
              </p>
              <div className="mt-3">
                <div className="flex justify-between gap-2 text-xs text-slate-500">
                  <span>Acertos</span>
                  <strong className={theme.color}>
                    {percent(attempt.percentage)}
                  </strong>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                  <div
                    className={"h-full rounded-full " + theme.bar}
                    style={{ width: clamp(attempt.percentage) + "%" }}
                  />
                </div>
              </div>
              <div
                className={
                  "mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold " +
                  theme.color
                }
              >
                Ver resultado{" "}
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty
          theme={theme}
          Icon={History}
          title={error ? "Histórico indisponível" : "Nenhuma tentativa ainda"}
          description={
            error
              ? "Tente carregar novamente para consultar seus resultados."
              : "Quando concluir seu primeiro simulado, o resultado aparecerá aqui em um cartão para revisão."
          }
        />
      )}
    </section>
  );
}
function Simulations({ simulations, overview, data, plan, theme, failed }) {
  const history = data?.simulationsHistory ?? [];
  const historyIds = new Set(history.map((a) => String(a.publicId)));
  const candidates = simulations
    .filter((s) => s.institutional===true || order[norm(s.requiredPlan) || "free"] <= order[plan])
    .map((s) => {
      const id = String(s.publicId);
      const done = (overview?.counts?.[id] ?? 0) > 0 || historyIds.has(id);
      return {
        ...s,
        done,
        start:
          overview?.canStart?.[id] === true && (!done || (plan === "premium" && !s.institutional)),
      };
    })
    .filter((s) => !s.done || (plan === "premium" && !s.institutional));
  const weaknesses = (data?.subjectsPerformance ?? [])
    .slice()
    .sort((a, b) => a.percent - b.percent)
    .map((x) => norm(x.name));
  const rank = (s) => {
    const index = weaknesses.indexOf(norm(s.subject));
    return index < 0 ? 999 : index;
  };
  candidates.sort(
    (a, b) =>
      Number(b.start) - Number(a.start) ||
      Number(a.done) - Number(b.done) ||
      rank(a) - rank(b),
  );
  const blocked = plan === "free" && overview?.remaining === 0;
  const title =
    overview?.institutionSimulationSource && overview.institutionSimulationSource!=="NONE" ? "Simulados disponíveis" : plan === "free" ? "Mais simulados gratuitos" : "Próximos simulados";
  return (
    <section className={box}>
      <SectionHeader
        title={title}
        subtitle={
          plan === "premium"
            ? "Sugestões alinhadas às suas matérias de estudo. Você também pode refazer provas."
            : "Escolha entre provas disponíveis no seu plano."
        }
        Icon={FileText}
        theme={theme}
        link="/student/simulados"
        label="Ver todos"
      />
      {failed ? (
        <Empty
          theme={theme}
          title="Catálogo indisponível"
          description="Não foi possível verificar as provas e as permissões atuais. Consulte o catálogo."
        />
      ) : candidates.length ? (
        <>
          <div
            className={gridFor(
              Math.min(candidates.length, plan === "free" ? 3 : 6),
            )}
          >
            {candidates.slice(0, plan === "free" ? 3 : 6).map((s) => (
              <article
                key={s.publicId}
                className={
                  "flex min-w-0 flex-col rounded-xl border p-4 transition " +
                  theme.line
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={
                      "rounded-lg border px-2.5 py-1 text-[11px] font-bold capitalize " +
                      theme.soft
                    }
                  >
                    {s.institutional ? "Institucional" : s.requiredPlan || "free"}
                  </span>
                  <span className="text-xs text-slate-500">
                    {s.done ? "Já realizado" : "Novo para você"}
                  </span>
                </div>
                <h3 className="mt-4 font-bold text-blue-950">{s.title}</h3>
                {s.subject && (
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {s.subject}
                  </p>
                )}
                {s.description && (
                  <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-500">
                    {s.description}
                  </p>
                )}
                <div className="mt-auto grid pt-3">
                  {s.start ? (
                    <Button
                      to={"/student/simulados/" + s.publicId}
                      theme={theme}
                    >
                      {s.done ? "Refazer simulado" : "Começar simulado"}{" "}
                      <ArrowRight className="size-4" />
                    </Button>
                  ) : blocked && !s.institutional ? (
                    <Button to="/student/dashboard#tentativas-extras" theme={theme}>
                      Obter tentativa extra <ArrowRight className="size-4" />
                    </Button>
                  ) : (
                    <span className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-500">
                      <LockKeyhole className="size-4" />
                      Indisponível
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
          {blocked && candidates.some(s=>!s.institutional) && (
            <p className="mt-4 text-xs leading-5 text-slate-500">
              Confira as opções extras ou aguarde a renovação em {dateText(overview?.resetsAt)}
              .
            </p>
          )}
        </>
      ) : (
        <Empty
          theme={theme}
          title="Nenhum simulado novo disponível"
          description="Confira o catálogo para acompanhar as novas provas publicadas ou revise seus resultados."
        />
      )}
    </section>
  );
}
function MonthComparison({ monthly, theme }) {
  const { current, previous, delta } = monthly ?? {};
  const categories = [
    {
      label: "Simulados concluídos",
      key: "attempts",
      format: (x) => x ?? "—",
      diff: (x) => x + "",
      Icon: BookOpenCheck,
    },
    {
      label: "Taxa de acertos",
      key: "averageHitRate",
      format: percent,
      diff: (x) =>
        Math.abs(x).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) +
        " p.p.",
      Icon: Target,
    },
    {
      label: "Tempo de estudo",
      key: "durationSeconds",
      format: timeText,
      diff: (x) => timeText(Math.abs(x)),
      Icon: Clock3,
    },
  ];
  return (
    <section className={box}>
      <SectionHeader
        title="Seu mês em perspectiva"
        subtitle="Comparação com o mês calendário anterior."
        Icon={TrendingUp}
        theme={theme}
      />
      {monthly ? (
        <div className="grid gap-3 md:grid-cols-3">
          {categories.map(({ label, key, format, diff, Icon }) => {
            const d = delta?.[key];
            return (
              <article
                key={key}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Icon className={"size-4 " + theme.color} />
                  {label}
                </div>
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <strong
                    className={"text-2xl font-bold tabular-nums " + theme.color}
                  >
                    {format(current?.[key])}
                  </strong>
                  {d != null && (
                    <span
                      className={
                        "rounded-full px-2 py-1 text-xs font-semibold " +
                        (d > 0
                          ? "bg-emerald-50 text-emerald-700"
                          : d < 0
                            ? "bg-amber-50 text-amber-800"
                            : "bg-slate-100 text-slate-600")
                      }
                    >
                      {d > 0 ? "+" : d < 0 ? "−" : ""}
                      {diff(Math.abs(d))}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Mês anterior:{" "}
                  <strong className="text-blue-950">
                    {format(previous?.[key])}
                  </strong>
                </p>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty
          theme={theme}
          Icon={CalendarDays}
          title="Comparativo indisponível"
          description="A análise mensal será exibida assim que os dados estiverem disponíveis."
        />
      )}
    </section>
  );
}
function Subjects({ subjects, theme }) {
  const sorted = [...(subjects ?? [])].sort((a, b) => b.percent - a.percent);
  return (
    <section className={box}>
      <SectionHeader
        title="Desempenho por matéria"
        subtitle="Percentual de acertos nas questões realizadas."
        Icon={BarChart3}
        theme={theme}
        link="/student/desempenho"
        label="Ver análise"
      />
      {sorted.length ? (
        <div className={gridFor(sorted.length)}>
          {sorted.map((s) => (
            <article
              key={s.name}
              className="rounded-xl border border-slate-200 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-semibold text-blue-950">{s.name}</span>
                <strong className={"shrink-0 text-xl font-bold " + theme.color}>
                  {percent(s.percent)}
                </strong>
              </div>
              <div className="mt-3 h-2 rounded-full bg-slate-100">
                <div
                  className={"h-full rounded-full " + theme.bar}
                  style={{ width: clamp(s.percent) + "%" }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {s.totalQuestions != null
                  ? s.totalCorrect +
                    " de " +
                    s.totalQuestions +
                    " questões corretas"
                  : s.totalSimulations + " simulados"}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          theme={theme}
          Icon={BarChart3}
          title="Sua análise começa no primeiro simulado"
          description="Os acertos serão agrupados por matéria para mostrar seus pontos fortes e oportunidades de revisão."
        />
      )}
    </section>
  );
}
function Priorities({ recommendations, theme }) {
  return (
    <section className={box}>
      <SectionHeader
        title="Suas prioridades de estudo"
        subtitle="Recomendações personalizadas a partir das respostas reais."
        Icon={Sparkles}
        theme={theme}
        link="/student/desempenho"
        label="Ver detalhes"
      />
      {recommendations?.length ? (
        <div className={gridFor(Math.min(recommendations.length, 4))}>
          {recommendations.slice(0, 4).map((r) => (
            <article
              key={r.id}
              className="rounded-xl border border-teal-100 bg-linear-to-br from-white to-teal-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={
                    "rounded-full px-2.5 py-1 text-xs font-bold " +
                    (r.priority === "high"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-teal-100 text-teal-800")
                  }
                >
                  {r.priority === "high"
                    ? "Prioridade alta"
                    : r.priority === "medium"
                      ? "Prioridade média"
                      : "Reforço"}
                </span>
                {r.percentage != null && (
                  <span className="text-xs font-bold text-teal-800">
                    {percent(r.percentage)} de acertos
                  </span>
                )}
              </div>
              <h3 className="mt-3 font-bold text-blue-950">{r.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {r.description}
              </p>
              {r.sampleSize === "limited" && (
                <p className="mt-2 text-xs text-slate-500">
                  Amostra inicial: pratique mais para refinar esta análise.
                </p>
              )}
              <div className="mt-4 border-t border-teal-100 pt-3">
                <p className="text-xs font-semibold text-teal-800">
                  {r.action || "Revisar este assunto"}
                </p>
                <Link
                  to="/student/simulados"
                  className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-teal-800 hover:underline"
                >
                  Explorar simulados <ArrowUpRight className="size-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          theme={theme}
          Icon={Sparkles}
          title="Suas recomendações"
          description="Conclua simulados para que sua estratégia de revisão seja baseada em evidências, não em estimativas."
        />
      )}
    </section>
  );
}
function Goal({ student, data, theme }) {
  const course = student.targetCourse ?? student.goal?.course;
  const score = student.targetScore ?? student.goal?.score;
  const estimate =
    data?.averageHitRate == null
      ? null
      : Math.round(clamp(data.averageHitRate) * 10);
  return (
    <section className="student-editorial-header min-w-0 rounded-2xl border p-4 text-white shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-teal-200">
            Seu objetivo
          </p>
          <h2 className="mt-2 text-xl font-bold">Meta de aprovação</h2>
        </div>
        <Target className="size-7 text-teal-200" />
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 border-t border-teal-600/60 pt-3">
        <div>
          <p className="text-xs text-teal-200">Curso desejado</p>
          <p className="mt-1 wrap-break-word font-bold">
            {course || "Não definido"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-teal-200">Nota-alvo</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{score ?? "—"}</p>
        </div>
      </div>
      <div className="mt-4 rounded-xl bg-white/10 p-3 text-xs leading-5 text-teal-50">
        {estimate == null ? (
          "Conclua um simulado para acompanhar sua evolução."
        ) : (
          <>
            <div className="flex justify-between gap-2">
              <span>Pontuação estimada</span>
              <strong>{estimate}/1000</strong>
            </div>
            <div className="my-2 h-2 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-teal-300"
                style={{ width: estimate / 10 + "%" }}
              />
            </div>
            {score != null && (
              <p>
                {estimate >= Number(score)
                  ? "Estimativa acima da meta."
                  : "Faltam " +
                    (Number(score) - estimate) +
                    " pontos estimados."}
              </p>
            )}
            <p className="mt-1 text-teal-200">
              Estimativa simples pelos acertos; não é nota TRI nem previsão de
              aprovação.
            </p>
          </>
        )}
      </div>
      <Link
        to="/student/perfil"
        className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-white hover:underline"
      >
        Ajustar minha meta <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

function PremiumEssayUpgrade() {
  const {essayAiAvailable}=usePublicFeatures();
  return (
    <section className="relative isolate overflow-hidden rounded-2xl border border-teal-100 bg-linear-to-br from-white via-teal-50/70 to-teal-100/50 p-4 shadow-sm shadow-teal-950/5 sm:p-5">
      <BrandMotionLines className="-z-10 opacity-35" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-bold text-teal-700">
            <FilePenLine aria-hidden="true" className="size-4" />
            Exclusivo Premium
          </p>
          <h2 className="mt-2 text-lg font-bold tracking-tight text-teal-950 sm:text-xl">
            Sua próxima redação começa aqui.
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-slate-600">
            {essayAiAvailable?"Pratique a escrita, escolha temas e acompanhe a avaliação estimada das competências do ENEM.":"Pratique a escrita, escolha temas e salve suas redações. A correção por IA está indisponível no momento."}
          </p>
        </div>
        <Link
          to="/checkout/premium"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#087e76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#08645e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          Conhecer Premium <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </section>
  );
}
function EssayCard({ theme }) {
  const {essayAiAvailable}=usePublicFeatures();
  return (
    <section className="min-w-0 rounded-2xl border border-teal-100 bg-linear-to-br from-white to-teal-50 p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <FilePenLine
          aria-hidden="true"
          className={"mt-0.5 size-5 shrink-0 " + theme.color}
        />
        <div>
          <h2 className="font-bold text-blue-950">Redação</h2>
          <p className="mt-1 text-xs font-semibold text-teal-800">
            {essayAiAvailable?"Prática e correção":"Prática por temas"}
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-600">
        {essayAiAvailable?"Prepare sua escrita com foco nas competências avaliadas no ENEM.":"Escreva e organize suas redações. A correção automática está indisponível no momento."}
      </p>
      <div className="mt-4">
        <Button to="/student/redação" theme={theme} secondary>
          Acessar redação <ArrowRight className="size-4" />
        </Button>
      </div>
    </section>
  );
}
function RankingCard({ theme, ranking, error }) {
  const display = (value) =>
    value == null ? "—" : Number(value).toLocaleString("pt-BR") + "º";
  return (
    <section className={box}>
      <div className="flex items-start gap-3">
        <Trophy
          aria-hidden="true"
          className={"mt-0.5 size-5 shrink-0 " + theme.color}
        />
        <div>
          <h2 className="font-bold text-blue-950">Sua posição no ranking</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Compare sua evolução a cada mês.
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-teal-100 bg-teal-50 p-3">
          <p className="text-xs font-medium text-teal-800">Este mês</p>
          <strong className="mt-2 block text-2xl font-bold tabular-nums text-teal-900">
            {display(ranking?.myRank)}
          </strong>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-600">Melhor posição</p>
          <strong className="mt-2 block text-2xl font-bold tabular-nums text-blue-950">
            {display(ranking?.bestRank)}
          </strong>
        </div>
      </div>
      {(error || ranking?.myRank == null || ranking?.bestRank == null) && (
        <p className="mt-3 text-xs leading-5 text-slate-500">
          {error
            ? "Não foi possível consultar o ranking agora."
            : ranking?.myRank == null
              ? "Conclua simulados neste mês para aparecer no ranking."
              : "Melhor posição ainda não disponível no histórico."}
        </p>
      )}
      {ranking?.bestRank != null && (
        <p className="mt-3 text-[11px] leading-5 text-slate-500">
          Melhor posição recalculada para os meses registrados, considerando os
          alunos ativos atuais.
        </p>
      )}
      <Link
        to="/student/ranking"
        className={
          "mt-4 inline-flex items-center gap-2 text-sm font-semibold hover:underline " +
          theme.color
        }
      >
        Ver ranking completo <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

export default function StudentDashboard() {
  const { student } = useOutletContext();
  const plan = themes[norm(student.planActive)]
    ? norm(student.planActive)
    : "free";
  const theme = themes[plan];
  const [state, setState] = useState({
    data: null,
    simulations: [],
    overview: null,
    ranking: null,
    resultError: false,
    catalogError: false,
    rankingError: false,
    loading: true,
  });
  const [retry, setRetry] = useState(0);
  const [tab, setTab] = useState("overview");
  const [reviewCount, setReviewCount] = useState(null);
  useEffect(() => {
    let active = true;
    setState({
      data: null,
      simulations: [],
      overview: null,
      ranking: null,
      resultError: false,
      catalogError: false,
      rankingError: false,
      loading: true,
    });
    Promise.allSettled([
      getStudentResults(),
      getSimulations(),
      getAttemptOverview(),
      plan === "premium" ? getStudentRanking() : Promise.resolve(null),
    ]).then(([results, catalog, overview, ranking]) => {
      if (!active) return;
      setState({
        data: results.status === "fulfilled" ? results.value : null,
        simulations:
          catalog.status === "fulfilled" && Array.isArray(catalog.value)
            ? catalog.value
            : [],
        overview: overview.status === "fulfilled" ? overview.value : null,
        ranking: ranking.status === "fulfilled" ? ranking.value : null,
        rankingError: ranking.status !== "fulfilled",
        resultError: results.status !== "fulfilled",
        catalogError:
          catalog.status !== "fulfilled" || overview.status !== "fulfilled",
        loading: false,
      });
    });
    return () => {
      active = false;
    };
  }, [student.id, student.planActive, student.institutionCode, student.institutionBranding?.revision, retry]);
  if (state.loading) return <CardSkeleton layout="dashboard" />;
  const {
    data,
    simulations,
    overview,
    ranking,
    rankingError,
    resultError,
    catalogError,
  } = state;
  const quota = overview ?? data?.quota ?? student.quota;
  const metrics = [
    {
      label: "Simulados concluídos",
      value: data?.completedAttempts ?? "—",
      Icon: BookOpenCheck,
    },
    {
      label: "Taxa de acertos",
      value: percent(data?.averageHitRate),
      Icon: Target,
    },
    {
      label: "Questões respondidas",
      value: data?.totalAnswered ?? "—",
      Icon: BarChart3,
    },
    {
      label: "Tempo de estudo",
      value: timeText(data?.durationSeconds),
      Icon: Clock3,
    },
  ];
  const expiry = getPlanExpiry(student);
  return (
    <section className="mx-auto w-full max-w-450 space-y-4 pb-8 md:space-y-5">
      <header className="student-editorial-header rounded-2xl border p-4 shadow-sm sm:p-6">
        <BrandMotionLines dark className="-z-10"/>
        <div className="relative grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-center 2xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            <p
              className={
                "text-xs font-semibold student-editorial-accent"
              }
            >
              {plan === "premium"
                ? "Preparação premium"
                : plan === "pro"
                  ? "Seu espaço Pro"
                  : "Seu espaço de estudos"}
            </p>
            <h1 className="mt-3 min-w-0 max-w-3xl wrap-break-word text-3xl font-bold leading-tight student-editorial-title sm:text-4xl">
              Olá,{" "}
              {student.nickname?.trim() ||
                student.name?.split(" ")[0] ||
                "estudante"}
              .
              <span className="mt-1 block student-editorial-accent">
                {theme.headline}
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 student-editorial-copy sm:text-base">
              {theme.tagline}
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button to="/student/simulados" theme={theme}>
                Explorar simulados <ArrowRight className="size-4" />
              </Button>
              <Button to="/student/desempenho" theme={theme} secondary>
                Ver desempenho
              </Button>
            </div>
          </div>
          <Quota quota={quota} plan={plan} theme={theme} expiry={expiry} />
        </div>
      </header>
      {expiry?.showRenewal && <aside role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4"><div className="flex min-w-0 items-start gap-3"><CalendarDays className="mt-0.5 size-5 shrink-0 text-teal-800" aria-hidden="true"/><div><h2 className="font-bold text-teal-950">{expiry.days===0 ? "Sua assinatura vence hoje" : `Sua assinatura vence em ${expiry.days} ${expiry.days===1?"dia":"dias"}`}</h2><p className="mt-1 text-sm text-teal-800">Vigência até {expiry.date}. Renove sem perder os dias já pagos.</p></div></div><Link to={`/checkout/${plan}?billing=annual&method=pix&intent=subscribe`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#087E76] px-4 py-2 text-sm font-bold text-white hover:bg-teal-800">Renovar assinatura <ArrowRight className="size-4"/></Link></aside>}
      {plan === "premium" && (
        <nav
          aria-label="Dashboard Premium"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm"
        >
          <button
            type="button"
            aria-pressed={tab === "overview"}
            onClick={() => setTab("overview")}
            className={
              "rounded-lg px-4 py-2.5 text-sm font-semibold transition " +
              (tab === "overview"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-teal-50")
            }
          >
            Visão geral
          </button>
          <button
            type="button"
            aria-pressed={tab === "review"}
            onClick={() => setTab("review")}
            className={
              "rounded-lg px-4 py-2.5 text-sm font-semibold transition " +
              (tab === "review"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-teal-50")
            }
          >
            Questões para revisão{" "}
            {reviewCount != null && (
              <span className="ml-1 inline-flex min-w-6 justify-center rounded-full bg-white/25 px-2 py-0.5 text-xs ring-1 ring-teal-300">
                {reviewCount}
              </span>
            )}
          </button>
        </nav>
      )}
      {plan === "premium" && (
        <div hidden={tab !== "review"}>
          <ReviewQueue
            key={student.id}
            studentId={student.id}
            onCountChange={setReviewCount}
          />
        </div>
      )}
      {(plan !== "premium" || tab !== "review") && (
        <>
          {(resultError || catalogError) && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <span>
                Parte dos dados não pôde ser carregada. Nenhum valor foi
                estimado.
              </span>
              <button
                onClick={() => setRetry((x) => x + 1)}
                className="font-bold underline"
                type="button"
              >
                Tentar novamente
              </button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
            {metrics.map(({ label, value, Icon }) => (
              <article
                key={label}
                className="flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-900/5 sm:gap-3 sm:p-4"
              >
                <Icon
                  aria-hidden="true"
                  className={"hidden size-5 shrink-0 sm:block " + theme.color}
                />
                <div className="min-w-0">
                  <strong className="block wrap-break-word text-xl font-bold tabular-nums tracking-tight text-blue-950 sm:text-2xl">
                    {value}
                  </strong>
                  <p className="mt-1 text-xs font-medium leading-5 text-slate-500">
                    {label}
                  </p>
                </div>
              </article>
            ))}
          </div>
          {plan === "free" ? (
            <>
              <FreeAttemptOptions showAd quota={quota} student={student} onPurchase={()=>setRetry(n=>n+1)} />
              <HistoryCards
                data={data}
                theme={theme}
                plan={plan}
                error={resultError}
              />
              <Simulations
                simulations={simulations}
                overview={overview}
                data={data}
                plan={plan}
                theme={theme}
                failed={catalogError}
              />
            </>
          ) : (
            <>
              {plan === "premium" && (
                <div className="space-y-4">
                  <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_1fr]">
                    <div className="grid gap-3 lg:grid-rows-[auto_1fr]">
                      <Goal student={student} data={data} theme={theme} />
                      <section className={box + " flex items-center"}>
                        <div className="flex w-full flex-wrap items-center justify-between gap-4">
                          <div>
                            <h2 className="font-bold text-blue-950">
                              Questões para revisão
                            </h2>
                            <p className="mt-2 text-sm text-slate-500">
                              {reviewCount == null
                                ? "Consulte sua fila de questões marcadas."
                                : reviewCount === 0
                                  ? "Nenhuma questão pendente."
                                  : reviewCount +
                                    " " +
                                    (reviewCount === 1
                                      ? "questão pendente"
                                      : "questões pendentes")}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab("review")}
                            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                          >
                            Revisar <ArrowRight className="size-4" />
                          </button>
                        </div>
                      </section>
                    </div>
                    <div className="grid gap-3 lg:grid-rows-[auto_1fr]">
                      <EssayCard theme={theme} />
                      <RankingCard
                        theme={theme}
                        ranking={ranking}
                        error={rankingError}
                      />
                    </div>
                  </div>
                  <Priorities
                    recommendations={data?.recommendations}
                    theme={theme}
                  />
                </div>
              )}
              <MonthComparison monthly={data?.monthly} theme={theme} />
              {plan === "pro" && <PremiumEssayUpgrade />}
              <Subjects subjects={data?.subjectsPerformance} theme={theme} />
              <Simulations
                simulations={simulations}
                overview={overview}
                data={data}
                plan={plan}
                theme={theme}
                failed={catalogError}
              />
              <HistoryCards
                data={data}
                theme={theme}
                plan={plan}
                error={resultError}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
