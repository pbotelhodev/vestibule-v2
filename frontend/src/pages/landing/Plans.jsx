import { createElement, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Building2, Check, UserRound, Calculator, Copy } from "lucide-react";
import Logo from "../../components/ui/Logo.jsx";
import { userPlansData } from "../../services/userPlans.js";

const serviceOptions = [
  { id: "simulados", label: "Simulados online", price: 4, initial: true },
  { id: "relatorios", label: "Relatórios por turma", price: 3, initial: true },
  { id: "questoes", label: "Banco de questões", price: 5 },
  { id: "redacao", label: "Redação com IA", price: 7 },
];
const money = value => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const variants = {
  Free: { accent: "text-[#7C3AED]", line: "bg-[#7C3AED]", border: "border-violet-200" },
  Pro: { accent: "text-[#2563EB]", line: "bg-[#2563EB]", border: "border-blue-200" },
  Premium: { accent: "text-teal-800", line: "bg-[#14B8A6]", border: "border-teal-300" },
};
const fieldClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100";

export default function PlansPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const queryView = params.get("view");
  const view = queryView === "enterprise" || queryView === "user" ? queryView : state?.view === "enterprise" ? "enterprise" : "user";
  const selectView = next => {
    const updated = new URLSearchParams(params);
    updated.set("view", next);
    setParams(updated, { replace: true, state });
  };
  return (
    <main className="min-h-dvh bg-[#f7fbfa] text-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:gap-4 sm:px-8">
          <button type="button" aria-label="Voltar" onClick={()=>window.history.state?.idx > 0 ? navigate(-1) : navigate("/")} className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-teal-50 hover:text-teal-800"><ArrowLeft className="size-4"/><span className="hidden min-[390px]:inline">Voltar</span></button>
          <div className="flex min-w-0 justify-center [&_img]:h-auto [&_img]:max-h-12 [&_img]:max-w-35 sm:[&_img]:max-w-45"><Logo variant="teal"/></div>
          <Link to="/" className="justify-self-end text-xs font-semibold text-slate-500 hover:text-teal-800 sm:text-sm">Início</Link>
        </div>
      </header>
      <section className="relative isolate overflow-hidden border-b border-teal-100/70 bg-white px-5 pb-10 pt-12 sm:pb-12 sm:pt-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,0.13),transparent_55%)]"/>
        <div className="mx-auto max-w-3xl text-center">

          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-[#102b3b] sm:text-5xl">O próximo passo da sua evolução.</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">Escolha uma experiência de estudos para você ou uma solução personalizada para sua instituição.</p>
          <div role="group" aria-label="Tipo de plano" className="mx-auto mt-8 grid w-full max-w-sm grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
            {[[ "user", "Individual", UserRound ],["enterprise", "Institucional", Building2]].map(([key,label,Icon])=><button type="button" key={key} aria-pressed={view===key} onClick={()=>selectView(key)} className={"flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition "+(view===key?"bg-[#102b3b] text-white shadow-sm":"text-slate-600 hover:bg-teal-50 hover:text-teal-800")}>{createElement(Icon, {className:"size-4", "aria-hidden":true})}{label}</button>)}
          </div>
        </div>
      </section>
      {view === "enterprise" ? <EnterprisePlans/> : <UserPlans/>}
      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">Vestibule • Preparação com clareza e direção.</footer>
    </main>
  );
}
function UserPlans() {
  return <section className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-2xl font-bold tracking-tight text-[#102b3b]">Para seu ritmo de estudo</h2><p className="mt-1 text-sm text-slate-500">Todos os valores são mensais.</p></div></div>
    <div className="grid gap-5 lg:grid-cols-3">
      {userPlansData.map(({name,price,period,description,Icon,buttonLabel,buttonTo,features})=>{
        const color=variants[name]; const premium=name==="Premium"; const pro=name==="Pro";
        return <article key={name} className={"relative flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-white p-6 shadow-sm sm:p-7 "+color.border+(premium?" shadow-teal-900/10":pro?" ring-2 ring-blue-500/25 shadow-blue-950/10":"")}>
          <div className={"absolute inset-x-0 top-0 h-1 "+color.line}/>
          <div className={"flex items-center gap-3 "+color.accent}>{createElement(Icon, {className:"size-6", "aria-hidden":true})}<h3 className="text-xl font-bold text-[#102b3b]">{name}</h3></div>
          {pro&&<p className="mt-3 text-xs font-semibold text-[#2563EB]">Recomendado para estudar com frequência</p>}<p className="mt-4 min-h-12 text-sm leading-6 text-slate-600">{description}</p>
          <div className="my-6 flex items-baseline gap-1"><span className={"text-4xl font-extrabold tracking-tight "+color.accent}>{price}</span><span className="text-sm text-slate-500">{period}</span></div>
          <div className="border-t border-slate-100 pt-5"><p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">O que inclui</p><ul className="space-y-4 text-sm text-slate-700">{features.map(feature=><li className="flex items-start gap-3" key={feature}><Check className={"mt-0.5 size-4 shrink-0 "+color.accent}/><span>{feature}</span></li>)}</ul></div>
          <div className="mt-auto pt-8">{buttonTo?<Link to={buttonTo} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 text-sm font-bold text-white transition hover:bg-violet-800">{buttonLabel}<ArrowRight className="size-4"/></Link>:<button type="button" disabled className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold text-slate-500">{buttonLabel}</button>}</div>
        </article>;
      })}
    </div>
    <p className="mt-7 text-center text-sm text-slate-500">A contratação dos planos pagos estará disponível em breve. Você já pode criar sua conta gratuita.</p>
  </section>;
}
function EnterprisePlans() {
  const [data,setData]=useState({instituicao:"",cnpj:"",cidade:"",alunos:"",nome:"",cargo:"",email:"",whatsapp:""});
  const [selected,setSelected]=useState(()=>serviceOptions.filter(o=>o.initial).map(o=>o.id));
  const [summary,setSummary]=useState("");
  const [copyStatus,setCopyStatus]=useState("");
  const price=9+serviceOptions.filter(o=>selected.includes(o.id)).reduce((total,o)=>total+o.price,0);
  const annualRate=price*0.9;
  const quantity=Math.max(0,Math.floor(Number(data.alunos)||0));
  const change = (key,value) => {setData(prev=>({...prev,[key]:value}));setSummary("");setCopyStatus("")};
  const toggle=id=>{setSelected(prev=>prev.includes(id)?prev.filter(v=>v!==id):[...prev,id]);setSummary("");setCopyStatus("")};
  const quote=e=>{
    e.preventDefault();setCopyStatus("");
    const lines=["Estimativa institucional - Vestibule","Instituição: "+data.instituicao,"CNPJ: "+(data.cnpj||"Não informado"),"Cidade: "+(data.cidade||"Não informada"),"Alunos: "+quantity,"Representante: "+data.nome,"Cargo: "+(data.cargo||"Não informado"),"E-mail: "+data.email,"WhatsApp: "+(data.whatsapp||"Não informado"),"Serviços: Base da plataforma, Acesso para professores, Implantação guiada"+(selected.length?", "+serviceOptions.filter(o=>selected.includes(o.id)).map(o=>o.label).join(", "):""),"Mensal: "+money(price)+" por aluno; total "+money(price*quantity)+"/mês","Anual: "+money(annualRate)+" por aluno/mês; total "+money(annualRate*quantity*12)+"/ano","Estimativa local, sem envio ou compromisso comercial."];
    setSummary(lines.join("\n"));
  };
  const copy=async()=>{try{await navigator.clipboard.writeText(summary);setCopyStatus("Resumo copiado.")}catch{setCopyStatus("Selecione e copie o texto abaixo.")}};
  const field=(key,label,placeholder,type="text",required=false)=> <label className="block min-w-0 text-sm font-semibold text-slate-700">{label}<input value={data[key]} onChange={e=>change(key,e.target.value)} placeholder={placeholder} className={fieldClass} type={type} required={required} {...(type==="number"?{min:1,step:1}:{})}/></label>;
  return <section className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
    <div className="mb-6"><h2 className="text-2xl font-bold tracking-tight text-[#102b3b]">Configure sua solução institucional</h2><p className="mt-1 text-sm text-slate-500">Selecione os recursos e simule o investimento por aluno ativo.</p></div>
    <form onSubmit={quote} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-5">
        <article className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
          <h3 className="flex items-center gap-2 text-lg font-bold text-[#102b3b]"><Building2 className="size-5 text-teal-800"/> Instituição</h3><div className="mt-5 grid gap-4 sm:grid-cols-2">{field("instituicao","Nome da instituição","Ex.: Colégio Alfa","text",true)}{field("cnpj","CNPJ","00.000.000/0001-00")}{field("cidade","Cidade","Montes Claros")}{field("alunos","Número de alunos","Ex.: 450","number",true)}</div>
        </article>
        <article className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
          <h3 className="flex items-center gap-2 text-lg font-bold text-[#102b3b]"><UserRound className="size-5 text-teal-800"/> Representante</h3><div className="mt-5 grid gap-4 sm:grid-cols-2">{field("nome","Nome","Seu nome","text",true)}{field("cargo","Cargo","Coordenação")}{field("email","E-mail","nome@instituicao.com","email",true)}{field("whatsapp","WhatsApp","(00) 00000-0000","tel")}</div>
        </article>
        <article className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7"><h3 className="text-lg font-bold text-[#102b3b]">Recursos desejados</h3><div className="mt-5 grid gap-3 sm:grid-cols-2">{serviceOptions.map(option=><label key={option.id} className={"flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-4 transition "+(selected.includes(option.id)?"border-teal-300 bg-teal-50":"border-slate-200 bg-white hover:border-teal-200")}><span className="flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={selected.includes(option.id)} onChange={()=>toggle(option.id)} className="size-4 accent-teal-700"/>{option.label}</span><span className="shrink-0 text-xs font-bold text-teal-800">+{money(option.price)}</span></label>)}</div><p className="mt-4 text-xs leading-5 text-slate-500">Acesso para professores e implantação guiada inclusos.</p></article>
      </div>
      <aside className="rounded-3xl bg-[#102b3b] p-6 text-white shadow-xl shadow-teal-950/10 lg:sticky lg:top-24 sm:p-7">
        <h3 className="flex items-center gap-2 text-xl font-bold"><Calculator className="size-5 text-teal-300"/> Estimativa</h3><p className="mt-2 text-sm text-slate-300">Valores por aluno ativo, sem compromisso.</p>
        <dl className="mt-6 space-y-3 text-sm"><div className="flex justify-between gap-2"><dt className="text-slate-300">Base da plataforma</dt><dd>{money(9)}</dd></div>{serviceOptions.filter(o=>selected.includes(o.id)).map(o=><div className="flex justify-between gap-2" key={o.id}><dt className="text-slate-300">{o.label}</dt><dd>{money(o.price)}</dd></div>)}<div className="flex justify-between gap-2"><dt className="text-slate-300">Professores e implantação</dt><dd>Inclusos</dd></div></dl>
        <div className="my-5 h-px bg-white/15"/>
        <div className="space-y-3"><div className="rounded-2xl bg-white/10 p-4"><p className="text-xs font-semibold text-slate-300">Mensal</p><p className="mt-2 text-3xl font-extrabold">{money(price)} <span className="text-xs font-medium text-slate-300">/ aluno</span></p>{quantity>0&&<p className="mt-2 text-xs text-slate-300">Total: {money(price*quantity)} / mês</p>}</div><div className="rounded-2xl border border-teal-300/40 bg-teal-900/50 p-4"><p className="text-xs font-semibold text-teal-200">Anual • 10% de desconto</p><p className="mt-2 text-3xl font-extrabold">{money(annualRate)} <span className="text-xs font-medium text-teal-100">/ aluno/mês</span></p>{quantity>0&&<p className="mt-2 text-xs text-teal-100">Total: {money(annualRate*quantity*12)} / ano</p>}</div></div>
        <button type="submit" className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#14B8A6] px-4 text-sm font-bold text-slate-950 hover:bg-teal-300">Gerar resumo da proposta<ArrowRight className="size-4"/></button><p className="mt-3 text-xs leading-5 text-slate-300">O resumo é gerado aqui mesmo, sem enviar seus dados.</p>
      </aside>
      {summary&&<article className="rounded-3xl border border-teal-200 bg-white p-5 sm:p-7 lg:col-span-2"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-bold text-[#102b3b]">Resumo da estimativa</h3><button type="button" onClick={copy} className="flex items-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-900"><Copy className="size-4"/> Copiar resumo</button></div><textarea readOnly className={fieldClass+" mt-4 min-h-64"} value={summary} aria-label="Resumo da estimativa"/><p role="status" className="mt-2 text-sm text-slate-600">{copyStatus||"Nenhuma proposta foi enviada."}</p></article>}
    </form>
  </section>;
}
