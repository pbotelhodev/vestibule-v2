import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";
import { Link } from "react-router-dom";
import FinanceMovement from "./FinanceMovement";

const money = (value) =>
  (Number(value ?? 0) / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
const number = (value) => Number(value ?? 0).toLocaleString("pt-BR");
const date = (value) =>
  value ? new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";
const monthLabel = (value) =>
  value ? new Date(value).toLocaleDateString("pt-BR", {
    month: "long", year: "numeric", timeZone: "America/Sao_Paulo",
  }) : "mês atual";
const time = (value) =>
  value ? new Date(value).toLocaleTimeString("pt-BR", {
    hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo",
  }) : "";
const methods = { card: "Cartão", pix: "Pix", pix_automatic: "Pix automático" };
const states = {
  CONFIRMED: "Recebido", PENDING: "Pendente", OVERDUE: "Vencido",
  REFUNDED: "Estornado", CANCELED: "Cancelado",
};
const tones = {
  CONFIRMED: "bg-teal-50 text-teal-800", PENDING: "bg-amber-50 text-amber-800",
  OVERDUE: "bg-rose-50 text-rose-800", REFUNDED: "bg-rose-50 text-rose-800",
  CANCELED: "bg-slate-100 text-slate-600",
};
const tabs = [
  ["all", "Todas"], ["received", "Recebimentos"],
  ["pending", "A vencer"], ["overdue", "Inadimplência"],
  ["refunds", "Reembolsos"], ["canceled", "Canceladas"], ["commissions", "Comissões a pagar"],
  ["settled", "Comissões pagas"], ["reversed", "Comissões a recuperar"], ["recovered", "Comissões recuperadas"],
];
const btn = "inline-flex cursor-pointer min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-40";
const primary = "inline-flex cursor-pointer min-h-11 items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#06655f] focus-visible:outline-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50";
const field = "min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-50 disabled:text-slate-500";
const panel = "min-w-0 rounded-2xl border border-slate-200/90 bg-white shadow-sm shadow-slate-900/[.035]";
const td = "px-4 py-4 text-sm text-slate-700";

function SegmentBar({ segments, label, dark = false }) {
  const normalized = segments.map((segment) => ({ ...segment, value: Math.max(0, Number(segment.value) || 0) }));
  const total = normalized.reduce((sum, segment) => sum + segment.value, 0);
  return (
    <div
      role="img"
      aria-label={label}
      className={"flex h-2.5 w-full overflow-hidden rounded-full " + (dark ? "bg-white/15" : "bg-slate-100")}
    >
      {total > 0 && normalized.filter((segment) => segment.value > 0).map((segment, index) => (
        <span key={index} className={segment.tone} style={{ width: (segment.value / total) * 100 + "%" }} />
      ))}
    </div>
  );
}

function FinanceTile({ label, value, count, detail, tone, onClick, selected }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={"group relative flex min-w-0 cursor-pointer flex-col rounded-2xl border bg-white p-4 text-left shadow-sm shadow-slate-900/[.025] transition focus-visible:outline-2 focus-visible:outline-teal-700 sm:p-5 " +
        (selected ? "border-teal-400 ring-1 ring-teal-100" : "border-slate-200/90 hover:border-teal-300 hover:shadow-md")}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-5 text-slate-600">{label}</p>
        <ArrowUpRight className="size-4 shrink-0 text-slate-400 transition group-hover:text-teal-700" aria-hidden="true" />
      </div>
      <strong className={"mt-2 block break-words text-[clamp(1.3rem,2.2vw,1.65rem)] font-bold leading-tight tracking-[-.035em] tabular-nums " + tone}>
        {money(value)}
      </strong>
      <p className="mt-auto pt-2 text-xs leading-5 text-slate-500">{number(count)} {detail}</p>
    </button>
  );
}

