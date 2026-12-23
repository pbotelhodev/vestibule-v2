import { useOutletContext } from "react-router-dom";
import { getPlanPalette } from "../../styles/planPalette";

const Bar = ({ className = "" }) => <div className={`rounded-md bg-slate-200/80 ${className}`} />;
const ShellCard = ({ children, className = "" }) => (
  <div className={`min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>{children}</div>
);
const ShortCard = ({ tint }) => (
  <ShellCard>
    <div className={`size-10 rounded-lg ${tint}`} />
    <Bar className="mt-4 h-5 w-3/5" />
    <Bar className="mt-2 h-3 w-4/5" />
  </ShellCard>
);
const ListCard = ({ tint }) => (
  <ShellCard>
    <div className="flex items-center gap-3"><div className={`size-10 shrink-0 rounded-xl ${tint}`} /><div className="min-w-0 flex-1"><Bar className="h-4 w-2/3" /><Bar className="mt-2 h-3 w-1/2" /></div></div>
    <Bar className="mt-5 h-3 w-full" /><Bar className="mt-2 h-3 w-3/4" />
    <Bar className="mt-5 h-10 w-full rounded-lg" />
  </ShellCard>
);
const Header = ({ tint }) => (
  <ShellCard className="flex min-h-28 flex-wrap items-center gap-4">
    <div className={`size-12 shrink-0 rounded-xl ${tint}`} />
    <div className="min-w-0 flex-1"><Bar className="h-3 w-24 max-w-full" /><Bar className="mt-3 h-6 w-64 max-w-full" /><Bar className="mt-3 h-3 w-96 max-w-full" /></div>
    <Bar className="h-10 w-32 max-w-full rounded-lg" />
  </ShellCard>
);
const Grid = ({ count, tint, kind = "short", className = "" }) => (
  <div className={`grid gap-3 sm:grid-cols-2 xl:grid-cols-4 ${className}`}>
    {Array.from({ length: count }, (_, index) => kind === "list" ? <ListCard key={index} tint={tint} /> : <ShortCard key={index} tint={tint} />)}
  </div>
);
const Rows = ({ count = 4, tint }) => (
  <ShellCard className="space-y-5">
    <Bar className="h-5 w-48 max-w-full" />
    {Array.from({length:count},(_,i)=><div className="flex items-center gap-3" key={i}><div className={`size-9 shrink-0 rounded-lg ${tint}`} /><div className="min-w-0 flex-1"><Bar className="h-3 w-44 max-w-full" /><Bar className="mt-2 h-2 w-full" /></div><Bar className="h-5 w-12 shrink-0" /></div>)}
  </ShellCard>
);

/** Neutral geometry and plan-tinted details; skeletons never look like real metric values. */
export default function CardSkeleton({ layout = "dashboard", count = 4, student }) {
  const context = useOutletContext();
  const tint = getPlanPalette((student ?? context?.student)?.planActive).soft;
  let body;
  if (layout === "catalog") body = <><Header tint={tint}/><ShellCard className="flex flex-wrap gap-3"><Bar className="h-11 w-80 max-w-full"/><Bar className="h-11 w-36"/><Bar className="h-11 w-24"/></ShellCard><Grid count={count} tint={tint} kind="list" /></>;
  else if (layout === "history") body = <><Header tint={tint}/><Grid count={Math.min(count,6)} tint={tint} kind="list" className="xl:grid-cols-3" /></>;
  else if (layout === "ranking") body = <><Header tint={tint}/><Grid count={3} tint={tint} className="xl:grid-cols-3"/><Rows count={7} tint={tint}/></>;
  else if (layout === "performance") body = <><Header tint={tint}/><Grid count={3} tint={tint} className="xl:grid-cols-3"/><div className="grid gap-4 lg:grid-cols-2"><Rows tint={tint}/><Rows tint={tint}/></div><Grid count={3} tint={tint} kind="list" className="xl:grid-cols-3"/></>;
  else if (layout === "profile") body = <><Header tint={tint}/><div className="grid gap-4 lg:grid-cols-2"><Rows count={3} tint={tint}/><Rows count={3} tint={tint}/></div><Grid count={2} tint={tint} className="xl:grid-cols-2"/></>;
  else if (layout === "result") body = <><Header tint={tint}/><Grid count={4} tint={tint}/><Rows count={3} tint={tint}/><Grid count={4} tint={tint} kind="list"/></>;
  else if (layout === "exam") body = <><Header tint={tint}/><Rows count={5} tint={tint}/><Rows count={5} tint={tint}/></>;
  else body = <><Header tint={tint}/><Grid count={4} tint={tint}/><div className="grid gap-4 lg:grid-cols-2"><Rows count={3} tint={tint}/><Rows count={3} tint={tint}/></div><Grid count={3} tint={tint} kind="list" className="xl:grid-cols-3"/></>;
  return (
    <div role="status" aria-busy="true" aria-label="Carregando conteúdo" className="mx-auto w-full max-w-450">
      <p className="sr-only">Carregando conteúdo...</p>
      <div aria-hidden="true" className="pointer-events-none space-y-4 motion-safe:animate-pulse">{body}</div>
    </div>
  );
}
