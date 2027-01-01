import ActionSpinner from "../../components/ui/ActionSpinner";
import { createElement,useState,useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft,ArrowRight,CheckCircle2,Copy,Link2,TicketPercent,Wallet,ShieldCheck } from "lucide-react";
import Logo from "../../components/ui/Logo";
import Footer from "../../components/ui/Footer";
import axios from "axios";
import api from "../../services/api";
const publicApi=axios.create({baseURL:api.defaults.baseURL});
const field="mt-1.5 block min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";
const button="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-50";
const initial={name:"",email:"",username:"",password:"",channels:"",description:"",adult:false,termsAccepted:false};
const statusLabels={PENDING:"Aguardando análise",APPROVED:"Cadastro aprovado",REJECTED:"Cadastro não aprovado"};
const statusDescriptions={PENDING:"Sua solicitação está aguardando a equipe. Guarde o código de acompanhamento e consulte novamente mais tarde.",APPROVED:"Você já pode entrar na gestão com o usuário e a senha definidos no cadastro. Seu cupom e link estarão no painel.",REJECTED:"Sua solicitação não foi aprovada. Se precisar de esclarecimentos, entre em contato com a equipe."};
const highlights=[
  [Link2,"Um link só seu","Divulgue o Vestibule com um link pessoal que já leva o desconto para os planos."],
  [TicketPercent,"5% para seu público","Seu cupom oferece 5% de desconto nos planos elegíveis, conforme as regras da assinatura."],
  [Wallet,"Acompanhe seus ganhos","Consulte vendas e comissões pelo seu painel, nas condições aprovadas pela equipe."],
];
function Input({label,id,...props}){return <label className="block min-w-0 text-sm font-semibold text-slate-800" htmlFor={id}>{label}<input id={id} className={field} {...props}/></label>;}
export default function AffiliateProgram(){
  const [form,setForm]=useState(initial),[mode,setMode]=useState("apply"),[status,setStatus]=useState(null),[receipt,setReceipt]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[copied,setCopied]=useState(false);
  useEffect(()=>{document.title="Programa de divulgadores | Vestibule";},[]);
  const update=e=>setForm(prev=>({...prev,[e.target.name]:e.target.type==="checkbox"?e.target.checked:e.target.value}));
  async function submit(e){
    e.preventDefault();setError("");setBusy(true);
    try{
      const {data}=await publicApi.post("/public/affiliate-applications",form);
      setReceipt(data.receipt);setStatus(data.status);setForm(initial);setMode("receipt");
    }catch(err){setError(err.response?.data?.message||"Não foi possível enviar sua solicitação. Tente novamente.");}
    finally{setBusy(false);}
  }
  async function check(e){
    e.preventDefault();setError("");setBusy(true);
    try {const {data}=await publicApi.post("/public/affiliate-applications/status",{receipt:receipt.trim()});setStatus(data.status);}
    catch(err){setStatus(null);setError(err.response?.data?.message||"Não foi possível consultar a solicitação.");}
    finally{setBusy(false);}
  }
  const changeMode=()=>{setMode(mode==="apply"?"receipt":"apply");setStatus(null);setError("");};
  async function copy(){try{await navigator.clipboard.writeText(receipt);setCopied(true);}catch{setCopied(false);}}
  return <>
    <header className="border-b border-slate-100 bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8"><Link to="/" aria-label="Vestibule, página inicial" className="w-36"><Logo variant="teal"/></Link><Link to="/staff/login" className="text-sm font-semibold text-teal-800 hover:underline">Já sou divulgador</Link></div></header>
    <main className="bg-[#f5f9f8] px-5 py-10 sm:px-8 lg:py-16">
      <div className="mx-auto grid max-w-6xl items-start gap-8 lg:grid-cols-[.86fr_1.14fr] lg:gap-10">
        <section className="relative overflow-hidden rounded-3xl bg-[#073D3B] p-7 text-white sm:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full border-2 border-white/10 shadow-[0_0_0_40px_rgba(255,255,255,.035),0_0_0_80px_rgba(255,255,255,.025)]"/>
          <div className="relative"><Link to="/" className="inline-flex items-center gap-2 text-sm text-teal-100 hover:text-white"><ArrowLeft size={16}/>Voltar ao início</Link>
          <p className="mt-10 text-sm font-semibold text-[#9DEBDD]">Programa de divulgadores</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Seu alcance pode transformar estudos em oportunidades.</h1>
          <p className="mt-5 text-base leading-7 text-teal-50/80">Participe do programa de divulgação do Vestibule. Indique uma plataforma de preparação a quem quer evoluir e acompanhe as comissões sobre vendas elegíveis.</p>
          <div className="mt-8 space-y-5 border-t border-white/15 pt-7">{highlights.map(([Icon,title,desc])=><div key={title} className="flex gap-4">{createElement(Icon,{size:22,className:"mt-1 shrink-0 text-[#9DEBDD]"})}<div><h2 className="font-bold">{title}</h2><p className="mt-1 text-sm leading-6 text-teal-50/75">{desc}</p></div></div>)}</div>
          <p className="mt-8 flex items-start gap-2 rounded-xl border border-white/15 bg-white/5 p-3.5 text-xs leading-5 text-teal-50/80"><ShieldCheck size={17} className="shrink-0"/>A participação é gratuita, exclusiva para maiores de 18 anos e depende de aprovação. Não há garantia de ganhos.</p>
          </div>
        </section>
        <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#102b3b]">{mode==="apply"?"Quero divulgar":"Acompanhar minha inscrição"}</h2>
            <button type="button" onClick={changeMode} className="text-xs font-bold text-teal-800 hover:underline">{mode==="apply"?"Já me inscrevi":"Nova inscrição"}</button>
          </div>
          {error&&<p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {mode==="apply"?<form onSubmit={submit} className="mt-5 space-y-4">
            <Input label="Nome completo" id="affiliate-name" autoComplete="name" name="name" required maxLength={180} value={form.name} onChange={update} placeholder="Seu nome"/>
            <Input label="E-mail para contato" id="affiliate-email" type="email" autoComplete="email" name="email" required maxLength={254} value={form.email} onChange={update} placeholder="voce@email.com"/>
            <div className="grid gap-4 sm:grid-cols-2"><Input label="Usuário de acesso" id="affiliate-user" name="username" autoComplete="username" autoCapitalize="none" required minLength={3} maxLength={64} value={form.username} onChange={update} placeholder="seu_usuario"/><Input label="Crie uma senha" id="affiliate-password" type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={72} value={form.password} onChange={update} placeholder="Mínimo 8 caracteres"/></div>
            <Input label="Canal de divulgação" id="affiliate-channels" name="channels" required maxLength={500} value={form.channels} onChange={update} placeholder="@perfil ou endereço público"/>
            <label className="block text-sm font-semibold text-slate-800" htmlFor="affiliate-description">Conte um pouco sobre seu público (opcional)<textarea id="affiliate-description" name="description" value={form.description} onChange={update} maxLength={800} rows={3} className={field} placeholder="Temas, região e tipo de conteúdo"/></label>
            <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-700"><label className="flex items-start gap-3"><input className="mt-0.5 size-4 shrink-0 accent-teal-700" type="checkbox" name="adult" required checked={form.adult} onChange={update}/>Confirmo que tenho 18 anos ou mais.</label><label className="flex items-start gap-3"><input className="mt-0.5 size-4 shrink-0 accent-teal-700" type="checkbox" name="termsAccepted" required checked={form.termsAccepted} onChange={update}/><span>Aceito os <Link to="/termos-e-privacidade" target="_blank" className="font-bold text-teal-800 underline">termos e a política de privacidade</Link>. Comprometo-me a divulgar de forma transparente, identificar conteúdo publicitário, não enviar mensagens indesejadas e não prometer resultados garantidos, respeitando dados pessoais e direitos de terceiros.</span></label></div>
            <button disabled={busy||!form.adult||!form.termsAccepted} className={button+" w-full"}>{busy?"Enviando…":"Enviar inscrição"}<ArrowRight size={18}/>{busy&&<ActionSpinner label="Enviando solicitação"/>}</button>
            <p className="text-center text-xs leading-5 text-slate-500">Seu acesso será liberado somente após análise e aprovação da administração.</p>
          </form>:<form onSubmit={check} className="mt-6 space-y-4">
            {status&&<div role="status" className="rounded-2xl border border-teal-200 bg-teal-50 p-5"><CheckCircle2 className="text-teal-800" size={24}/><h3 className="mt-2 text-lg font-bold text-teal-900">{statusLabels[status]}</h3><p className="mt-2 text-sm leading-6 text-teal-800">{statusDescriptions[status]}</p></div>}
            <label className="block text-sm font-semibold text-slate-800" htmlFor="affiliate-receipt">Código privado de acompanhamento<input id="affiliate-receipt" type="text" autoComplete="off" spellCheck={false} required value={receipt} onChange={e=>{setReceipt(e.target.value);setStatus(null);setCopied(false);}} className={field} placeholder="Cole o código recebido ao se inscrever"/></label>
            {receipt&&<button type="button" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800" onClick={copy}><Copy size={16}/>{copied?"Código copiado":"Copiar código"}</button>}
            <button disabled={busy} className={button+" w-full"}>{busy?"Consultando…":"Consultar status"}</button>
            {status==="APPROVED"&&<Link to="/staff/login" className={button+" w-full"}>Entrar na área de divulgadores<ArrowRight size={18}/></Link>}
          </form>}
        </section>
      </div>
    </main>
    <Footer/>
  </>;
}