function FinanceOverview({ totals: t, asOf, view, onSelect }) {
  const subscriptions = t.subscriptions;
  const pro = Number(subscriptions.pro || 0);
  const premium = Number(subscriptions.premium || 0);
  const activeSubscriptions = pro + premium;
  return (
    <>
      <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-[#073D3B] via-[#07534F] to-[#087E76] p-5 text-white shadow-sm shadow-teal-950/15 sm:p-6">
          <svg aria-hidden="true" className="pointer-events-none absolute right-0 top-0 -z-10 h-full w-72 opacity-[.11]" viewBox="0 0 280 240" preserveAspectRatio="xMaxYMin slice">
            <path d="M-30 240 Q105 90 290 -10 M15 250 Q160 95 295 30 M70 260 Q215 110 295 73 M125 260 Q245 130 310 125" stroke="#9DEBDD" strokeWidth="1.5" fill="none"/>
          </svg>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-teal-50/85">Receita confirmada no mês</p>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium capitalize text-teal-50">
              {monthLabel(asOf)}
            </span>
          </div>
          <p className="mt-3 break-words text-[clamp(2rem,4.5vw,3.1rem)] font-bold leading-none tracking-[-.055em] tabular-nums">{money(t.month.amountCents)}</p>
          <p className="mt-2 text-xs leading-5 text-teal-50/75">{number(t.month.count)} pagamentos confirmados neste mês, sem estornos.</p>

          <div className="mt-6 grid gap-4 border-t border-white/15 pt-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-teal-50/75">Receita confirmada • histórico</p>
              <p className="mt-1 break-words text-lg font-semibold tracking-tight tabular-nums">{money(t.received.amountCents)}</p>
              <button type="button" onClick={() => onSelect("received")} className="mt-1 cursor-pointer text-xs font-semibold text-teal-50 underline underline-offset-4">{number(t.received.count)} pagamentos · Ver recebimentos</button>
            </div>
            <div>
              <p className="text-xs font-medium text-teal-50/75">Receita bruta • histórico</p>
              <p className="mt-1 break-words text-lg font-semibold tracking-tight tabular-nums">{money(t.gross.amountCents)}</p>
              <p className="mt-1 text-xs text-teal-50/70">Inclui pagamentos estornados</p>
            </div>
          </div>
          <div className="mt-4">
            <SegmentBar dark label={"Receita confirmada: " + money(t.received.amountCents) + "; estornos: " + money(t.refunds.amountCents)}
              segments={[{ value: t.received.amountCents, tone: "bg-[#9DEBDD]" }, { value: t.refunds.amountCents, tone: "bg-rose-300" }]} />
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-teal-50/80">
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#9DEBDD]" />Confirmado</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-rose-300" />Estornos</span>
            </div>
          </div>
        </div>

        <div className={panel + " flex min-w-0 flex-col justify-between p-5 sm:p-6"}>
          <div>
            <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-600">Assinaturas individuais vigentes</p><Link to="/staff?view=users" className="cursor-pointer whitespace-nowrap text-xs font-semibold text-teal-700 hover:underline">Gerenciar ↗</Link></div>
            <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-2">
              <p className="text-[clamp(2rem,4vw,2.75rem)] font-bold leading-none tracking-[-.05em] text-[#17332f] tabular-nums">{number(activeSubscriptions)}</p>
              <span className="pb-0.5 text-xs text-slate-500">planos pagos ativos</span>
            </div>
            <div className="mt-5">
              <SegmentBar label={number(pro) + " assinaturas Pro e " + number(premium) + " assinaturas Premium"}
                segments={[{ value: pro, tone: "bg-[#2563EB]" }, { value: premium, tone: "bg-[#7C3AED]" }]} />
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div><p className="flex items-center gap-2 text-xs font-medium text-slate-500"><span className="size-2 rounded-full bg-[#2563EB]" />Pro</p><p className="mt-1 text-lg font-semibold tracking-tight text-[#17332f] tabular-nums">{number(pro)}</p></div>
                <div><p className="flex items-center gap-2 text-xs font-medium text-slate-500"><span className="size-2 rounded-full bg-[#7C3AED]" />Premium</p><p className="mt-1 text-lg font-semibold tracking-tight text-[#17332f] tabular-nums">{number(premium)}</p></div>
              </div>
            </div>
          </div>
          <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div className="min-w-0">
              <Link to="/staff?view=institutions" className="cursor-pointer text-xs font-medium text-teal-700 hover:underline">Instituições ativas ↗</Link>
              <p className="mt-1 text-lg font-semibold tracking-tight text-[#17332f] tabular-nums">{number(subscriptions.institutions)}</p>
            </div>
            <div className="min-w-0">
              <Link to="/staff?view=users" className="cursor-pointer text-xs font-medium text-teal-700 hover:underline">Vigências vencidas ↗</Link>
              <p className="mt-1 text-lg font-semibold tracking-tight tabular-nums text-[#17332f]">{number(subscriptions.expired)}</p>
            </div>
          </div>
          {subscriptions.unknown > 0 && <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">{number(subscriptions.unknown)} planos sem vigência confirmada, fora dos vigentes.</p>}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3">
          <h2 className="text-base font-semibold tracking-tight text-[#17332f]">Cobranças e comissões</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">Escolha um indicador para consultar e gerenciar suas movimentações.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <FinanceTile label="A receber" value={t.pending.amountCents} count={t.pending.count} detail="cobranças não vencidas" tone="text-[#17332f]" selected={view === "pending"} onClick={() => onSelect("pending")} />
          <FinanceTile label="Inadimplência" value={t.overdue.amountCents} count={t.overdue.count} detail="cobranças vencidas" tone="text-amber-700" selected={view === "overdue"} onClick={() => onSelect("overdue")} />
          <FinanceTile label="Reembolsos" value={t.refunds.amountCents} count={t.refunds.count} detail="pagamentos estornados" tone="text-rose-700" selected={view === "refunds"} onClick={() => onSelect("refunds")} />
          <FinanceTile label="Comissões a pagar" value={t.commissionDue.amountCents} count={t.commissionDue.count} detail="registros pendentes" tone="text-teal-800" selected={view === "commissions"} onClick={() => onSelect("commissions")} />
        </div>
        <div className={panel + " mt-3 flex flex-wrap items-center justify-between gap-4 px-5 py-4"}>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Comissões já conciliadas</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <strong className="break-words text-lg font-semibold tracking-tight text-[#17332f] tabular-nums">{money(t.commissionSettled.amountCents)}</strong>
              <span className="text-xs text-slate-500">{number(t.commissionSettled.count)} registros</span>
            </div>
          </div>
          <button type="button" onClick={() => onSelect("settled")} className={btn + " ml-auto"}>
            Ver pagas <ArrowUpRight className="size-4" aria-hidden="true" />
          </button>
          {t.commissionRecovered?.amountCents > 0 && <button type="button" onClick={() => onSelect("recovered")} className={btn}>Devoluções conciliadas · {money(t.commissionRecovered.amountCents)}</button>}
          {t.commissionReversed.amountCents > 0 && (
            <p className="w-full rounded-xl border border-amber-100 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
              <strong>Conciliação a revisar:</strong> {money(t.commissionReversed.amountCents)} em comissões já pagas sobre estornos. <button type="button" onClick={() => onSelect("reversed")} className="ml-2 cursor-pointer font-semibold underline">Ver e registrar devolução</button>
            </p>
          )}
        </div>
      </section>
    </>
  );
}

function Skeleton({ overview = false }) {
  if (overview) return (
    <div aria-label="Carregando financeiro" className="motion-safe:animate-pulse">
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="h-64 rounded-2xl bg-slate-200/80"/>
        <div className="h-64 rounded-2xl bg-slate-200/80"/>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[1,2,3,4].map(n => <div key={n} className="h-28 rounded-2xl bg-slate-200/80"/>)}
      </div>
      <div className="mt-6 h-48 rounded-2xl bg-slate-200/80"/>
    </div>
  );
  return (
    <div role="status" aria-label="Carregando movimentações" className="motion-safe:animate-pulse space-y-2">
      {[1,2,3,4].map(n => <div key={n} className="h-14 rounded-lg bg-slate-100"/>)}
    </div>
  );
}

function Settlement({ item, onClose, onSaved }) {
  const [reference, setReference] = useState("");
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    if (!verified || !reference.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.post("/staff/finance/commissions/" + encodeURIComponent(item.id) + "/settle", { reference: reference.trim() });
      onSaved();
    } catch (e) {
      setError(e.response?.data?.message || "Não foi possível registrar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div onKeyDown={e => { if (e.key === "Escape" && !busy) onClose(); }} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
      <section role="dialog" aria-modal="true" aria-labelledby="settle-title" className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="settle-title" className="text-xl font-semibold tracking-tight text-[#17332f]">Registrar comissão paga</h2>
            <p className="mt-1 text-sm text-slate-500">{item.seller?.student?.name || item.seller?.username}</p>
          </div>
          <button aria-label="Fechar" type="button" onClick={onClose} disabled={busy} className={btn}><X className="size-4"/></button>
        </header>
        <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50/70 p-4">
          <p className="text-xs font-medium text-teal-800">Valor da comissão</p>
          <p className="mt-1 break-words text-2xl font-bold tracking-tight text-[#17332f] tabular-nums">{money(item.commissionCents)}</p>
        </div>
        <form onSubmit={save} className="mt-5 space-y-4">
          <p className="text-sm leading-6 text-slate-600">Registre um pagamento já realizado fora do Vestibule. Nenhum dinheiro será transferido daqui.</p>
          <label className="block text-sm font-semibold text-slate-700">
            Referência ou comprovante da transferência
            <input autoFocus value={reference} onChange={e => setReference(e.target.value)} maxLength={160} required placeholder="Identificação do pagamento" className={field + " mt-2"} />
          </label>
          <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 px-3.5 py-3 text-sm leading-5 text-slate-700">
            <input className="mt-0.5 size-4 shrink-0 accent-teal-700" type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />
            Confirmo que o valor já foi efetivamente pago.
          </label>
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" disabled={busy} onClick={onClose} className={btn}>Cancelar</button>
            <button disabled={busy || !verified || !reference.trim()} className={primary}>{busy ? "Registrando…" : "Registrar pagamento"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function MovementTable({ data, commission, onEdit, onManage }) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-slate-100">
      <table className="w-full min-w-[650px] border-collapse text-left text-sm">
        <thead className="bg-[#f5f9f8]">
          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">
            {(commission ? ["Divulgador / cliente","Cupom","Comissão","Data","Conciliação","Ações"] : ["Cliente","Cobrança","Valor","Status","Data","Ações"]).map(label => (
              <th key={label} scope="col" className="whitespace-nowrap px-4 py-3.5">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.items.map(row => {
            const status = row.status === "PENDING" && row.dueAt && +new Date(row.dueAt) < +new Date(data.asOf) ? "OVERDUE" : row.status;
            return (
              <tr key={row.id} className="border-b border-slate-100 align-middle last:border-0 hover:bg-slate-50/60">
                {commission ? <>
                  <td className={td}><p className="font-semibold text-[#17332f]">{row.seller?.student?.name || row.seller?.username || "—"}</p><p className="mt-1 text-xs text-slate-500">{row.buyer?.name || "—"}</p></td>
                  <td className={td}><code className="whitespace-nowrap rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">{row.promoCode || "—"}</code></td>
                  <td className={td + " whitespace-nowrap font-semibold tabular-nums text-teal-800"}>{money(row.commissionCents)}</td>
                  <td className={td + " whitespace-nowrap text-xs"}>{date(row.createdAt)}</td>
                  <td className={td}>{row.recoveredAt ? <><p className="font-semibold text-teal-800">Devolvida</p><p className="text-xs text-slate-500">{date(row.recoveredAt)}</p></> : row.status === "REFUNDED" ? <span className="font-semibold text-amber-700">A recuperar</span> : row.settledAt ? <><p className="whitespace-nowrap font-medium text-teal-800">{date(row.settledAt)}</p><p className="mt-1 max-w-40 truncate text-xs text-slate-500" title={row.settlementRef}>{row.settlementRef}</p></> : <button type="button" className={btn + " whitespace-nowrap !text-xs"} onClick={() => onEdit(row)}>Registrar pago</button>}</td>
                  <td className={td}><button type="button" className={btn + " whitespace-nowrap !text-xs"} onClick={() => onManage(row, true)}>{row.status === "REFUNDED" && !row.recoveredAt ? "Registrar devolução" : "Detalhes"}</button></td>
                </> : <>
                  <td className={td}><p className="font-semibold text-[#17332f]">{row.account?.name || "—"}</p><p className="mt-1 max-w-56 break-all text-xs text-slate-500">{row.account?.email || "—"}</p></td>
                  <td className={td}><p className="font-medium">{row.description}</p><p className="mt-1 text-xs text-slate-500">{methods[row.paymentMethod] || "Forma não registrada"}</p></td>
                  <td className={td + " whitespace-nowrap font-semibold tabular-nums text-[#17332f]"}>{money(row.amountCents)}</td>
                  <td className={td}><span className={"whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold " + (tones[status] || "bg-slate-100 text-slate-600")}>{states[status] || status}</span></td>
                  <td className={td + " whitespace-nowrap text-xs"}>{date(row.refundedAt || row.paidAt || row.dueAt || row.createdAt)}<p className="mt-1 text-xs text-slate-500">{row.refundedAt ? "Estorno" : row.paidAt ? "Pagamento" : row.dueAt ? "Vencimento" : "Criação"}</p></td>
                  <td className={td}><button type="button" className={btn + " whitespace-nowrap !text-xs"} onClick={() => onManage(row, false)}>{row.status === "CONFIRMED" ? "Estorno / detalhes" : row.status === "PENDING" ? "Gerenciar" : "Detalhes"}</button></td>
                </>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const blankMessages = {
  all: "As cobranças e pagamentos aparecem quando forem registrados.",
  received: "Nenhum pagamento confirmado neste filtro.",
  pending: "Nenhuma cobrança a vencer neste filtro.",
  overdue: "Nenhuma cobrança vencida neste filtro.",
  refunds: "Nenhum reembolso neste filtro.",
  commissions: "Nenhuma comissão a pagar neste filtro.",
  settled: "Nenhuma comissão conciliada neste filtro.",
  canceled: "Nenhuma cobrança cancelada neste filtro.",
  reversed: "Nenhuma comissão a recuperar neste filtro.",
  recovered: "Nenhuma comissão recuperada neste filtro.",
};

export default function StaffFinance() {
  const [view, setView] = useState("all");
  const [page, setPage] = useState(1);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  const [editing, setEditing] = useState(null);
  const [movement, setMovement] = useState(null);
  const [notice, setNotice] = useState("");
  const key = JSON.stringify([view, page, search, version]);
  useEffect(() => {
    let active = true;
    api.get("/staff/finance", { params: { view, page, pageSize: 20, search } })
      .then(r => { if (active) setResult({ key, data: r.data }); })
      .catch(e => {
        if (active) setResult(previous => ({
          key,
          error: e.response?.data?.message || "Não foi possível carregar os dados financeiros.",
          snapshot: previous?.data || previous?.snapshot,
        }));
      });
    return () => { active = false; };
  }, [key, view, page, search]);

  const loading = result?.key !== key;
  const data = loading || result?.error ? null : result?.data;
  const snapshot = data || result?.data || result?.snapshot;
  const error = !loading && result?.error;
  const commission = ["commissions", "settled", "reversed", "recovered"].includes(view);
  const last = Math.max(1, Math.ceil((data?.total || 0) / (data?.pageSize || 20)));
  const refresh = () => setVersion(n => n + 1);
  const change = value => { setView(value); setPage(1); setNotice(""); };
  const selectIndicator = value => {
    change(value);
    // A new operational filter should not hide records behind the previous search.
    setInput(""); setSearch("");
    requestAnimationFrame(() => document.getElementById("finance-movements")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };
  const submitSearch = event => {
    event.preventDefault();
    if (search === input.trim() && page === 1) refresh();
    else { setPage(1); setSearch(input.trim()); }
  };

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.65rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-.04em] text-[#17332f]">Financeiro</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">Receitas, contratos, cobranças e conciliação de comissões em um só lugar.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {snapshot?.asOf && <span className="text-xs text-slate-500">Consulta: {date(snapshot.asOf)} às {time(snapshot.asOf)}</span>}
          <button type="button" className={btn + " !min-h-11"} onClick={refresh} disabled={loading}>
            <RefreshCw className={"size-4 " + (loading ? "animate-spin" : "")}/>Atualizar
          </button>
        </div>
      </header>

      {error && !snapshot?.totals && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" className="font-bold underline" onClick={refresh}>Tentar novamente</button></div>}
      {!snapshot?.totals && loading ? <Skeleton overview/> : snapshot?.totals && (
        <>
          <FinanceOverview totals={snapshot.totals} asOf={snapshot.asOf} view={view} onSelect={selectIndicator}/>
          <section id="finance-movements" className={panel + " mt-6 scroll-mt-6 p-5 sm:p-6"}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-[#17332f]">Movimentações</h2>
                <p className="mt-1 text-xs text-slate-500">{data ? number(data.total) : "—"} registro(s) · {tabs.find(([id]) => id === view)?.[1]}</p>
              </div>
              <form onSubmit={submitSearch} className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap lg:max-w-lg">
                <label className="relative min-w-40 flex-1">
                  <span className="sr-only">Pesquisar movimentações</span>
                  <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400" />
                  <input type="search" value={input} onChange={e => setInput(e.target.value)} maxLength={100} placeholder={commission ? "Divulgador, cliente ou cupom" : "Cliente, e-mail, descrição ou referência"} className={field + " pl-10"}/>
                </label>
                <button type="submit" className={primary}>Buscar</button>
                {(input || search) && <button type="button" className={btn} onClick={() => { setInput(""); setSearch(""); setPage(1); }}>Limpar</button>}
              </form>
            </div>
            <nav aria-label="Tipo de movimentação" className="mb-4 flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
              {tabs.map(([id,label]) => (
                <button key={id} type="button" onClick={() => change(id)} aria-pressed={view === id} className={"cursor-pointer rounded-lg px-3.5 py-2 text-sm font-semibold transition " + (view === id ? "bg-white text-teal-800 shadow-sm" : "text-slate-600 hover:text-teal-800")}>{label}</button>
              ))}
            </nav>
            {notice && <p role="status" className="mb-4 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-900">{notice}</p>}
            {loading ? <Skeleton/> : error ? (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" className="font-bold underline" onClick={refresh}>Tentar novamente</button></div>
            ) : data?.items?.length ? (
              <MovementTable data={data} commission={commission} onEdit={setEditing} onManage={(item, isCommission) => setMovement({ item, isCommission })}/>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
                <p className="text-sm font-semibold text-slate-700">Nenhuma movimentação registrada</p>
                <p className="mt-1 text-sm leading-6 text-slate-500">{search ? "Nenhum registro para essa pesquisa. Tente outro termo." : blankMessages[view]}</p>
              </div>
            )}
            {!loading && !error && data && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <span className="text-xs font-medium text-slate-500">{number(data.total)} registro(s) · página {page} de {last}</span>
                <div className="flex gap-2">
                  <button type="button" className={btn} disabled={page <= 1} onClick={() => setPage(n => n - 1)} aria-label="Página anterior"><ChevronLeft className="size-4"/></button>
                  <button type="button" className={btn} disabled={page >= last} onClick={() => setPage(n => n + 1)} aria-label="Próxima página"><ChevronRight className="size-4"/></button>
                </div>
              </div>
            )}
          </section>
          <p className="mt-3 text-xs leading-5 text-slate-500">Receitas consideram somente valores confirmados, não descontam comissões, tarifas ou tributos. Planos vigentes e valores contratados não representam receitas por si só.</p>
        </>
      )}
      {movement && <FinanceMovement {...movement} onClose={() => setMovement(null)} onSaved={() => { setMovement(null); setPage(1); setNotice("Operação registrada e auditada. Os indicadores foram atualizados."); refresh(); }}/>}
      {editing && <Settlement item={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setNotice("Comissão conciliada e registrada na auditoria."); refresh(); }}/>}
    </>
  );
}
