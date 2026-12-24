import { Link, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CirclePlay, CreditCard } from "lucide-react";

function DashboardAd() {
  const videoUrl = import.meta.env.VITE_DASHBOARD_AD_VIDEO_URL?.trim();
  const [videoFailed, setVideoFailed] = useState(false);

  return (
    <article aria-label="Publicidade" className="min-w-0 self-center">
      <div className="@container relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-950 shadow-sm ring-1 ring-slate-900/10">
        {videoUrl && !videoFailed ? (
          <video
            src={videoUrl}
            autoPlay
            muted
            playsInline
            controls
            preload="metadata"
            onError={() => setVideoFailed(true)}
            className="absolute inset-0 size-full object-contain"
            aria-label="Vídeo publicitário"
          />
        ) : (
          <Link
            to="/planos"
            state={{ view: "pro" }}
            className="absolute inset-0 flex flex-col justify-center overflow-hidden bg-linear-to-br from-blue-950 via-indigo-950 to-violet-900 p-[5%] text-white"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -right-[15%] -top-[45%] aspect-square w-[70%] rounded-full border-[32px] border-white/10" />
            <div className="relative flex flex-col items-start gap-1.5 @sm:gap-3">
              <span className="text-[10px] font-semibold tracking-wide text-indigo-200 sm:text-xs">Vestibule Pro</span>
              <h2 className="max-w-[80%] text-base font-bold leading-tight tracking-tight @xs:text-xl @md:text-2xl">Mais simulados.<br />Mais preparação.</h2>
              <p className="text-xs text-indigo-100 @md:text-sm">Simulados distintos ilimitados · R$ 29/mês</p>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-indigo-950">Conhecer o Pro <ArrowRight className="size-3.5" /></span>
            </div>
          </Link>
        )}
        <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/65 px-2 py-1 text-[10px] font-medium text-white">Publicidade</span>
      </div>
    </article>
  );
}

export default function FreeAttemptOptions({ showAd = false, quota }) {
  const location = useLocation();
  const sectionRef = useRef(null);
  useEffect(() => {
    if (location.hash !== "#tentativas-extras") return;
    const section = sectionRef.current;
    if (!section) return;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [location.hash, location.key]);
  return <section id="tentativas-extras" ref={sectionRef} tabIndex={-1} aria-label="Opções de tentativas extras" className={"grid scroll-mt-5 gap-3 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 "+(showAd?"items-center rounded-2xl border border-violet-100 bg-white p-3 shadow-sm xl:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]":"")}>
    {showAd && <DashboardAd />}
    <article className={"min-w-0 rounded-2xl "+(showAd?"p-1 sm:p-2":"border border-violet-100 bg-white p-4 shadow-sm sm:p-5")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="text-base font-bold text-blue-950">Quer fazer mais simulados?</h2><p className="mt-1 text-xs leading-5 text-slate-500">{quota?.remaining===0?"Sua cota mensal Free terminou.":"Continue praticando além da cota mensal Free."} Conheça as opções de acesso.</p></div>
        <Link to="/planos" state={{view:"pro"}} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-violet-700 hover:underline">Conhecer Pro <ArrowRight className="size-4"/></Link>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-violet-100 bg-violet-50/55 p-3">
          <div className="flex items-start justify-between gap-1.5"><CirclePlay className="size-5 shrink-0 text-violet-700"/><span className="rounded-full bg-violet-100 px-2 py-1 text-[10px] font-bold text-violet-800">Em breve</span></div>
          <h3 className="mt-2 text-sm font-bold text-blue-950">Ver anúncio de 1 min</h3>
          <p className="mt-1 text-xs font-medium text-violet-800">+1 tentativa de simulado</p>
          <button type="button" disabled aria-label="Ver anúncio de um minuto, integração pendente" className="mt-3 w-full cursor-not-allowed rounded-lg border border-violet-100 bg-white px-3 py-2 text-xs font-semibold text-slate-500">Indisponível no momento</button>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-start justify-between gap-1.5"><CreditCard className="size-5 shrink-0 text-violet-700"/><span className="rounded-full bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700">Em breve</span></div>
          <h3 className="mt-2 text-sm font-bold text-blue-950">Comprar tentativa</h3>
          <p className="mt-1 text-xs font-medium text-violet-800">R$ 5 por tentativa</p>
          <button type="button" disabled aria-label="Comprar tentativa por cinco reais, pagamentos em breve" className="mt-3 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500">Pagamento em breve</button>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">No Pro, faça simulados distintos sem limite mensal de tentativas. As opções avulsas ainda não concedem créditos nem efetuam cobranças.</p>
    </article>
  </section>;
}
