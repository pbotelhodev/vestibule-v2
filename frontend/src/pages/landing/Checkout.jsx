import { createElement, useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CreditCard, LockKeyhole, QrCode, Sparkles, Rocket, UserRound, Mail } from "lucide-react";
import Logo from "../../components/ui/Logo";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import { userPlansData } from "../../services/userPlans";
import { checkoutPath, checkoutPresentation, checkoutAccountGaps, subscriptionMode, sandboxPaymentAllowed } from "../../services/checkout";
import { getMe, updateMe, logoutStudent } from "../../services/authServices";
import CheckoutAccount from "./CheckoutAccount";
import AsaasPaymentModal from "./AsaasPaymentModal";
import { getSessionToken } from "../../services/authSession";
import { individualBilling, money, premiumUpgradeQuote } from "../../services/pricing";
import { getPlanExpiry } from "../../services/planExpiry";
import { normalizePromoCode, requestCheckoutCoupon, applyCheckoutCoupon } from "../../services/checkoutCoupon";

import { referralFromSearch, referralPlansPath, withReferral } from "../../services/referral";
import { usePublicFeatures } from "../../services/usePublicFeatures";
import api from "../../services/api";
import "./CheckoutCelebration.css";

const tealTheme = {
  accent: "text-teal-800",
  button: "bg-[#087E76] hover:bg-[#076961]",
  border: "border-teal-200",
  active: "border-teal-500 bg-teal-50 ring-1 ring-teal-500/15",
};
const themes = { pro: tealTheme, premium: tealTheme };
const card = "min-w-0 bg-white";
const pendingCouponKey = "vestibule:pending-coupon";
const readPendingCoupon = () => {try{return sessionStorage.getItem(pendingCouponKey)||""}catch{return ""}};
const persistCoupon = code => {try{if(code)sessionStorage.setItem(pendingCouponKey,code);else sessionStorage.removeItem(pendingCouponKey)}catch{/* storage not available */}};
const summaryAction = "mt-5 lg:mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#9DEBDD] px-4 text-sm font-bold text-[#073D3B] transition hover:bg-[#BCF5EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200 disabled:opacity-50 disabled:hover:bg-[#9DEBDD]";
export default function Checkout() {
  const { plan: rawPlan } = useParams();
  const plan = String(rawPlan || "").toLowerCase();
  const theme = themes[plan];
  const selectedPlan = userPlansData.find(item => item.name.toLowerCase() === plan);
  const {essayAiAvailable,loading:featuresLoading,verified:featuresVerified}=usePublicFeatures();
  const aiAvailable=featuresVerified&&essayAiAvailable;
  const visibleFeatures=selectedPlan?.features.map(feature=>feature==="Correção de redação com IA"&&!aiAvailable?"Prática de redação (correção por IA indisponível)":feature)??[];
  const [search, setSearch] = useSearchParams();
  const [student, setStudent] = useState(null);
  const [status, setStatus] = useState(() => getSessionToken() ? "loading" : "guest");
  const [retry, setRetry] = useState(0);
  const [paymentCheck,setPaymentCheck]=useState(0);
  const [paymentAvailability,setPaymentAvailability]=useState(null);
  const accountSection=useRef(null);
  const focusAccount=()=>{accountSection.current?.scrollIntoView({behavior:"smooth",block:"start"});accountSection.current?.querySelector("input,button")?.focus({preventScroll:true});};
  const switchAccount=async()=>{setStatus("loading");try{await logoutStudent();}catch{/* local session cleared by logoutStudent */}finally{setRetry(n=>n+1);}};
  const [paymentNotice, setPaymentNotice] = useState(false);
  const returnOrderId=/^[a-f0-9]{32}$/.test(search.get("order")||"")?search.get("order"):null;
  const closePayment=(settled=false)=>{setPaymentNotice(false);if(returnOrderId){const next=new URLSearchParams(search);next.delete("order");setSearch(next,{replace:true});}if(settled){setStatus("loading");setRetry(n=>n+1);}};
  const [couponInput,setCouponInput] = useState(()=>referralFromSearch(search)||readPendingCoupon());
  const [requestedCoupon,setRequestedCoupon] = useState(()=>referralFromSearch(search)||readPendingCoupon());
  const [couponResult,setCouponResult] = useState(null);
  const [couponAttempt,setCouponAttempt] = useState(0);
  const [fireworks,setFireworks]=useState(false);
  const celebrated=useRef(new Set());
  const activePlan = status === "ready" ? String(student?.planActive || "").toLowerCase() : "";
  const mode = subscriptionMode(activePlan, plan);
  const renewing = mode === "renew";
  const upgrading = mode === "upgrade";
  const premiumToPro = mode === "downgrade";
  const expiry = getPlanExpiry(student);
  const billing = renewing || search.get("billing") === "annual" ? "annual" : "monthly";
  const method = search.get("method") === "card" ? "card" : "pix";
  const paymentKey=JSON.stringify([student?.id,retry,paymentCheck]);
  const availability=status==="ready"&&paymentAvailability?.key===paymentKey?paymentAvailability:null;
  const paymentConfig=availability?.data;
  const paymentAllowed=sandboxPaymentAllowed(paymentConfig,method);
  const basePricing = individualBilling(plan, billing);
  const couponKey = JSON.stringify([student?.id,plan,billing,method,requestedCoupon,couponAttempt]);
  const couponCurrent = status==="ready" && couponResult?.key===couponKey ? couponResult : null;
  const shouldCheckCoupon = billing==="monthly" || Boolean(requestedCoupon);
  const couponPending = status==="ready" && shouldCheckCoupon && !couponCurrent;
  const couponRetained = couponCurrent?.quote?.retained === true;
  const pricing = applyCheckoutCoupon(basePricing,couponCurrent?.quote,plan,billing);
  const annualUpgrade = upgrading && billing === "annual";
  const upgradeQuote = annualUpgrade ? premiumUpgradeQuote(student, pricing.total, billing) : null;
  const path = checkoutPath(plan, billing, method);
  const changeSelection = (nextBilling, nextMethod) => {
    setFireworks(false);
    const next=new URLSearchParams(search);next.set("billing",renewing?"annual":nextBilling);next.set("method",nextMethod);next.delete("order");
    if(requestedCoupon)next.set("cupom",requestedCoupon);else next.delete("cupom");
    setSearch(next,{replace:true});
    setPaymentNotice(false);
  };
  const [contactName, setContactName] = useState("");

  const [savingContact, setSavingContact] = useState(false);
  const [contactError, setContactError] = useState("");
  const [contactSaved, setContactSaved] = useState(false);
  const presentation = checkoutPresentation(search,selectedPlan?.name || "");
  usePageTitle(selectedPlan && theme ? presentation.title : "Assinatura");

  useEffect(() => {
    let active = true;
    const onExpired = () => { if(active) {setStudent(null);setStatus("guest");setContactName("");setPaymentNotice(false);} };
    window.addEventListener("vestibule:session-expired", onExpired);
    const verifyExpiry = () => { if (!getSessionToken()) { onExpired(); return; } getMe().then(account => { if(active && account.accountScope==="PERSONAL" && account.role==="STUDENT") setStudent(account); }).catch(error=>{ if(active && error.response?.status === 401) onExpired(); }); };
    window.addEventListener("focus", verifyExpiry);
    if (getSessionToken()) {
      setStatus("loading");
      getMe().then(account => { if(active) {if(account.accountScope!=="PERSONAL"||account.role!=="STUDENT"){setStudent(null);setStatus("restricted");return;}setStudent(account);setContactName(account.name || "");setStatus("ready");} }).catch(error => {
        if(active) setStatus(error.response?.status === 401 ? "guest" : "error");
      });
    } else onExpired();
    return () => { active = false; window.removeEventListener("vestibule:session-expired", onExpired); window.removeEventListener("focus", verifyExpiry); };
  }, [retry]);
  useEffect(() => { setPaymentNotice(false); }, [plan]);
  useEffect(()=>{
    if(status!=="ready"||!student?.id)return;
    let active=true;
    const refresh=()=>api.get("/checkout/asaas/config",{timeout:5000}).then(({data})=>{if(active)setPaymentAvailability({key:paymentKey,data});}).catch(()=>{if(active)setPaymentAvailability({key:paymentKey,error:true});});
    refresh();
    window.addEventListener("focus",refresh);
    return ()=>{active=false;window.removeEventListener("focus",refresh);};
  },[status,student?.id,paymentKey]);
  useEffect(()=>{const code=referralFromSearch(search);if(code)persistCoupon(code);},[search]);

  useEffect(()=>{
    if(status!=="ready" || !shouldCheckCoupon || !["pro","premium"].includes(plan)) return;
    let active=true;
    requestCheckoutCoupon(plan,billing,requestedCoupon,method).then(quote=>{if(active){setCouponResult({key:couponKey,quote});if(requestedCoupon&&quote?.code===requestedCoupon&&quote.couponDiscountCents>0&&!quote.retained){const mark="vestibule:coupon-celebrated:"+student.id+":"+quote.code;let already=celebrated.current.has(mark);try{already=already||sessionStorage.getItem(mark)==="1";if(!already)sessionStorage.setItem(mark,"1");}catch{/* storage unavailable */}if(!already){celebrated.current.add(mark);setFireworks(true);}}}}).catch(error=>{if(active)setCouponResult({key:couponKey,error:error.response?.data?.message || "Não foi possível conferir o cupom. Tente novamente."})});
    return ()=>{active=false};
  },[status,plan,billing,method,requestedCoupon,couponKey,shouldCheckCoupon,student?.id]);
  useEffect(()=>{if(!fireworks)return;const timer=window.setTimeout(()=>setFireworks(false),2000);return()=>window.clearTimeout(timer);},[fireworks]);
  const applyCoupon = () => {const code=normalizePromoCode(couponInput);if(!code)return;setPaymentNotice(false);setRequestedCoupon(code);setCouponInput(code);persistCoupon(code);const next=new URLSearchParams(search);next.delete("cupom");setSearch(next,{replace:true});setCouponAttempt(n=>n+1)};
  const removeCoupon = () => {const mark="vestibule:coupon-celebrated:"+student?.id+":"+requestedCoupon;celebrated.current.delete(mark);try{sessionStorage.removeItem(mark)}catch{/* storage unavailable */}setFireworks(false);setPaymentNotice(false);setRequestedCoupon("");setCouponInput("");setCouponResult(null);persistCoupon("");const next=new URLSearchParams(search);next.delete("cupom");setSearch(next,{replace:true});};

  if (!theme || !selectedPlan || !path) return <Navigate to={referralPlansPath(requestedCoupon)} replace />;


  const missing = status === "ready" ? checkoutAccountGaps(student).filter(gap=>gap!=="phone") : [];

  const accountComplete = status === "ready" && missing.length === 0;
  const saveContact = async event => {
    event.preventDefault();
    if (savingContact || status !== "ready") return;
    setContactError(""); setContactSaved(false);
    if (missing.includes("name") && contactName.trim().length < 2) { setContactError("Informe seu nome."); return; }
    setSavingContact(true);
    try {
      const fields = {};
      if (missing.includes("name")) fields.name = contactName.trim();
      const updated = await updateMe(fields);
      setStudent(updated);  setContactName(updated.name);
       setContactSaved(true); setPaymentNotice(false);
    } catch(error) {
      setContactError(error.response?.data?.message || "Não foi possível salvar seus dados. Tente novamente.");
    } finally { setSavingContact(false); }
  };
  const actionLabel = renewing ? "Renovar por mais um ano" : upgrading ? "Ver upgrade para Premium" : premiumToPro ? "Trocar para Pro" : "Assinar " + selectedPlan.name;
  const Icon = selectedPlan.Icon;

  return (
    <main className="flex min-h-dvh flex-col bg-white text-slate-950">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto grid min-h-18 lg:min-h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:px-8">
          <Link to={referralPlansPath(requestedCoupon)} className="inline-flex w-fit items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-600 transition hover:bg-teal-50 hover:text-teal-800"><ArrowLeft className="size-4"/><span className="hidden sm:inline">Voltar aos planos</span></Link>
          <div className="flex justify-center [&_img]:h-auto [&_img]:max-h-10 [&_img]:max-w-35"><Logo variant="teal"/></div>
          <div className="justify-self-end flex items-center gap-1 text-xs font-semibold text-slate-500"><LockKeyhole className="size-4 text-teal-700"/><span className="hidden sm:inline">Assinatura segura</span></div>
        </div>
      </header>
      <div className="mx-auto my-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8 lg:py-4">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,.88fr)] lg:gap-8">
          <div className="min-w-0">
            <div className="mb-5 lg:mb-3">
              <h1 className="text-3xl font-extrabold tracking-[-.045em] text-[#102b3b] sm:text-[42px] sm:leading-tight lg:text-[36px]">{presentation.title}</h1>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:flex-nowrap lg:items-start">
                <p className="max-w-xl text-sm leading-6 text-slate-600 lg:leading-5">{presentation.description}</p>
                <Link to={referralPlansPath(requestedCoupon)} className={"shrink-0 text-sm font-semibold hover:underline "+theme.accent}>Alterar plano <ArrowRight className="ml-1 inline size-4"/></Link>
              </div>
            </div>
            <section ref={accountSection} className={card+" flex scroll-mt-4 flex-col justify-start border-t border-slate-200 pt-6 lg:pt-3"}>
            <h2 className="text-xl font-bold tracking-tight text-[#102b3b]">Sua conta</h2>
            {status==="ready"&&(!availability?<p role="status" className="mt-3 text-xs text-slate-600">Verificando disponibilidade do pagamento…</p>:availability.error?<p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">Não conseguimos confirmar a disponibilidade do pagamento. <button type="button" onClick={()=>setPaymentCheck(n=>n+1)} className="cursor-pointer font-bold underline">Tentar novamente</button></p>:!paymentAllowed?<p role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900"><strong>Pagamento indisponível para esta conta no momento.</strong> Você continua com acesso ao seu plano atual, sem nova cobrança.</p>:null)}
            {status === "loading" ? <div aria-label="Carregando conta" className="mt-4 space-y-3 motion-safe:animate-pulse"><div className="h-4 w-3/5 rounded bg-slate-100"/><div className="h-4 w-4/5 rounded bg-slate-100"/></div> :
              status === "error" ? <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-900">Não foi possível verificar sua conta. <button onClick={()=>setRetry(n=>n+1)} type="button" className="font-semibold underline">Tentar novamente</button></div> :
              status === "restricted" ? <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-900">Esta assinatura precisa de uma conta individual. <button type="button" onClick={switchAccount} className="font-bold underline">Trocar conta</button></div> : status === "ready" ? <div className="mt-4 overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-[0_4px_18px_-12px_rgba(7,61,59,.24)] lg:mt-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-100/80 bg-[#f3faf8] px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-teal-700 ring-1 ring-teal-100"><UserRound size={18} aria-hidden="true"/></span>
                    <h3 className="text-sm font-bold text-[#102b3b]">Dados pessoais</h3>
                  </div>
                  <span className={"inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold "+(accountComplete?"bg-teal-100 text-teal-800":"bg-white text-slate-600 ring-1 ring-slate-200")}>
                    {accountComplete?<><CheckCircle2 size={13} aria-hidden="true"/>Dados completos</>:"Dados pendentes"}
                  </span>
                </div>
                <div className="space-y-3 px-4 py-3">
                  <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-500">Nome completo</p>
                      <p className="mt-0.5 break-words text-sm font-semibold text-[#102b3b]">{student.name||"Não informado"}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500"><Mail size={13} aria-hidden="true"/>E-mail</p>
                      <p className="mt-0.5 break-all text-sm font-semibold text-[#102b3b]">{student.email||"Não informado"}</p>
                    </div>
                  </div>
                  {missing.includes("email") && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Confira seu e-mail cadastrado antes de continuar.</p>}
                  {missing.includes("name")&&<form onSubmit={saveContact} className="space-y-2"><label className="block text-xs font-semibold text-slate-600">Nome completo<input required value={contactName} minLength={2} maxLength={120} autoComplete="name" onChange={e=>setContactName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-blue-950 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"/></label>{contactError&&<p role="alert" className="text-xs text-rose-700">{contactError}</p>}<button type="submit" disabled={savingContact} className={"min-h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-60 "+theme.button}>{savingContact?"Salvando...":"Salvar nome"}</button></form>}

                  {contactSaved && <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><CheckCircle2 size={14} aria-hidden="true"/>Dados atualizados.</p>}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
                  <p className="text-xs font-medium text-slate-500">Plano atual: <span className="ml-1 rounded-md bg-white px-2 py-1 font-bold uppercase text-teal-800 ring-1 ring-teal-100">{student.planActive}</span></p>
                  <button type="button" onClick={switchAccount} className="min-h-9 rounded-lg px-2 py-1 text-xs font-bold text-teal-800 transition hover:bg-teal-50 hover:underline focus-visible:outline-2 focus-visible:outline-teal-700">Usar outra conta</button>
                </div>
              </div> : <CheckoutAccount onAuthenticated={()=>setRetry(n=>n+1)}/>}
            {activePlan === "pro" && <section className="mt-5 rounded-2xl border border-teal-100 bg-teal-50/50 p-4 sm:p-5">
              <p className="text-xs font-semibold text-teal-800">Seu Pro já está ativo</p>
              <h3 className="mt-1 text-lg font-bold tracking-tight text-blue-950">Continue evoluindo, sem perder seu investimento.</h3>
              {expiry && <p className="mt-2 text-sm font-semibold text-teal-900">Vigência até {expiry.date}{expiry.days != null && <> · {expiry.days} dias restantes ({(expiry.days/30.4375).toLocaleString("pt-BR",{maximumFractionDigits:1})} meses aprox.)</>}</p>}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Link to={checkoutPath("pro", "annual", method, "subscribe")} onClick={()=>setPaymentNotice(false)} aria-current={renewing ? "page" : undefined} className={"rounded-xl border p-3.5 transition "+(renewing ? theme.active : "border-slate-200 bg-white hover:border-teal-400")}>
                  <p className="font-bold text-blue-950">Renovar Pro</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">Mais 12 meses após o período vigente.</p>
                  <p className="mt-3 text-sm font-bold text-teal-800">{money(individualBilling("pro","annual").total)}/ano <ArrowRight className="inline size-4"/></p>
                </Link>
                <Link to={checkoutPath("premium", billing, method)} onClick={()=>setPaymentNotice(false)} aria-current={upgrading ? "page" : undefined} className={"rounded-xl border p-3.5 transition "+(upgrading ? theme.active : "border-slate-200 bg-white hover:border-teal-400")}>
                  <p className="font-bold text-blue-950">Evoluir para Premium</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">No Premium anual, aproveite o saldo do período Pro já pago.</p>
                  <p className="mt-3 text-sm font-bold text-teal-800">Ver condições <ArrowRight className="inline size-4"/></p>
                </Link>
              </div>
            </section>}
            {renewing && <p className="mt-4 text-sm leading-6 text-teal-800">Seu próximo ano começa após o término do período contratado, sem perder os dias restantes.</p>}
            {premiumToPro && <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm leading-6 text-teal-900"><p className="font-semibold">Você já tem o Premium.</p><p>Ao confirmar a compra do Pro, o Premium será substituído e você perderá o período restante e seus benefícios exclusivos. Não haverá crédito ou reembolso automático.</p>{expiry && <p className="mt-1 font-medium">Vigência atual até {expiry.date}.</p>}</div>}
            <div className="my-5 border-t border-slate-200 lg:my-2.5"/>
            <fieldset className="min-w-0">
              <legend className="text-xl font-bold tracking-tight text-[#102b3b]">Periodicidade</legend>
              <p className="mt-2 text-sm text-slate-500">{renewing ? "Renovação por mais 12 meses, com dois meses de desconto." : "Escolha o ciclo da sua assinatura."}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:mt-2">
                {(renewing ? ["annual"] : ["monthly", "annual"]).map(cycle => {
                  const quote = individualBilling(plan, cycle);
                  return <label key={cycle} className={"flex cursor-pointer flex-col gap-3 rounded-xl border p-4 transition lg:gap-2 lg:p-2.5 "+(billing===cycle ? theme.active : "border-slate-200 bg-white hover:bg-slate-50")}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-blue-950">{quote.annual ? "Anual" : "Mensal"}</span>
                      <input type="radio" name="billingCycle" value={cycle} checked={billing===cycle} onChange={()=>changeSelection(cycle,method)} className="size-4 shrink-0 accent-teal-700"/>
                    </span>
                    <span><strong className="text-xl font-bold tracking-tight text-slate-900">{money(quote.monthlyEquivalent)}</strong><span className="text-xs text-slate-500">/mês</span></span>
                    {quote.annual ? <span className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-800"><span className="rounded-full bg-teal-100 px-2 py-1">2 meses grátis</span><span>{money(quote.total)}/ano</span></span> : <span className="text-xs text-slate-500">Cobrança mensal</span>}
                  </label>;
                })}
              </div>
            </fieldset>
            <div className="my-5 border-t border-slate-200 lg:my-2.5"/>
            <fieldset className="flex-1 min-w-0">
              <legend className="text-xl font-bold tracking-tight text-[#102b3b]">Forma de pagamento</legend>
              <p className="mt-2 text-sm text-slate-500">Selecione como prefere pagar.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[{id:"pix",label:"Pix",description:pricing.annual?"Pagamento por código Pix":"Pagamento mensal por código Pix",Icon:QrCode},{id:"card",label:"Cartão de crédito",description:pricing.annual ? "Pagamento anual no cartão" : "Assinatura mensal no cartão",Icon:CreditCard}].map(({id,label,description,Icon: MethodIcon})=>(
                  <label key={id} className={"flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border p-3 transition "+(method===id ? theme.active : "border-slate-200 bg-white hover:bg-slate-50")}>
                    {createElement(MethodIcon,{className:"size-6 shrink-0 "+theme.accent,"aria-hidden":true})}
                    <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-blue-950">{label}</span><span className="mt-0.5 block text-xs text-slate-500">{description}</span></span>
                    <input type="radio" name="paymentMethod" value={id} checked={method===id} onChange={()=>changeSelection(billing,id)} className="size-4 accent-teal-700" />
                  </label>
                ))}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500 lg:mt-2"><LockKeyhole className="mt-0.5 size-3.5 shrink-0"/> Pagamento protegido. Seu acesso será liberado após a confirmação.</p>
            </fieldset>
            {plan==="pro"&&!premiumToPro&&<div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 p-4"><div className="min-w-0 flex-1 text-left"><p className="text-sm font-bold text-[#073D3B]">Vá ainda mais longe com o Premium</p><p className="mt-1 text-xs leading-5 text-slate-600">{aiAvailable?"Correção de redação com IA, revisão inteligente e liberdade para refazer simulados.":"Revisão inteligente, liberdade para refazer simulados e prática de redação."}</p></div><Link to={withReferral(checkoutPath("premium",billing,method),requestedCoupon)} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-lg bg-[#087E76] px-3 text-xs font-bold text-white hover:bg-[#076961]">Ver Premium <ArrowRight className="size-3.5"/></Link></div>}
            </section>
          </div>
          <aside className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-3xl lg:sticky lg:top-5 bg-[#073D3B] p-5 text-white sm:p-6 lg:p-5 xl:p-6">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
              <div className="absolute -right-[42%] -top-[25%] aspect-square w-[96%] rotate-[-20deg] rounded-[44%] border border-white/10 bg-[#115853]/65"/>
              <svg viewBox="0 0 400 200" fill="none" className="absolute right-0 top-0 h-44 w-72 opacity-30">
                <path d="M70 220C100 102 252 121 425-25M88 220C118 120 267 136 437-8M105 220C133 138 282 150 450 10M122 220C154 151 296 165 463 25" stroke="#9DEBDD" strokeWidth="1"/>
              </svg>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-teal-50/75">Resumo da assinatura</span>
              <Icon className="size-6 text-[#9DEBDD]" aria-hidden="true"/>
            </div>
            <div className="mt-6 lg:mt-4">
              <h2 className="text-3xl font-bold leading-tight tracking-[-.04em] sm:text-4xl lg:text-[34px]">Vestibule <span className="text-[#9DEBDD]">{selectedPlan.name}</span></h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-teal-50/80 lg:mt-2 lg:leading-5">{selectedPlan.description}</p>
            </div>
            <ul className="my-4 grid gap-2.5 border-t border-white/15 pt-4 sm:grid-cols-2 lg:grid-cols-1 lg:my-3 lg:gap-2 lg:pt-3 text-sm leading-5 text-teal-50/90">
              {visibleFeatures.map(feature=><li key={feature} className="flex items-start gap-3"><Check className="mt-0.5 size-4 shrink-0 text-[#9DEBDD]" aria-hidden="true"/>{feature}</li>)}
            </ul>
            {plan==="premium"&&!aiAvailable&&<p role="status" className="mb-4 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs leading-5 text-teal-50">{featuresLoading?"Verificando se a correção de redação por IA está disponível.":"A correção automática de redações por IA não está disponível no momento. As atividades de prática estão incluídas; a contratação não garante a ativação futura da correção."}</p>}
            <div className="mt-auto border-t border-white/15 pt-4 lg:pt-3">
              <div className="flex items-baseline justify-between gap-3 text-sm text-teal-50/75"><span>Assinatura {pricing.annual ? "anual" : "mensal"}</span><span>{selectedPlan.price}/mês</span></div>
              {pricing.annual && <div className="mt-3 flex items-center justify-between gap-3 text-sm font-semibold text-[#9DEBDD]"><span>Desconto de 2 mensalidades</span><span>− {money(pricing.savings)}</span></div>}
              <div className="mt-5 border-t border-white/15 pt-4 lg:mt-3 lg:pt-3">
                <label htmlFor="checkout-coupon" className="text-sm font-semibold text-teal-50">Cupom de desconto</label>
                <div className="mt-2 flex gap-2">
                  <input id="checkout-coupon" value={couponRetained ? pricing.couponCode : couponInput} disabled={couponRetained} onChange={e=>setCouponInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();applyCoupon()}}} maxLength={64} autoComplete="off" placeholder="Código do vendedor" className="min-w-0 flex-1 rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 text-sm uppercase text-white outline-none placeholder:normal-case placeholder:text-teal-50/65 focus:border-teal-200"/>
                  <button type="button" onClick={applyCoupon} disabled={couponRetained||!normalizePromoCode(couponInput)||couponPending} className="shrink-0 rounded-xl bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25 disabled:opacity-50">Aplicar</button>
                </div>
                {(requestedCoupon||couponPending||couponRetained||couponCurrent?.error) && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs"><p role="status" className={couponCurrent?.error?"text-rose-200":"text-[#9DEBDD]"}>{couponPending?"Conferindo cupom…":couponCurrent?.error|| (couponCurrent?.quote&&!pricing.couponCode?"Cupom não aplicado: confira o valor do plano.":pricing.couponCode?(couponRetained?"Desconto de 5% vinculado à sua conta.":billing==="monthly"?"5% de desconto nesta e nas próximas mensalidades.":"Cupom aplicado: 5% de desconto."):status==="guest"?"Entre na sua conta para validar o cupom.":"Cupom aguardando validação.")}</p>{requestedCoupon&&!couponRetained&&<button type="button" onClick={removeCoupon} className="font-semibold text-teal-50/90 underline">Remover</button>}{!requestedCoupon&&couponCurrent?.error&&<button type="button" onClick={()=>setCouponAttempt(n=>n+1)} className="font-semibold text-teal-50/90 underline">Tentar novamente</button>}</div>}
                {requestedCoupon&&status==="guest"&&<button type="button" onClick={focusAccount} className="mt-2 inline-block text-xs font-semibold text-[#9DEBDD] underline">Entrar e validar cupom</button>}
              </div>
              {requestedCoupon&&!pricing.couponDiscount&&!couponCurrent?.error&&status==="guest"&&<div className="mt-3 rounded-xl border border-white/20 bg-white/10 p-3 text-xs leading-5 text-teal-50"><Sparkles className="mr-1 inline size-4 text-[#9DEBDD]"/> Indicação recebida! Seu cupom está pronto para ser validado ao entrar.</div>}
              {pricing.couponDiscount>0 && <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-l-2 border-[#9DEBDD]/70 pl-3 py-1 text-xs text-teal-50/90"><span>5% de desconto aplicado</span><strong className="text-[#9DEBDD]">Economia de {money(pricing.couponDiscount)}</strong></div>}
              <div className={"relative mt-4 lg:mt-3 "+(pricing.couponDiscount>0?"coupon-price":"")} aria-live="polite">
                {fireworks&&pricing.couponDiscount>0&&<span key={pricing.couponCode} aria-hidden="true" className="coupon-fireworks"><Rocket/><Sparkles/><Rocket/><Sparkles/><Rocket/></span>}
                {annualUpgrade && upgradeQuote ? <>
                  <p className="text-xs font-semibold text-teal-50/75">Premium anual</p>
                  {upgradeQuote.totalDue < basePricing.total && <p className="mt-2 text-lg font-semibold tracking-tight text-teal-50/65"><span className="text-xs font-medium">Preço anual sem cupom ou saldo </span><del className="decoration-2">{money(basePricing.total)}</del></p>}
                  <p className="mt-2 text-sm font-semibold text-[#9DEBDD]">{upgradeQuote.confirmed ? (upgradeQuote.totalDue < basePricing.total ? "Valor do upgrade com desconto" : "Valor do upgrade anual") : "Valor estimado do upgrade anual"}</p>
                  <p className="mt-1 text-4xl font-extrabold tracking-[-.04em] text-[#9DEBDD] sm:text-5xl">{money(upgradeQuote.totalDue)}<span className="ml-1 text-sm font-medium text-teal-50/70">/ano</span></p>
                </> : <>
                  <p className="text-xs font-semibold text-teal-50/75">{annualUpgrade ? "Valor antes da confirmação do saldo" : renewing ? "Total da renovação anual" : "Total " + (pricing.annual ? "por ano" : "por mês")}</p>
                  {pricing.couponDiscount>0&&<p className="mt-2 text-sm text-teal-50/75"><del>{money(basePricing.total)}</del></p>}
                  <p className="mt-1 text-4xl font-extrabold tracking-[-.04em] text-white sm:text-5xl">{money(pricing.total)}<span className="ml-1 text-sm font-medium text-teal-50/70">{pricing.annual ? "/ano" : "/mês"}</span></p>
                  {pricing.annual && !annualUpgrade && <p className="mt-2 text-xs text-teal-50/75">Equivale a {money(pricing.monthlyEquivalent)} por mês, com cobrança anual.</p>}
                </>}
              </div>
              {annualUpgrade && <div className="mt-4 rounded-xl border border-white/15 bg-white/10 p-3.5 text-sm leading-6 text-teal-50">
                <div className="flex justify-between gap-3 font-semibold"><span>Saldo proporcional do Pro utilizado</span><span className="text-[#9DEBDD]">{upgradeQuote ? "− "+money(upgradeQuote.discount) : "A conferir"}</span></div>
                {upgradeQuote?.remainingCredit > 0 && <p className="mt-2 text-xs text-teal-50/85">Saldo excedente: {money(upgradeQuote.remainingCredit)}, a validar com o suporte antes da contratação.</p>}
                <p className="mt-2 text-xs text-teal-50/75">{upgradeQuote?.confirmed ? (upgradeQuote.credit>0?"Crédito calculado sobre o valor e os dias do período pago.":"Não há saldo proporcional pago disponível para desconto.") : upgradeQuote ? "Estimativa pela tarifa padrão ("+upgradeQuote.reference+"). O valor definitivo depende do histórico de pagamento confirmado." : "O valor pago pelo período restante será descontado do novo plano após confirmar o histórico financeiro."}</p>
              </div>}
              {status === "guest" ? <button type="button" onClick={focusAccount} className={summaryAction}>Entrar ou criar conta <ArrowRight className="size-4"/></button> :

              <button type="button" disabled={!accountComplete || savingContact || couponPending || Boolean(couponCurrent?.error) || !paymentAllowed} onClick={()=>setPaymentNotice(true)} className={summaryAction}>{status==="ready"&&!availability?"Verificando disponibilidade…":status==="ready"&&!paymentAllowed?"Pagamento indisponível":status==="ready"&&!accountComplete?"Complete seus dados":actionLabel}<ArrowRight className="size-4"/></button>}

              <p className="mt-3 text-center text-xs leading-5 text-teal-50/70 lg:mt-2">{renewing ? "A extensão só será registrada após confirmar o pagamento e o período vigente." : premiumToPro ? "O Premium será substituído somente após a confirmação do pagamento." : "Seu plano só será ativado após a confirmação do pagamento."}</p>
            </div>
          </aside>
        </div>
      </div>
      <AsaasPaymentModal key={JSON.stringify([student?.id,student?.name,plan,billing,method,requestedCoupon])} payerNameDefault={student?.name||""} open={(paymentNotice && accountComplete && !couponPending)||Boolean(returnOrderId&&status==="ready")} onClose={closePayment} returnOrderId={returnOrderId} plan={selectedPlan.name} method={method} pricing={pricing} mode={mode} upgradeQuote={upgradeQuote} requestedCoupon={requestedCoupon}/>
    </main>
  );
}
