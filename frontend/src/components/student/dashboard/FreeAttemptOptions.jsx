import { Link, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CirclePlay, CreditCard } from "lucide-react";
import { planPrice } from "../../../services/pricing";
import api from "../../../services/api";
import AsaasPaymentModal from "../../../pages/landing/AsaasPaymentModal";
import {paymentOrderConfirmed,paymentOrderEnded,checkoutProduct} from "../../../services/checkout";

function DashboardAd() {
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
    <article aria-label="Publicidade" className="min-w-0 self-start">
      <div className="@container relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-950 shadow-sm ring-1 ring-slate-900/10">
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
              <p className="text-xs text-indigo-100 @md:text-sm">Simulados à vontade · {planPrice("pro")}/mês</p>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-indigo-950">Conhecer o Pro <ArrowRight className="size-3.5" /></span>
            </div>
          </Link>
        )}
        <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/65 px-2 py-1 text-[10px] font-medium text-white">Publicidade</span>
      </div>
    </article>
  );
}

const attemptPricing={annual:false,total:5,couponDiscount:0};
const buyButton="col-span-2 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-violet-800 @md:col-span-1 @md:w-44";
export default function FreeAttemptOptions({ showAd = false, quota, student, onPurchase }) {
  const location = useLocation(),sectionRef = useRef(null),purchaseCallback=useRef(onPurchase);
  const [purchaseOpen,setPurchaseOpen]=useState(false),[method,setMethod]=useState("pix"),[pendingId,setPendingId]=useState(null),[notice,setNotice]=useState("");
  useEffect(()=>{purchaseCallback.current=onPurchase;},[onPurchase]);
  useEffect(() => {
    if (location.hash !== "#tentativas-extras") return;
    const section = sectionRef.current;
    if (!section) return;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [location.hash, location.key]);
  useEffect(()=>{
    if(!pendingId||purchaseOpen)return;let active=true,checking=false;
    async function check(){if(checking)return;checking=true;try{const {data}=await api.get("/checkout/asaas/orders/"+encodeURIComponent(pendingId));if(!active||data.id!==pendingId||checkoutProduct(data)!=="attempt")return;if(paymentOrderConfirmed(data)){setPendingId(null);setNotice("Pagamento confirmado. Sua tentativa extra foi liberada.");purchaseCallback.current?.();}else if(paymentOrderEnded(data))setPendingId(null);}catch{/* Payment remains pending until verified. */}finally{checking=false;}}
    const timer=window.setInterval(check,10000);window.addEventListener("focus",check);void check();
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",check);};
  },[pendingId,purchaseOpen]);
  function closePurchase(confirmed,details){
    setPurchaseOpen(false);
    if(confirmed){setPendingId(null);setNotice("Pagamento confirmado. Sua tentativa extra foi liberada.");onPurchase?.();}
    else if(details?.pending&&details.orderId)setPendingId(details.orderId);
    else if(details?.orderId===pendingId)setPendingId(null);
  }
  const purchased=quota?.purchasedCredits??0;
  return <section id="tentativas-extras" ref={sectionRef} tabIndex={-1} aria-label="Opções de tentativas extras" className={"grid min-w-0 grid-cols-1 scroll-mt-5 gap-3 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 "+(showAd?"items-stretch rounded-2xl border border-violet-100 bg-white p-3 shadow-sm xl:grid-cols-[minmax(0,clamp(420px,46%,680px))_minmax(0,1fr)]":"")}>
    {showAd && <DashboardAd />}
    <article className={"flex min-w-0 flex-col gap-3 rounded-2xl "+(showAd?"p-1 sm:p-2":"border border-violet-100 bg-white p-4 shadow-sm sm:p-5")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-blue-950">Quer fazer mais simulados?</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">{quota?.remaining===0?"Sua cota Free terminou.": "Continue praticando além da cota mensal Free."} Adicione uma tentativa extra por R$ 5,00.</p>
        </div>
        <Link to="/planos" state={{view:"pro"}} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-violet-700 hover:underline">Conhecer Pro <ArrowRight className="size-4"/></Link>
      </div>
      <div className={"grid flex-1 items-stretch gap-2.5 "+(showAd?"grid-cols-1":"sm:grid-cols-2")}>
        <div className="@container min-w-0 rounded-xl border border-violet-200 bg-white p-3 sm:px-4">
          <div className="grid h-full min-h-[48px] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 @md:grid-cols-[auto_minmax(0,1fr)_auto]">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"><CreditCard className="size-6"/></span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-blue-950">Comprar tentativa</h3>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-slate-600"><strong className="text-lg font-extrabold leading-none tracking-tight text-violet-800">R$ 5,00</strong><span>Pix ou cartão à vista</span></p>
            </div>
            <button type="button" onClick={()=>{setNotice("");setPurchaseOpen(true);}} className={buyButton} aria-label={pendingId?"Acompanhar pagamento de tentativa":"Comprar uma tentativa por cinco reais"}>{pendingId?"Acompanhar pagamento":"Comprar tentativa"} <ArrowRight size={15}/></button>
          </div>
        </div>
        <div className="@container min-w-0 rounded-xl border border-violet-100 bg-violet-50/55 p-3 sm:px-4">
          <div className="grid h-full min-h-[48px] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 @md:grid-cols-[auto_minmax(0,1fr)_auto]">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white text-violet-700 ring-1 ring-violet-100"><CirclePlay className="size-6"/></span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-blue-950">Ver anúncio de 1 min</h3>
              <p className="mt-1 text-xs leading-5 text-slate-600">Ganhe uma tentativa extra de simulado.</p><p className="text-xs leading-5 text-slate-500">Os anúncios ajudam a manter os simulados gratuitos.</p>
            </div>
            <button type="button" disabled aria-label="Ver anúncio de um minuto" title="Anúncio indisponível" className="col-span-2 min-h-11 w-full cursor-not-allowed rounded-xl border border-violet-100 bg-white px-4 py-2 text-xs font-semibold text-slate-500 @md:col-span-1 @md:w-44">Indisponível</button>
          </div>
        </div>
      </div>
      {purchased>0&&<p className="text-xs font-semibold text-emerald-700">{purchased} {purchased===1?"crédito extra disponível":"créditos extras disponíveis"}</p>}
      {notice&&<p role="status" className="text-xs font-semibold text-emerald-700">{notice}</p>}
      <p className="text-xs leading-5 text-slate-500">Simulados ilimitados no Pro.</p>
    </article>
    <AsaasPaymentModal open={purchaseOpen} onClose={closePurchase} plan="free" method={method} onMethodChange={setMethod} product="attempt" pricing={attemptPricing} payerNameDefault={student?.name||""}/>
  </section>;
}
