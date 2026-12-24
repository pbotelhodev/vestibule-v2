import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CreditCard, LockKeyhole, QrCode, UserRound } from "lucide-react";
import Logo from "../../components/ui/Logo";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import { userPlansData } from "../../services/userPlans";
import { checkoutPath } from "../../services/checkout";
import { getMe } from "../../services/authServices";
import { getSessionToken } from "../../services/authSession";
import { formatPhone } from "../../services/formatters";

const themes = {
  pro: {
    accent: "text-blue-700",
    button: "bg-blue-600 hover:bg-blue-700",
    border: "border-blue-200",
    active: "border-blue-400 bg-blue-50 ring-1 ring-blue-200",
    soft: "bg-blue-50",
    line: "bg-blue-600",
  },
  premium: {
    accent: "text-teal-800",
    button: "bg-teal-700 hover:bg-teal-800",
    border: "border-teal-200",
    active: "border-teal-500 bg-teal-50 ring-1 ring-teal-200",
    soft: "bg-teal-50",
    line: "bg-teal-500",
  },
};
const card = "min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7";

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
  usePageTitle(selectedPlan && theme ? "Assinar " + selectedPlan.name : "Assinatura");

  useEffect(() => {
    let active = true;
    const onExpired = () => { if(active) {setStudent(null);setStatus("guest");} };
    window.addEventListener("vestibule:session-expired", onExpired);
    if (getSessionToken()) {
      setStatus("loading");
      getMe().then(account => { if(active) {setStudent(account);setStatus("ready");} }).catch(error => {
        if(active) setStatus(error.response?.status === 401 ? "guest" : "error");
      });
    } else onExpired();
    return () => { active = false; window.removeEventListener("vestibule:session-expired", onExpired); };
  }, [retry]);

  if (!theme || !selectedPlan || !path) return <Navigate to="/planos?view=user" replace />;
  const alreadyActive = status === "ready" && student?.planActive?.toLowerCase() === plan;
  const premiumToPro = status === "ready" && student?.planActive?.toLowerCase() === "premium" && plan === "pro";
  const actionLabel = alreadyActive ? "Você já possui este plano" : premiumToPro ? "Gerenciar assinatura" : "Continuar para pagamento";
  const Icon = selectedPlan.Icon;

  return (
    <main className="min-h-dvh bg-[#f7fbfa] text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:px-6">
          <Link to="/planos?view=user" className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"><ArrowLeft className="size-4"/><span className="hidden sm:inline">Voltar aos planos</span></Link>
          <div className="flex justify-center [&_img]:h-auto [&_img]:max-h-10 [&_img]:max-w-35"><Logo variant="teal"/></div>
          <div className="justify-self-end flex items-center gap-1 text-xs font-semibold text-slate-500"><LockKeyhole className="size-4 text-teal-700"/><span className="hidden sm:inline">Assinatura segura</span></div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#102b3b] sm:text-4xl">Finalize sua assinatura</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">Confira sua conta, o plano escolhido e a forma de pagamento.</p>
          </div>
          <Link to="/planos?view=user" className={"text-sm font-semibold hover:underline "+theme.accent}>Alterar plano <ArrowRight className="ml-1 inline size-4"/></Link>
        </div>
        <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
          <section className={card+" flex flex-col"}>
            <h2 className="flex items-center gap-2 text-xl font-bold text-[#102b3b]"><UserRound className={"size-5 "+theme.accent}/> Sua conta</h2>
            {status === "loading" ? <div aria-label="Carregando conta" className="mt-4 space-y-3 motion-safe:animate-pulse"><div className="h-4 w-3/5 rounded bg-slate-100"/><div className="h-4 w-4/5 rounded bg-slate-100"/></div> :
              status === "error" ? <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-900">Não foi possível verificar sua conta. <button onClick={()=>setRetry(n=>n+1)} type="button" className="font-semibold underline">Tentar novamente</button></div> :
              status === "ready" ? <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold text-blue-950">{student.name}</p><p className="mt-1 break-all text-sm text-slate-600">{student.email}</p>{student.phone && <p className="mt-1 text-sm text-slate-600">{formatPhone(student.phone)}</p>}</div><CheckCircle2 className={"size-5 shrink-0 "+theme.accent} aria-label="Conta confirmada"/></div>
                <p className="mt-3 text-xs font-medium text-slate-500">Plano atual: <span className="capitalize text-slate-900">{student.planActive}</span></p>
              </div> : <div className="mt-4">
                <p className="text-sm leading-6 text-slate-600">Entre ou crie sua conta para vincular a assinatura ao seu perfil e preservar seu histórico.</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <Link to="/login" state={{from:path}} className={"flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-bold text-white "+theme.button}>Entrar</Link>
                  <Link to="/signup" state={{from:path}} className={"flex min-h-11 items-center justify-center rounded-xl border px-4 text-sm font-bold hover:bg-slate-50 "+theme.border+" "+theme.accent}>Criar minha conta</Link>
                </div>
              </div>}
            <div className="my-6 border-t border-slate-100"/>
            <fieldset className="flex-1">
              <legend className="text-xl font-bold text-[#102b3b]">Forma de pagamento</legend>
              <p className="mt-2 text-sm text-slate-500">Selecione como prefere pagar.</p>
              <div className="mt-4 grid gap-3">
                {[{id:"pix",label:"Pix",description:"Pagamento por código Pix",Icon:QrCode},{id:"card",label:"Cartão de crédito",description:"Assinatura mensal no cartão",Icon:CreditCard}].map(({id,label,description,Icon: MethodIcon})=>(
                  <label key={id} className={"flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition "+(method===id ? theme.active : "border-slate-200 bg-white hover:bg-slate-50")}>
                    <MethodIcon className={"size-6 shrink-0 "+theme.accent} aria-hidden="true"/>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-blue-950">{label}</span><span className="mt-0.5 block text-xs text-slate-500">{description}</span></span>
                    <input type="radio" name="paymentMethod" value={id} checked={method===id} onChange={()=>{setMethod(id);setPaymentNotice(false);}} className={"size-4 "+(plan==="pro"?"accent-blue-600":"accent-teal-700")} />
                  </label>
                ))}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500"><LockKeyhole className="mt-0.5 size-3.5 shrink-0"/> Seus dados de pagamento serão informados no ambiente do provedor, nunca por este formulário.</p>
            </fieldset>
          </section>
          <aside className={card+" relative flex flex-col overflow-hidden "+theme.border}>
            <div aria-hidden="true" className={"absolute inset-x-0 top-0 h-1 "+theme.line}/>
            <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><Icon className={"size-6 "+theme.accent}/><h2 className="text-xl font-bold text-[#102b3b]">Vestibule {selectedPlan.name}</h2></div><span className={"text-xs font-bold "+theme.accent}>{plan==="premium"?"Mais completo":"Recomendado"}</span></div>
            <p className="mt-3 text-sm leading-6 text-slate-500">{selectedPlan.description}</p>
            <ul className="my-5 space-y-3 text-sm text-slate-700">
              {selectedPlan.features.map(feature=><li key={feature} className="flex items-start gap-2.5"><Check className={"mt-0.5 size-4 shrink-0 "+theme.accent} aria-hidden="true"/>{feature}</li>)}
            </ul>
            <div className="mt-auto border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-3 text-sm text-slate-600"><span>Assinatura mensal</span><span>{selectedPlan.price}</span></div>
              <div className={"mt-4 rounded-xl p-4 "+theme.soft}><p className="text-xs font-semibold text-slate-600">Total mensal</p><p className={"mt-1 text-3xl font-extrabold tracking-tight "+theme.accent}>{selectedPlan.price}<span className="ml-1 text-sm font-medium text-slate-500">/mês</span></p></div>
              {status === "guest" ? <Link to="/login" state={{from:path}} className={"mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white "+theme.button}>Entrar para continuar <ArrowRight className="size-4"/></Link> :
              alreadyActive || premiumToPro ? <Link to="/student/perfil" className={"mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white "+theme.button}>{actionLabel}<ArrowRight className="size-4"/></Link> :
              <button type="button" disabled={status!=="ready"} onClick={()=>setPaymentNotice(true)} className={"mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white disabled:opacity-60 "+theme.button}>{actionLabel}<ArrowRight className="size-4"/></button>}
              {paymentNotice && <p role="status" className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600">Pagamento indisponível no momento. Nenhuma cobrança foi efetuada.</p>}
              <p className="mt-3 text-center text-xs leading-5 text-slate-500">Seu plano só será ativado após a confirmação do pagamento.</p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
