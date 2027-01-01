import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { planPrice } from "../../../services/pricing";
import api from "../../../services/api";

export default function StudentAdvertising({stretch = false}) {
  const [ad, setAd] = useState(null);
  const [failedId, setFailedId] = useState("");
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const {data} = await api.get("/student/advertising/current");
        if (active) setAd(data.ad || null);
      } catch {
        if (active) setAd(null);
      }
    };
    load();
    const timer = window.setInterval(load, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const creativeUrl = ad && ad.id !== failedId ? api.defaults.baseURL.replace(/\/$/, "") + "/advertising/media/" + encodeURIComponent(ad.id) : null;

  return (
    <article aria-label="Publicidade" className={`min-w-0 self-start ${stretch ? "xl:flex xl:h-full xl:flex-col xl:self-stretch" : ""}`}>
      <div data-ad-frame className={`flex items-center justify-center overflow-hidden bg-slate-950 ring-1 ring-slate-900/10 ${stretch ? "rounded-xl xl:min-h-[245px] xl:flex-1 xl:[container-type:size]" : "rounded-2xl shadow-sm"}`}>
        <div data-ad-creative className={`@container relative aspect-video w-full overflow-hidden ${stretch ? "xl:max-w-[calc(100cqh*16/9)]" : ""}`}>
        {creativeUrl ? (ad.mediaType.startsWith("video/") ? (
          <video
            key={ad.id}
            src={creativeUrl}
            autoPlay
            muted
            playsInline
            controls
            preload="metadata"
            onError={() => setFailedId(ad.id)}
            className="absolute inset-0 size-full object-contain"
            aria-label={"Vídeo publicitário de " + ad.company}
          />
        ) : <img key={ad.id} src={creativeUrl} alt={"Publicidade de " + ad.company + ": " + ad.title} onError={()=>setFailedId(ad.id)} className="absolute inset-0 size-full object-contain" />) : (
          <Link
            to="/planos"
            state={{ view: "pro" }}
            className="absolute inset-0 flex flex-col justify-center overflow-hidden bg-linear-to-br from-blue-950 via-indigo-950 to-violet-900 p-[5%] text-white"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -right-[15%] -top-[45%] aspect-square w-[70%] rounded-full border-[32px] border-white/10" />
            <div className="relative flex flex-col items-start gap-1.5 @sm:gap-3">
              <span className="text-[10px] font-semibold tracking-wide text-indigo-200 sm:text-xs">Vestibule Pro</span>
              <h2 className="max-w-[80%] text-base font-bold leading-tight tracking-tight @xs:text-xl @md:text-2xl">Mais simulados.<br />Mais preparação.</h2>
              <p className="text-xs text-indigo-100 @md:text-sm">Simulados distintos ilimitados · {planPrice("pro")}/mês</p>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-indigo-950">Conhecer o Pro <ArrowRight className="size-3.5" /></span>
            </div>
          </Link>
        )}
        <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/65 px-2 py-1 text-[10px] font-medium text-white">Publicidade</span>
        </div>
      </div>
    </article>
  );
}
