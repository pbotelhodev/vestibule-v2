import TrialDurationPicker from "./TrialDurationPicker";
import {emptyTrialChoice,trialDurationDays} from "./trialDuration";
import TemporaryPasswordDisclosure from "./TemporaryPasswordDisclosure";
import "./StaffPanel.css";
import useStaffDialogFocus from "./useStaffDialogFocus";
import BrandLoading from "../../components/ui/Loading";
import DataSkeleton from "../../components/ui/DataSkeleton";
import { referralUrl } from "../../services/referral";
import { useInfiniteList } from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import InstitutionContractModules from "./InstitutionContractModules";
import MediaImage from "../../components/ui/MediaImage";
import { InstitutionRemovalAction, InstitutionRemovalRequests, InstitutionTrash } from "./InstitutionRemoval";
import { StudentRemovalAction, StudentRemovalRequests, StudentTrash } from "./StudentRemoval";
import ContractPricingFields from "./ContractPricingFields";
import {pricingForm,pricingPayload} from "../../services/institutionPricing";
import EmailChangeButton from "../../components/ui/EmailChangeButton";
import { accountStatusReasons } from "../../services/accountStatusReasons";
import { createElement, useEffect, useState, useRef } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  Check,
  ChevronRight,
  CircleHelp,
  MessageSquareText,
  ClipboardList,
  Copy,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Megaphone,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  TicketPercent,
  Users,
  UserRound,
  Wallet,
  X,
  Menu,
  BookOpenCheck,
} from "lucide-react";
import {
  staffApi as api,
  getStaffSessionToken,
  staffLogout,
} from "../../services/staffAuth";
import StaffSimulations from "./StaffSimulations";
import StaffEssays from "./StaffEssays";
import AttemptManagement from "./AttemptManagement";
import StaffFinance from "./StaffFinance";
import StaffAdvertising from "./StaffAdvertising";
import CommissionWallet, { CommissionRefundNotice } from "./CommissionWallet";
import StaffProfile from "./StaffProfile";
import StaffCollaborators from "./StaffCollaborators";
import StaffAffiliateApplications from "./StaffAffiliateApplications";
import PermanentDeleteButton from "./PermanentDeleteButton";
import StudentUnlinkButton from "./StudentUnlinkButton";
import SupportPage from "./SupportPage";
import StaffResponses from "./StaffResponses";
import InstitutionDetail from "./InstitutionDetail";
import InstitutionApprovals from "./InstitutionApprovals";
import StaffInstitutionRenewals from "./StaffInstitutionRenewals";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import VestibuleLogo from "../../assets/vestibule-logo-green.png";
import { digitsOnly, formatCnpj, formatPhone } from "../../services/formatters";

const panel =
  "min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6";
const field =
  "w-full min-w-0 min-h-11 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-50 disabled:text-slate-500";
const primary =
  "inline-flex cursor-pointer min-h-11 items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#06655f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary =
  "inline-flex cursor-pointer min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-40";
const roles = {
  ADMIN: "Administrador",
  SALES: "Comercial",
  AFFILIATE: "Divulgador",
  CONTENT: "Conteúdo",
};
const statuses = {
  ACTIVE: "Ativo",
  PENDING: "Pendente",
  SUSPENDED: "Suspenso",
  PENDING_CONTACT: "Aguardando contato",
  CONTACTED: "Contatado",
  CLOSED: "Encerrado",
  CONFIRMED: "Confirmado",
  REFUNDED: "Estornado",
};
const plans = { FREE: "Free", PRO: "Pro", PREMIUM: "Premium" };
const staffMembership = (staff) =>
  Array.isArray(staff?.roles) && staff.roles.length
    ? staff.roles.filter((r) => roles[r])
    : roles[staff?.role]
      ? [staff.role]
      : [];
const roleLabel = (staff) =>
  staffMembership(staff)
    .map((r) => roles[r])
    .join(" · ") || "Colaborador";
const staffOperationRole = (staff) =>
  staffMembership(staff).includes("ADMIN")
    ? "ADMIN"
    : staffMembership(staff).includes("SALES")
      ? "SALES"
      : staffMembership(staff)[0] || "";
const groups = [
  {
    label: "Principal",
    tabs: [
      {
        id: "overview",
        label: "Visão geral",
        Icon: LayoutDashboard,
        roles: ["ADMIN", "CONTENT", "SALES"],
      },
    ],
  },
  {
    label: "Gestão",
    tabs: [
      {
        id: "users",
        label: "Usuários",
        Icon: Users,
        roles: ["ADMIN", "SALES"],
      },
      {
        id: "institutions",
        label: "Instituições",
        Icon: Building2,
        roles: ["ADMIN", "SALES"],
      },
      {
        id: "renewals",
        label: "Renovações",
        Icon: CalendarClock,
        roles: ["ADMIN", "SALES"],
      },
      {
        id: "support",
        label: "Chamados",
        Icon: CircleHelp,
        roles: ["ADMIN", "SALES"],
      },
      {id:"responses",label:"Respostas prontas",Icon:MessageSquareText,roles:["ADMIN"]},
      {
        id: "advertising",
        label: "Publicidade",
        Icon: Megaphone,
        roles: ["ADMIN"],
      },
      {
        id: "simulations",
        label: "Simulados",
        Icon: ClipboardList,
        roles: ["ADMIN", "CONTENT"],
      },
      {id:"essays",label:"Redações",Icon:FileText,roles:["ADMIN"]},

    ],
  },
  {
    label: "Equipe",
    tabs: [
      {
        id: "collaborators",
        label: "Colaboradores",
        Icon: Users,
        roles: ["ADMIN"],
      },
      {
        id: "commercial",
        label: "Comercial",
        Icon: UserRound,
        roles: ["ADMIN"],
      },
      {
        id: "affiliates",
        label: "Divulgadores",
        Icon: Megaphone,
        roles: ["ADMIN"],
      },
      {
        id: "content",
        label: "Equipe de conteúdo",
        Icon: BookOpenCheck,
        roles: ["ADMIN"],
      },
    ],
  },
  {
    label: "Financeiro",
    tabs: [
      {
        id: "finance",
        label: "Visão financeira",
        Icon: Wallet,
        roles: ["ADMIN"],
      },
      {
        id: "commissions",
        label: "Cupons e comissões",
        Icon: Wallet,
        roles: ["ADMIN"],
      },
      {
        id: "my-sales",
        label: "Meu cupom e ganhos",
        Icon: TicketPercent,
        roles: ["AFFILIATE"],
      },
    ],
  },
  {
    label: "Sistema",
    tabs: [
      { id: "audit", label: "Auditoria", Icon: FileText, roles: ["ADMIN"] },
    ],
  },
];
const fmtDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(+d)
    ? "—"
    : d.toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Sao_Paulo",
      });
};
const fmtMoney = (value) =>
  Number.isFinite(Number(value)) && value != null
    ? (Number(value) / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      })
    : "—";
const fmtRate = (value) =>
  value == null
    ? "—"
    : (Number(value) / 100).toLocaleString("pt-BR", {
        maximumFractionDigits: 2,
      }) + "%";
