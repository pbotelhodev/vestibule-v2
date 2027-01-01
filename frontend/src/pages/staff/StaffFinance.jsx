import { useInfiniteList } from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import { useState } from "react";
import {
  ArrowUpRight,
  RefreshCw,
  Search,
} from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";
import { Link } from "react-router-dom";
import FinanceMovement from "./FinanceMovement";
import { ticketProtocol } from "../../services/ticketProtocol";
import CommissionWallet from "./CommissionWallet";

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
  CONFIRMED: "Confirmado", PENDING: "Pendente", OVERDUE: "Vencido",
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
  ["refunds", "Reembolsos"], ["refund_pending", "Estornos pendentes"], ["canceled", "Canceladas"], ["commissions", "Comissões a pagar"],
  ["settled", "Comissões pagas"], ["reversed", "Comissões a recuperar"], ["recovered", "Comissões recuperadas"],
];
const commissionViews = ["commissions", "settled", "reversed", "recovered"];
const sections = [
  ["overview", "Visão geral"],
  ["payments", "Cobranças e recebimentos"],
  ["commissions", "Comissões"],
  ["payouts", "Repasses mensais"],
];
const viewInfo = {
  all: ["Todas as cobranças", "Consulte o histórico completo de cobranças, recebimentos, cancelamentos e estornos."],
  received: ["Recebimentos confirmados", "Pagamentos já recebidos, excluindo os estornados."],
  pending: ["Cobranças a vencer", "Pagamentos pendentes que ainda não passaram do vencimento."],
  overdue: ["Inadimplência", "Cobranças pendentes com vencimento ultrapassado."],
  refunds: ["Reembolsos registrados", "Valores cuja devolução financeira já foi confirmada. Pedidos de estorno são analisados em Chamados."],
  refund_pending: ["Estornos pendentes", "Solicitações aprovadas que aguardam envio ou confirmação do gateway. Esses valores ainda não foram devolvidos."],
  canceled: ["Cobranças canceladas", "Cobranças encerradas que não serão mais recebidas."],
  commissions: ["Comissões abertas", "Comissões confirmadas ainda não conciliadas. O saldo disponível para repasse é calculado após o fechamento mensal."],
  settled: ["Comissões pagas", "Comissões conciliadas, com a data e a referência do repasse realizado."],
  reversed: ["Comissões a recuperar", "Comissões já pagas de compras estornadas, a descontar no próximo repasse."],
  recovered: ["Comissões recuperadas", "Comissões estornadas já compensadas ou devolvidas."],
};
const viewTotalKeys = {received:"received",pending:"pending",overdue:"overdue",refunds:"refunds",refund_pending:"refundPending",commissions:"commissionDue",settled:"commissionSettled",reversed:"commissionReversed",recovered:"commissionRecovered"};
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
            <p className="text-sm font-medium text-teal-50/85">Vendas brutas confirmadas no mês</p>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium capitalize text-teal-50">
              {monthLabel(asOf)}
            </span>
          </div>
          <p className="mt-3 break-words text-[clamp(2rem,4.5vw,3.1rem)] font-bold leading-none tracking-[-.055em] tabular-nums">{money(t.month.amountCents)}</p>
          <p className="mt-2 text-xs leading-5 text-teal-50/75">{number(t.month.count)} pagamentos confirmados neste mês, sem estornos.</p>

          <div className="mt-6 grid gap-4 border-t border-white/15 pt-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-teal-50/75">Vendas confirmadas • histórico</p>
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
      {t.gateway&&<section className={panel+" mt-4 p-5 sm:p-6"}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold tracking-tight text-[#17332f]">Conciliação de pagamentos</h2><p className="mt-1 text-xs text-slate-500">Valores conferidos no gateway · histórico sem vendas estornadas</p></div><span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">{number(t.gateway.count)} vendas conciliadas</span></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[["Bruto confirmado",t.received.amountCents,"Total de vendas válidas","text-slate-900"],["Tarifas do gateway",t.gateway.feeCents,"Descontos nas vendas conciliadas","text-rose-700"],["Líquido após tarifas",t.gateway.netCents,"Sem descontar comissões ou impostos","text-teal-800"],["Líquido a receber",t.gateway.toReceiveCents,"Saldo das vendas ainda não creditado","text-blue-700"]].map(([label,value,note,tone])=><div key={label} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"><p className="text-xs font-semibold text-slate-600">{label}</p><p className={"mt-1 text-xl font-bold tabular-nums tracking-tight "+tone}>{money(value)}</p><p className="mt-1 text-[11px] leading-4 text-slate-500">{note}</p></div>)}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600"><span>Já creditado: <strong className="text-teal-800">{money(t.gateway.creditedCents)}</strong></span><span>Tarifas no mês: <strong>{money(t.gatewayMonth?.feeCents)}</strong></span><span>Líquido das vendas do mês: <strong>{money(t.gatewayMonth?.netCents)}</strong></span></div>
        {t.gateway.unknownCount>0&&<p className="mt-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">{number(t.gateway.unknownCount)} venda(s) ainda sem informação de tarifa. Os valores líquidos acima incluem somente as vendas conciliadas.</p>}
      </section>}

      <section className="mt-6">
        <div className="mb-3">
          <h2 className="text-base font-semibold tracking-tight text-[#17332f]">Cobranças e comissões</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">Escolha um indicador para consultar e gerenciar suas movimentações.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <FinanceTile label="A receber" value={t.pending.amountCents} count={t.pending.count} detail="cobranças não vencidas" tone="text-[#17332f]" selected={view === "pending"} onClick={() => onSelect("pending")} />
          <FinanceTile label="Inadimplência" value={t.overdue.amountCents} count={t.overdue.count} detail="cobranças vencidas" tone="text-amber-700" selected={view === "overdue"} onClick={() => onSelect("overdue")} />
          <FinanceTile label="Reembolsos" value={t.refunds.amountCents} count={t.refunds.count} detail="pagamentos estornados" tone="text-rose-700" selected={view === "refunds"} onClick={() => onSelect("refunds")} />
          {t.refundPending&&<FinanceTile label="Estornos pendentes" value={t.refundPending.amountCents} count={t.refundPending.count} detail="aprovados, não conciliados" tone="text-amber-700" selected={view === "refund_pending"} onClick={() => onSelect("refund_pending")} />}
          <FinanceTile label="Comissões abertas (bruto)" value={t.commissionDue.amountCents} count={t.commissionDue.count} detail="registros antes do fechamento" tone="text-teal-800" selected={view === "commissions"} onClick={() => onSelect("commissions")} />
        </div>
        <div className={panel + " mt-3 flex flex-wrap items-center justify-between gap-4 px-5 py-4"}>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Comissões já conciliadas (bruto)</p>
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
              <strong>Descontos para o próximo repasse:</strong> {money(t.commissionReversed.amountCents)} em comissões já pagas sobre estornos. <button type="button" onClick={() => onSelect("reversed")} className="ml-2 cursor-pointer font-semibold underline">Ver estornos</button>
            </p>
          )}
        </div>
      </section>
    </>
  );
}

