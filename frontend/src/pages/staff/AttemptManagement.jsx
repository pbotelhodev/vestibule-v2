import ActionSpinner from "../../components/ui/ActionSpinner";
import { useInfiniteList } from "../../services/useInfiniteList";
import InfiniteListFooter from "../../components/ui/InfiniteListFooter";
import TicketProtocol from "../../components/ui/TicketProtocol";
import { Children, Fragment, cloneElement, isValidElement, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronRight,
  Trash2,
  RotateCcw,
  Send,
  Check,
  X,
  RefreshCw,
  Search,
} from "lucide-react";
import { staffApi as api } from "../../services/staffAuth";
const panel =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const button =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed";
const primary =
  button + " !bg-[#087E76] !border-teal-700 !text-white hover:!bg-teal-800";
const danger = button + " !border-rose-200 !text-rose-700 hover:!bg-rose-50";
const field =
  "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15";
const labels = {
  REQUESTED: "Aguardando análise",
  PENDING_APPROVAL: "Aguardando aprovação",
  APPROVED: "Exclusão aprovada",
  REJECTED: "Não aprovada",
  RESTORED: "Restaurada",
  PURGED: "Excluída definitivamente",
};
const date = (value) =>
  value
    ? new Date(value).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })
    : "—";
const message = (e) =>
  e?.response?.data?.message ||
  e?.response?.data?.error ||
  "Não foi possível concluir a operação.";
const short = (id) => "#" + String(id).slice(0, 13).toUpperCase();
// Shared record interaction for the staff lists: the entire row opens the detail panel.
function flattenRecordCells(children) {
  return Children.toArray(children).flatMap(child => isValidElement(child) && child.type === Fragment ? flattenRecordCells(child.props.children) : [child]);
}
function RecordDetail({title, onClose, children, actions, keepOpen=false}) {
  const ref=useRef(null), previous=useRef(document.activeElement);
  useEffect(()=>{const node=ref.current,trigger=previous.current;node?.querySelector("button")?.focus();return()=>trigger?.focus?.()},[]);
  const onKeyDown=e=>{if(!ref.current?.contains(e.target))return;if(e.key==="Escape"){e.stopPropagation();onClose();return}if(e.key!=="Tab")return;const focusable=Array.from(ref.current?.querySelectorAll("button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex='0']")||[]);if(!focusable.length)return;if(e.shiftKey&&document.activeElement===focusable[0]){e.preventDefault();focusable.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===focusable.at(-1)){e.preventDefault();focusable[0].focus()}};
  return createPortal(<div className="fixed inset-0 z-[45] grid place-items-center bg-slate-950/40 p-4 backdrop-blur-[2px]" onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)onClose()}}><section ref={ref} role="dialog" data-staff-modal="medium" aria-modal="true" aria-label={title} onKeyDown={onKeyDown} className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"><header className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Detalhes do registro</p><h2 className="mt-1 break-words text-lg font-bold text-[#17332f]">{title}</h2></div><button type="button" aria-label="Fechar detalhes" className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50" onClick={onClose}><X className="size-5"/></button></header><div className="overflow-y-auto p-5">{children}</div><footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 p-4" onClick={e=>{if(e.currentTarget.contains(e.target)&&!keepOpen&&e.target.closest("button:not([disabled])")&&!e.target.closest("[data-keep-open]"))onClose()}}>{actions}</footer></section></div>,document.body)
}
const recordInteractive=e=>e.target.closest?.("button,a,input,select,textarea,[role='button']");
export function StaffRecordRow({children,title,labels=[],className="",keepOpen=false,...props}) {
  const [open,setOpen]=useState(false),cells=flattenRecordCells(children).filter(isValidElement);
  const action=cells.at(-1),details=cells.slice(0,-1);
  const activate=e=>{if(!recordInteractive(e))setOpen(true)};
  return <><tr {...props} aria-label={"Abrir detalhes: "+title} tabIndex={0} onClick={activate} onKeyDown={e=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setOpen(true)}}} className={className+" cursor-pointer transition focus-visible:outline-2 focus-visible:outline-teal-700 [&_button]:hidden"}>{details.map((cell,i)=>cloneElement(cell,{key:i}))}{action&&cloneElement(action,{key:"details",children:<span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">Detalhes <ChevronRight className="size-4"/></span>})}</tr>{open&&<RecordDetail title={title} onClose={()=>setOpen(false)} actions={action?.props.children} keepOpen={keepOpen}><div className="grid min-w-0 gap-3 sm:grid-cols-2">{details.map((cell,i)=><div key={i} className="min-w-0 break-words rounded-xl border border-slate-100 bg-slate-50/60 p-3"><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">{labels[i]||"Informação"}</p><div className="text-sm text-slate-800">{cell.props.children}</div></div>)}</div></RecordDetail>}</>
}
export function StaffRecordCard({children,title,className="",...props}) {
 const [open,setOpen]=useState(false),parts=flattenRecordCells(children).filter(isValidElement);
 const action=parts.at(-1),details=parts.slice(0,-1);
 return <><article {...props} aria-label={"Abrir detalhes: "+title} tabIndex={0} onClick={e=>{if(!recordInteractive(e))setOpen(true)}} onKeyDown={e=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setOpen(true)}}} className={className+" cursor-pointer transition hover:bg-slate-50/60 focus-visible:outline-2 focus-visible:outline-teal-700 [&_button]:hidden"}>{details.map((item,i)=>cloneElement(item,{key:i}))}<span className="inline-flex items-center justify-end gap-1 text-xs font-semibold text-teal-700">Detalhes <ChevronRight className="size-4"/></span></article>{open&&<RecordDetail title={title} onClose={()=>setOpen(false)} actions={action?.props.children}>{details.map((item,i)=>cloneElement(item,{key:i}))}</RecordDetail>}</>
}