const clean = (v) => String(v ?? "").trim();
const initialLetters = (name) =>
  clean(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((v) => v[0].toUpperCase())
    .join("") || "V";
const errText = (e) =>
  typeof e?.response?.data?.message === "string"
    ? e.response.data.message
    : typeof e?.response?.data?.error === "string"
      ? e.response.data.error
      : "Não foi possível concluir a solicitação. Tente novamente.";
function Badge({ value }) {
  const color = ["ACTIVE", "CONTACTED", "CONFIRMED", "PREMIUM", true].includes(
    value,
  )
    ? "bg-teal-50 text-teal-800"
    : ["SUSPENDED", "REFUNDED", false].includes(value)
      ? "bg-rose-50 text-rose-800"
      : ["PENDING", "PENDING_CONTACT"].includes(value)
        ? "bg-amber-50 text-amber-800"
        : value === "PRO"
          ? "bg-blue-50 text-blue-700"
          : value === "FREE"
            ? "bg-violet-50 text-violet-700"
            : "bg-slate-100 text-slate-700";
  return (
    <span
      className={
        "inline-flex whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold " +
        color
      }
    >
      {typeof value === "boolean"
        ? value
          ? "Ativo"
          : "Inativo"
        : statuses[value] || roles[value] || plans[value] || value || "—"}
    </span>
  );
}
function Header({ title, subtitle, children }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.65rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-.04em] text-[#17332f]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">
            {subtitle}
          </p>
        )}
      </div>
      {children}
    </header>
  );
}
function Notice({ kind = "error", children }) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={
        "my-3 rounded-xl border px-4 py-3 text-sm leading-relaxed " +
        (kind === "error"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-teal-200 bg-teal-50 text-teal-900")
      }
    >
      {children}
    </div>
  );
}
function Empty({ children }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
      <p className="text-sm leading-relaxed text-slate-500">{children}</p>
    </div>
  );
}
function Busy({variant="rows",count}={}) {
  return (
    <DataSkeleton variant={variant} count={count} label="Carregando dados…" />
  );
}
function useRequest(path, params) {
  const [result, setResult] = useState(null),
    [version, setVersion] = useState(0);
  const query = JSON.stringify(params || {});
  const requestKey = JSON.stringify([path, query, version]);
  useEffect(() => {
    let alive = true;
    api
      .get(path, { params: JSON.parse(query) })
      .then((r) => {
        if (alive) setResult({ key: requestKey, data: r.data, error: "" });
      })
      .catch((e) => {
        if (alive)
          setResult({ key: requestKey, data: null, error: errText(e) });
      });
    return () => {
      alive = false;
    };
  }, [path, query, requestKey]);
  const current = result?.key === requestKey;
  return {
    data: current ? result.data : null,
    loading: !current,
    error: current ? result.error : "",
    reload: () => setVersion((n) => n + 1),
  };
}
function useList(path, filters = {}) {
  const [input,setInput]=useState(""),[query,setQuery]=useState("");
  const list=useInfiniteList({api,path,params:{...filters,search:query,...(path==="/staff/audit"?{query}:{})},errorText:errText,rowKeys:path==="/staff/institutions"?["items","leads"]:["items"]});
  return {...list,input,setInput,query,search:()=>{setQuery(input.trim());list.reload();},clear:()=>{setInput("");setQuery("");list.reload();}};
}
function SearchBar({ list, placeholder }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        list.search();
      }}
      className="flex min-w-0 flex-wrap items-center gap-2"
    >
      <label className="relative min-w-40 flex-1">
        <span className="sr-only">Pesquisa</span>
        <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400" />
        <input
          type="search"
          className={field + " pl-10"}
          value={list.input}
          placeholder={placeholder}
          onChange={(e) => list.setInput(e.target.value)}
        />
      </label>
      <button className={primary}>Buscar</button>
      {(list.input || list.query) && (
        <button type="button" className={secondary} onClick={list.clear}>
          Limpar
        </button>
      )}
    </form>
  );
}
function Pager({list,total=list.data?.total,lead=false}) {
 return <InfiniteListFooter list={list} total={total} loaded={(lead?list.data?.leads:list.data?.items)?.length??0} buttonClass={secondary}/>;
}
function ListState({ list, children, variant, count }) {
  if (list.loading) return <Busy variant={variant} count={count}/>;
  if (list.error)
    return (
      <Notice>
        {list.error}{" "}
        <button
          type="button"
          onClick={list.reload}
          className="font-bold underline"
        >
          Tentar novamente
        </button>
      </Notice>
    );
  return children;
}
function Table({
  columns,
  items,
  render,
  keyFn = (x) => x.id,
  onRowClick,
  empty = "Nenhum registro encontrado.",
}) {
  if (!items?.length) return <Empty>{empty}</Empty>;
  return (
    <div className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-slate-100">
      <table className="w-full min-w-155 border-collapse text-left text-sm">
        <thead className="bg-[#f5f9f8]">
          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">
            {columns.map((c) => (
              <th scope="col" key={c} className="whitespace-nowrap px-4 py-3.5">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((x) => (
            <tr
              key={keyFn(x)}
              onClick={onRowClick?()=>onRowClick(x):undefined}
              className={"border-b border-slate-100 align-middle last:border-0 hover:bg-slate-50/60 "+(onRowClick?"cursor-pointer":"")}
            >
              {render(x)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
const td = "px-4 py-4 text-slate-700";
function person(x) {
  return x?.student ?? x?.user ?? x ?? {};
}
function Avatar({ name, small = false }) {
  return (
    <span
      aria-hidden="true"
      className={
        (small ? "size-9 text-xs" : "size-10 text-sm") +
        " grid flex-none place-items-center rounded-full border border-teal-100 bg-linear-to-br from-teal-50 to-emerald-100 font-bold text-teal-800"
      }
    >
      {initialLetters(name)}
    </span>
  );
}
function Person({ value }) {
  const x = person(value);
  return (
    <div className="flex min-w-44 items-center gap-3">
      <Avatar small name={x.name} />
      <div className="min-w-0">
        <p className="font-semibold text-slate-900">{x.name || "—"}</p>
        <p className="mt-1 break-all text-xs text-slate-500">
          {x.email?.endsWith(".invalid") ? "Conta interna" : x.email || "—"}
        </p>
      </div>
    </div>
  );
}
function Label({ label, children, span = false }) {
  return (
    <label
      className={
        "min-w-0 text-sm font-semibold text-slate-700 " +
        (span ? "sm:col-span-2" : "")
      }
    >
      {label}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
function FormModal({ title, subtitle, onClose, children, size = "medium" }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        data-staff-modal={size}
        aria-modal="true"
        aria-labelledby="staff-form-title"
        className="w-full min-w-0 max-w-165 max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
      >
        <header className="sticky top-0 z-10 flex min-w-0 items-start justify-between gap-3 border-b border-slate-100 bg-white p-4 sm:p-6">
          <div>
            <h2
              id="staff-form-title"
              className="text-xl font-semibold tracking-tight text-[#17332f]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            className={secondary + " shrink-0 min-h-9! px-2.5!"}
            onClick={onClose}
            aria-label="Fechar formulário"
          >
            <X className="size-4" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function FormActions({
  onClose,
  busy,
  create,
  update = "Salvar alterações",
  createLabel = "Cadastrar",
}) {
  return (
    <footer className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
      <button
        type="button"
        className={secondary}
        disabled={busy}
        onClick={onClose}
      >
        Cancelar
      </button>
      <button className={primary} disabled={busy}>
        {busy ? (
          <>
            <LoaderCircle className="size-4 animate-spin" />
            Salvando…
          </>
        ) : create ? (
          createLabel
        ) : (
          update
        )}
      </button>
    </footer>
  );
}
function StatGrid({ items }) {
  if (!items.length) return null;
  const columnCount =
    items.length === 1
      ? "grid-cols-1"
      : items.length === 2
        ? "grid-cols-2"
        : items.length === 10
          ? "grid-cols-2 xl:grid-cols-5"
          : items.length % 3 === 0
            ? "grid-cols-2 xl:grid-cols-3"
            : "grid-cols-2 xl:grid-cols-4";
  return (
    <div className={"grid gap-3 sm:gap-4 " + columnCount}>
      {items.map((item, index) => {
        const Tag = item.onClick ? "button" : "article";
        return (
          <Tag
            key={item.label}
            {...(item.onClick ? { type: "button", onClick: item.onClick } : {})}
            className={
              "group min-w-0 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm shadow-slate-900/3 transition sm:p-5 " +
              (item.onClick
                ? "cursor-pointer hover:border-teal-300 hover:shadow-md"
                : "") +
              (items.length === 14 && index >= 12 ? " xl:col-span-2" : "") +
              (items.length > 1 &&
              items.length % 2 === 1 &&
              index === items.length - 1
                ? " col-span-2 xl:col-span-1"
                : "")
            }
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-500 sm:text-sm">
                {item.label}
              </p>
              {item.Icon && (
                <item.Icon className="size-[17px] shrink-0 text-teal-700" />
              )}
            </div>
            <strong className="mt-3 block break-words text-2xl font-semibold tracking-[-.045em] text-[#17332f] sm:text-[1.8rem]">
              {item.value}
            </strong>
            {item.note && (
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                {item.note}
              </p>
            )}
          </Tag>
        );
      })}
    </div>
  );
}
function PendingInstitutionApprovals({ admin, onOpen }) {
  const q = useRequest("/staff/institution-approvals", {
    status: "PENDING",
    page: 1,
    pageSize: 1,
  });
  const removals=useRequest("/staff/institution-removals",{status:"PENDING",page:1,pageSize:1});
  return (
    <section
      className={
        panel + " mt-6 flex flex-wrap items-center justify-between gap-4"
      }
    >
      <div className="flex min-w-0 items-center gap-3">
        <BadgeCheck className="size-6 shrink-0 text-teal-700" />
        <div>
          <h2 className="text-sm font-semibold text-[#17332f]">
            {admin ? "Aprovações institucionais" : "Minhas solicitações"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {(q.loading||removals.loading)
              ? <span data-loading-kind="skeleton" role="status" aria-label="Consultando solicitações" className="block h-3 w-32 rounded bg-slate-200 motion-safe:animate-pulse"/>
              : (q.error||removals.error)
                ? "Não foi possível consultar a quantidade."
                : q.data?.total != null
                  ? Number(q.data.total+(removals.data?.total||0)).toLocaleString("pt-BR") +
                    " pendente(s) de aprovação"
                  : "Consulte os pedidos enviados."}
          </p>
        </div>
      </div>
      <button type="button" className={secondary} onClick={onOpen}>
        {admin ? "Revisar solicitações" : "Acompanhar solicitações"}
        <ArrowUpRight className="size-4" />
      </button>
    </section>
  );
}
function Overview({ staff, onTab }) {
  const q = useRequest("/staff/overview");
  const membership = staffMembership(staff),
    all = membership.includes("ADMIN"),
    commercial = membership.includes("SALES"),
    content = membership.includes("CONTENT"),
    earning = membership.includes("AFFILIATE");
  const names = [
    ["users", "Usuários", Users, "users"],
    ["institutions", "Instituições", Building2, "institutions"],
    ["leads", "Solicitações comerciais", UserRound, "institution-leads"],
    ["simulations", "Simulados Vestibule", ClipboardList, "simulations"],
    ["published", "Simulados publicados", BadgeCheck, "simulations"],
    ["institutionSimulations", "Simulados das instituições", ClipboardList, "institutions"],
    ["attempts", "Tentativas", Activity, "attempts"],
    ["collaborators", "Colaboradores", Users, "collaborators"],
    ["sales", "Comerciais", UserRound, "commercial"],
    ["affiliates", "Divulgadores", Megaphone, "affiliates"],
    ["content", "Conteúdo", BookOpenCheck, "content"],
    ["openSupport", all ? "Chamados ativos" : "Chamados disponíveis e meus", CircleHelp, "support"],
    ["affiliateApplications", "Divulgadores aguardando aprovação", BadgeCheck, "affiliate-applications"],
    ["advertiserApplications", "Anúncios aguardando aprovação", Megaphone, "advertising"],
  ];
  const actions = all
    ? [
        [
          "Novo usuário",
          "Cadastre um aluno e configure o acesso.",
          "users",
          Users,
        ],
        [
          "Cadastrar instituição",
          "Gerencie instituições e solicitações.",
          "institutions",
          Building2,
        ],
        [
          "Gerenciar colaboradores",
          "Atribua uma ou mais funções à sua equipe.",
          "collaborators",
          Users,
        ],
        [
          "Novo simulado",
          "Organize as avaliações da plataforma.",
          "simulations",
          ClipboardList,
        ],
        [
          "Chamados",
          "Consulte e registre atendimentos.",
          "support",
          CircleHelp,
        ],
        [
          "Comissões",
          "Acompanhe os pagamentos confirmados.",
          "commissions",
          Wallet,
        ],
      ]
    : [
        ...(commercial
          ? [
              [
                "Instituições",
                "Gerencie a operação institucional.",
                "institutions",
                Building2,
              ],
              ["Usuários", "Consulte e cadastre estudantes.", "users", Users],
              ["Chamados", "Organize os atendimentos.", "support", CircleHelp],
            ]
          : []),
        ...(content
          ? [
              [
                "Simulados",
                "Crie e acompanhe as avaliações.",
                "simulations",
                ClipboardList,
              ],
            ]
          : []),
        ...(earning
          ? [
              [
                "Meu cupom",
                "Consulte conversões e comissões.",
                "my-sales",
                TicketPercent,
              ],
            ]
          : []),
      ];
  return (
    <>
      <Header
        title={
          "Olá, " +
          ((staff.displayName||staff.student?.name)?.split(" ")[0] ||
            staff.username ||
            "colaborador") +
          "."
        }
        subtitle="Aqui está o panorama da sua operação no Vestibule."
      />
      <section className="relative isolate overflow-hidden rounded-[24px] bg-[#073D3B] p-7 text-white shadow-md shadow-teal-950/10 sm:p-9">
        <BrandMotionLines dark className="opacity-90" />
        <div className="relative max-w-xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-100">
            <span className="size-1.5 rounded-full bg-[#9DEBDD]" />
            {roleLabel(staff)}
          </div>
          <h2 className="text-[clamp(1.75rem,4vw,2.7rem)] font-semibold leading-[1.05] tracking-[-.055em]">
            {all ? (
              <>
                O controle da operação
                <br />
                em <span className="text-[#9DEBDD]">um único lugar.</span>
              </>
            ) : commercial ? (
              <>
                Conexões que viram
                <br />
                <span className="text-[#9DEBDD]">oportunidades.</span>
              </>
            ) : (
              <>
                Conteúdo que gera
                <br />
                <span className="text-[#9DEBDD]">evolução.</span>
              </>
            )}
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-teal-50/75">
            {all
              ? "Acompanhe usuários, instituições, colaboradores e avaliações com dados da plataforma."
              : commercial
                ? "Atenda estudantes e instituições e acompanhe solicitações comerciais e chamados."
                : "Organize o catálogo de avaliações e acompanhe as publicações."}
          </p>
        </div>
      </section>
      <section className="mt-7">
        <h2 className="mb-3 text-base font-semibold tracking-tight text-[#17332f]">
          Números da operação
        </h2>
        <ListState list={q} variant="metrics" count={8}>
          <StatGrid
            items={names
              .filter(([key]) => typeof q.data?.totals?.[key] === "number")
              .map(([key, label, Icon, tab]) => ({
                label,
                Icon,
                value: Number(q.data.totals[key]).toLocaleString("pt-BR"),
                onClick: () => onTab(tab),
              }))}
          />
        </ListState>
      </section>
      {(all || commercial) && (
        <PendingInstitutionApprovals
          admin={all}
          onOpen={() => onTab("institution-approvals")}
        />
      )}
      <section className={panel + " mt-6"}>
        <h2 className="text-base font-semibold text-[#17332f]">
          Atalhos de gestão
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {actions.map(([title, description, tab, Icon]) => (
            <button
              key={title}
              type="button"
              onClick={() => onTab(tab)}
              className="group flex cursor-pointer items-center gap-3 rounded-xl border border-slate-100 p-3.5 text-left transition hover:border-teal-200 hover:bg-teal-50/50"
            >
              {createElement(Icon, {
                className: "size-5 flex-none text-teal-700",
              })}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-800">
                  {title}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                  {description}
                </span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-slate-400 transition group-hover:text-teal-700" />
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
function UserEditor({ user, staffRole, onClose, onSaved }) {
  const create = !user,
    admin = staffRole === "ADMIN";
  const [name, setName] = useState(user?.name || ""),
    [nickname, setNickname] = useState(user?.nickname || ""),
    [email, setEmail] = useState(user?.email || ""),
    [phone, setPhone] = useState(user?.phone || ""),
    [password, setPassword] = useState(""),
    [status, setStatus] = useState(user?.status || "ACTIVE"),
    [statusReason, setStatusReason] = useState(user?.statusReason || ""),
    [plan, setPlan] = useState(user?.planActive || "FREE"),
    [expiry, setExpiry] = useState(
      user?.planExpiresAt ? String(user.planExpiresAt).slice(0, 10) : "",
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const iso = expiry
        ? expiry === String(user?.planExpiresAt || "").slice(0, 10)
          ? user.planExpiresAt
          : new Date(expiry + "T23:59:59-03:00").toISOString()
        : null;
      const data = {
        name: clean(name),
        nickname: clean(nickname) || null,
        ...(create ? {phone: clean(phone) || null} : {}),
        ...(create || admin ? { email: clean(email) } : {}),
        ...(admin ? { status, statusReason: status === "ACTIVE" ? null : clean(statusReason) || null, planActive: plan, planExpiresAt: iso } : {}),
      };
      if (create) await api.post("/staff/users", { ...data, password });
      else await api.patch("/staff/users/" + encodeURIComponent(user.id), data);
      setPassword("");
      onSaved(create ? "Usuário cadastrado." : "Conta atualizada.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <FormModal
      size="wide"
      title={create ? "Cadastrar usuário" : "Editar usuário"}
      subtitle={
        create
          ? "Configure o acesso inicial de um novo aluno."
          : "Atualize os dados e as permissões da conta selecionada."
      }
      onClose={onClose}
    >
      <form className="p-5 sm:p-6" onSubmit={save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Label label="Nome completo" span>
            <input
              required
              minLength={2}
              maxLength={120}
              className={field}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome e sobrenome"
            />
          </Label>
          <div><Label label="E-mail">
            <input
              required
              type="email"
              disabled={!create && !admin}
              className={field}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.com"
            />
          </Label>{!create&&<EmailChangeButton api={api} endpoint={"/staff/users/"+encodeURIComponent(user.id)+"/email-change"} staff/>}</div>
          <Label label="Apelido">
            <input
              className={field}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={60}
              placeholder="Como prefere ser chamado"
            />
          </Label>
          <Label label="Telefone">
            <input
              type="tel"
              disabled={!create}
              className={field}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(00) 00000-0000"
            />
            {!create&&<span className="mt-1.5 block text-xs font-normal leading-relaxed text-slate-500">O estudante atualiza o telefone no próprio perfil após verificar por SMS.</span>}
          </Label>
          {create && (
            <Label label="Senha inicial">
              <input
                required
                type="password"
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                className={field}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo de 8 caracteres"
              />
            </Label>
          )}
          <Label label="Status">
            <select
              disabled={!admin}
              className={field}
              value={status}
              onChange={(e) => {setStatus(e.target.value);setStatusReason("");}}
            >
              {["ACTIVE", "PENDING", "SUSPENDED"].map((s) => (
                <option key={s} value={s}>
                  {statuses[s]}
                </option>
              ))}
            </select>
          </Label>
          {admin && status !== "ACTIVE" && (
            <Label label="Motivo exibido ao aluno" span>
              <select required className={field} value={statusReason} onChange={(e)=>setStatusReason(e.target.value)}><option value="">Selecione o motivo</option>{accountStatusReasons[status]?.map(([code,label])=><option key={code} value={code}>{label}</option>)}</select>
              <span className="mt-1 block text-xs font-normal text-slate-500">O motivo selecionado será mostrado após o aluno confirmar e-mail e senha.</span>
            </Label>
          )}
          <Label label="Plano">
            <select
              disabled={!admin}
              className={field}
              value={plan}
              onChange={(e) => {
                setPlan(e.target.value);
                if (e.target.value === "FREE") setExpiry("");
              }}
            >
              {Object.keys(plans).map((p) => (
                <option key={p} value={p}>
                  {plans[p]}
                </option>
              ))}
            </select>
          </Label>
          <Label label="Validade do plano">
            <input
              className={field}
              type="date"
              disabled={!admin || plan === "FREE"}
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
            />
          </Label>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          {admin
            ? "O plano definido aqui é uma concessão administrativa. Não gera cobrança ou comissão."
            : create
              ? "Novos estudantes cadastrados pelo comercial começam com o plano Free ativo."
              : "O comercial pode atualizar nome, apelido e telefone. Alterações de e-mail, plano e status exigem administração."}
        </p>
        {error && <Notice>{error}</Notice>}
        <FormActions
          onClose={onClose}
          busy={busy}
          create={create}
          createLabel="Cadastrar usuário"
        />
      </form>
    </FormModal>
  );
}
function UsersView({ staffRole }) {
  const list = useList("/staff/users");
  const [selectedIdentity,setSelectedIdentity]=useState(null);
  const [resetBusy,setResetBusy]=useState(false),[resetMessage,setResetMessage]=useState(""),[resetError,setResetError]=useState("");
  function selectUser(user){setSelectedIdentity(user);setResetMessage("");setResetError("");}
  async function sendReset(){if(resetBusy||!selectedIdentity)return;setResetBusy(true);setResetError("");setResetMessage("");try{const {data}=await api.post("/staff/users/"+encodeURIComponent(selectedIdentity.id)+"/password-reset",{});if(!data.sent)throw new Error();setResetMessage("Link de redefinição enviado ao e-mail cadastrado.");}catch(e){setResetError(errText(e));}finally{setResetBusy(false);}}
  const [userView,setUserView]=useState("students");
  const [editor, setEditor] = useState(null),
    [message, setMessage] = useState("");
  return (
    <>
      <Header
        title="Usuários"
        subtitle={
          staffRole === "ADMIN"
            ? "Consulte e gerencie as contas dos estudantes, seus planos e status."
            : "Cadastre estudantes no plano Free e atualize os dados de contato para o atendimento."
        }
      >
        {userView==="students"&&<button
          type="button"
          className={primary}
          onClick={() => setEditor({ create: true })}
        >
          <Plus className="size-4" />
          Cadastrar usuário
        </button>}
      </Header>
      <nav aria-label="Seções de usuários" className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">{[["students","Alunos"],["requests","Solicitações de exclusão"],...(staffRole==="ADMIN"?[["trash","Lixeira"]]:[])].map(([id,label])=><button key={id} type="button" aria-pressed={id===userView} onClick={()=>{setUserView(id);setEditor(null);setMessage("");if(id==="students")list.reload();}} className={"cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold transition "+(id===userView?"bg-white text-teal-800 shadow-sm":"text-slate-600 hover:text-teal-800")}>{label}</button>)}</nav>
      {userView==="requests"?<StudentRemovalRequests staffRole={staffRole}/>:userView==="trash"&&staffRole==="ADMIN"?<StudentTrash/>:<>
      <section className={panel}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-[#17332f]">Base de alunos</h2>
            <p className="mt-1 text-xs text-slate-500">
              {list.data?.total ?? "—"} contas cadastradas
            </p>
          </div>
          <div className="min-w-0 w-full sm:max-w-md">
            <SearchBar list={list} placeholder="Nome ou e-mail" />
          </div>
        </div>
        {message && <Notice kind="success">{message}</Notice>}
        <ListState list={list}>
          <Table
            columns={["Usuário","Plano","Situação","Cadastro"]}
            onRowClick={selectUser}
            items={list.data?.items}
            render={(u) => (
              <>
                <td className={td}><button type="button" onClick={e=>{e.stopPropagation();selectUser(u);}} className="cursor-pointer rounded-lg text-left hover:bg-teal-50 focus-visible:outline-teal-600"><Person value={u}/></button></td>
                <td className={td}><Badge value={u.planActive}/></td><td className={td}><Badge value={u.status}/></td>
<td className={td+" whitespace-nowrap text-xs"}>{fmtDate(u.createdAt)}</td>

              </>
            )}
          />
          <Pager list={list} />
        </ListState>
      </section>
      {selectedIdentity&&<FormModal title={selectedIdentity.name} subtitle={selectedIdentity.email} onClose={()=>setSelectedIdentity(null)}>
        <div className="space-y-4 p-5 sm:p-6">
          <p className="text-sm text-slate-500">Conta individual Vestibule. Os perfis institucionais são administrados nas respectivas instituições.</p>
          {(selectedIdentity.profiles||[selectedIdentity]).map(profile=><section key={profile.id} className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold text-slate-900">{profile.accountScope==="PERSONAL"?"Perfil individual":profile.institutionCode||"Perfil institucional"}</h3><p className="mt-1 text-xs text-slate-500">Cadastro: {fmtDate(profile.createdAt)}</p></div><div className="flex gap-2"><Badge value={profile.status}/><Badge value={profile.planActive}/></div></div>
            <p className="mt-2 text-xs text-slate-500">Apelido: {profile.nickname||"—"} · Telefone: {profile.phone?formatPhone(profile.phone):"—"}</p><p className="mt-1 text-xs text-slate-500">Último acesso: {fmtDate(profile.lastLoginAt)}</p>{profile.planExpiresAt&&<p className="mt-2 text-xs text-slate-500">Validade: {fmtDate(profile.planExpiresAt)}</p>}
            <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={secondary} onClick={()=>{setSelectedIdentity(null);setEditor(profile);}}><Pencil className="size-3.5"/> Editar</button><StudentRemovalAction student={profile} staffRole={staffRole} onChanged={msg=>{setSelectedIdentity(null);setMessage(msg);list.reload();}}/><button type="button" className={secondary} disabled={resetBusy||profile.status!=="ACTIVE"} onClick={sendReset}>{resetBusy?"Enviando…":"Enviar link de redefinição de senha"}</button></div>
          </section>)}
          {resetError&&<Notice>{resetError}</Notice>}{resetMessage&&<Notice kind="success">{resetMessage}</Notice>}
        </div>
      </FormModal>}
      {editor && (
        <UserEditor
          key={editor.id || "new"}
          user={editor.create ? null : editor}
          staffRole={staffRole}
          onClose={() => setEditor(null)}
          onSaved={(msg) => {
            setMessage(msg);
            setEditor(null);
            list.reload();
          }}
        />
      )}
      </>}
    </>
  );
}
function InstitutionEditor({ item, lead, staffRole, onSaved, onClose }) {
  const create = !item;
  const leadRole=String(lead?.role||"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
  const nonDirector=/^(supervisor|coordenador|professor|secretaria|outro)/.test(leadRole);
  const cityParts=String(lead?.city||"").split(" / ");
  const leadCity=cityParts.length===2&&/^[A-Z]{2}$/.test(cityParts[1])?[null,cityParts[0],cityParts[1]]:null;
  const originalMonthly=lead?.billingCycle==="annual"?Math.round(lead.totalCents/(12*lead.studentCount)):lead?.pricePerStudentCents;
  const [name, setName] = useState(item?.name || lead?.institutionName || ""),
    [email, setEmail] = useState(item?.email || lead?.institutionEmail || (!nonDirector?lead?.email:"") || ""),
    [code, setCode] = useState(item?.institutionCode || ""),
    [status, setStatus] = useState(item?.status || "ACTIVE"),
    [pricing,setPricing]=useState(()=>pricingForm({pricePerStudentCents:originalMonthly})),
    [billingCycle,setBillingCycle]=useState(lead?.billingCycle||"monthly"),
    [seatLimit,setSeatLimit]=useState(lead?.studentCount!=null?String(lead.studentCount):""),
    [moduleIds,setModuleIds]=useState(lead?.moduleIds||[]),
    [cnpj, setCnpj] = useState(formatCnpj(lead?.cnpj)),
    [city, setCity] = useState(leadCity?.[1]||lead?.city||""),
    [uf, setUf] = useState(leadCity?.[2]||""),
    [responsibleName, setResponsibleName] = useState(lead?.representativeName||""),
    [phone, setPhone] = useState(formatPhone(lead?.whatsapp)),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [temporaryCredentials,setTemporaryCredentials]=useState(null);
  const [trialChoice,setTrialChoice]=useState(emptyTrialChoice);
  const canGrantTrial=create&&staffRole==="ADMIN",trialDays=trialDurationDays(trialChoice),trialMode=canGrantTrial&&trialChoice.choice!=="none";
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if(canGrantTrial&&!Number.isInteger(trialDays)){setError("Informe um período de teste de 1 a 365 dias ou selecione Sem teste.");return;}

    const seats = create && !trialMode && seatLimit!=="" ? Number(seatLimit) : null;
    if(seats!==null&&(!Number.isSafeInteger(seats)||seats<1||seats>100000)){setError("Informe uma quantidade de alunos entre 1 e 100.000.");return;}
    if(lead&&!trialMode&&seats===null){setError("Informe a previsão de alunos.");return;}
    const parsed=create&&!trialMode?pricingPayload(pricing,billingCycle,{required:Boolean(lead),seatLimit:seats}):{payload:{}};
    if(parsed.error){setError(parsed.error);return;}
    const hasPrice=parsed.payload.pricePerStudentCents!=null||parsed.payload.fixedAnnualCents!=null;
    if (create && cnpj && digitsOnly(cnpj).length !== 14) {
      setError("Informe o CNPJ completo, com 14 dígitos.");
      return;
    }
    if (
      create &&
      phone &&
      (digitsOnly(phone).length < 10 || digitsOnly(phone).length > 15)
    ) {
      setError("Informe um telefone válido, com DDD.");
      return;
    }
    if (create && uf && !clean(city)) {
      setError("Informe a cidade correspondente à UF.");
      return;
    }
    setBusy(true);
    try {
      const data = {
        name: clean(name),
        email: clean(email),
        ...(!create||clean(code)?{institutionCode:clean(code)}:{}),
        ...(create&&!trialMode?parsed.payload:{}),
        ...(create&&!trialMode?{moduleIds}:{}),
        ...(canGrantTrial&&trialDays>0?{trialDurationDays:trialDays}:{}),
        ...(create&&!trialMode&&(hasPrice||seats!==null||billingCycle==="annual")?{billingCycle,...(seats!==null?{seatLimit:seats}:{})}:{}),
        ...(create
          ? {
              ...(cnpj ? { cnpj: digitsOnly(cnpj) } : {}),
              ...(clean(city)
                ? { city: clean(city) + (uf ? " / " + uf : "") }
                : {}),
              ...(clean(responsibleName)
                ? { responsibleName: clean(responsibleName) }
                : {}),
              ...(phone ? { phone: digitsOnly(phone) } : {}),
            }
          : {}),
      };
      const response = lead
        ? await api.post("/staff/leads/"+encodeURIComponent(lead.id)+"/convert",{...data,cnpj:cnpj?digitsOnly(cnpj):null,city:clean(city)?clean(city)+(uf?" / "+uf:""):null,responsibleName:clean(responsibleName)||null,phone:phone?digitsOnly(phone):null,...(!trialMode?{moduleIds}:{})})
        : create
        ? await api.post("/staff/institutions", data)
        : await api.patch(
            "/staff/institutions/" + encodeURIComponent(item.id),
            { ...data, status },
          );
      if(create&&response.data?.item?.temporaryPassword){setTemporaryCredentials(response.data.item);return;}
      onSaved(
        response.data?.queued
          ? "Solicitação enviada para aprovação. Os dados oficiais serão atualizados somente após a análise."
          : create
            ? "Instituição cadastrada."
            : "Instituição atualizada.",
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  if(temporaryCredentials)return <TemporaryPasswordDisclosure credentials={temporaryCredentials} onDone={()=>{setTemporaryCredentials(null);onSaved("Instituição cadastrada.");}}/>;
  return (
    <FormModal
      size="large"
      title={lead?"Cadastrar a partir da solicitação":create ? "Cadastrar instituição" : "Editar instituição"}
      subtitle={
        staffRole === "SALES"
          ? "O código permite vincular alunos à instituição. O cadastro e as alterações dependem de aprovação administrativa."
          : "O código institucional permite vincular alunos à instituição."
      }
      onClose={onClose}
    >
      <form onSubmit={submit} className="staff-institution-form p-5 sm:p-6">
        {lead&&<div className="mb-4 flex items-start gap-3 rounded-xl bg-teal-50/80 p-3 text-teal-900"><BadgeCheck className="mt-0.5 size-5 shrink-0 text-teal-700"/><div><p className="text-sm font-semibold">Dados importados da proposta{lead.role?" · "+lead.role:""}</p><p className="mt-1 text-xs leading-5">{lead.institutionEmail?"Confirme o e-mail da conta master.":nonDirector?"Informe o e-mail da conta master.":"Confira os dados institucionais."}{!trialMode&&" Revise as condições negociadas antes de cadastrar."}</p></div></div>}

        {canGrantTrial&&<section className="mb-6 rounded-2xl bg-[#f5f9f8] p-4 sm:p-5" aria-labelledby="access-heading">
          <div className="mb-3 flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-800"><ShieldCheck className="size-5"/></span><div><h3 id="access-heading" className="font-semibold text-[#17332f]">Tipo de acesso</h3><p className="text-xs text-slate-500">Escolha como a instituição começa.</p></div></div>
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Tipo de acesso institucional">
            <button type="button" disabled={busy} aria-pressed={trialMode} onClick={()=>{if(!trialMode)setTrialChoice({choice:"7",custom:""});}} className={"flex min-w-0 items-center gap-3 rounded-xl border p-4 text-left transition "+(trialMode?"border-teal-500 bg-white shadow-sm ring-1 ring-teal-500/25":"border-slate-200 bg-white hover:border-teal-300")}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><BookOpenCheck className="size-5"/></span><span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">Teste gratuito</strong><span className="mt-0.5 block text-xs text-slate-500">Todos os recursos; sem cobrança.</span></span>{trialMode&&<Check className="size-5 shrink-0 text-teal-700"/>}
            </button>
            <button type="button" disabled={busy} aria-pressed={!trialMode} onClick={()=>setTrialChoice(emptyTrialChoice)} className={"flex min-w-0 items-center gap-3 rounded-xl border p-4 text-left transition "+(!trialMode?"border-blue-500 bg-white shadow-sm ring-1 ring-blue-500/25":"border-slate-200 bg-white hover:border-blue-300")}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><FileText className="size-5"/></span><span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">Cadastro com contrato</strong><span className="mt-0.5 block text-xs text-slate-500">Recursos e condições comerciais.</span></span>{!trialMode&&<Check className="size-5 shrink-0 text-blue-700"/>}
            </button>
          </div>
          {trialMode&&<div className="mt-4 rounded-xl bg-white p-4"><TrialDurationPicker value={trialChoice} onChange={setTrialChoice} disabled={busy} optional={false} compact/>{Number.isFinite(trialDays)&&trialDays>0&&<div className="mt-4 flex items-start gap-3 rounded-xl bg-teal-50 px-4 py-3 text-teal-900"><BadgeCheck className="mt-0.5 size-6 shrink-0 text-teal-700"/><div><p className="font-semibold">Todos os recursos disponíveis durante {trialDays} {trialDays===1?"dia":"dias"}</p><p className="mt-1 text-xs leading-5">Ativação no cadastro · até {new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeZone:"America/Sao_Paulo"}).format(Date.now()+trialDays*86400000)} (previsão). Sem cobrança e sem contrato automático.</p></div></div>}</div>}
        </section>}

        <div className="grid gap-6">
          <section className="min-w-0 border-b border-slate-100 pb-6">
          <div className="mb-4 flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Building2 className="size-5"/></span><div><h3 className="font-semibold text-[#17332f]">Dados institucionais</h3><p className="text-xs text-slate-500">Identificação e contato da conta master.</p></div></div>
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Label label="Nome da instituição" span>
            <input
              required
              className={field}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome da escola ou cursinho"
            />
          </Label>
          <Label label={lead?"E-mail confirmado da conta master":"E-mail institucional"}>
            <input
              required
              type="email"
              className={field}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Label>
          <Label label="Código institucional (subdomínio futuro)">
            <input
              className={field}
              value={code}
              onChange={(e) => setCode(e.target.value.toLowerCase())}
              placeholder="Gerado pelo nome da escola"
              maxLength={63}
              autoCapitalize="none"
              spellCheck={false}
            />
          </Label>
          {create && (
            <>
              <Label label="CNPJ">
                <input
                  className={field}
                  value={cnpj}
                  onChange={(e) => setCnpj(formatCnpj(e.target.value))}
                  inputMode="numeric"
                  placeholder="00.000.000/0000-00"
                  maxLength={18}
                />
              </Label>
              <Label label="Telefone / WhatsApp">
                <input
                  className={field}
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  type="tel"
                  placeholder="(00) 00000-0000"
                  maxLength={24}
                />
              </Label>
              <Label label="Cidade">
                <input
                  className={field}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={110}
                  placeholder="Nome da cidade"
                />
              </Label>
              <Label label="UF">
                <select
                  className={field}
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                >
                  <option value="">Selecione a UF</option>
                  {[
                    "AC",
                    "AL",
                    "AP",
                    "AM",
                    "BA",
                    "CE",
                    "DF",
                    "ES",
                    "GO",
                    "MA",
                    "MT",
                    "MS",
                    "MG",
                    "PA",
                    "PB",
                    "PR",
                    "PE",
                    "PI",
                    "RJ",
                    "RN",
                    "RS",
                    "RO",
                    "RR",
                    "SC",
                    "SP",
                    "SE",
                    "TO",
                  ].map((v) => (
                    <option value={v} key={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </Label>
              <Label label="Responsável institucional" span>
                <input
                  className={field}
                  value={responsibleName}
                  onChange={(e) => setResponsibleName(e.target.value)}
                  maxLength={180}
                  placeholder="Nome do responsável"
                />
              </Label>
            </>
          )}
          {!create && (
            <Label label="Status">
              <select
                className={field}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {["ACTIVE", "PENDING", "SUSPENDED"].map((s) => (
                  <option key={s} value={s}>
                    {statuses[s]}
                  </option>
                ))}
              </select>
            </Label>
          )}
          </div>
          </section>
          {create && !trialMode && (
            <section className="min-w-0 border-b border-slate-100 pb-6">
              <div className="mb-4 flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><Wallet className="size-5"/></span><div><h3 className="font-semibold text-[#17332f]">Condições comerciais</h3><p className="text-xs text-slate-500">Defina modalidade, quantidade e preço negociado.</p></div></div>
              <div className="grid gap-4 sm:grid-cols-2">
            <Label label="Tipo de contrato"><select className={field} value={billingCycle} onChange={e=>setBillingCycle(e.target.value)}><option value="monthly">Mensal</option><option value="annual">Anual</option></select></Label>
            <Label label="Previsão de alunos (sem limite)"><input className={field} type="number" min="1" max="100000" step="1" value={seatLimit} onChange={e=>setSeatLimit(e.target.value)} placeholder="100"/></Label>
            <ContractPricingFields value={pricing} onChange={setPricing} billingCycle={billingCycle} seatLimit={seatLimit===""?null:Number(seatLimit)} disabled={busy} required={Boolean(lead)} legacyLead={Boolean(lead)}/>
              </div>
            </section>
          )}
          {create && !trialMode && <section className="staff-institution-modules min-w-0 border-b border-slate-100 pb-6"><div className="mb-4 flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><ClipboardList className="size-5"/></span><div><h3 className="font-semibold text-[#17332f]">Recursos contratados</h3><p className="text-xs text-slate-500">Selecione somente os módulos negociados.</p></div></div><InstitutionContractModules value={moduleIds} onChange={setModuleIds} disabled={busy} compact/></section>}
        </div>
        {create && !trialMode && (
          <section
            aria-label="Contrato assinado"
            className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-700">
                  Contrato assinado
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Este cadastro não recebe anexos. Na aba Renovações, o contrato e as instruções de pagamento são enviados com a proposta.
                </p>
              </div>
            </div>
          </section>
        )}
        {!trialMode&&<p className="mt-4 text-xs leading-relaxed text-slate-500">O cadastro não gera cobrança nem assinatura automaticamente.</p>}
        {create&&staffRole==="ADMIN"&&<p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">Após o cadastro, a senha temporária da conta master será exibida uma única vez. Copie-a para entrega segura à instituição; o primeiro acesso exige alteração de senha.</p>}
        {error && <Notice>{error}</Notice>}
        <FormActions
          onClose={onClose}
          busy={busy}
          create={create}
          createLabel={
            staffRole === "SALES"
              ? "Solicitar cadastro"
              : trialMode ? "Criar acesso de teste" : "Cadastrar instituição"
          }
          update={
            staffRole === "SALES"
              ? "Enviar para aprovação"
              : "Salvar alterações"
          }
        />
      </form>
    </FormModal>
  );
}
function Institutions({ staffRole, onOpen, initialSection="institutions" }) {
  const [view,setView]=useState(initialSection);
  const [approvalView,setApprovalView]=useState("changes");
  const leadView=view==="leads"||view==="archived-leads";
  const switchView=id=>{setSelectedLead(null);setView(id);setMessage("");setError("");list.setPage(1);if(id==="institutions"||id==="leads"||id==="archived-leads")list.reload();};
  const list = useList("/staff/institutions",{leadArchive:view==="archived-leads"?"archived":"active"}),
    [editor, setEditor] = useState(null),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(null),[archiveTarget,setArchiveTarget]=useState(null),[selectedLead,setSelectedLead]=useState(null);
  async function archive(){
    if(!archiveTarget||saving)return;setSaving(archiveTarget.id);setError("");
    try{const response=await api.post("/staff/leads/"+encodeURIComponent(archiveTarget.id)+"/archive",{});setMessage(response.data?.queued?"Exclusão enviada para aprovação.":"Solicitação excluída. O histórico foi preservado.");setArchiveTarget(null);list.reload();}catch(e){setError(errText(e));setArchiveTarget(null);}finally{setSaving(null);}
  }
  async function change(id, status) {
    setSaving(id);
    setError("");
    try {
      const response = await api.patch(
        "/staff/leads/" + encodeURIComponent(id),
        { status },
      );
      setMessage(
        response.data?.queued
          ? "Solicitação enviada para aprovação. O status atual permanece até a análise."
          : "Status da solicitação atualizado.",
      );
      setSelectedLead(null);list.reload();
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(null);
    }
  }
  return (
    <>
      <Header
        title="Instituições"
        subtitle={
          staffRole === "SALES"
            ? "Proponha cadastros e alterações institucionais para aprovação da administração."
            : "Cadastre escolas e cursinhos, gerencie seus códigos e acompanhe solicitações comerciais."
        }
      >
        {(view==="institutions"||leadView)&&<button
          type="button"
          className={primary}
          onClick={() => setEditor({ create: true })}
        >
          <Plus className="size-4" />
          Cadastrar instituição
        </button>}
      </Header>
      <nav aria-label="Seções de instituições" className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">{[["institutions","Instituições"],["leads","Solicitações comerciais"],["approvals","Aprovações"],...(staffRole==="ADMIN"?[["addenda","Aditivos aprovados"],["trash","Lixeira"]]:[])].map(([id,label])=><button key={id} type="button" aria-pressed={id===view||(id==="leads"&&leadView)} onClick={()=>switchView(id)} className={"cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold transition "+((id===view||(id==="leads"&&leadView))?"bg-white text-teal-800 shadow-sm":"text-slate-600 hover:text-teal-800")}>{label}</button>)}</nav>
      {(view==="approvals"||leadView)&&(
        <nav aria-label={view==="approvals"?"Tipos de aprovação":"Tipos de solicitações comerciais"} className="mb-5 flex w-full min-w-0 flex-wrap gap-x-5 gap-y-1 border-b border-slate-200">
          {(view==="approvals"?[["changes","Alterações institucionais"],["removals","Solicitações de exclusão"]]:[["leads","Solicitações"],["archived-leads","Excluídas"]]).map(([id,label])=>{
            const selected=view==="approvals"?approvalView===id:view===id;
            return <button key={id} type="button" aria-pressed={selected} onClick={()=>view==="approvals"?setApprovalView(id):switchView(id)} className={"-mb-px cursor-pointer border-b-2 px-1 pb-3 pt-1 text-sm font-semibold transition-colors "+(selected?"border-teal-600 text-teal-800":"border-transparent text-slate-500 hover:text-teal-800")}>{label}</button>;
          })}
        </nav>
      )}
      {view==="addenda"&&staffRole==="ADMIN"?<InstitutionApprovals key="approved-addenda" staffRole={staffRole} historyOnly/>:view==="approvals"?(approvalView==="changes"?<InstitutionApprovals key="institution-changes" staffRole={staffRole}/>:<InstitutionRemovalRequests staffRole={staffRole}/>):view==="trash"&&staffRole==="ADMIN"?<InstitutionTrash/>:<>
      <section className={panel}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          {leadView?<div><h2 className="font-semibold text-[#17332f]">{view==="archived-leads"?"Solicitações excluídas":"Solicitações comerciais"}</h2></div>:<div><h2 className="font-semibold text-[#17332f]">Instituições cadastradas</h2><p className="mt-1 text-xs text-slate-500">{list.data?.total??"—"} instituição(ões)</p></div>}
          <div className="w-full min-w-0 sm:max-w-md">
            <SearchBar list={list} placeholder="Nome, e-mail ou instituição" />
          </div>
        </div>
        {message && <Notice kind="success">{message}</Notice>}
        {error && <Notice>{error}</Notice>}
        <ListState list={list}>
          {view === "institutions" ? (
            <>
              <Table
                columns={[
                  "Instituição",
                  "E-mail",
                  "Código",
                  "Status",
                  "Cadastro",
                  "Ações",
                ]}
                items={list.data?.items}
                render={(i) => (
                  <>
                    <td className={td}>
                      <button
                        type="button"
                        className="flex cursor-pointer items-center gap-2 text-left font-semibold text-[#087E76] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600"
                        onClick={() => onOpen(i.id)}
                      >
                        {i.name || "—"}
                        <ArrowUpRight className="size-3.5 shrink-0" />
                      </button>
                    </td>
                    <td className={td}>{i.email || "—"}</td>
                    <td className={td}>
                      <code className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                        {i.institutionCode || i.code || "—"}
                      </code>
                    </td>
                    <td className={td}>
                      <Badge value={i.status} />
                    </td>
                    <td className={td + " whitespace-nowrap text-xs"}>
                      {fmtDate(i.createdAt)}
                    </td>
                    <td className={td+" !w-px whitespace-nowrap"}><div className="flex flex-nowrap items-center gap-2">
                      <button
                        className={secondary}
                        type="button"
                        onClick={() => {
                          setEditor(i);
                          setMessage("");
                        }}
                      >
                        <Pencil className="size-3.5" />
                        Editar
                      </button>
                      <InstitutionRemovalAction institution={i} staffRole={staffRole} onChanged={msg=>{setMessage(msg);list.reload();}}/></div>
                    </td>
                  </>
                )}
              />
              <Pager list={list} />
            </>
          ) : (
            <>
              <Table
                columns={[
                  "Solicitação",
                  "Instituição",
                  "Status",
                  "Cadastro",
                ]}
                items={list.data?.leads}
                onRowClick={lead=>{setSelectedLead(lead);setError("");}}
                render={(l) => (
                  <>
                    <td className={td}>
                      <button type="button" className="cursor-pointer text-left font-semibold text-slate-900 hover:text-teal-800" onClick={e=>{e.stopPropagation();setSelectedLead(l);setError("");}}>{l.representativeName || "—"}</button>
                      {l.role&&<p className="mt-1 text-xs font-semibold text-slate-700">{l.role}</p>}
                      <p className="mt-1 text-xs text-slate-500">
                        {l.email || "—"}
                      </p>
                      {l.whatsapp && (
                        <p className="mt-1 text-xs text-slate-500">
                          {l.whatsapp}
                        </p>
                      )}
                    </td>
                    <td className={td}>
                      <p className="font-semibold">
                        {l.institutionName || "—"}
                      </p>
                      {l.institutionEmail&&<p className="mt-1 break-all text-xs text-slate-500">Master: {l.institutionEmail}</p>}
                      <p className="mt-1 text-xs text-slate-500">
                        {[
                          l.city,
                          l.address?.street?[l.address.street,l.address.number,l.address.neighborhood].filter(Boolean).join(", "):null,
                          l.address?.zipCode?("CEP "+l.address.zipCode):null,
                          l.studentCount != null
                            ? l.studentCount + " aluno(s)"
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </td>
                    <td className={td}>
                      <Badge value={l.archivedAt?"Excluída":l.convertedInstitutionId?"Convertida":l.status} />
                      {l.pendingAction&&<p className="mt-1 text-xs font-semibold text-amber-700">Aguardando aprovação</p>}
                    </td>
                    <td className={td + " whitespace-nowrap text-xs"}>
                      {fmtDate(l.createdAt)}
                    </td>

                  </>
                )}
              />
              <Pager list={list} total={list.data?.leadsTotal} lead />
            </>
          )}
        </ListState>
      </section>
      {selectedLead&&(()=>{
        const l=selectedLead;
        const facts=[["Responsável",l.representativeName],["Função",l.role],["E-mail",l.email],["Contato institucional",l.institutionEmail],["Telefone",l.whatsapp],["CNPJ",formatCnpj(l.cnpj)],["Cidade",l.city],["Endereço",[l.address?.street,l.address?.number,l.address?.neighborhood,l.address?.zipCode].filter(Boolean).join(", ")],["Previsão de alunos",l.studentCount],["Modalidade",l.billingCycle==="annual"?"Anual":l.billingCycle==="monthly"?"Mensal":"—"],["Valor por aluno",fmtMoney(l.pricePerStudentCents)],["Total da proposta",fmtMoney(l.totalCents)],["Cadastro",fmtDate(l.createdAt)]];
        return <FormModal size="wide" title={l.institutionName||"Solicitação comercial"} subtitle="Informações e ações da proposta" onClose={()=>{if(!saving)setSelectedLead(null);}}>
          <div className="p-5 sm:p-6"><div className="mb-4 flex items-center gap-2"><Badge value={l.archivedAt?"Excluída":l.convertedInstitutionId?"Convertida":l.status}/>{l.pendingAction&&<span className="text-xs font-semibold text-amber-700">Aguardando aprovação</span>}</div>
            <dl className="grid gap-4 sm:grid-cols-2">{facts.map(([label,value])=><div key={label} className="min-w-0"><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm text-slate-800">{value??"—"}</dd></div>)}</dl>
            {error&&<Notice>{error}</Notice>}<div className="mt-5 border-t border-slate-100 pt-4">
                      <label className="sr-only" htmlFor={"lead-" + l.id}>
                        Alterar status
                      </label>
                      {l.archivedAt?(staffRole==="ADMIN"?<PermanentDeleteButton kind="leads" id={l.id} trashedAt={l.archivedAt} name={l.institutionName} onDeleted={msg=>{setSelectedLead(null);setMessage(msg);list.reload();}}/>:<span className="text-xs text-slate-500">Histórico preservado</span>):l.convertedInstitutionId?(l.convertedInstitution?.status==="DELETED"?<span className="text-xs text-slate-500">Instituição na lixeira</span>:<button type="button" className={secondary} onClick={()=>{setSelectedLead(null);onOpen(l.convertedInstitutionId);}}>Ver instituição</button>):<>
                      <select
                        className={field + " min-w-40"}
                        id={"lead-" + l.id}
                        value={l.status==="CLOSED"?"":l.status}
                        disabled={saving === l.id || Boolean(l.pendingAction)}
                        onChange={(e) => change(l.id, e.target.value)}
                      >
                        {l.status==="CLOSED"&&<option value="" disabled>Selecione o status</option>}
                        {["PENDING_CONTACT", "CONTACTED"].map((s) => (
                          <option key={s} value={s}>
                            {statuses[s]}
                          </option>
                        ))}
                      </select>
                      {l.status==="CONTACTED"&&<div className="mt-2 flex flex-wrap items-center gap-2"><button type="button" className={primary+" !min-h-9 !px-3 !py-2 !text-xs"} disabled={saving===l.id||Boolean(l.pendingAction)} onClick={()=>{setSelectedLead(null);setEditor({create:true,lead:l});setMessage("");}}><Plus className="size-3.5"/>Cadastrar</button><button type="button" className={secondary+" !min-h-9 !px-3 !py-2 !text-xs !text-rose-700"} disabled={saving===l.id||Boolean(l.pendingAction)} onClick={()=>{setSelectedLead(null);setArchiveTarget(l);}}>Excluir</button></div>}
                      </>}
                    </div>
          </div>
        </FormModal>;
      })()}
      {archiveTarget&&<FormModal size="compact" title="Excluir solicitação comercial?" subtitle={"A solicitação de "+archiveTarget.institutionName+" sairá da lista ativa. O histórico será preservado."} onClose={()=>setArchiveTarget(null)}><div className="flex flex-wrap justify-end gap-2 p-5"><button type="button" className={secondary} disabled={Boolean(saving)} onClick={()=>setArchiveTarget(null)}>Cancelar</button><button type="button" className={primary+" !bg-rose-700 hover:!bg-rose-800"} disabled={Boolean(saving)} onClick={archive}>{staffRole==="SALES"?"Solicitar exclusão":"Excluir solicitação"}</button></div></FormModal>}
      {editor && (
        <InstitutionEditor
          key={editor.lead?.id || editor.id || "new"}
          lead={editor.lead}
          item={editor.create ? null : editor}
          staffRole={staffRole}
          onClose={() => setEditor(null)}
          onSaved={(msg) => {
            setEditor(null);
            setMessage(msg);
            list.reload();
          }}
        />
      )}
      </>}
    </>
  );
}
function Attempts({navigation}) {
  return <><Header title="Simulados" subtitle="Gerencie o acervo, aprove publicações e acompanhe as tentativas dos alunos."/>{navigation}<AttemptManagement/></>;
}
function Audit() {
  const list = useList("/staff/audit");
  const [selected,setSelected]=useState(null);
  return (
    <>
      <Header
        title="Auditoria"
        subtitle="Acompanhe o histórico das ações administrativas registradas pelo servidor."
      />
      <section className={panel}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div className="min-w-0 flex-1"><h2 className="font-semibold text-[#17332f]">Histórico de ações</h2><p className="mt-1 text-xs text-slate-500">{list.data?.total??"—"} registro(s)</p></div><div className="w-full min-w-0 sm:max-w-md"><SearchBar list={list} placeholder="Pesquisar ação ou alvo"/></div></div>
        <ListState list={list}>
          <Table
            columns={["Data", "Colaborador", "Ação", "Alvo"]}
            items={list.data?.items}
            onRowClick={setSelected}
            render={(a) => (
              <>
                <td className={td + " whitespace-nowrap text-xs"}>
                  {fmtDate(a.createdAt)}
                </td>
                <td className={td}>{a.actorName || a.actorStudentId || "—"}</td>
                <td className={td}>
                  <button type="button" className="cursor-pointer text-left font-semibold hover:text-teal-800" onClick={e=>{e.stopPropagation();setSelected(a);}}>{a.action || "—"}</button>
                </td>
                <td className={td}>
                  <p>{a.targetType || "—"}</p>
                  <p className="mt-1 break-all text-xs text-slate-500">
                    {a.targetId || "—"}
                  </p>
                </td>
              </>
            )}
          />
          <Pager list={list} />
        </ListState>
      </section>
      {selected&&<FormModal title="Registro de auditoria" subtitle={fmtDate(selected.createdAt)} onClose={()=>setSelected(null)}><div className="space-y-4 p-5 sm:p-6"><dl className="grid gap-4 sm:grid-cols-2">{[["Ação",selected.action],["Colaborador",selected.actorName||selected.actorStudentId],["Tipo de alvo",selected.targetType],["Identificador do alvo",selected.targetId],["Identificador do registro",selected.id]].map(([label,value])=><div key={label}><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className="mt-1 break-all text-sm text-slate-800">{value||"—"}</dd></div>)}</dl>{selected.details&&<div><h3 className="mb-2 text-sm font-semibold">Detalhes registrados</h3><pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{JSON.stringify(selected.details,(key,value)=>/password|senha|token|secret|authorization|credential|hash|cpf|card/i.test(key)?"[protegido]":value,2)}</pre></div>}</div></FormModal>}
    </>
  );
}
function Commissions({ isAdmin }) {
  const list = useList(
      isAdmin ? "/staff/commissions" : "/staff/commissions/me",
    ),
    [copied, setCopied] = useState("");
  const totals = list.data?.totals,
    coupon = list.data?.coupon;
  async function copy() {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied("Cupom copiado!");
    } catch {
      setCopied("Selecione e copie o código manualmente.");
    }
  }
  const shareUrl=coupon?.active?referralUrl(coupon.code):"";
  async function copyShareLink(){
    try{await navigator.clipboard.writeText(shareUrl);setCopied("Link de divulgação copiado!");}
    catch{setCopied("Selecione e copie o link manualmente.");}
  }
  const stats = totals
    ? [
        {
          label: "Conversões confirmadas",
          value: Number(totals.confirmedCount || 0).toLocaleString("pt-BR"),
          Icon: Check,
        },
        {
          label: "Vendas confirmadas",
          value: fmtMoney(totals.paidCents),
          Icon: Activity,
        },
        {
          label: "Comissões apuradas",
          value: fmtMoney(totals.commissionCents),
          Icon: Wallet,
        },
        ...(isAdmin
          ? []
          : [
              {
                label: "Sua taxa atual",
                value: fmtRate(coupon?.commissionBps),
                Icon: TicketPercent,
              },
            ]),
      ]
    : [];
  return (
    <>
      <Header
        title={isAdmin ? "Cupons e comissões" : "Meu cupom e ganhos"}
        subtitle={
          isAdmin
            ? "Acompanhe vendas confirmadas atribuídas aos colaboradores e as comissões apuradas."
            : "Acompanhe seus clientes, vendas confirmadas e sua comissão por cupom."
        }
      />
      <ListState list={list}>
        {!isAdmin && (
          <section className="relative isolate mb-6 overflow-hidden rounded-2xl bg-[#073D3B] p-5 text-white sm:p-6">
            <BrandMotionLines dark />
            <div className="relative">
              <div className="text-xs font-semibold text-[#9DEBDD]">
                Código exclusivo · 5% de desconto ao cliente
              </div>
              <h2 className="mt-4 text-[clamp(1.75rem,4vw,2.8rem)] font-semibold tracking-[-.035em]">
                {coupon?.code || "Cupom não cadastrado"}
              </h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {coupon?.code && (
                  <>
                    <button
                      type="button"
                      className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#073D3B] hover:bg-teal-50"
                      onClick={copy}
                    >
                      <Copy className="size-4" />
                      Copiar cupom
                    </button>
                    <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 text-xs font-semibold">
                      {coupon.active ? "Ativo" : "Inativo"}
                    </span>
                  </>
                )}
              </div>
              {shareUrl&&<div className="mt-5 rounded-2xl border border-white/15 bg-white/10 p-4"><p className="text-sm font-bold text-white">Seu link de divulgação</p><p className="mt-1 text-xs leading-5 text-teal-50/80">Envie para seus clientes. O link abre os planos individuais com seu cupom de 5% já preenchido.</p><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input aria-label="Link de divulgação" readOnly value={shareUrl} onFocus={e=>e.target.select()} className="min-w-0 w-full flex-1 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white outline-none focus:border-teal-200"/><button type="button" onClick={copyShareLink} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#9DEBDD] px-4 text-sm font-bold text-[#073D3B] hover:bg-[#BCF5EB]"><Copy className="size-4"/>Copiar link</button></div></div>}
              {copied && (
                <p role="status" className="mt-3 text-xs text-teal-100">
                  {copied}
                </p>
              )}
            </div>
          </section>
        )}
        {!isAdmin&&<CommissionWallet/>}
        <section className="mb-6"><h2 className="mb-3 text-base font-semibold text-[#17332f]">Resumo de conversões</h2><StatGrid items={stats}/></section>
        <section className={panel}>
          <div className="mb-5 flex flex-wrap justify-between gap-4">
            <div>
              <h2 className="font-semibold text-[#17332f]">
                {isAdmin ? "Histórico de conversões" : "Clientes e conversões"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {list.data?.total??"—"} registro(s) · Somente pagamentos confirmados geram comissão.
              </p>
            </div>
            {isAdmin && (
              <div className="w-full min-w-0 sm:max-w-md">
                <SearchBar
                  list={list}
                  placeholder="Buscar por colaborador, cupom ou cliente"
                />
              </div>
            )}
          </div>
          <Table
            columns={[
              ...(isAdmin ? ["Colaborador"] : []),
              "Cliente",
              "Cupom",
              "Plano",
              "Venda",
              "Comissão",
              "Data",
            ]}
            items={list.data?.items}
            empty="Nenhum pagamento confirmado com cupom até agora. Quando houver uma venda confirmada, ela será registrada aqui."
            render={(row) => (
              <>
                {isAdmin && (
                  <td className={td}>
                    <p className="font-semibold">
                      {row.seller?.name || row.seller?.username || "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {row.seller?.username || ""}
                    </p>
                  </td>
                )}
                <td className={td}>
                  <Person value={row.buyer} />
                </td>
                <td className={td}>
                  <code className="rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">
                    {row.promoCode || "—"}
                  </code>
                </td>
                <td className={td}>
                  <Badge value={row.plan} />
                  <p className="mt-1 text-xs text-slate-500">
                    {row.billing === "annual"
                      ? "Anual"
                      : row.billing === "monthly"
                        ? "Mensal"
                        : row.billing || ""}
                  </p>
                </td>
                <td className={td + " whitespace-nowrap"}>
                  {fmtMoney(row.paidCents)}
                </td>
                <td className={td + " whitespace-nowrap"}>
                  <strong className="text-teal-800">
                    {fmtMoney(row.commissionCents)}
                  </strong>
                  <p className="mt-1 text-xs text-slate-500">
                    {fmtRate(row.commissionBps)}
                  </p>
                </td>
                <td className={td + " whitespace-nowrap text-xs"}>
                  {fmtDate(row.createdAt)}
                </td>
              </>
            )}
          />
          <Pager list={list} />
        </section>
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          Os valores indicam comissão apurada, não comprovante de repasse.
          Estornos não entram nos totais. O histórico depende da integração de
          pagamentos.
        </p>
      </ListState>
    </>
  );
}
export default function StaffPanel() {
  useStaffDialogFocus();
  const [staff, setStaff] = useState(null),
    [status, setStatus] = useState(() =>
      getStaffSessionToken() ? "loading" : "login",
    ),
    [retry, setRetry] = useState(0),
    [mobileMenu, setMobileMenu] = useState(false),
    [loggingOut, setLoggingOut] = useState(false);
  const [params, setParams] = useSearchParams();
  const requested=params.get("view")==="institution-approvals"?"institutions":params.get("view")==="attempts"?"simulations":params.get("view")==="affiliate-applications"?"affiliates":params.get("view"),
    institutionId =
      requested === "institutions" ? params.get("institution") : null;
  useEffect(() => {
    let alive = true;
    const expire = () => {
      if (alive) setStatus("login");
    };
    window.addEventListener("vestibule:staff-session-expired", expire);
    if (!getStaffSessionToken()) {
      expire();
      return () =>
        window.removeEventListener("vestibule:staff-session-expired", expire);
    }
    setStatus("loading");
    api
      .get("/staff/me")
      .then((r) => {
        if (!alive) return;
        const s = r.data?.staff;
        if (!s?.active || !staffMembership(s).length) {
          setStatus("denied");
          return;
        }
        setStaff(s);
        setStatus("ready");
      })
      .catch((e) => {
        if (alive)
          setStatus(
            e.response?.status === 401
              ? "login"
              : e.response?.status === 403
                ? "denied"
                : "error",
          );
      });
    return () => {
      alive = false;
      window.removeEventListener("vestibule:staff-session-expired", expire);
    };
  }, [retry]);
  const membership = staffMembership(staff),
    effectiveRole = staffOperationRole(staff);
  const availableGroups = groups
    .map((group) => ({
      ...group,
      tabs: group.tabs.filter((t) =>
        t.roles.some((r) => membership.includes(r)),
      ),
    }))
    .filter((g) => g.tabs.length);
  const scrollRef = useRef(null);
  const available = availableGroups.flatMap((g) => g.tabs);
  const tab=requested==="profile"&&membership.length>0?"profile":available.some((t) => t.id === requested)
    ? requested
    : available[0]?.id;
  useEffect(() => {
    const name=tab==="profile"?"Meu perfil":available.find((t) => t.id === tab)?.label;
    if (name) document.title = name + " | Vestibule";
    scrollRef.current?.scrollTo(0, 0);
  }, [tab, institutionId]); // eslint-disable-line react-hooks/exhaustive-deps
  const onTab = (id) => {
    if(id==="profile"&&membership.length>0){setParams({view:"profile"});setMobileMenu(false);return;}
    if(id==="attempts"&&membership.includes("ADMIN")){setParams({view:"simulations",section:"attempts"});setMobileMenu(false);return;}
    if(["institution-approvals","institution-leads"].includes(id)&&available.some(t=>t.id==="institutions")){setParams({view:"institutions",section:id==="institution-leads"?"leads":"approvals"});setMobileMenu(false);return;}
    if(id==="affiliate-applications"&&available.some(t=>t.id==="affiliates")){setParams({view:"affiliates",section:"applications"});setMobileMenu(false);return;}
    if (available.some((t) => t.id === id)) {
      setParams({ view: id });
      setMobileMenu(false);
    }
  };
  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await staffLogout();
    } finally {
      setStatus("login");
      setLoggingOut(false);
    }
  }
  if (status === "login") return <Navigate to="/staff/login" replace />;
  if (status === "loading") return <BrandLoading label="Verificando acesso à gestão"/>;
  if (status !== "ready")
    return (
      <main className="grid min-h-dvh place-items-center bg-[#f7faf9] p-5">
        <div className={panel + " w-full max-w-md text-center"}>
          <img
            src={VestibuleLogo}
            className="mx-auto h-12 w-auto max-w-full object-contain"
            alt="Vestibule"
          />
          {(
            <>
              <h1 className="mt-5 text-xl font-semibold text-[#17332f]">
                {status === "denied"
                  ? "Acesso não autorizado"
                  : "Não foi possível verificar seu acesso"}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                {status === "denied"
                  ? "Esta área é exclusiva para colaboradores autorizados."
                  : "Verifique sua conexão e tente novamente."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button className={secondary} type="button" onClick={logout}>
                  Trocar usuário
                </button>
                {status === "error" && (
                  <button
                    type="button"
                    onClick={() => setRetry((n) => n + 1)}
                    className={primary}
                  >
                    Tentar novamente
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </main>
    );
  const requestedInstitutionSection=params.get("view")==="institution-approvals"?"approvals":params.get("section");
  const institutionSection=["leads","approvals"].includes(requestedInstitutionSection)?requestedInstitutionSection:"institutions";
  const simulationSection=membership.includes("ADMIN")&&(params.get("section")==="attempts"||params.get("view")==="attempts")?"attempts":"simulations";
  const simulationNavigation=membership.includes("ADMIN")?<nav aria-label="Seções de simulados" className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">{[["simulations","Simulados"],["attempts","Tentativas"]].map(([id,label])=><button key={id} type="button" aria-pressed={id===simulationSection} onClick={()=>setParams({view:"simulations",section:id})} className={"cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold transition "+(id===simulationSection?"bg-white text-teal-800 shadow-sm":"text-slate-600 hover:text-teal-800")}>{label}</button>)}</nav>:null;
  const affiliateSection=params.get("view")==="affiliate-applications"||params.get("section")==="applications"?"applications":"registered";
  const affiliateNavigation=<nav aria-label="Seções de divulgadores" className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">{[["registered","Divulgadores cadastrados"],["applications","Inscrições"]].map(([id,label])=><button key={id} type="button" aria-pressed={id===affiliateSection} onClick={()=>setParams({view:"affiliates",section:id})} className={"cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold transition "+(id===affiliateSection?"bg-white text-teal-800 shadow-sm":"text-slate-600 hover:text-teal-800")}>{label}</button>)}</nav>;
  const contents = {
    overview: <Overview staff={staff} onTab={onTab} />,
    users: <UsersView staffRole={effectiveRole} />,
    renewals: <StaffInstitutionRenewals staffRole={effectiveRole} />,

    institutions: (
      <>
        <div className={institutionId ? "hidden" : ""}>
          <Institutions
            key={institutionSection}
            initialSection={institutionSection}
            staffRole={effectiveRole}
            onOpen={(id) =>
              setParams({ view: "institutions", institution: id })
            }
          />
        </div>
        {institutionId && (
          <InstitutionDetail
            key={institutionId}
            institutionId={institutionId}
            staffRole={effectiveRole}
            onBack={() => setParams({ view: "institutions" })}
          />
        )}
      </>
    ),
    responses: effectiveRole==="ADMIN"?<StaffResponses key={staff?.id||staff?.studentId} staffId={staff?.id||staff?.studentId}/>:null,
    support: <SupportPage key={params.get("queue")||"all"} initialQueue={params.get("queue")==="essays"?"ESSAYS":undefined}/>,
    essays:<StaffEssays onSupport={()=>setParams({view:"support",queue:"essays"})}/>,
    collaborators: <StaffCollaborators key="all" />,
    commercial: (
      <StaffCollaborators
        key="SALES"
        area="SALES"
        onManage={() => onTab("collaborators")}
      />
    ),
    affiliates: (
      <>
        {affiliateNavigation}
        {affiliateSection==="applications"?<StaffAffiliateApplications key="applications"/>:<StaffCollaborators
          key="AFFILIATE"
          area="AFFILIATE"
          onManage={() => onTab("collaborators")}
        />}
      </>
    ),
    content: (
      <StaffCollaborators
        key="CONTENT"
        area="CONTENT"
        onManage={() => onTab("collaborators")}
      />
    ),
    advertising: <StaffAdvertising />,
    simulations:simulationSection==="attempts"?<Attempts navigation={simulationNavigation}/>:<StaffSimulations staff={staff} role={staff.role} navigation={simulationNavigation}/>,
    finance: <StaffFinance />,
    commissions: <Commissions isAdmin />,
    "my-sales": <Commissions isAdmin={false} />,
    audit:<Audit/>,profile:membership.length>0?<StaffProfile staff={staff} onSaved={setStaff}/>:null,
  };
  const fullName=staff.displayName || staff.student?.name || staff.username || "Colaborador",
    tabLabel=tab==="profile"?"Meu perfil":available.find((t) => t.id === tab)?.label || "Gestão";
  return (
    <main data-staff-shell className="flex h-dvh min-w-0 w-full flex-col overflow-hidden lg:block bg-[#f7faf9] text-slate-900">
      <aside className="z-30 shrink-0 border-b border-slate-200/90 bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[270px] lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex min-h-[72px] min-w-0 items-center justify-between gap-3 px-4 py-3 sm:min-h-[84px] sm:px-5 lg:px-6">
          <Link
            to="/staff"
            onClick={() => setMobileMenu(false)}
            aria-label="Vestibule, visão geral"
            className="flex min-w-0 items-center"
          >
            <img
              src={VestibuleLogo}
              alt="Vestibule"
              className="h-11 w-auto max-w-full object-contain sm:h-14 sm:max-w-[205px] lg:h-16 lg:max-w-[218px]"
            />
          </Link>
          <button
            aria-label={mobileMenu ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileMenu}
            onClick={() => setMobileMenu((v) => !v)}
            type="button"
            className={secondary + " lg:hidden"}
          >
            {mobileMenu ? (
              <X className="size-5" />
            ) : (
              <Menu className="size-5" />
            )}
          </button>
        </div>
        <div
          className={
            (mobileMenu ? "block" : "hidden") +
            " max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain border-t border-slate-100 px-4 pb-4 sm:max-h-[calc(100dvh-84px)] lg:flex lg:min-h-0 lg:max-h-none lg:flex-1 lg:flex-col lg:overflow-hidden lg:border-t-0 lg:px-4 lg:pb-3"
          }
        >
          <nav
            aria-label="Navegação da gestão"
            className="flex-1 space-y-5 overflow-y-auto py-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200"
          >
            {availableGroups.map((group) => (
              <div key={group.label}>
                <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.tabs.map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-current={tab === id ? "page" : undefined}
                      onClick={() => onTab(id)}
                      className={
                        "group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-teal-600 " +
                        (tab === id
                          ? "bg-[#E9F7F4] text-[#087E76]"
                          : "text-slate-600 hover:bg-slate-50 hover:text-teal-800")
                      }
                    >
                      {createElement(Icon, {
                        className:
                          "size-[17px] flex-none " +
                          (tab === id
                            ? "text-teal-700"
                            : "text-slate-400 group-hover:text-teal-700"),
                      })}
                      <span className="min-w-0 flex-1">{label}</span>
                      {tab === id && (
                        <span className="h-2 w-1.5 rounded-full bg-[#087E76]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <div className="mt-3 border-t border-slate-100 pt-3">
            {membership.length>0&&<button type="button" aria-current={tab==="profile"?"page":undefined} onClick={()=>onTab("profile")} className={"mb-1 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition "+(tab==="profile"?"bg-[#E9F7F4] text-[#087E76]":"text-slate-500 hover:bg-slate-50 hover:text-teal-800")}><UserRound className="size-4"/>Meu perfil</button>}

            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="mt-1 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
            >
              <LogOut className="size-4" />
              {loggingOut ? "Encerrando…" : "Sair do painel"}
            </button>
          </div>
        </div>
      </aside>
      <div ref={scrollRef} data-staff-scroll role="region" aria-label="Conteúdo da gestão" tabIndex={0} className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain outline-none lg:ml-[270px] lg:h-full">
        <header className="border-b border-slate-200/80 bg-white px-5 py-3.5 md:px-8 lg:px-10">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-400 sm:text-sm">
              <span className="hidden sm:inline">Gestão</span>
              <ChevronRight className="hidden size-3.5 sm:block" />
              <span className="truncate font-semibold text-[#17332f]">
                {tabLabel}
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="max-w-[220px] truncate text-xs font-semibold text-slate-800">
                  {fullName}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-teal-700">
                  {roleLabel(staff)}
                </p>
              </div>
              {membership.length>0?<button type="button" onClick={()=>onTab("profile")} title="Meu perfil" aria-label="Meu perfil" className="cursor-pointer rounded-full transition hover:ring-2 hover:ring-teal-300 focus-visible:outline-2 focus-visible:outline-teal-700">{staff.avatarUrl?<MediaImage src={staff.avatarUrl} context="staff" api={api} alt={fullName} className="size-10 rounded-full border border-teal-100 object-cover" loading="eager" fallback={<Avatar name={fullName}/>}/>:<Avatar name={fullName}/> }</button>:(staff.avatarUrl?<MediaImage src={staff.avatarUrl} context="staff" api={api} alt={fullName} className="size-10 rounded-full border border-teal-100 object-cover" loading="eager" fallback={<Avatar name={fullName}/>}/>:<Avatar name={fullName}/>) }
            </div>
          </div>
        </header>
        <section
          key={tab}
          className="mx-auto w-full min-w-0 max-w-[1500px] p-4 sm:p-5 md:p-8 lg:p-10"
        >
          {membership.includes("AFFILIATE")&&tab!=="my-sales"&&<CommissionRefundNotice onOpen={()=>onTab("my-sales")}/>}
        {contents[tab]}
        </section>
      </div>
    </main>
  );
}
