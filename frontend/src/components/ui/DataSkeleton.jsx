/** One local placeholder for data, not an overlay and never a fake value or spinner. */
export default function DataSkeleton({label="Carregando dados", compact=false, variant="rows", count, className=""}) {
  const n=count??(compact?2:4);
  return <div data-loading-kind="skeleton" role="status" aria-busy="true" aria-label={label} className={"min-w-0 w-full "+className}>
    <div aria-hidden="true" className={"pointer-events-none motion-safe:animate-pulse "+(variant==="metrics"?"grid grid-cols-2 gap-3 xl:grid-cols-4":variant==="cards"?"grid gap-3 sm:grid-cols-2 xl:grid-cols-3":"space-y-2")}>
      {Array.from({length:n},(_,i)=>variant==="metrics"?<div key={i} className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="size-8 rounded-lg bg-slate-100"/><div className="h-3 w-2/3 rounded bg-slate-200"/><div className="h-7 w-1/2 rounded-md bg-slate-200"/></div>:variant==="cards"?<div key={i} className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4"><div className="h-4 w-2/3 rounded bg-slate-200"/><div className="h-3 w-1/2 rounded bg-slate-100"/><div className="h-10 rounded-lg bg-slate-100"/></div>:<div key={i} className={"flex min-w-0 items-center gap-3 rounded-xl border border-slate-100 bg-white/70 "+(compact?"min-h-10 p-2":"min-h-14 p-3")}><span className="min-w-0 flex-1 space-y-2"><span className="block h-3 w-2/3 rounded bg-slate-200"/><span className="block h-2.5 w-1/2 rounded bg-slate-100"/></span><span className="h-6 w-12 shrink-0 rounded bg-slate-100"/></div>)}
    </div>
  </div>;
}
