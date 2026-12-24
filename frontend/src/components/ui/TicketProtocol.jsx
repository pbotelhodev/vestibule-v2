import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { ticketProtocol } from "../../services/ticketProtocol";

export default function TicketProtocol({ id, compact = false, label = "Protocolo" }) {
  const [copyState, setCopyState] = useState("");
  if (!id) return null;
  const shown = ticketProtocol(id);
  async function copy() {
    try {
      await navigator.clipboard.writeText(shown);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }
  return (
    <div className={"flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 " + (compact ? "mt-1" : "rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5")}>
      {!compact && <span className="text-xs font-semibold text-slate-500">{label}</span>}
      <code className={"select-all font-mono font-semibold text-teal-800 " + (compact ? "text-xs whitespace-nowrap" : "min-w-0 flex-1 break-all text-xs sm:text-sm")}>{shown}</code>
      <button type="button" onClick={copy} title={"Copiar "+label.toLowerCase()} aria-label={"Copiar "+label.toLowerCase()+" "+shown} className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-transparent p-1.5 text-slate-500 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700">
        {copyState === "copied" ? <Check className="size-3.5 text-teal-700" /> : <Copy className="size-3.5" />}
        {!compact && <span className="text-xs font-semibold">{copyState === "copied" ? "Copiado" : "Copiar"}</span>}
      </button>
      <span className="sr-only" role="status">{copyState === "copied" ? label+" copiado." : copyState === "error" ? "Não foi possível copiar. Selecione o código manualmente." : ""}</span>
      {copyState === "error" && !compact && <p className="w-full text-xs text-slate-500">Selecione e copie o código manualmente.</p>}
    </div>
  );
}
