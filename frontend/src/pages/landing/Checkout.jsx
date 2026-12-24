import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CreditCard, LockKeyhole, QrCode } from "lucide-react";
import Logo from "../../components/ui/Logo";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import { userPlansData } from "../../services/userPlans";
import { checkoutPath, checkoutAccountGaps, isCheckoutPhoneValid } from "../../services/checkout";
import { getMe, updateMe } from "../../services/authServices";
import { getSessionToken } from "../../services/authSession";
import { formatPhone, digitsOnly } from "../../services/formatters";

const tealTheme = {
  accent: "text-teal-800",
  button: "bg-[#087E76] hover:bg-[#076961]",
  border: "border-teal-200",
  active: "border-teal-500 bg-teal-50 ring-1 ring-teal-500/15",
};
const themes = { pro: tealTheme, premium: tealTheme };
const card = "min-w-0 bg-white";
const summaryAction = "mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#9DEBDD] px-4 text-sm font-bold text-[#073D3B] transition hover:bg-[#BCF5EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200 disabled:opacity-50 disabled:hover:bg-[#9DEBDD]";
export default function Checkout() {
  const { plan: rawPlan } = useParams();
  const plan = String(rawPlan || "").toLowerCase();
  const theme = themes[plan];
  const selectedPlan = userPlansData.find(item => item.name.toLowerCase() === plan);
  const path = checkoutPath(plan);
  const [student, setStudent] = useState(null);
  const [status, setStatus] = useState(() => getSessionToken() ? "loading" : "guest");
  const [retry, setRetry] = useState(0);
  const [method, setMethod] = useState("pix");
  const [paymentNotice, setPaymentNotice] = useState(false);
  const [contactPhone, setContactPhone] = useState("");
  const [contactName, setContactName] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [contactError, setContactError] = useState("");
  const [contactSaved, setContactSaved] = useState(false);
  usePageTitle(selectedPlan && theme ? "Assinar " + selectedPlan.name : "Assinatura");

  useEffect(() => {
    let active = true;
    const onExpired = () => { if(active) {setStudent(null);setStatus("guest");setContactPhone("");setContactName("");setEditingPhone(false);setPaymentNotice(false);} };
    window.addEventListener("vestibule:session-expired", onExpired);
    const verifyExpiry = () => { if (!getSessionToken()) onExpired(); };
    window.addEventListener("focus", verifyExpiry);
    if (getSessionToken()) {
      setStatus("loading");
      getMe().then(account => { if(active) {setStudent(account);setContactPhone(formatPhone(account.phone));setContactName(account.name || "");setStatus("ready");} }).catch(error => {
        if(active) setStatus(error.response?.status === 401 ? "guest" : "error");
      });
    } else onExpired();
    return () => { active = false; window.removeEventListener("vestibule:session-expired", onExpired); window.removeEventListener("focus", verifyExpiry); };
  }, [retry]);

  if (!theme || !selectedPlan || !path) return <Navigate to="/planos?view=user" replace />;
  const alreadyActive = status === "ready" && student?.planActive?.toLowerCase() === plan;
  const premiumToPro = status === "ready" && student?.planActive?.toLowerCase() === "premium" && plan === "pro";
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
  const actionLabel = alreadyActive ? "Você já possui este plano" : premiumToPro ? "Gerenciar assinatura" : "Continuar para pagamento";
  const Icon = selectedPlan.Icon;

  return (
    <main className="min-h-dvh bg-white text-slate-950">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto grid min-h-18 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:px-8">
          <Link to="/planos?view=user" className="inline-flex w-fit items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-600 transition hover:bg-teal-50 hover:text-teal-800"><ArrowLeft className="size-4"/><span className="hidden sm:inline">Voltar aos planos</span></Link>
          <div className="flex justify-center [&_img]:h-auto [&_img]:max-h-10 [&_img]:max-w-35"><Logo variant="teal"/></div>
          <div className="justify-self-end flex items-center gap-1 text-xs font-semibold text-slate-500"><LockKeyhole className="size-4 text-teal-700"/><span className="hidden sm:inline">Assinatura segura</span></div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-[-.045em] text-[#102b3b] sm:text-[42px] sm:leading-tight">Finalize sua assinatura</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">Seu próximo passo começa aqui. Confira sua conta e escolha como deseja pagar.</p>
          </div>
          <Link to="/planos?view=user" className={"text-sm font-semibold hover:underline "+theme.accent}>Alterar plano <ArrowRight className="ml-1 inline size-4"/></Link>
        </div>
        <div className="grid items-stretch gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] lg:gap-12">
          <section className={card+" flex flex-col justify-start border-t border-slate-200 pt-6 lg:pt-7"}>
            <h2 className="text-xl font-bold tracking-tight text-[#102b3b]">Sua conta</h2>
            {status === "loading" ? <div aria-label="Carregando conta" className="mt-4 space-y-3 motion-safe:animate-pulse"><div className="h-4 w-3/5 rounded bg-slate-100"/><div className="h-4 w-4/5 rounded bg-slate-100"/></div> :
              status === "error" ? <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-900">Não foi possível verificar sua conta. <button onClick={()=>setRetry(n=>n+1)} type="button" className="font-semibold underline">Tentar novamente</button></div> :
              status === "ready" ? <div className="mt-4 rounded-xl border border-slate-200 bg-[#f7fbfa] p-4">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold text-blue-950">{student.name}</p><p className="mt-1 break-all text-sm text-slate-600">{student.email}</p>{student.phone && <p className="mt-1 text-sm text-slate-600">{formatPhone(student.phone)}</p>}</div>{accountComplete && <CheckCircle2 className={"size-5 shrink-0 "+theme.accent} aria-label="Dados completos"/>}</div>
                <p className="mt-3 text-xs font-medium text-slate-500">Plano atual: <span className="capitalize text-slate-900">{student.planActive}</span></p>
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
                {contactSaved && <p role="status" className="mt-2 text-xs font-semibold text-emerald-700">Dados atualizados.</p>}
              </div> : <div className="mt-4">
                <p className="text-sm leading-6 text-slate-600">Entre ou crie sua conta para vincular a assinatura ao seu perfil e preservar seu histórico.</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <Link to="/login" state={{from:path}} className={"flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-bold text-white "+theme.button}>Entrar</Link>
                  <Link to="/signup" state={{from:path}} className={"flex min-h-11 items-center justify-center rounded-xl border px-4 text-sm font-bold hover:bg-slate-50 "+theme.border+" "+theme.accent}>Criar minha conta</Link>
                </div>
              </div>}
            <div className="my-7 border-t border-slate-200"/>
            <fieldset className="flex-1 min-w-0">
              <legend className="text-xl font-bold tracking-tight text-[#102b3b]">Forma de pagamento</legend>
              <p className="mt-2 text-sm text-slate-500">Selecione como prefere pagar.</p>
              <div className="mt-4 grid gap-3">
                {[{id:"pix",label:"Pix",description:"Pagamento por código Pix",Icon:QrCode},{id:"card",label:"Cartão de crédito",description:"Assinatura mensal no cartão",Icon:CreditCard}].map(({id,label,description,Icon: MethodIcon})=>(
                  <label key={id} className={"flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition "+(method===id ? theme.active : "border-slate-200 bg-white hover:bg-slate-50")}>
                    <MethodIcon className={"size-6 shrink-0 "+theme.accent} aria-hidden="true"/>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-blue-950">{label}</span><span className="mt-0.5 block text-xs text-slate-500">{description}</span></span>
                    <input type="radio" name="paymentMethod" value={id} checked={method===id} onChange={()=>{setMethod(id);setPaymentNotice(false);}} className="size-4 accent-teal-700" />
                  </label>
                ))}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500"><LockKeyhole className="mt-0.5 size-3.5 shrink-0"/> Seus dados de pagamento serão informados no ambiente do provedor, nunca por este formulário.</p>
            </fieldset>
          </section>
          <aside className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-3xl bg-[#073D3B] p-6 text-white sm:p-8 lg:p-9">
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
            <div className="mt-6">
              <h2 className="text-3xl font-bold leading-tight tracking-[-.04em] sm:text-4xl">Vestibule <span className="text-[#9DEBDD]">{selectedPlan.name}</span></h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-teal-50/80">{selectedPlan.description}</p>
            </div>
            <ul className="my-6 space-y-3.5 border-t border-white/15 pt-6 text-sm leading-5 text-teal-50/90">
              {selectedPlan.features.map(feature=><li key={feature} className="flex items-start gap-3"><Check className="mt-0.5 size-4 shrink-0 text-[#9DEBDD]" aria-hidden="true"/>{feature}</li>)}
            </ul>
            <div className="mt-auto border-t border-white/15 pt-6">
              <div className="flex items-baseline justify-between gap-3 text-sm text-teal-50/75"><span>Assinatura mensal</span><span>{selectedPlan.price}</span></div>
              <div className="mt-4">
                <p className="text-xs font-semibold text-teal-50/75">Total mensal</p>
                <p className="mt-1 text-4xl font-extrabold tracking-[-.04em] text-white sm:text-5xl">{selectedPlan.price}<span className="ml-1 text-sm font-medium text-teal-50/70">/mês</span></p>
              </div>
              {status === "guest" ? <Link to="/login" state={{from:path}} className={summaryAction}>Entrar para continuar <ArrowRight className="size-4"/></Link> :
              alreadyActive || premiumToPro ? <Link to="/student/perfil" className={summaryAction}>{actionLabel}<ArrowRight className="size-4"/></Link> :
              <button type="button" disabled={!accountComplete || savingContact} onClick={()=>setPaymentNotice(true)} className={summaryAction}>{status === "ready" && !accountComplete ? "Complete seus dados" : actionLabel}<ArrowRight className="size-4"/></button>}
              {paymentNotice && <p role="status" className="mt-3 rounded-lg border border-white/15 bg-white/10 p-3 text-xs leading-5 text-teal-50">Pagamento indisponível no momento. Nenhuma cobrança foi efetuada.</p>}
              <p className="mt-3 text-center text-xs leading-5 text-teal-50/70">Seu plano só será ativado após a confirmação do pagamento.</p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