function Skeleton({ overview = false }) {
  if (overview) return (
    <div data-loading-kind="skeleton" aria-label="Carregando financeiro" className="motion-safe:animate-pulse">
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
    <div data-loading-kind="skeleton" role="status" aria-label="Carregando movimentações" className="motion-safe:animate-pulse space-y-2">
      {[1,2,3,4].map(n => <div key={n} className="h-14 rounded-lg bg-slate-100"/>)}
    </div>
  );
}

function MovementTable({ data, commission, onManage }) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-slate-100">
      <table className="w-full min-w-[650px] border-collapse text-left text-sm">
        <thead className="bg-[#f5f9f8]">
          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">
            {(commission ? ["Divulgador","Cliente","Cupom","Comissão","Data da venda","Conciliação"] : ["Cliente","Cobrança","Bruto","Status","Data"]).map(label => (
              <th key={label} scope="col" className="whitespace-nowrap px-4 py-3.5">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.items.map(row => {
            const status = row.status === "PENDING" && row.dueAt && +new Date(row.dueAt) < +new Date(data.asOf) ? "OVERDUE" : row.status;
            return (
              <tr key={row.id} onClick={() => onManage(row, commission)} className="cursor-pointer border-b border-slate-100 align-middle last:border-0 hover:bg-teal-50/40 focus-within:bg-teal-50/40">
                {commission ? <>
                  <td className={td}><button type="button" className="cursor-pointer rounded text-left font-semibold text-[#17332f] hover:underline focus-visible:outline-2 focus-visible:outline-teal-700" aria-label={"Detalhes da comissão de "+(row.seller?.student?.name || row.seller?.username || "divulgador")}>{row.seller?.student?.name || row.seller?.username || "—"}</button></td><td className={td}><p className="text-sm text-slate-700">{row.buyer?.name || "—"}</p></td>
                  <td className={td}><code className="whitespace-nowrap rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">{row.promoCode || "—"}</code></td>
                  <td className={td + " whitespace-nowrap font-semibold tabular-nums text-teal-800"}>{money(row.commissionCents)}</td>
                  <td className={td + " whitespace-nowrap text-xs"}>{date(row.createdAt)}</td>
                  <td className={td}>{row.recoveredAt ? <><p className="font-semibold text-teal-800">Devolvida</p><p className="text-xs text-slate-500">{date(row.recoveredAt)}</p></> : row.status === "REFUNDED" ? <span className="font-semibold text-amber-700">A recuperar</span> : row.settledAt ? <><p className="whitespace-nowrap font-medium text-teal-800">{date(row.settledAt)}</p><p className="mt-1 text-xs text-slate-500">Repasse confirmado</p></> : <span className="text-xs font-medium text-slate-600">Fechamento mensal</span>}</td>
                </> : <>
                  <td className={td}><button type="button" className="cursor-pointer rounded text-left font-semibold text-[#17332f] hover:underline focus-visible:outline-2 focus-visible:outline-teal-700" aria-label={"Detalhes da cobrança de "+(row.account?.name || "cliente")}>{row.account?.name || "—"}</button><p className="mt-1 max-w-56 break-all text-xs text-slate-500">{row.account?.email || "—"}</p></td>
                  <td className={td}><p className="font-medium">{row.description}</p><p className="mt-1 text-xs text-slate-500">{methods[row.paymentMethod] || "Forma não registrada"}</p></td>
                  <td className={td + " whitespace-nowrap font-semibold tabular-nums text-[#17332f]"}>{money(row.amountCents)}{row.gatewayNetCents!=null?<><p className="mt-1 text-[11px] font-medium text-rose-700">Tarifa: {money(row.amountCents-row.gatewayNetCents)}</p><p className="mt-0.5 text-xs font-semibold text-teal-700">Líquido: {money(row.gatewayNetCents)}</p></>:row.status==="CONFIRMED"?<p className="mt-1 text-[11px] font-normal text-slate-500">Tarifa a confirmar</p>:null}</td>
                  <td className={td}><span className={"whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold " + (tones[status] || "bg-slate-100 text-slate-600")}>{states[status] || status}</span>{row.financialRefundStatus&&<p className="mt-1 text-xs font-semibold text-amber-800">{({NOT_SENT:"Aprovado · ainda não enviado",NOT_REQUESTED:"Aprovado · ainda não enviado",PROCESSING:"Estorno em processamento",UNCONFIRMED:"Estorno exige conferência",REVIEW:"Estorno exige conferência"})[row.financialRefundStatus]||"Aguardando confirmação"}</p>}{row.financialRefundStatus&&row.refundRequest?.ticketId&&<p className="mt-1 text-xs text-slate-500">Protocolo {ticketProtocol(row.refundRequest.ticketId)}</p>}</td>
                  <td className={td + " whitespace-nowrap text-xs"}>{date(row.refundedAt || row.paidAt || row.dueAt || row.createdAt)}<p className="mt-1 text-xs text-slate-500">{row.refundedAt ? "Estorno" : row.paidAt ? "Pagamento" : row.dueAt ? "Vencimento" : "Criação"}</p></td>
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
  refund_pending: "Nenhum estorno aprovado aguardando confirmação.",
  commissions: "Nenhuma comissão a pagar neste filtro.",
  settled: "Nenhuma comissão conciliada neste filtro.",
  canceled: "Nenhuma cobrança cancelada neste filtro.",
  reversed: "Nenhuma comissão a recuperar neste filtro.",
  recovered: "Nenhuma comissão recuperada neste filtro.",
};

export default function StaffFinance() {
  const [view, setView] = useState("all");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [section, setSection] = useState("overview");
  const [movement, setMovement] = useState(null);
  const [notice, setNotice] = useState("");
  const list=useInfiniteList({api,path:"/staff/finance",params:{view,search},errorText:e=>e.response?.data?.message||"Não foi possível carregar os dados financeiros."});
  const {loading,data,error,page,setPage,reload:refresh}=list;
  const snapshot=data;
  const commission=commissionViews.includes(view);
  const change = value => { setView(value); setPage(1); setNotice(""); };
  const selectIndicator = value => {
    setSection(commissionViews.includes(value) ? "commissions" : "payments");
    change(value);
    // A new operational filter should not hide records behind the previous search.
    setInput(""); setSearch("");
    requestAnimationFrame(() => document.getElementById("finance-navigation")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };
  const chooseSection = value => {
    if (value === section) return;
    setSection(value); setInput(""); setSearch("");
    change(value === "commissions" ? "commissions" : "all");
    if (value !== "payouts") refresh();
  };
  const shownTabs = tabs.filter(([id]) => commission ? commissionViews.includes(id) : !commissionViews.includes(id));
  const selectedTotal = snapshot?.totals?.[viewTotalKeys[view]];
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
          {section !== "payouts"&&<button type="button" className={btn + " !min-h-11"} onClick={refresh} disabled={loading}>
            <RefreshCw className="size-4"/>Atualizar
          </button>}
        </div>
      </header>

      <nav id="finance-navigation" aria-label="Seções do financeiro" className="mb-5 grid scroll-mt-4 grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm sm:grid-cols-4">
        {sections.map(([id,label])=><button key={id} type="button" aria-pressed={section===id} onClick={()=>chooseSection(id)} className={"min-h-11 cursor-pointer rounded-xl px-3 py-2.5 text-center text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-teal-700 "+(section===id?"bg-[#087E76] text-white shadow-sm":"text-slate-600 hover:bg-teal-50 hover:text-teal-800")}>{label}</button>)}
      </nav>
      {section==="payouts"?<CommissionWallet isAdmin/>:<>
      {error && !snapshot?.totals && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" className="font-bold underline" onClick={refresh}>Tentar novamente</button></div>}
      {!snapshot?.totals && loading ? <Skeleton overview/> : snapshot?.totals && (
        <>
          {section==="overview" ? <FinanceOverview totals={snapshot.totals} asOf={snapshot.asOf} view={view} onSelect={selectIndicator}/> :
          <section id="finance-movements" className={panel + " scroll-mt-6 p-4 sm:p-6"}>
            <div className="mb-5 border-b border-slate-100 pb-5">
              <p className="text-xs font-semibold text-teal-700">{commission ? "Comissões de divulgação" : "Cobranças e pagamentos"}</p>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0 max-w-3xl">
                  <h2 className="text-2xl font-bold tracking-tight text-[#17332f]">{viewInfo[view][0]}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{viewInfo[view][1]}</p>
                </div>
                {selectedTotal && <div className="rounded-xl bg-teal-50 px-4 py-3"><p className="text-xs font-semibold text-teal-800">Total histórico · {number(selectedTotal.count)} registros</p><p className="mt-1 text-xl font-bold tabular-nums text-teal-950">{money(selectedTotal.amountCents)}</p></div>}
              </div>
            </div>
            <nav aria-label="Tipo de movimentação" className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:flex sm:flex-wrap">
              {shownTabs.map(([id,label]) => (
                <button key={id} type="button" onClick={()=>{change(id);setInput("");setSearch("");}} aria-pressed={view===id} className={"min-h-10 cursor-pointer rounded-lg px-3.5 py-2 text-sm font-semibold transition "+(view===id?"bg-white text-teal-800 shadow-sm":"text-slate-600 hover:bg-white/60 hover:text-teal-800")}>{label}</button>
              ))}
            </nav>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-[#17332f]">Histórico de movimentações</h3>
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
            {notice && <p role="status" className="mb-4 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-900">{notice}</p>}
            {loading ? <Skeleton/> : error ? (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" className="font-bold underline" onClick={refresh}>Tentar novamente</button></div>
            ) : data?.items?.length ? (
              <MovementTable data={data} commission={commission} onManage={(item, isCommission) => setMovement({ item, isCommission })}/>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
                <p className="text-sm font-semibold text-slate-700">Nenhuma movimentação registrada</p>
                <p className="mt-1 text-sm leading-6 text-slate-500">{search ? "Nenhum registro para essa pesquisa. Tente outro termo." : blankMessages[view]}</p>
              </div>
            )}
            {!loading && !error && data && (
              <InfiniteListFooter list={list} buttonClass={btn}/>
            )}
          </section>}
          <p className="mt-3 text-xs leading-5 text-slate-500">Receitas consideram somente valores confirmados, não descontam comissões, tarifas ou tributos. Planos vigentes e valores contratados não representam receitas por si só.</p>
        </>
      )}
      </>}
      {movement && <FinanceMovement {...movement} onClose={() => setMovement(null)} onSaved={(message) => { setMovement(null); setPage(1); setNotice(message || "Operação registrada e auditada. Os indicadores foram atualizados."); refresh(); }}/>}

    </>
  );
}
