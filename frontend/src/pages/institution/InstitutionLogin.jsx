import Loading from "../../components/ui/Loading";
import { createElement, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Building2, Eye, EyeOff, ShieldCheck, GraduationCap, Users, FileCheck2 } from "lucide-react";
import Logo from "../../components/ui/Logo";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import InstitutionLoginMode from "./InstitutionLoginMode";
import {useInstitutionTenant} from "./institutionTenantContext";
import { getInstitutionToken, institutionLogin, institutionError } from "./institutionAuth";

const input = "block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";
export default function InstitutionLogin(){
  const navigate=useNavigate(),tenant=useInstitutionTenant();
  const [code,setCode]=useState(tenant?.code||""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  useEffect(()=>{document.title="Instituições | Vestibule";if(getInstitutionToken())navigate("/instituicao",{replace:true});},[navigate]);
  async function submit(event){
    event.preventDefault();if(busy)return;setBusy(true);setError("");
    try{await institutionLogin({code:tenant?.code||code.trim(),email:email.trim().toLowerCase(),password});setPassword("");navigate("/instituicao",{replace:true});}
    catch(e){setError(institutionError(e));}finally{setBusy(false);}
  }
  if(busy)return <Loading label="Entrando na instituição"/>;
  return <main className="min-h-dvh bg-white text-slate-950 lg:grid lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]">
    <aside className="relative isolate hidden overflow-hidden bg-[var(--inst-dark,#073D3B)] px-12 py-12 text-white lg:flex lg:flex-col xl:px-16 2xl:px-20">
      <BrandMotionLines dark className="-z-10"/>
      <Link to="/" className="flex w-fit items-center gap-2 text-sm font-medium text-teal-50/80 hover:text-white"><ArrowLeft size={16}/> Página inicial</Link>
      <div className="my-auto pb-12">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-300/25 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-teal-100"><Building2 size={16}/> Vestibule Instituições</div>
        <h2 className="max-w-xl text-4xl font-extrabold tracking-[-.04em] lg:text-5xl xl:text-6xl">Educação conectada, gestão que transforma.</h2>
        <p className="mt-6 max-w-md text-base leading-7 text-teal-50/80">Centralize sua equipe, alunos e simulados em um ambiente com a identidade da sua instituição.</p>
        <div className="mt-10 grid max-w-lg grid-cols-2 gap-3 xl:grid-cols-3">{[[Users,"Equipe"],[GraduationCap,"Estudantes"],[FileCheck2,"Simulados"]].map(([Icon,label])=><div key={label} className="rounded-2xl border border-white/15 bg-white/[.06] p-4 backdrop-blur">{createElement(Icon,{className:"size-5 text-teal-200"})}<span className="mt-4 block text-sm font-semibold">{label}</span></div>)}</div>
      </div>
      <p className="text-xs font-medium text-teal-50/65">Vestibule • Ambiente institucional seguro</p>
    </aside>
    <section className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 sm:py-8 lg:px-12 xl:px-20">
      <header className="mx-auto flex w-full max-w-[440px] min-w-0 items-center justify-between gap-3">
        <div className="[&_img]:max-h-12 [&_img]:max-w-38 [&_img]:object-contain">{tenant?.logo?<img src={tenant.logo} alt={tenant.name} className="max-h-12 max-w-40 object-contain" referrerPolicy="no-referrer"/>:<Logo variant="teal"/>}</div>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-teal-800 lg:hidden"><ArrowLeft size={16}/> Voltar</Link>
      </header>
      <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10">
        {tenant?<p className="mb-2 text-sm font-semibold text-[var(--inst-primary,#087E76)]">{tenant.name}</p>:<span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800"><ShieldCheck size={15}/> Acesso institucional</span>}
        <h1 className="text-[30px] font-extrabold leading-tight tracking-[-.045em] text-[#102b3b] sm:text-[42px]">{tenant?"Entre como colaborador":"Sua instituição."}</h1>
        <p className="mt-3 text-[15px] leading-6 text-slate-500">{tenant?"Use o e-mail e a senha de master, gestor ou professor.":"Informe o código da instituição e suas credenciais de gestor ou professor."}</p>
        {tenant&&<InstitutionLoginMode/>}
        <form onSubmit={submit} className="mt-6 space-y-5">
          {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</p>}
          {!tenant&&<label className="block space-y-2 text-sm font-semibold text-slate-800">Código institucional<input className={input} autoComplete="organization" autoCapitalize="none" spellCheck={false} maxLength={120} required readOnly={!!tenant} value={code} onChange={e=>setCode(e.target.value)} placeholder="Código fornecido à sua instituição"/></label>}
          <label className="block space-y-2 text-sm font-semibold text-slate-800">E-mail<input className={input} type="email" autoComplete="username" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@instituicao.com.br"/></label>
          <div>
            <label htmlFor="institution-login-password" className="block text-sm font-semibold text-slate-800">Senha</label>
            <div className="relative mt-2"><input id="institution-login-password" className={input+" pr-12"} type={show?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Sua senha"/><button type="button" onClick={()=>setShow(v=>!v)} aria-label={show?"Ocultar senha":"Mostrar senha"} aria-pressed={show} className="absolute inset-y-0 right-1 grid w-10 place-items-center rounded-lg text-slate-500 hover:text-teal-800">{show?<EyeOff size={20}/>:<Eye size={20}/>}</button></div>
          </div>
          <button type="submit" disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--inst-accent,#087E76)] px-4 text-[15px] font-bold text-[var(--inst-accent-fg,#FFFFFF)] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70">{busy?"Entrando…":"Entrar como colaborador"}<ArrowRight size={16}/></button>
        </form>
        <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs leading-5 text-slate-600">Sem acesso? Procure o administrador da sua instituição para obter suas credenciais.</div>
        {!tenant&&<p className="mt-7 text-center text-sm text-slate-500">É estudante? <Link to="/login" className="font-semibold text-teal-800 hover:underline">Acesse a área do aluno</Link></p>}
      </div>
      <footer className="mx-auto w-full max-w-xl border-t border-slate-100 pt-4 text-center text-xs text-slate-400 sm:text-left">Vestibule • Seu acesso individual permanece independente.</footer>
    </section>
  </main>;
}