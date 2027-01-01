import ActionSpinner from "../../components/ui/ActionSpinner";
import { createElement, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Building2, UserRound, Calculator, Copy, CheckCircle2, X, MessageCircle, Sparkles } from "lucide-react";
import Logo from "../../components/ui/Logo.jsx";
import IndividualPlanCards from "../../components/ui/IndividualPlanCards";
import { referralFromSearch } from "../../services/referral";
import api from "../../services/api";
import { usePublicFeatures } from "../../services/usePublicFeatures";
import { formatCnpj, formatPhone, digitsOnly } from "../../services/formatters";

import { enterpriseBase, enterpriseMinimumStudents, enterpriseEvaluationModules, enterpriseSecondEvaluationPrice, hasEnterpriseEvaluation, hasBothEnterpriseEvaluations, enterpriseProposalSelection, toggleEnterpriseModule, enterpriseServices as serviceOptions, enterpriseRate, annualEnterpriseRate, money } from "../../services/pricing";

const proposalRoles = ["Diretor(a)", "Supervisor(a)", "Coordenador(a)", "Professor(a)", "Secretaria", "Outro"];
const states = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const addressKeys = ["street","number","complement","neighborhood","city","state"];
const formatCep = value => digitsOnly(value).slice(0,8).replace(/^(\d{5})(\d)/,"$1-$2");

const fieldClass = "mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";

