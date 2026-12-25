import { createElement, useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CreditCard, LockKeyhole, QrCode, X, Sparkles, Rocket } from "lucide-react";
import Logo from "../../components/ui/Logo";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import { userPlansData } from "../../services/userPlans";
import { checkoutPath, checkoutPresentation, checkoutAccountGaps, isCheckoutPhoneValid, subscriptionMode } from "../../services/checkout";
import { getMe, updateMe, logoutStudent } from "../../services/authServices";
import CheckoutAccount from "./CheckoutAccount";
import { getSessionToken } from "../../services/authSession";
import { formatPhone, digitsOnly } from "../../services/formatters";
import { individualBilling, money, premiumUpgradeQuote } from "../../services/pricing";
import { getPlanExpiry } from "../../services/planExpiry";
import { normalizePromoCode, requestCheckoutCoupon, applyCheckoutCoupon } from "../../services/checkoutCoupon";

import { referralFromSearch, referralPlansPath, withReferral } from "../../services/referral";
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
function PaymentModal({ open, onClose, plan, method, pricing, mode, upgradeQuote }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    else if (!open && element.open) element.close();
  }, [open]);
  const pix = method === "pix";
  const annualUpgrade = mode === "upgrade" && pricing.annual;
  const originalPrice = pricing.total + (pricing.couponDiscount || 0);
  const field = "mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500";
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="payment-modal-title" className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/55">
      <div className="flex items-start justify-between gap-3 bg-[#073D3B] p-5 text-white sm:p-6">
        <div>
          <p className="text-xs font-semibold text-[#9DEBDD]">Vestibule {plan} · {pricing.annual ? "Anual" : "Mensal"}</p>
          <h2 id="payment-modal-title" className="mt-2 text-xl font-bold">{pix ? (pricing.annual?"Pagar com Pix":"Autorizar Pix automático") : "Pagar com cartão"}</h2>
          <div className="mt-3">{annualUpgrade && upgradeQuote && upgradeQuote.totalDue < originalPrice && <p className="text-sm text-teal-100/75">Preço anual <del className="ml-1 decoration-2">{money(originalPrice)}</del></p>}<p className={"mt-1 text-3xl font-extrabold tracking-tight "+(annualUpgrade&&upgradeQuote?"text-[#9DEBDD]":"text-white")}>{annualUpgrade ? (upgradeQuote ? money(upgradeQuote.totalDue) : "Total a confirmar") : money(pricing.total)} {!annualUpgrade && <span className="text-sm font-normal text-teal-100/75">{pricing.annual ? "/ano" : "/mês"}</span>}</p>{annualUpgrade&&upgradeQuote&&!upgradeQuote.confirmed&&<p className="mt-1 text-xs font-medium text-teal-100/80">Estimativa de upgrade anual</p>}</div>
        </div>
        <button type="button" aria-label="Fechar pagamento" onClick={onClose} className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-white hover:bg-white/10"><X className="size-5"/></button>
      </div>
      <div className="space-y-4 p-5 sm:p-6">
        {pricing.couponDiscount>0 && <p className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm text-teal-900">Cupom {pricing.couponCode}: desconto de {money(pricing.couponDiscount)} incluído no valor.</p>}
        {annualUpgrade && <p className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm leading-6 text-teal-900">Valor do Premium antes do crédito: {money(pricing.total)}. {upgradeQuote ? "Crédito "+(upgradeQuote.confirmed ? "calculado pelo período pago" : "simulado com base em "+upgradeQuote.reference)+": "+money(upgradeQuote.credit)+". " : "Valor do crédito depende do histórico de pagamentos. "}Nenhuma cobrança será iniciada sem um valor final confirmado.</p>}
        {mode === "downgrade" && <p className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm leading-6 text-teal-900">A contratação do Pro só será registrada após a confirmação do pagamento. O novo período começará após o fim do Premium já pago, preservando os benefícios em vigor.</p>}
        {mode === "renew" && <p className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm leading-6 text-teal-900">A renovação acrescentará 12 meses ao fim do período vigente, sem substituir os dias já pagos.</p>}
        {pix ? <>
          <p className="text-sm leading-6 text-slate-600">{pricing.annual?"Abra o aplicativo do seu banco e leia o QR Code ou use o Pix Copia e Cola.":"Autorize a cobrança mensal no aplicativo do seu banco. Você poderá cancelar a autorização a qualquer momento."}</p>
          <div className="mx-auto grid aspect-square w-40 place-items-center rounded-2xl border border-dashed border-teal-300 bg-teal-50/60 p-4 text-center">
            <div><QrCode aria-hidden="true" className="mx-auto size-14 text-teal-700/50"/><p className="mt-3 text-xs font-semibold text-teal-800">QR Code indisponível</p></div>
          </div>
          <button type="button" disabled className="min-h-11 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-400">Copiar código Pix</button>
        </> : <>
          <p className="text-sm leading-6 text-slate-600">Informe os dados do cartão no ambiente seguro do provedor de pagamentos.</p>
          <fieldset disabled aria-label="Dados do cartão indisponíveis" className="grid gap-3">
            <label className="text-xs font-semibold text-slate-600">Número do cartão<input className={field} placeholder="0000 0000 0000 0000" autoComplete="off"/></label>
            <label className="text-xs font-semibold text-slate-600">Nome impresso no cartão<input className={field} placeholder="Nome completo" autoComplete="off"/></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-slate-600">Validade<input className={field} placeholder="MM/AA" autoComplete="off"/></label>
              <label className="text-xs font-semibold text-slate-600">Código de segurança<input className={field} placeholder="CVV" autoComplete="off"/></label>
            </div>
            <button type="button" disabled className="min-h-11 w-full cursor-not-allowed rounded-xl bg-teal-100 px-4 text-sm font-semibold text-teal-800/60">{annualUpgrade ? (upgradeQuote?.confirmed ? "Confirmar " + money(upgradeQuote.totalDue) : "Confirmar após calcular o crédito") : "Confirmar " + money(pricing.total)}</button>
          </fieldset>
        </>}
        <p role="status" className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600"><LockKeyhole className="mt-0.5 size-4 shrink-0 text-teal-700"/>Pagamento indisponível no momento. Nenhum dado de cartão foi coletado e nenhuma cobrança foi efetuada.</p>
        <button type="button" onClick={onClose} className="min-h-10 w-full rounded-xl px-4 text-sm font-bold text-teal-800 hover:bg-teal-50">Voltar à assinatura</button>
      </div>
    </dialog>
  );
}
export default function Checkout() {
  const { plan: rawPlan } = useParams();
  const plan = String(rawPlan || "").toLowerCase();
  const theme = themes[plan];
  const selectedPlan = userPlansData.find(item => item.name.toLowerCase() === plan);
  const [search, setSearch] = useSearchParams();
  const [student, setStudent] = useState(null);
  const [status, setStatus] = useState(() => getSessionToken() ? "loading" : "guest");
  const [retry, setRetry] = useState(0);
  const accountSection=useRef(null);
  const focusAccount=()=>{accountSection.current?.scrollIntoView({behavior:"smooth",block:"start"});accountSection.current?.querySelector("input,button")?.focus({preventScroll:true});};
  const switchAccount=async()=>{setStatus("loading");try{await logoutStudent();}catch{/* local session cleared by logoutStudent */}finally{setRetry(n=>n+1);}};
  const [paymentNotice, setPaymentNotice] = useState(false);
  const [couponInput,setCouponInput] = useState(()=>referralFromSearch(search)||readPendingCoupon());
  const [requestedCoupon,setRequestedCoupon] = useState(()=>referralFromSearch(search)||readPendingCoupon());
  const [couponResult,setCouponResult] = useState(null);
  const [couponAttempt,setCouponAttempt] = useState(0);
  const activePlan = status === "ready" ? String(student?.planActive || "").toLowerCase() : "";
  const mode = subscriptionMode(activePlan, plan);
  const renewing = mode === "renew";
  const upgrading = mode === "upgrade";
  const premiumToPro = mode === "downgrade";
  const expiry = getPlanExpiry(student);
  const billing = renewing || search.get("billing") === "annual" ? "annual" : "monthly";
  const method = search.get("method") === "card" ? "card" : "pix";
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
    const next=new URLSearchParams(search);next.set("billing",renewing?"annual":nextBilling);next.set("method",nextMethod);
    if(requestedCoupon)next.set("cupom",requestedCoupon);else next.delete("cupom");
    setSearch(next,{replace:true});
    setPaymentNotice(false);
  };
  const [contactPhone, setContactPhone] = useState("");
  const [contactName, setContactName] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [contactError, setContactError] = useState("");
  const [contactSaved, setContactSaved] = useState(false);
  const presentation = checkoutPresentation(search,selectedPlan?.name || "");
  usePageTitle(selectedPlan && theme ? presentation.title : "Assinatura");

  useEffect(() => {
    let active = true;
    const onExpired = () => { if(active) {setStudent(null);setStatus("guest");setContactPhone("");setContactName("");setEditingPhone(false);setPaymentNotice(false);} };
    window.addEventListener("vestibule:session-expired", onExpired);
    const verifyExpiry = () => { if (!getSessionToken()) { onExpired(); return; } getMe().then(account => { if(active && account.accountScope==="PERSONAL" && account.role==="STUDENT") setStudent(account); }).catch(error=>{ if(active && error.response?.status === 401) onExpired(); }); };
    window.addEventListener("focus", verifyExpiry);
    if (getSessionToken()) {
      setStatus("loading");
      getMe().then(account => { if(active) {if(account.accountScope!=="PERSONAL"||account.role!=="STUDENT"){setStudent(null);setStatus("restricted");return;}setStudent(account);setContactPhone(formatPhone(account.phone));setContactName(account.name || "");setStatus("ready");} }).catch(error => {
        if(active) setStatus(error.response?.status === 401 ? "guest" : "error");
      });
    } else onExpired();
    return () => { active = false; window.removeEventListener("vestibule:session-expired", onExpired); window.removeEventListener("focus", verifyExpiry); };
  }, [retry]);
  useEffect(() => { setPaymentNotice(false); }, [plan]);
  useEffect(()=>{const code=referralFromSearch(search);if(code)persistCoupon(code);},[search]);

  useEffect(()=>{
    if(status!=="ready" || !shouldCheckCoupon || !["pro","premium"].includes(plan)) return;
    let active=true;
    requestCheckoutCoupon(plan,billing,requestedCoupon,method).then(quote=>{if(active)setCouponResult({key:couponKey,quote})}).catch(error=>{if(active)setCouponResult({key:couponKey,error:error.response?.data?.message || "Não foi possível conferir o cupom. Tente novamente."})});
    return ()=>{active=false};
  },[status,plan,billing,method,requestedCoupon,couponKey,shouldCheckCoupon]);
  const applyCoupon = () => {const code=normalizePromoCode(couponInput);if(!code)return;setPaymentNotice(false);setRequestedCoupon(code);setCouponInput(code);persistCoupon(code);const next=new URLSearchParams(search);next.delete("cupom");setSearch(next,{replace:true});setCouponAttempt(n=>n+1)};
  const removeCoupon = () => {setPaymentNotice(false);setRequestedCoupon("");setCouponInput("");setCouponResult(null);persistCoupon("");const next=new URLSearchParams(search);next.delete("cupom");setSearch(next,{replace:true});};

  if (!theme || !selectedPlan || !path) return <Navigate to={referralPlansPath(requestedCoupon)} replace />;


  const missing = status === "ready" ? checkoutAccountGaps(student) : [];
  const accountComplete = status === "ready" && missing.length === 0 && !editingPhone;
  const saveContact = async event => {
    event.preventDefault();
    if (savingContact || status !== "ready") return;
    setContactError(""); setContactSaved(false);
    if (!isCheckoutPhoneValid(contactPhone)) { setContactError("Informe um telefone válido com DDD."); return; }
    if (missing.includes("name") && contactName.trim().length < 2) { setContactError("Informe seu nome."); return; }
    setSavingContact(true);
    try {
      const fields = { phone: digitsOnly(contactPhone) };
      if (missing.includes("name")) fields.name = contactName.trim();
      const updated = await updateMe(fields);
      setStudent(updated); setContactPhone(formatPhone(updated.phone)); setContactName(updated.name);
      setEditingPhone(false); setContactSaved(true); setPaymentNotice(false);
    } catch(error) {
      setContactError(error.response?.data?.message || "Não foi possível salvar seus dados. Tente novamente.");
    } finally { setSavingContact(false); }
  };
  const actionLabel = renewing ? "Renovar por mais um ano" : upgrading ? "Ver upgrade para Premium" : premiumToPro ? "Contratar Pro para o próximo período" : "Assinar " + selectedPlan.name;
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
            {status === "loading" ? <div aria-label="Carregando conta" className="mt-4 space-y-3 motion-safe:animate-pulse"><div className="h-4 w-3/5 rounded bg-slate-100"/><div className="h-4 w-4/5 rounded bg-slate-100"/></div> :
              status === "error" ? <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-900">Não foi possível verificar sua conta. <button onClick={()=>setRetry(n=>n+1)} type="button" className="font-semibold underline">Tentar novamente</button></div> :
              status === "restricted" ? <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-900">Esta assinatura precisa de uma conta individual. <button type="button" onClick={switchAccount} className="font-bold underline">Trocar conta</button></div> : status === "ready" ? <div className="mt-4 rounded-xl border border-slate-200 bg-[#f7fbfa] p-4 lg:mt-3 lg:p-3">
                <div className="flex items-start justify-between gap-3"><div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2"><div className="min-w-0"><p className="break-words font-semibold text-blue-950">{student.name}</p><p className="mt-1 break-all text-sm text-slate-600">{student.email}</p></div><div>{student.phone&&<p className="text-sm text-slate-600">{formatPhone(student.phone)}</p>}<p className="mt-1 text-xs font-medium text-slate-500">Plano atual: <span className="capitalize text-slate-900">{student.planActive}</span></p></div></div>{accountComplete&&<CheckCircle2 className={"size-5 shrink-0 "+theme.accent} aria-label="Dados completos"/>}</div>
                {missing.includes("email") && <p role="alert" className="mt-3 text-sm text-amber-800">Confira seu e-mail cadastrado antes de continuar.</p>}
                {(missing.includes("phone") || missing.includes("name") || editingPhone) ? (
                  <form onSubmit={saveContact} className="mt-4 border-t border-slate-200 pt-4">
                    <p className="text-sm font-semibold text-blue-950">{missing.length ? "Complete seus dados" : "Atualize seu telefone"}</p>
                    {missing.includes("name") && <label className="mt-3 block text-xs font-semibold text-slate-600">Nome completo<input required value={contactName} minLength={2} maxLength={120} autoComplete="name" onChange={e=>setContactName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-blue-950 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100" /></label>}
                    <label className="mt-3 block text-xs font-semibold text-slate-600">Telefone com DDD<input required type="tel" autoComplete="tel" inputMode="tel" placeholder="(00) 00000-0000" maxLength={24} value={contactPhone} onChange={e=>{setContactPhone(formatPhone(e.target.value));setContactError("");}} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-blue-950 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100" /></label>
                    {contactError && <p role="alert" className="mt-2 text-xs text-rose-700">{contactError}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="submit" disabled={savingContact} className={"min-h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-60 "+theme.button}>{savingContact ? "Salvando..." : "Salvar dados"}</button>
                      {editingPhone && !missing.length && <button type="button" onClick={()=>{setEditingPhone(false);setContactPhone(formatPhone(student.phone));setContactError("");}} className="rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:bg-white">Cancelar</button>}
                    </div>
                  </form>
                ) : (
                  <button type="button" onClick={()=>{setEditingPhone(true);setContactSaved(false);setPaymentNotice(false);}} className={"mt-3 text-xs font-bold hover:underline "+theme.accent}>Editar telefone</button>
                )}
                <button type="button" onClick={switchAccount} className="mt-3 ml-4 inline-block text-xs font-bold text-slate-500 hover:underline">Usar outra conta</button>
                {contactSaved && <p role="status" className="mt-2 text-xs font-semibold text-emerald-700">Dados atualizados.</p>}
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
            {premiumToPro && <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm leading-6 text-teal-900"><p className="font-semibold">Seu Premium continua ativo até o fim do período já pago.</p><p>Ao contratar o Pro, o novo período começa após o término do Premium, sem perder os benefícios restantes.</p>{expiry && <p className="mt-1 font-medium">Vigência atual até {expiry.date}.</p>}</div>}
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
                {[{id:"pix",label:pricing.annual?"Pix":"Pix automático",description:pricing.annual?"Pagamento por código Pix":"Cobrança mensal com autorização no banco",Icon:QrCode},{id:"card",label:"Cartão de crédito",description:pricing.annual ? "Pagamento anual no cartão" : "Assinatura mensal no cartão",Icon:CreditCard}].map(({id,label,description,Icon: MethodIcon})=>(
                  <label key={id} className={"flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border p-3 transition "+(method===id ? theme.active : "border-slate-200 bg-white hover:bg-slate-50")}>
                    {createElement(MethodIcon,{className:"size-6 shrink-0 "+theme.accent,"aria-hidden":true})}
                    <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-blue-950">{label}</span><span className="mt-0.5 block text-xs text-slate-500">{description}</span></span>
                    <input type="radio" name="paymentMethod" value={id} checked={method===id} onChange={()=>changeSelection(billing,id)} className="size-4 accent-teal-700" />
                  </label>
                ))}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500 lg:mt-2"><LockKeyhole className="mt-0.5 size-3.5 shrink-0"/> Os dados do cartão serão tratados exclusivamente pelo provedor de pagamentos.</p>
            </fieldset>
            {plan==="pro"&&<div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 p-4"><div className="min-w-0 flex-1 text-left"><p className="text-sm font-bold text-[#073D3B]">Vá ainda mais longe com o Premium</p><p className="mt-1 text-xs leading-5 text-slate-600">Redação com IA quando disponível, revisão inteligente e liberdade para refazer simulados.</p></div><Link to={withReferral(checkoutPath("premium",billing,method),requestedCoupon)} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-lg bg-[#087E76] px-3 text-xs font-bold text-white hover:bg-[#076961]">Ver Premium <ArrowRight className="size-3.5"/></Link></div>}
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
              {selectedPlan.features.map(feature=><li key={feature} className="flex items-start gap-3"><Check className="mt-0.5 size-4 shrink-0 text-[#9DEBDD]" aria-hidden="true"/>{feature}</li>)}
            </ul>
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
              {pricing.couponDiscount>0 && <div role="status" className="coupon-success mt-4 rounded-2xl border border-[#9DEBDD]/45 bg-[#9DEBDD]/15 p-4 text-teal-50"><div className="flex items-center gap-2 text-sm font-bold text-[#9DEBDD]"><Sparkles className="size-5 shrink-0"/> Você desbloqueou 5% de desconto!</div><p className="mt-2 text-xs leading-5 text-teal-50/90">Cupom <strong className="break-all">{pricing.couponCode}</strong> aplicado. Você economiza <strong>{money(pricing.couponDiscount)}</strong> {pricing.annual?"nesta assinatura anual":"nesta mensalidade"}.</p></div>}
              <div className={"relative mt-4 lg:mt-3 "+(pricing.couponDiscount>0?"coupon-price":"")} aria-live="polite">
                {pricing.couponDiscount>0&&<span key={pricing.couponCode} aria-hidden="true" className="coupon-fireworks"><Rocket/><Sparkles/><Rocket/><Sparkles/><Rocket/></span>}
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
                {upgradeQuote?.remainingCredit > 0 && <p className="mt-2 text-xs text-teal-50/85">Saldo excedente: {money(upgradeQuote.remainingCredit)}, a preservar como crédito.</p>}
                <p className="mt-2 text-xs text-teal-50/75">{upgradeQuote?.confirmed ? "Crédito calculado sobre o valor e os dias do período pago." : upgradeQuote ? "Simulação pela tarifa padrão ("+upgradeQuote.reference+"). O valor definitivo depende do histórico de pagamento confirmado." : "O valor pago pelo período restante será descontado do novo plano após confirmar o histórico financeiro."}</p>
              </div>}
              {status === "guest" ? <button type="button" onClick={focusAccount} className={summaryAction}>Entrar para continuar <ArrowRight className="size-4"/></button> :

              <button type="button" disabled={!accountComplete || savingContact || couponPending || Boolean(couponCurrent?.error)} onClick={()=>setPaymentNotice(true)} className={summaryAction}>{status === "ready" && !accountComplete ? "Complete seus dados" : actionLabel}<ArrowRight className="size-4"/></button>}

              <p className="mt-3 text-center text-xs leading-5 text-teal-50/70 lg:mt-2">{renewing ? "A extensão só será registrada após confirmar o pagamento e o período vigente." : premiumToPro ? "A nova assinatura depende da confirmação do pagamento e começa ao fim do Premium vigente." : "Seu plano só será ativado após a confirmação do pagamento."}</p>
            </div>
          </aside>
        </div>
      </div>
      <PaymentModal open={paymentNotice && accountComplete && !couponPending} onClose={()=>setPaymentNotice(false)} plan={selectedPlan.name} method={method} pricing={pricing} mode={mode} upgradeQuote={upgradeQuote}/>
    </main>
  );
}