function Dialog({ action, onClose, onDone }) {
  const [reason, setReason] = useState(""),
    [attemptId, setAttemptId] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const title = {
    forward: "Encaminhar solicitação",
    approve: "Aprovar exclusão",
    reject: "Recusar solicitação",
    archive: "Mover para a lixeira",
    restore: "Restaurar tentativa",
    purge: "Excluir definitivamente",
    request: "Solicitar exclusão",
  }[action.type];
  const explanation = {
    forward:
      "Registre a análise do comercial. A tentativa permanece ativa até a aprovação do administrador.",
    approve:
      "A tentativa será retirada do histórico, desempenho, ranking e contagem de tentativas do aluno.",
    reject:
      "A tentativa permanece ativa. O aluno poderá consultar a justificativa.",
    archive:
      "A tentativa será removida dos indicadores do aluno e poderá ser restaurada na lixeira.",
    restore:
      "A tentativa voltará ao histórico, ranking e contagem de tentativas; isso pode afetar os créditos disponíveis.",
    purge:
      "Esta ação é irreversível. Respostas e tentativa serão apagadas; a decisão administrativa continuará registrada.",
    request:
      "Informe a identificação da tentativa comunicada pelo aluno e a justificativa. Somente o administrador pode aprovar.",
  }[action.type];
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const id = encodeURIComponent(action.id || attemptId.trim());
    const body = { reason: reason.trim() };
    const url =
      action.type === "forward"
        ? "/staff/attempt-removals/" + id + "/forward"
        : action.type === "approve" || action.type === "reject"
          ? "/staff/attempt-removals/" + id + "/decision"
          : action.type === "request"
            ? "/staff/attempt-removals/" + id + "/request"
            : "/staff/attempt-trash/" + id + "/" + action.type;
    try {
      await api.post(
        url,
        action.type === "restore"
          ? {}
          : action.type === "approve" || action.type === "reject"
            ? {
                ...body,
                decision: action.type === "approve" ? "APPROVED" : "REJECTED",
              }
            : body,
      );
      onDone("Operação concluída com sucesso.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4"
      onClick={() => !busy && onClose()}
    >
      <section
        role="dialog" data-staff-modal="compact"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex justify-between gap-3">
          <h2 className="text-xl font-semibold text-[#17332f]">{title}</h2>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className={button}
            aria-label="Fechar"
          >
            <X className="size-4" />
          </button>
        </header>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          {action.name && (
            <strong className="block text-slate-800">{action.name}</strong>
          )}
          {explanation}
        </p>
        <form onSubmit={submit} className="mt-5 space-y-4">
          {action.type === "request" && (
            <label className="block text-sm font-semibold text-slate-700">
              ID da tentativa
              <input
                className={field + " mt-1"}
                required
                value={attemptId}
                onChange={(e) => setAttemptId(e.target.value)}
                placeholder="ID abreviado ou completo, copiado do resultado"
              />
            </label>
          )}
          {action.type !== "restore" && (
            <label className="block text-sm font-semibold text-slate-700">
              Justificativa obrigatória
              <textarea
                className={field + " mt-1 resize-y"}
                rows={4}
                required
                minLength={5}
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Descreva a situação e o motivo da decisão."
              />
            </label>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </p>
          )}
          <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              disabled={busy}
              type="button"
              className={button}
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              disabled={
                busy || (action.type !== "restore" && reason.trim().length < 5)
              }
              className={
                ["archive", "purge", "reject"].includes(action.type)
                  ? danger
                  : primary
              }
              type="submit"
            >
              {busy ? "Salvando…" : title}
            {busy&&<ActionSpinner label="Enviando solicitação"/>}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}
function useRows(path,filters){return useInfiniteList({api,path,params:filters,errorText:message});}
function State({ list, empty, children }) {
  return list.loading ? (
    <div data-loading-kind="skeleton" role="status" aria-label="Carregando tentativas" className="space-y-2" aria-busy="true">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
      ))}
    </div>
  ) : list.error ? (
    <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
      {list.error}
    </p>
  ) : !list.data?.items?.length ? (
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-7 text-center text-sm text-slate-500">
      {empty}
    </div>
  ) : (
    children
  );
}
export function AttemptRemovalRequests({ isAdmin = false }) {
  const [status, setStatus] = useState(isAdmin ? "ALL" : "REQUESTED"),
    [action, setAction] = useState(null),
    [notice, setNotice] = useState("");
  const list = useRows("/staff/attempt-removals", { status });
  const {setPage}=list;
  return (
    <section className={panel}>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#17332f]">
            Solicitações de exclusão de tentativas
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Analise os motivos antes de remover uma tentativa do histórico.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filtrar solicitações"
            className={field + " !w-auto"}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            {[["ALL", "Todas"], ...Object.entries(labels)].map(
              ([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ),
            )}
          </select>
          <button
            className={button}
            onClick={list.reload}
            aria-label="Atualizar"
          >
            <RefreshCw className="size-4" />
          </button>
          {!isAdmin && (
            <button
              className={primary}
              onClick={() => setAction({ type: "request" })}
            >
              <Send className="size-4" />
              Solicitar exclusão
            </button>
          )}
        </div>
      </header>
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-800"
        >
          {notice}
        </p>
      )}
      <State list={list} empty="Nenhuma solicitação nesta etapa.">
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {list.data?.items?.map((r) => (
            <StaffRecordCard title={r.simulationTitle||"Solicitação de tentativa"} key={r.id}
              className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-[#17332f]">
                    {r.simulationTitle}
                  </h3>
                  <span
                    className={
                      "rounded-full border px-2.5 py-1 text-xs font-semibold " +
                      (["APPROVED", "RESTORED"].includes(r.status)
                        ? "border-teal-100 bg-teal-50 text-teal-800"
                        : ["REQUESTED", "PENDING_APPROVAL"].includes(r.status)
                          ? "border-amber-100 bg-amber-50 text-amber-800"
                          : r.status === "REJECTED"
                            ? "border-rose-100 bg-rose-50 text-rose-700"
                            : "border-slate-200 bg-slate-100 text-slate-700")
                    }
                  >
                    {labels[r.status]}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {r.student?.name || "Estudante"} · {date(r.attemptFinishedAt)}{" "}
                  · {short(r.id)}
                </p>
                <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
                  <span className="text-xs font-medium text-slate-500">
                    ID da tentativa
                  </span>
                  <TicketProtocol
                    id={r.attemptId}
                    compact
                    label="ID da tentativa"
                  />
                </div>
                <p className="whitespace-pre-wrap break-words text-sm text-slate-700">
                  <strong>Motivo:</strong> {r.reason}
                </p>
                {r.forwardingReason && (
                  <p className="whitespace-pre-wrap break-words text-sm text-slate-600">
                    <strong>Análise:</strong> {r.forwardingReason}
                  </p>
                )}
                {r.reviewReason && (
                  <p className="whitespace-pre-wrap break-words text-sm text-slate-600">
                    <strong>Decisão:</strong> {r.reviewReason}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {r.canForward && (
                  <button
                    className={primary}
                    onClick={() =>
                      setAction({
                        type: "forward",
                        id: r.id,
                        name: r.simulationTitle,
                      })
                    }
                  >
                    <Send className="size-4" />
                    Encaminhar
                  </button>
                )}
                {r.canReview && (
                  <>
                    <button
                      className={primary}
                      onClick={() =>
                        setAction({
                          type: "approve",
                          id: r.id,
                          name: r.simulationTitle,
                        })
                      }
                    >
                      <Check className="size-4" />
                      Aprovar
                    </button>
                    <button
                      className={danger}
                      onClick={() =>
                        setAction({
                          type: "reject",
                          id: r.id,
                          name: r.simulationTitle,
                        })
                      }
                    >
                      Recusar
                    </button>
                  </>
                )}
              </div>
            </StaffRecordCard>
          ))}
        </div>
      </State>
      {list.data && (
        <InfiniteListFooter list={list} buttonClass={button}/>
      )}
      {action && (
        <Dialog
          action={action}
          onClose={() => setAction(null)}
          onDone={(msg) => {
            setAction(null);
            setNotice(msg);
            list.reload();
          }}
        />
      )}
    </section>
  );
}
export default function AttemptManagement() {
  const [tab, setTab] = useState("active"),
    [input, setInput] = useState(""),
    [search, setSearch] = useState(""),
    [notice, setNotice] = useState(""),
    [action, setAction] = useState(null);
  const list = useRows("/staff/attempts", {
    trash: tab === "trash",
    search,
  });
  const {setPage}=list;
  return (
    <>
      <nav className="mb-4 flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
        {[
          ["active", "Tentativas ativas"],
          ["requests", "Solicitações"],
          ["trash", "Lixeira"],
        ].map(([id, label]) => (
          <button
            type="button"
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setPage(1);
              setNotice("");
            }}
            className={
              "cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold " +
              (tab === id
                ? "bg-white text-teal-800 shadow-sm"
                : "text-slate-600 hover:text-teal-800")
            }
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "requests" ? (
        <AttemptRemovalRequests isAdmin />
      ) : (
        <section className={panel}>
          <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#17332f]">
                {tab === "trash"
                  ? "Lixeira de tentativas"
                  : "Tentativas dos alunos"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {list.data?.total ?? "—"} registro(s)
              </p>
            </div>
            <form
              className="flex min-w-0 flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setSearch(input.trim());
                setPage(1);
              }}
            >
              <input
                className={field + " !w-auto max-w-full"}
                type="search"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Estudante, simulado ou ID"
              />
              <button className={primary}>
                <Search className="size-4" />
                Buscar
              </button>
              <button
                type="button"
                className={button}
                onClick={list.reload}
                aria-label="Atualizar"
              >
                <RefreshCw className="size-4" />
              </button>
            </form>
          </header>
          {notice && (
            <p
              role="status"
              className="mb-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-800"
            >
              {notice}
            </p>
          )}
          <State
            list={list}
            empty={
              tab === "trash"
                ? "Nenhuma tentativa na lixeira."
                : "Nenhuma tentativa encontrada."
            }
          >
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="bg-[#f3f8f7] text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    {[
                      "Estudante",
                      "Simulado",
                      "Plano",
                      "Finalização",
                      "Resultado",
                      "Detalhes",
                    ].map((k) => (
                      <th key={k} className="px-4 py-3">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.data?.items.map((a) => (
                    <StaffRecordRow title={a.simulation?.title||"Tentativa"} labels={["Estudante","Simulado","Plano","Finalização","Resultado"]} key={a.id}
                      className="border-t border-slate-100 hover:bg-slate-50/60"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-800">
                          {a.student?.name || "Estudante"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {a.student?.email}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-semibold">{a.simulation?.title}</p>
                        <TicketProtocol
                          id={a.id}
                          compact
                          label="ID da tentativa"
                        />
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                          {a.planAtAttempt || "—"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs">
                        {date(a.finishedAt)}
                        <p className="mt-1 text-slate-500">
                          {a.finishedReason === "TIMEOUT"
                            ? "Tempo encerrado"
                            : "Entrega manual"}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <strong className="text-lg text-teal-800">
                          {a.accuracy ?? "—"}%
                        </strong>
                        <p className="text-xs text-slate-500">
                          {a.totalCorrect}/{a.totalQuestions} acertos
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          {tab === "trash" ? (
                            <>
                              <button
                                className={button}
                                onClick={() =>
                                  setAction({
                                    type: "restore",
                                    id: a.id,
                                    name: a.simulation?.title,
                                  })
                                }
                              >
                                <RotateCcw className="size-4" />
                                Restaurar
                              </button>
                              <button
                                className={danger}
                                onClick={() =>
                                  setAction({
                                    type: "purge",
                                    id: a.id,
                                    name: a.simulation?.title,
                                  })
                                }
                              >
                                <Trash2 className="size-4" />
                                Excluir definitivamente
                              </button>
                            </>
                          ) : (
                            <button
                              className={danger}
                              onClick={() =>
                                setAction({
                                  type: "archive",
                                  id: a.id,
                                  name: a.simulation?.title,
                                })
                              }
                            >
                              <Trash2 className="size-4" />
                              Excluir
                            </button>
                          )}
                        </div>
                      </td>
                    </StaffRecordRow>
                  ))}
                </tbody>
              </table>
            </div>
          </State>
          {list.data && (
            <InfiniteListFooter list={list} buttonClass={button}/>
          )}
        </section>
      )}
      {action && (
        <Dialog
          action={action}
          onClose={() => setAction(null)}
          onDone={(msg) => {
            setAction(null);
            setNotice(msg);
            setPage(1);
            list.reload();
          }}
        />
      )}
    </>
  );
}