export default function PlansPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const referral = referralFromSearch(params);
  const queryView = params.get("view");
  const view = queryView === "enterprise" || queryView === "user" ? queryView : state?.view === "enterprise" ? "enterprise" : "user";
  const selectView = next => {
    const updated = new URLSearchParams(params);
    updated.set("view", next);
    setParams(updated, { replace: true, state });
  };
  return (
    <main className="min-h-dvh bg-[#f7faf9] text-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:gap-4 sm:px-8">
          <button type="button" aria-label="Voltar" onClick={()=>window.history.state?.idx > 0 ? navigate(-1) : navigate("/")} className="inline-flex w-fit items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-600 hover:bg-teal-50 hover:text-teal-800"><ArrowLeft className="size-4"/><span className="hidden min-[390px]:inline">Voltar</span></button>
          <div className="flex min-w-0 justify-center [&_img]:h-auto [&_img]:max-h-12 [&_img]:max-w-35 sm:[&_img]:max-w-45"><Logo variant="teal"/></div>
          <Link to="/" className="justify-self-end text-xs font-semibold text-slate-500 hover:text-teal-800 sm:text-sm">Início</Link>
        </div>
      </header>
      <section className="relative isolate overflow-hidden bg-[#073D3B] px-5 py-12 text-white sm:px-8 sm:py-15 lg:py-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute right-[-12%] top-[-65%] h-[160%] w-[55%] rotate-[-24deg] rounded-[44%] border border-white/10 bg-[#115853]/65"/>
          <svg viewBox="0 0 660 330" fill="none" className="absolute bottom-[-18%] right-[-2%] hidden h-[130%] w-[58%] sm:block" preserveAspectRatio="xMidYMid slice">
            <path d="M-70 370C104 280 130 55 320 67s184 109 390 8" stroke="#78D8C8" opacity=".25"/>
            <path d="M-70 398C119 321 145 84 328 94s186 95 382 9" stroke="#78D8C8" opacity=".4"/>
            <path d="M-70 426C129 350 155 116 337 124s187 70 373 6" stroke="#A3F4E8" strokeWidth="1.5" opacity=".62"/>
            <path d="M-70 454C150 382 178 143 347 152s190 54 363 6" stroke="#A3F4E8" opacity=".3"/>
            <circle cx="337" cy="124" r="4.5" fill="#B4F3E7"/><circle cx="337" cy="124" r="11" stroke="#B4F3E7" opacity=".35"/>
          </svg>
        </div>
        <div className="mx-auto grid max-w-7xl items-end gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,.45fr)]">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-semibold leading-[1.04] tracking-[-.045em] sm:text-5xl lg:text-[56px]">O próximo passo da sua <span className="text-[#9DEBDD]">evolução.</span></h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-teal-50/80 sm:text-base">Escolha uma experiência de estudos para você ou uma solução personalizada para sua instituição.</p>
          </div>
          <div role="group" aria-label="Tipo de plano" className="grid w-full max-w-sm grid-cols-2 gap-1 rounded-2xl border border-teal-100/25 bg-[#0B4B48] p-1.5 lg:justify-self-end">
            {[[ "user", "Individual", UserRound ],["enterprise", "Institucional", Building2]].map(([key,label,Icon])=><button type="button" key={key} aria-pressed={view===key} onClick={()=>selectView(key)} className={"flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-teal-200 "+(view===key?"bg-white text-[#073D3B] shadow-sm":"text-teal-50/85 hover:bg-white/10 hover:text-white")}>{createElement(Icon, {className:"size-4", "aria-hidden":true})}{label}</button>)}
          </div>
        </div>
      </section>
      {view === "enterprise" ? <EnterprisePlans initial={enterpriseProposalSelection(params)}/> : <UserPlans referral={referral}/>}
      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">Vestibule • Preparação com clareza e direção.<span className="mt-2 block">Desenvolvido com tecnologia de ponta por <a className="font-semibold text-teal-800 hover:underline" href="https://smarttex.com.br" target="_blank" rel="noopener noreferrer">Smarttex</a></span></footer>
    </main>
  );
}
function UserPlans({referral}) {
  return <section className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-2xl font-bold tracking-[-.025em] text-[#102b3b]">Para seu ritmo de estudo</h2><p className="mt-1 text-sm text-slate-500">Todos os valores são mensais.</p></div></div>
    {referral&&<div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-4 text-teal-950 sm:px-5"><Sparkles className="mt-0.5 size-6 shrink-0 text-teal-700"/><div className="min-w-0"><p className="font-bold">Você chegou por uma indicação!</p><p className="mt-1 text-sm leading-6 text-teal-800">O cupom <strong className="break-all">{referral}</strong> será levado automaticamente ao checkout para validar seu desconto de 5% no Pro ou Premium.</p></div></div>}
    <IndividualPlanCards referral={referral}/>

  </section>;
}
function EnterprisePlans({initial}) {
  const [data, setData] = useState({ instituicao:"", institutionEmail:"", cnpj:"", zipCode:"", street:"", number:"", complement:"", neighborhood:"", city:"", state:"", alunos:initial.quantity, nome:"", cargo:"", email:"", whatsapp:"" });
  const [requestedModules, setSelected] = useState(() => initial.selected);
  const {verified,essayAiAvailable}=usePublicFeatures();
  const offerEssayAI=verified&&essayAiAvailable;
  const visibleServices=serviceOptions.filter(o=>offerEssayAI||o.id!=="redacao_ia");
  const selected=requestedModules.filter(id=>offerEssayAI||id!=="redacao_ia");
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [summary, setSummary] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [copyStatus, setCopyStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef(null);
  const cepRequest = useRef(null);
  const [cepState, setCepState] = useState("");
  useEffect(()=>()=>cepRequest.current?.abort(),[]);
  const price = enterpriseRate(selected);
  const bothEvaluations = hasBothEnterpriseEvaluations(selected);
  const annualRate = annualEnterpriseRate(price);
  const parsedQuantity=Number(data.alunos);
  const quantity=Number.isInteger(parsedQuantity)&&parsedQuantity>=enterpriseMinimumStudents&&parsedQuantity<=100000?parsedQuantity:0;
  const clearReceipt = () => { setSummary(""); setReceipt(null); setCopyStatus(""); setError(""); };
  const change = (key, value) => {
    if (busy) return;
    const formatted = key === "cnpj" ? formatCnpj(value) : key === "whatsapp" ? formatPhone(value) : value;
    setData(prev => ({ ...prev, [key]: formatted }));
    clearReceipt();
  };
  async function lookupCep(value) {
    const zipCode=formatCep(value); const digits=digitsOnly(zipCode);
    cepRequest.current?.abort(); cepRequest.current=null;
    const snapshot={...data,zipCode};
    setData(prev=>({...prev,zipCode})); clearReceipt(); setCepState("");
    if(digits.length!==8)return;
    const req=new AbortController();cepRequest.current=req;setCepState("Consultando…");
    try {const {data:result}=await api.get("/enterprise/cep/"+digits,{signal:req.signal});
      if(cepRequest.current!==req||req.signal.aborted)return;
      setData(prev=>{if(digitsOnly(prev.zipCode)!==digits)return prev;const next={...prev};for(const key of ["street","neighborhood","city","state"])if(prev[key]===snapshot[key])next[key]=result.address?.[key]||"";return next;});setCepState("");
    }catch(e){if(cepRequest.current===req&&!req.signal.aborted)setCepState(e.response?.status===404?"CEP não encontrado.":"Preencha o endereço manualmente.");}
    finally{if(cepRequest.current===req)cepRequest.current=null;}
  }
  const toggle = id => {
    if (busy) return;
    if(id==="redacao_ia"&&!offerEssayAI)return;
    setSelected(prev => toggleEnterpriseModule(prev.filter(x=>offerEssayAI||x!=="redacao_ia"),id));
    clearReceipt();
  };
  const chooseCycle = cycle => {
    if (busy || billingCycle === cycle) return;
    setBillingCycle(cycle);
    clearReceipt();
  };
  useEffect(() => {
    if (receipt && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, [receipt]);

  const quote = async event => {
    event.preventDefault();
    if (busy || receipt || cepRequest.current) return;
    setError(""); setCopyStatus("");
    const cnpj = digitsOnly(data.cnpj);
    const whatsapp = digitsOnly(data.whatsapp);
    const nationalPhone = whatsapp.startsWith("55") && whatsapp.length >= 12 ? whatsapp.slice(2) : whatsapp;
    if (cnpj && cnpj.length !== 14) { setError("Informe o CNPJ completo, com 14 dígitos."); return; }
    if (!/^[1-9]\d[2-9]\d{7,8}$/.test(nationalPhone) || (data.whatsapp.startsWith("+") && !whatsapp.startsWith("55"))) { setError("Informe um WhatsApp brasileiro válido com DDD."); return; }
    if (!Number.isSafeInteger(Number(data.alunos)) || quantity < enterpriseMinimumStudents || quantity > 100000) { setError("Informe de 20 a 100.000 alunos para solicitar uma proposta."); return; }
    if(!hasEnterpriseEvaluation(selected)){setError("Selecione ao menos uma modalidade de avaliação.");return;}
    if(!proposalRoles.includes(data.cargo)){setError("Selecione o cargo.");return;}
    if(data.cargo!=="Diretor(a)"&&data.institutionEmail.trim().toLowerCase()===data.email.trim().toLowerCase()){setError("Informe um e-mail institucional diferente do e-mail do representante.");return;}
    if(data.zipCode&&digitsOnly(data.zipCode).length!==8){setError("Informe um CEP com 8 dígitos.");return;}
    const payload = {
      institutionName: data.instituicao.trim(),
      institutionEmail: data.institutionEmail.trim(),
      cnpj: cnpj || undefined,
      city: data.city.trim(),
      address: Object.fromEntries(["zipCode",...addressKeys].map(key=>[key,data[key].trim()]).filter(([,value])=>value)),
      studentCount: quantity,
      representativeName: data.nome.trim(),
      role: data.cargo.trim(),
      email: data.email.trim(),
      whatsapp: nationalPhone,
      moduleIds: [...selected],
      billingCycle,
    };
    setBusy(true);
    try {
      const response = await api.post("/enterprise/lead", payload);
      const result = response.data;
      if (!result?.receiptId || !result?.pricing) throw new Error("Resposta inválida.");
      const quotePrice = result.pricing;
      const selectedLabels = serviceOptions.filter(o => payload.moduleIds.includes(o.id)).map(o => o.label);
      const lines = [
        "Solicitação institucional - Vestibule",
        "Protocolo: " + result.receiptId,
        "Instituição: " + payload.institutionName,
        "E-mail institucional: " + payload.institutionEmail,
        "CNPJ: " + (cnpj ? formatCnpj(cnpj) : "Não informado"),
        "Endereço: " + ([payload.address.street,payload.address.number,payload.address.complement,payload.address.neighborhood,payload.address.city,payload.address.state,payload.address.zipCode].filter(Boolean).join(", ") || "Não informado"),
        "Alunos: " + quantity.toLocaleString("pt-BR"),
        "Representante: " + payload.representativeName,
        "Cargo: " + (payload.role || "Não informado"),
        "E-mail do representante: " + payload.email,
        "WhatsApp: " + formatPhone(nationalPhone),
        "",
        "Base: cadastro de alunos, professores e turmas, acompanhamento básico, ambiente exclusivo, implantação guiada e uma modalidade de avaliação incluída.",
        "Recursos selecionados: " + (selectedLabels.join(", ") || "Nenhum"),
        "Modalidade: " + (billingCycle === "annual" ? "Anual" : "Mensal"),
        "Mensal: " + money(quotePrice.pricePerStudent) + " por aluno/mês · " + money(quotePrice.monthlyTotal) + "/mês",
        "Anual: " + money(annualEnterpriseRate(quotePrice.pricePerStudent)) + " por aluno/mês · " + money(annualEnterpriseRate(quotePrice.pricePerStudent)*quantity*12) + "/ano",
        "Total: " + money(quotePrice.total) + (billingCycle === "annual" ? "/ano" : "/mês"),
        "",
        "Solicitação registrada, sem compromisso comercial."
      ];
      setSummary(lines.join("\n"));
      setReceipt(result);
    } catch (err) {
      setError(err.response?.data?.message || "Não foi possível enviar sua solicitação. Confira os dados e tente novamente.");
    } finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(summary); setCopyStatus("Resumo copiado."); }
    catch { setCopyStatus("Selecione e copie o texto abaixo."); }
  };
  const field = (key, label, placeholder, type = "text", required = false, props = {}) => (
    <label className="block min-w-0 text-sm font-semibold text-slate-700">
      {label}<input value={data[key]} onChange={e=>change(key,e.target.value)} placeholder={placeholder} className={fieldClass} type={type} required={required} disabled={busy} {...props} />
    </label>
  );
  return <section id="proposta-institucional" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-10 sm:px-8 sm:py-14">
    <div className="mb-6">
      <h2 className="text-2xl font-bold tracking-tight text-[#102b3b]">Configure sua solução institucional</h2>
      <p className="mt-1 text-sm text-slate-500">Plano base a partir de {money(enterpriseBase)} por aluno ativo/mês, incluindo uma modalidade de avaliação à escolha. Mínimo de 20 alunos. Acrescente recursos conforme a necessidade.</p>
    </div>
    <form onSubmit={quote} className="space-y-6">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="min-w-0 space-y-4">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#102b3b]"><Building2 className="size-5 text-teal-800"/> Instituição</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {field("instituicao","Nome da instituição","Ex.: Colégio Alfa","text",true,{autoComplete:"organization",maxLength:150})}
              {field("cnpj","CNPJ","00.000.000/0001-00","text",false,{inputMode:"numeric",maxLength:18})}
              <div className="sm:col-span-2">{field("institutionEmail","E-mail institucional","direcao@instituicao.com","email",true,{maxLength:254})}</div>
              {field("alunos","Número de alunos","Ex.: 450","number",true,{min:enterpriseMinimumStudents,max:100000,step:1,inputMode:"numeric"})}
              <label className="block min-w-0 text-sm font-semibold text-slate-700">CEP<input value={data.zipCode} onChange={e=>void lookupCep(e.target.value)} placeholder="00000-000" className={fieldClass} inputMode="numeric" maxLength={9} autoComplete="postal-code" disabled={busy}/>{cepState&&<span role="status" className="mt-1 block text-xs font-normal text-slate-500">{cepState}</span>}</label>
              <div className="sm:col-span-2 grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
                {field("street","Logradouro","Rua, avenida","text",false,{autoComplete:"address-line1",maxLength:160})}
                {field("number","Número","Nº","text",false,{maxLength:20})}
              </div>
              {field("neighborhood","Bairro","Bairro","text",false,{autoComplete:"address-level3",maxLength:100})}
              {field("complement","Complemento","Opcional","text",false,{autoComplete:"address-line2",maxLength:120})}
              <div className="sm:col-span-2 grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
                {field("city","Cidade","Cidade","text",false,{autoComplete:"address-level2",maxLength:100})}
                <label className="block min-w-0 text-sm font-semibold text-slate-700">UF<select value={data.state} onChange={e=>change("state",e.target.value)} className={fieldClass} autoComplete="address-level1" disabled={busy}><option value="">UF</option>{states.map(uf=><option key={uf}>{uf}</option>)}</select></label>
              </div>
            </div>
          </article>
          <article className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#102b3b]"><UserRound className="size-5 text-teal-800"/> Representante</h3>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {field("nome","Nome","Seu nome","text",true,{autoComplete:"name",maxLength:120})}
              <label className="block min-w-0 text-sm font-semibold text-slate-700">Cargo<select required value={data.cargo} onChange={e=>change("cargo",e.target.value)} className={fieldClass} autoComplete="organization-title" disabled={busy}><option value="" disabled>Selecione o cargo</option>{proposalRoles.map(role=><option key={role} value={role}>{role}</option>)}</select></label>
              {field("email","E-mail do representante","nome@instituicao.com","email",true,{autoComplete:"email",maxLength:254})}
              {field("whatsapp","WhatsApp","(00) 00000-0000","tel",true,{autoComplete:"tel",inputMode:"tel",maxLength:19})}
            </div>
          </article>
          <article className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
            <h3 className="text-lg font-bold text-[#102b3b]">Recursos desejados</h3><p className="mt-2 text-xs leading-5 text-slate-600">Escolha ao menos uma modalidade de avaliação. Uma está incluída no plano base (a partir de R$ 7); as duas juntas acrescentam R$ 3 por aluno/mês.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {visibleServices.map(option => <label key={option.id} className={"flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-4 transition "+(selected.includes(option.id)?"border-teal-300 bg-teal-50":"border-slate-200 bg-white hover:border-teal-200")}>
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={selected.includes(option.id)} disabled={busy||(enterpriseEvaluationModules.includes(option.id)&&selected.includes(option.id)&&!bothEvaluations)} onChange={()=>toggle(option.id)} className="size-4 shrink-0 accent-teal-700"/><span>{option.label}{option.description&&<span className="mt-1 block text-xs font-normal leading-5 text-slate-500">{option.description}</span>}</span></span>
                <span className="shrink-0 text-xs font-bold text-teal-800">{option.price === 0 ? (selected.includes(option.id) ? (bothEvaluations ? "Selecionado" : "Incluso") : "+ R$ 3 na dupla") : "+" + money(option.price)}</span>
              </label>)}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">A base inclui gestão de turmas, ambiente exclusivo e implantação guiada. Uma modalidade de avaliação está inclusa; selecionar ambas acrescenta R$ 3 por aluno/mês. {offerEssayAI?"Escolha uma modalidade de redação, com ou sem avaliação estimada por IA.":"A modalidade de redação oferecida nesta proposta utiliza a avaliação pela equipe pedagógica da instituição."}</p>
          </article>
        </div>
        <aside className="min-w-0 rounded-2xl bg-[#073D3B] p-6 text-white lg:sticky lg:top-24 sm:p-7">
          <h3 className="flex items-center gap-2 text-xl font-bold"><Calculator className="size-5 text-teal-300"/> Estimativa</h3>
          <p className="mt-2 text-sm text-teal-50/75">Valores por aluno ativo, sem compromisso.</p>
          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-teal-50/75">Base institucional</dt><dd>{money(enterpriseBase)}</dd></div>
            {serviceOptions.filter(o=>selected.includes(o.id)).map(o=><div className="flex justify-between gap-2" key={o.id}><dt className="text-teal-50/75">{o.label}</dt><dd className="shrink-0">{o.price === 0 ? (bothEvaluations ? "Selecionado" : "Incluso") : money(o.price)}</dd></div>)}
            {bothEvaluations&&<div className="flex justify-between gap-2"><dt className="text-teal-50/75">Duas modalidades de avaliação</dt><dd>+{money(enterpriseSecondEvaluationPrice)}</dd></div>}
            <div className="flex justify-between gap-2"><dt className="text-teal-50/75">Professores e implantação</dt><dd>Inclusos</dd></div>
          </dl>
          <div className="my-5 h-px bg-white/15"/>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-xs font-semibold text-teal-50/75">Modalidade de contratação</legend>
            {[{id:"monthly",label:"Mensal",rate:price,total:price*quantity,period:"/ mês",suffix:"/ aluno/mês"},{id:"annual",label:"Anual • com desconto",rate:annualRate,total:annualRate*quantity*12,period:"/ ano",suffix:"/ aluno/mês"}].map(option=>
              <label key={option.id} className={"block cursor-pointer rounded-xl border p-4 transition "+(billingCycle===option.id?"border-teal-200 bg-[#115853] ring-1 ring-teal-300/20":"border-white/10 bg-white/10 hover:bg-white/15")}>
                <span className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-200">{option.label}<input type="radio" name="billingCycle" value={option.id} checked={billingCycle===option.id} onChange={()=>chooseCycle(option.id)} disabled={busy} className="size-4 accent-teal-400" /></span>
                <span className="mt-2 block text-3xl font-semibold tracking-[-.035em]">{money(option.rate)} <span className="text-xs font-medium text-teal-50/75">{option.suffix}</span></span>
                {quantity>0&&<span className="mt-2 block text-xs text-slate-200">Total: {money(option.total)} {option.period}</span>}
              </label>
            )}
          </fieldset>
          <button type="submit" disabled={busy || Boolean(receipt) || cepState==="Consultando…"} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#9DEBDD] px-4 text-sm font-bold text-[#073D3B] hover:bg-teal-200 disabled:opacity-60">
            {busy ? "Enviando..." : receipt ? "Solicitação enviada" : "Enviar solicitação"}{receipt ? <CheckCircle2 className="size-4"/> : <ArrowRight className="size-4"/>}
          {busy&&<ActionSpinner label="Enviando solicitação"/>}</button>
          {error && <p role="alert" className="mt-3 rounded-lg border border-rose-300/40 bg-rose-500/15 p-3 text-xs leading-5 text-rose-100">{error}</p>}
          <p className="mt-3 text-xs leading-5 text-teal-50/75">Ao enviar, autoriza o contato sobre esta proposta pelo WhatsApp informado.</p>
        </aside>
      </div>
      {summary && <article className="min-w-0 rounded-2xl border border-teal-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-[#102b3b]">Resumo da solicitação</h3>
          <button type="button" onClick={copy} className="flex items-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-900"><Copy className="size-4"/> Copiar resumo</button>
        </div>
        <pre tabIndex={0} aria-label="Resumo da solicitação" className="mt-4 w-full whitespace-pre-wrap wrap-break-word rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans text-sm leading-6 text-slate-700">{summary}</pre>
        <p role="status" className="mt-2 text-sm text-teal-800">{copyStatus || "Solicitação registrada com sucesso."}</p>
      </article>}
    </form>
    <dialog ref={dialogRef} aria-labelledby="lead-success-title" aria-describedby="lead-success-message" className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-teal-100 bg-white p-6 text-center text-slate-900 shadow-2xl backdrop:bg-slate-950/55 sm:p-8">
      <button type="button" onClick={()=>dialogRef.current?.close()} aria-label="Fechar confirmação" className="absolute right-4 top-4 grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X className="size-5"/></button>
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-teal-50 text-teal-700"><CheckCircle2 className="size-9" aria-hidden="true"/></div>
      <h2 id="lead-success-title" className="mt-5 text-2xl font-extrabold tracking-tight text-[#102b3b]">Solicitação enviada!</h2>
      <p id="lead-success-message" className="mt-3 text-sm leading-6 text-slate-600">Recebemos suas informações. Nossa equipe entrará em contato pelo WhatsApp informado para conversar sobre a proposta.</p>
      {receipt && <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm text-teal-800"><MessageCircle className="mr-1.5 inline size-4" aria-hidden="true"/>{formatPhone(receipt.contact?.whatsapp || data.whatsapp)}</div>}
      <button type="button" autoFocus onClick={()=>dialogRef.current?.close()} className="mt-6 min-h-12 w-full rounded-xl bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800">Entendido</button>
    </dialog>
  </section>;
}
