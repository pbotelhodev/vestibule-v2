import { createElement, useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Building2, Check,
  ChevronLeft, ChevronRight, CircleHelp, ClipboardList, Copy, FileText, LayoutDashboard, LoaderCircle,
  LogOut, Megaphone, Pencil, Plus, Search, ShieldCheck, TicketPercent, Users, UserRound,
  Wallet, X, Menu, BookOpenCheck,
} from "lucide-react";
import { staffApi as api, getStaffSessionToken, staffLogout } from "../../services/staffAuth";
import StaffSimulations from "./StaffSimulations";
import SupportPage from "./SupportPage";
import InstitutionDetail from "./InstitutionDetail";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import VestibuleLogo from "../../assets/vestibule-logo-green.png";

const panel = "min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6";
const field = "w-full min-w-0 min-h-11 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-50 disabled:text-slate-500";
const primary = "inline-flex cursor-pointer min-h-11 items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#06655f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex cursor-pointer min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-40";
const roles = {ADMIN:"Administrador", SALES:"Comercial", AFFILIATE:"Divulgador", CONTENT:"Conteúdo"};
const statuses = {ACTIVE:"Ativo",PENDING:"Pendente",SUSPENDED:"Suspenso",PENDING_CONTACT:"Aguardando contato",CONTACTED:"Contatado",CLOSED:"Encerrado",CONFIRMED:"Confirmado",REFUNDED:"Estornado"};
const plans = {FREE:"Free",PRO:"Pro",PREMIUM:"Premium"};
const salesRoles = ["SALES","AFFILIATE"];
const groups = [
  { label:"Principal", tabs:[{id:"overview",label:"Visão geral",Icon:LayoutDashboard,roles:["ADMIN","CONTENT","SALES"]}] },
  { label:"Gestão", tabs:[
    {id:"users",label:"Usuários",Icon:Users,roles:["ADMIN","SALES"]},
    {id:"institutions",label:"Instituições",Icon:Building2,roles:["ADMIN","SALES"]},
    {id:"support",label:"Chamados",Icon:CircleHelp,roles:["ADMIN","SALES"]},
    {id:"simulations",label:"Simulados",Icon:ClipboardList,roles:["ADMIN","CONTENT"]},
    {id:"attempts",label:"Tentativas",Icon:Activity,roles:["ADMIN"]},
  ]},
  { label:"Equipe", tabs:[
    {id:"commercial",label:"Comercial",Icon:UserRound,roles:["ADMIN"]},
    {id:"affiliates",label:"Divulgadores",Icon:Megaphone,roles:["ADMIN"]},
    {id:"content",label:"Equipe de conteúdo",Icon:BookOpenCheck,roles:["ADMIN"]},
  ]},
  { label:"Financeiro", tabs:[
    {id:"commissions",label:"Cupons e comissões",Icon:Wallet,roles:["ADMIN"]},
    {id:"my-sales",label:"Meu cupom e ganhos",Icon:TicketPercent,roles:["SALES","AFFILIATE"]},
  ]},
  { label:"Sistema", tabs:[{id:"audit",label:"Auditoria",Icon:FileText,roles:["ADMIN"]}] }
];
const fmtDate = value => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(+d) ? "—" : d.toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"});
};
const fmtMoney = value => Number.isFinite(Number(value)) && value != null ? (Number(value)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}) : "—";
const fmtRate = value => value == null ? "—" : (Number(value)/100).toLocaleString("pt-BR",{maximumFractionDigits:2})+"%";
const clean = v => String(v??"").trim();
const percentBps = v => Math.round(Number(v)*100);
const initialLetters = name => clean(name).split(/\s+/).filter(Boolean).slice(0,2).map(v=>v[0].toUpperCase()).join("")||"V";
const errText = e => typeof e?.response?.data?.message === "string" ? e.response.data.message : typeof e?.response?.data?.error === "string"?e.response.data.error:"Não foi possível concluir a solicitação. Tente novamente.";
function Badge({value}) {
  const color = ["ACTIVE","CONTACTED","CONFIRMED","PREMIUM",true].includes(value)?"bg-teal-50 text-teal-800":
    ["SUSPENDED","REFUNDED",false].includes(value)?"bg-rose-50 text-rose-800":
    ["PENDING","PENDING_CONTACT"].includes(value)?"bg-amber-50 text-amber-800":
    value==="PRO"?"bg-blue-50 text-blue-700":value==="FREE"?"bg-violet-50 text-violet-700":
    "bg-slate-100 text-slate-700";
  return <span className={"inline-flex whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold "+color}>{typeof value==="boolean"?(value?"Ativo":"Inativo"):statuses[value]||roles[value]||plans[value]||value||"—"}</span>;
}
function Header({title,subtitle,children}) {
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="min-w-0"><h1 className="text-[clamp(1.65rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-.04em] text-[#17332f]">{title}</h1>{subtitle&&<p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">{subtitle}</p>}</div>{children}</header>;
}
function Notice({kind="error",children}) {
  return <div role={kind==="error"?"alert":"status"} className={"my-3 rounded-xl border px-4 py-3 text-sm leading-relaxed "+(kind==="error"?"border-rose-200 bg-rose-50 text-rose-800":"border-teal-200 bg-teal-50 text-teal-900")}>{children}</div>;
}
function Empty({children}) {
  return <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center"><p className="text-sm leading-relaxed text-slate-500">{children}</p></div>;
}
function Busy() {
  return <div role="status" className="flex min-h-28 items-center justify-center gap-2 rounded-xl bg-slate-50/70 p-5 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin text-teal-700"/>Carregando dados…</div>;
}
function useRequest(path,params) {
  const [result,setResult]=useState(null),[version,setVersion]=useState(0);
  const query=JSON.stringify(params||{});
  const requestKey=JSON.stringify([path,query,version]);
  useEffect(()=>{
    let alive=true;
    api.get(path,{params:JSON.parse(query)}).then(r=>{if(alive)setResult({key:requestKey,data:r.data,error:""});}).catch(e=>{if(alive)setResult({key:requestKey,data:null,error:errText(e)});});
    return ()=>{alive=false;};
  },[path,query,requestKey]);
  const current=result?.key===requestKey;
  return {data:current?result.data:null,loading:!current,error:current?result.error:"",reload:()=>setVersion(n=>n+1)};
}
function useList(path,filters={}) {
  const [input,setInput]=useState(""),[query,setQuery]=useState(""),[page,setPage]=useState(1);
  const request=useRequest(path,{...filters,search:query,...(path==="/staff/audit"?{query}:{}),page,pageSize:20});
  return {...request,input,setInput,page,query,setPage,search:()=>{setQuery(input.trim());setPage(1);},clear:()=>{setInput("");setQuery("");setPage(1);}};
}
function SearchBar({list,placeholder}) {
  return <form onSubmit={e=>{e.preventDefault();list.search();}} className="flex min-w-0 flex-wrap items-center gap-2">
    <label className="relative min-w-[160px] flex-1"><span className="sr-only">Pesquisa</span><Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400"/><input type="search" className={field+" pl-10"} value={list.input} placeholder={placeholder} onChange={e=>list.setInput(e.target.value)}/></label>
    <button className={primary}>Buscar</button>{(list.input||list.query)&&<button type="button" className={secondary} onClick={list.clear}>Limpar</button>}
  </form>;
}
function Pager({list,total=list.data?.total}) {
  const max=Math.max(1,Math.ceil((total||0)/(Number(list.data?.pageSize)||20)));
  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><span className="text-xs font-medium text-slate-500">{total??0} registro(s) · página {list.page} de {max}</span><div className="flex gap-2"><button className={secondary} type="button" aria-label="Página anterior" disabled={list.page<=1||list.loading} onClick={()=>list.setPage(p=>p-1)}><ChevronLeft className="size-4"/></button><button className={secondary} type="button" aria-label="Próxima página" disabled={list.page>=max||list.loading} onClick={()=>list.setPage(p=>p+1)}><ChevronRight className="size-4"/></button></div></div>;
}
function ListState({list,children}) {
  if(list.loading)return <Busy/>;
  if(list.error)return <Notice>{list.error} <button type="button" onClick={list.reload} className="font-bold underline">Tentar novamente</button></Notice>;
  return children;
}
function Table({columns,items,render,keyFn=x=>x.id,empty="Nenhum registro encontrado."}) {
  if(!items?.length)return <Empty>{empty}</Empty>;
  return <div className="w-full overflow-x-auto rounded-xl border border-slate-100"><table className="w-full min-w-[620px] border-collapse text-left text-sm"><thead className="bg-[#f5f9f8]"><tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[.09em] text-slate-500">{columns.map(c=><th scope="col" key={c} className="whitespace-nowrap px-4 py-3.5">{c}</th>)}</tr></thead><tbody>{items.map(x=><tr key={keyFn(x)} className="border-b border-slate-100 align-middle last:border-0 hover:bg-slate-50/60">{render(x)}</tr>)}</tbody></table></div>;
}
const td="px-4 py-4 text-slate-700";
function person(x){return x?.student??x?.user??x??{};}
function Avatar({name,small=false}){
  return <span aria-hidden="true" className={(small?"size-9 text-xs":"size-10 text-sm")+" grid flex-none place-items-center rounded-full border border-teal-100 bg-gradient-to-br from-teal-50 to-emerald-100 font-bold text-teal-800"}>{initialLetters(name)}</span>;
}
function Person({value}){
  const x=person(value);
  return <div className="flex min-w-44 items-center gap-3"><Avatar small name={x.name}/><div className="min-w-0"><p className="font-semibold text-slate-900">{x.name||"—"}</p><p className="mt-1 break-all text-xs text-slate-500">{x.email?.endsWith(".invalid")?"Conta interna":x.email||"—"}</p></div></div>;
}
function Label({label,children,span=false}){
  return <label className={"min-w-0 text-sm font-semibold text-slate-700 "+(span?"sm:col-span-2":"")}>{label}<div className="mt-1.5">{children}</div></label>;
}
function FormModal({title,subtitle,onClose,children}){
  useEffect(()=>{
    const onKey=e=>{if(e.key==="Escape")onClose();};
    const prev=document.body.style.overflow; document.body.style.overflow="hidden";
    document.addEventListener("keydown",onKey);
    return()=>{document.body.style.overflow=prev;document.removeEventListener("keydown",onKey);};
  },[onClose]);
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section role="dialog" aria-modal="true" aria-labelledby="staff-form-title" className="w-full max-w-[660px] max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
    <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-100 bg-white p-5 sm:p-6"><div><h2 id="staff-form-title" className="text-xl font-semibold tracking-tight text-[#17332f]">{title}</h2>{subtitle&&<p className="mt-1 text-sm leading-relaxed text-slate-500">{subtitle}</p>}</div><button type="button" className={secondary+" !min-h-9 !px-2.5"} onClick={onClose} aria-label="Fechar formulário"><X className="size-4"/></button></header>
    {children}
  </section></div>;
}
function FormActions({onClose,busy,create,update="Salvar alterações",createLabel="Cadastrar"}) {
  return <footer className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" className={secondary} disabled={busy} onClick={onClose}>Cancelar</button><button className={primary} disabled={busy}>{busy?<><LoaderCircle className="size-4 animate-spin"/>Salvando…</>:create?createLabel:update}</button></footer>;
}
function StatGrid({items}){
  if(!items.length)return null;
  const columnCount=items.length===1?"grid-cols-1":items.length===2?"grid-cols-2":items.length%3===0?"grid-cols-2 xl:grid-cols-3":"grid-cols-2 xl:grid-cols-4";
  return <div className={"grid gap-3 sm:gap-4 "+columnCount}>{items.map((item,index)=>{
    const Tag=item.onClick?"button":"article";
    return <Tag key={item.label} {...(item.onClick?{type:"button",onClick:item.onClick}:{})} className={"group min-w-0 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm shadow-slate-900/[.03] transition sm:p-5 "+(item.onClick?"cursor-pointer hover:border-teal-300 hover:shadow-md":"")+(items.length>1&&items.length%2===1&&index===items.length-1?" col-span-2 xl:col-span-1":"")}>
      <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-500 sm:text-sm">{item.label}</p>{item.Icon&&<item.Icon className="size-[17px] shrink-0 text-teal-700"/>}</div><strong className="mt-3 block break-words text-2xl font-semibold tracking-[-.045em] text-[#17332f] sm:text-[1.8rem]">{item.value}</strong>{item.note&&<p className="mt-2 text-xs leading-relaxed text-slate-500">{item.note}</p>}
    </Tag>;
  })}</div>;
}
function Overview({staff,onTab}){
  const q=useRequest("/staff/overview");
  const all=staff.role==="ADMIN",commercial=staff.role==="SALES";
  const names=[
    ["users","Usuários",Users,"users"],["institutions","Instituições",Building2,"institutions"],["leads","Solicitações",UserRound,"institutions"],["simulations","Simulados",ClipboardList,"simulations"],["published","Publicados",BadgeCheck,"simulations"],["attempts","Tentativas",Activity,"attempts"],["collaborators","Colaboradores",Users,"commercial"],["sales","Comerciais",UserRound,"commercial"],["affiliates","Divulgadores",Megaphone,"affiliates"],["content","Conteúdo",BookOpenCheck,"content"],["openSupport","Chamados em aberto",CircleHelp,"support"]
  ];
  let actions=all?[["Novo usuário","Cadastre um aluno e configure o acesso.","users",Users],["Cadastrar instituição","Gerencie instituições e solicitações.","institutions",Building2],["Gerenciar equipe","Organize comercial, divulgação e conteúdo.","commercial",Megaphone],["Novo simulado","Organize as avaliações da plataforma.","simulations",ClipboardList],["Chamados","Consulte e registre atendimentos.","support",CircleHelp],["Comissões","Acompanhe os pagamentos confirmados.","commissions",Wallet]]:commercial?[["Instituições","Gerencie a operação institucional.","institutions",Building2],["Usuários","Consulte e cadastre estudantes.","users",Users],["Chamados","Organize os atendimentos.","support",CircleHelp],["Meu cupom","Consulte conversões e comissões.","my-sales",TicketPercent]]:[["Simulados","Crie e acompanhe as avaliações.","simulations",ClipboardList]];
  return <>
    <Header title={"Olá, "+(staff.student?.name?.split(" ")[0]||staff.username||"colaborador")+"."} subtitle="Aqui está o panorama da sua operação no Vestibule."/>
    <section className="relative isolate overflow-hidden rounded-[24px] bg-[#073D3B] p-7 text-white shadow-md shadow-teal-950/10 sm:p-9"><BrandMotionLines dark className="opacity-90"/><div className="relative max-w-xl"><div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-100"><span className="size-1.5 rounded-full bg-[#9DEBDD]"/>{roles[staff.role]}</div><h2 className="text-[clamp(1.75rem,4vw,2.7rem)] font-semibold leading-[1.05] tracking-[-.055em]">{all?<>O controle da operação<br/>em <span className="text-[#9DEBDD]">um único lugar.</span></>:commercial?<>Conexões que viram<br/><span className="text-[#9DEBDD]">oportunidades.</span></>:<>Conteúdo que gera<br/><span className="text-[#9DEBDD]">evolução.</span></>}</h2><p className="mt-4 max-w-md text-sm leading-relaxed text-teal-50/75">{all?"Acompanhe usuários, instituições, colaboradores e avaliações com dados da plataforma.":commercial?"Atenda estudantes e instituições, acompanhe chamados e consulte suas conversões por cupom.":"Organize o catálogo de avaliações e acompanhe as publicações."}</p></div></section>
    <section className="mt-7"><h2 className="mb-3 text-base font-semibold tracking-tight text-[#17332f]">Números da operação</h2><ListState list={q}><StatGrid items={names.filter(([key])=>typeof q.data?.totals?.[key]==="number").map(([key,label,Icon,tab])=>({label,Icon,value:Number(q.data.totals[key]).toLocaleString("pt-BR"),onClick:()=>onTab(tab)}))}/></ListState></section>
    <section className={panel+" mt-6"}><h2 className="text-base font-semibold text-[#17332f]">Atalhos de gestão</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{actions.map(([title,description,tab,Icon])=><button key={title} type="button" onClick={()=>onTab(tab)} className="group flex cursor-pointer items-center gap-3 rounded-xl border border-slate-100 p-3.5 text-left transition hover:border-teal-200 hover:bg-teal-50/50">{createElement(Icon,{className:"size-5 flex-none text-teal-700"})}<span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-800">{title}</span><span className="mt-1 block text-xs leading-relaxed text-slate-500">{description}</span></span><ArrowUpRight className="size-4 shrink-0 text-slate-400 transition group-hover:text-teal-700"/></button>)}</div></section>
  </>;
}
function UserEditor({user,staffRole,onClose,onSaved}){
  const create=!user,admin=staffRole==="ADMIN";
  const [name,setName]=useState(user?.name||""),[nickname,setNickname]=useState(user?.nickname||""),[email,setEmail]=useState(user?.email||""),[phone,setPhone]=useState(user?.phone||""),[password,setPassword]=useState(""),[status,setStatus]=useState(user?.status||"ACTIVE"),[plan,setPlan]=useState(user?.planActive||"FREE"),[expiry,setExpiry]=useState(user?.planExpiresAt?String(user.planExpiresAt).slice(0,10):""),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function save(e){
    e.preventDefault();if(busy)return;setBusy(true);setError("");
    try{
      const iso=expiry?(expiry===String(user?.planExpiresAt||"").slice(0,10)?user.planExpiresAt:new Date(expiry+"T23:59:59-03:00").toISOString()):null;
      const data={name:clean(name),nickname:clean(nickname)||null,phone:clean(phone)||null,...(create||admin?{email:clean(email)}:{}),...(admin?{status,planActive:plan,planExpiresAt:iso}:{})};
      if(create)await api.post("/staff/users",{...data,password});
      else await api.patch("/staff/users/"+encodeURIComponent(user.id),data);
      setPassword("");onSaved(create?"Usuário cadastrado.":"Conta atualizada.");
    }catch(e){setError(errText(e));}finally{setBusy(false);}
  }
  return <FormModal title={create?"Cadastrar usuário":"Editar usuário"} subtitle={create?"Configure o acesso inicial de um novo aluno.":"Atualize os dados e as permissões da conta selecionada."} onClose={onClose}><form className="p-5 sm:p-6" onSubmit={save}>
    <div className="grid gap-4 sm:grid-cols-2">
      <Label label="Nome completo" span><input required minLength={2} maxLength={120} className={field} value={name} onChange={e=>setName(e.target.value)} placeholder="Nome e sobrenome"/></Label>
      <Label label="E-mail"><input required type="email" disabled={!create&&!admin} className={field} value={email} onChange={e=>setEmail(e.target.value)} placeholder="nome@exemplo.com"/></Label>
      <Label label="Apelido"><input className={field} value={nickname} onChange={e=>setNickname(e.target.value)} maxLength={60} placeholder="Como prefere ser chamado"/></Label>
      <Label label="Telefone"><input type="tel" className={field} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="(00) 00000-0000"/></Label>
      {create&&<Label label="Senha inicial"><input required type="password" minLength={8} maxLength={72} autoComplete="new-password" className={field} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Mínimo de 8 caracteres"/></Label>}
      <Label label="Status"><select disabled={!admin} className={field} value={status} onChange={e=>setStatus(e.target.value)}>{["ACTIVE","PENDING","SUSPENDED"].map(s=><option key={s} value={s}>{statuses[s]}</option>)}</select></Label>
      <Label label="Plano"><select disabled={!admin} className={field} value={plan} onChange={e=>{setPlan(e.target.value);if(e.target.value==="FREE")setExpiry("");}}>{Object.keys(plans).map(p=><option key={p} value={p}>{plans[p]}</option>)}</select></Label>
      <Label label="Validade do plano"><input className={field} type="date" disabled={!admin||plan==="FREE"} value={expiry} onChange={e=>setExpiry(e.target.value)}/></Label>
    </div><p className="mt-4 text-xs leading-relaxed text-slate-500">{admin?"O plano definido aqui é uma concessão administrativa. Não gera cobrança ou comissão.":create?"Novos estudantes cadastrados pelo comercial começam com o plano Free ativo.":"O comercial pode atualizar nome, apelido e telefone. Alterações de e-mail, plano e status exigem administração."}</p>{error&&<Notice>{error}</Notice>}<FormActions onClose={onClose} busy={busy} create={create} createLabel="Cadastrar usuário"/>
  </form></FormModal>;
}
function UsersView({staffRole}){
  const list=useList("/staff/users");const [editor,setEditor]=useState(null),[message,setMessage]=useState("");
  return <><Header title="Usuários" subtitle={staffRole==="ADMIN"?"Consulte e gerencie as contas dos estudantes, seus planos e status.":"Cadastre estudantes no plano Free e atualize os dados de contato para o atendimento."}><button type="button" className={primary} onClick={()=>setEditor({create:true})}><Plus className="size-4"/>Cadastrar usuário</button></Header>
    <section className={panel}><div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div className="min-w-0 flex-1"><h2 className="font-semibold text-[#17332f]">Base de alunos</h2><p className="mt-1 text-xs text-slate-500">{list.data?.total??"—"} contas cadastradas</p></div><div className="min-w-0 w-full sm:max-w-md"><SearchBar list={list} placeholder="Nome ou e-mail"/></div></div>
    {message&&<Notice kind="success">{message}</Notice>}<ListState list={list}><Table columns={["Usuário","Status","Plano","Cadastro","Ações"]} items={list.data?.items} render={u=><><td className={td}><Person value={u}/></td><td className={td}><Badge value={u.status}/></td><td className={td}><Badge value={u.planActive}/><p className="mt-1 text-xs text-slate-500">{u.planExpiresAt?fmtDate(u.planExpiresAt):"Sem validade informada"}</p></td><td className={td+" whitespace-nowrap text-xs"}>{fmtDate(u.createdAt)}</td><td className={td}><button type="button" className={secondary} onClick={()=>{setEditor(u);setMessage("");}}><Pencil className="size-3.5"/>Editar</button></td></>}/><Pager list={list}/></ListState></section>
    {editor&&<UserEditor key={editor.id||"new"} user={editor.create?null:editor} staffRole={staffRole} onClose={()=>setEditor(null)} onSaved={msg=>{setMessage(msg);setEditor(null);list.reload();}}/>}</>;
}
function InstitutionEditor({item,onSaved,onClose}){
  const create=!item;
  const [name,setName]=useState(item?.name||""),[email,setEmail]=useState(item?.email||""),[code,setCode]=useState(item?.institutionCode||""),[status,setStatus]=useState(item?.status||"ACTIVE"),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function submit(e){e.preventDefault();if(busy)return;setBusy(true);setError("");try{
    const data={name:clean(name),email:clean(email),...(clean(code)?{institutionCode:clean(code)}:{})};
    if(create)await api.post("/staff/institutions",data);else await api.patch("/staff/institutions/"+encodeURIComponent(item.id),{...data,status});onSaved(create?"Instituição cadastrada.":"Instituição atualizada.");
  }catch(e){setError(errText(e));}finally{setBusy(false);}}
  return <FormModal title={create?"Cadastrar instituição":"Editar instituição"} subtitle="O código institucional permite vincular alunos à instituição." onClose={onClose}><form onSubmit={submit} className="p-5 sm:p-6"><div className="grid gap-4 sm:grid-cols-2">
    <Label label="Nome da instituição" span><input required className={field} value={name} onChange={e=>setName(e.target.value)} placeholder="Nome da escola ou cursinho"/></Label>
    <Label label="E-mail institucional"><input required type="email" className={field} value={email} onChange={e=>setEmail(e.target.value)}/></Label>
    <Label label="Código institucional"><input className={field+" uppercase"} value={code} onChange={e=>setCode(e.target.value)} placeholder={create?"Gerado se vazio":"Código de vínculo"} maxLength={64}/></Label>
    {!create&&<Label label="Status"><select className={field} value={status} onChange={e=>setStatus(e.target.value)}>{["ACTIVE","PENDING","SUSPENDED"].map(s=><option key={s} value={s}>{statuses[s]}</option>)}</select></Label>}
    </div><p className="mt-4 text-xs leading-relaxed text-slate-500">O cadastro não gera cobrança nem assinatura automaticamente.</p>{error&&<Notice>{error}</Notice>}<FormActions onClose={onClose} busy={busy} create={create} createLabel="Cadastrar instituição"/></form></FormModal>;
}
function Institutions({onOpen}){
  const list=useList("/staff/institutions"),[view,setView]=useState("institutions"),[editor,setEditor]=useState(null),[message,setMessage]=useState(""),[error,setError]=useState(""),[saving,setSaving]=useState(null);
  async function change(id,status){setSaving(id);setError("");try{await api.patch("/staff/leads/"+encodeURIComponent(id),{status});setMessage("Status da solicitação atualizado.");list.reload();}catch(e){setError(errText(e));}finally{setSaving(null);}}
  return <><Header title="Instituições" subtitle="Cadastre escolas e cursinhos, gerencie seus códigos e acompanhe solicitações comerciais."><button type="button" className={primary} onClick={()=>setEditor({create:true})}><Plus className="size-4"/>Cadastrar instituição</button></Header>
    <section className={panel}><div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div className="inline-flex max-w-full gap-1 rounded-xl bg-slate-100 p-1">{[["institutions","Instituições"],["leads","Solicitações comerciais"]].map(([id,label])=><button type="button" key={id} onClick={()=>{setView(id);list.setPage(1);setMessage("");}} className={"cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm "+(id===view?"bg-white text-teal-800 shadow-sm":"text-slate-500 hover:text-teal-800")}>{label}</button>)}</div><div className="w-full min-w-0 sm:max-w-md"><SearchBar list={list} placeholder="Nome, e-mail ou instituição"/></div></div>
    {message&&<Notice kind="success">{message}</Notice>}{error&&<Notice>{error}</Notice>}<ListState list={list}>{view==="institutions"?<><Table columns={["Instituição","E-mail","Código","Status","Cadastro","Ações"]} items={list.data?.items} render={i=><><td className={td}><button type="button" className="flex cursor-pointer items-center gap-2 text-left font-semibold text-[#087E76] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600" onClick={()=>onOpen(i.id)}>{i.name||"—"}<ArrowUpRight className="size-3.5 shrink-0"/></button></td><td className={td}>{i.email||"—"}</td><td className={td}><code className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">{i.institutionCode||i.code||"—"}</code></td><td className={td}><Badge value={i.status}/></td><td className={td+" whitespace-nowrap text-xs"}>{fmtDate(i.createdAt)}</td><td className={td}><button className={secondary} type="button" onClick={()=>{setEditor(i);setMessage("");}}><Pencil className="size-3.5"/>Editar</button></td></>}/><Pager list={list}/></>:<><Table columns={["Solicitação","Instituição","Status","Cadastro","Ações"]} items={list.data?.leads} render={l=><><td className={td}><p className="font-semibold text-slate-900">{l.representativeName||"—"}</p><p className="mt-1 text-xs text-slate-500">{l.email||"—"}</p>{l.whatsapp&&<p className="mt-1 text-xs text-slate-500">{l.whatsapp}</p>}</td><td className={td}><p className="font-semibold">{l.institutionName||"—"}</p><p className="mt-1 text-xs text-slate-500">{[l.city,l.studentCount!=null?l.studentCount+" aluno(s)":null].filter(Boolean).join(" · ")}</p></td><td className={td}><Badge value={l.status}/></td><td className={td+" whitespace-nowrap text-xs"}>{fmtDate(l.createdAt)}</td><td className={td}><label className="sr-only" htmlFor={"lead-"+l.id}>Alterar status</label><select className={field+" min-w-40"} id={"lead-"+l.id} value={l.status} disabled={saving===l.id} onChange={e=>change(l.id,e.target.value)}>{["PENDING_CONTACT","CONTACTED","CLOSED"].map(s=><option key={s} value={s}>{statuses[s]}</option>)}</select></td></>}/><Pager list={list} total={list.data?.leadsTotal}/></>}</ListState></section>
    {editor&&<InstitutionEditor key={editor.id||"new"} item={editor.create?null:editor} onClose={()=>setEditor(null)} onSaved={msg=>{setEditor(null);setMessage(msg);list.reload();}}/>}</>;
}
function Attempts(){
  const list=useList("/staff/attempts");
  return <><Header title="Tentativas" subtitle="Acompanhe registros de conclusão e resultados reais dos simulados."/><section className={panel}><div className="mb-5"><SearchBar list={list} placeholder="Pesquisar estudante ou simulado"/></div><ListState list={list}><Table columns={["Estudante","Simulado","Plano","Finalização","Resultado"]} items={list.data?.items} render={a=><><td className={td}><Person value={a.student||{name:a.studentName,email:a.studentEmail}}/></td><td className={td}><p className="font-semibold">{a.simulation?.title||a.simulationTitle||"—"}</p><p className="mt-1 text-xs text-slate-500">{a.simulation?.publicId||a.simulationId||""}</p></td><td className={td}><Badge value={a.planAtAttempt}/></td><td className={td+" text-xs whitespace-nowrap"}>{fmtDate(a.finishedAt||a.registeredAt)}<p className="mt-1 text-xs text-slate-500">{a.finishedReason||""}</p></td><td className={td}>{a.accuracy!=null?<><strong className="text-lg font-semibold text-teal-800">{Number(a.accuracy).toLocaleString("pt-BR",{maximumFractionDigits:1})}%</strong><p className="mt-1 whitespace-nowrap text-xs text-slate-500">{a.totalCorrect??"—"}/{a.totalQuestions??"—"} acertos</p></>:"—"}</td></>}/><Pager list={list}/></ListState></section></>;
}
const staffPage = {SALES:{title:"Comercial",subtitle:"Gerencie o time responsável pelas instituições, solicitações e vendas.",add:"Cadastrar comercial",empty:"Nenhum comercial cadastrado."},AFFILIATE:{title:"Divulgadores",subtitle:"Administre divulgadores, cupons exclusivos e percentuais de comissão.",add:"Cadastrar divulgador",empty:"Nenhum divulgador cadastrado."},CONTENT:{title:"Equipe de conteúdo",subtitle:"Gerencie as pessoas autorizadas a criar e publicar simulados.",add:"Cadastrar colaborador",empty:"Nenhum colaborador de conteúdo cadastrado."}};
function CollaboratorEditor({item,role,onSaved,onClose}){
  const create=!item;
  const [name,setName]=useState(item?.student?.name||""),[email,setEmail]=useState(""),[username,setUsername]=useState(item?.username||""),[password,setPassword]=useState(""),[newRole,setNewRole]=useState(item?.role||role),[active,setActive]=useState(item?Boolean(item.active):true),[code,setCode]=useState(item?.promoCode||""),[rate,setRate]=useState(item?.commissionBps!=null?String(item.commissionBps/100):"0"),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const sales=salesRoles.includes(newRole);
  async function save(e){e.preventDefault();if(busy)return;setBusy(true);setError("");try{
    if(create&&!clean(name)&&!clean(email))throw new Error("Informe o nome ou o e-mail de uma conta de aluno existente."); if(sales && (!Number.isFinite(Number(rate)) || Number(rate)<0 || Number(rate)>100))throw new Error("A comissão precisa estar entre 0 e 100%.");
    const extras=sales?{...(clean(code)?{promoCode:clean(code)}:{}),commissionBps:percentBps(rate)}:{};
    if(create)await api.post("/staff/collaborators",{name:clean(name),...(clean(email)?{email:clean(email)}:{}),username:clean(username),password,role:newRole,...extras});
    else await api.patch("/staff/collaborators/"+encodeURIComponent(item.studentId||item.id),{username:clean(username),...(password?{password}:{}),role:newRole,active,...extras});
    setPassword("");onSaved(create?"Acesso concedido.":"Colaborador atualizado.");
  }catch(e){setError(e.response?errText(e):e.message||errText(e));}finally{setBusy(false);}}
  return <FormModal title={create?staffPage[role].add:"Editar acesso"} subtitle={create?"Crie um login interno por nome de usuário, independente do login de aluno.":(item?.student?.name||"Colaborador")+" · "+(item?.username||"Sem usuário")} onClose={onClose}><form onSubmit={save} className="p-5 sm:p-6"><div className="grid gap-4 sm:grid-cols-2">
    {create&&<><Label label="Nome completo" span><input className={field} value={name} onChange={e=>setName(e.target.value)} placeholder="Nome do colaborador"/></Label><Label label="E-mail de aluno existente (opcional)" span><input type="email" className={field} value={email} onChange={e=>setEmail(e.target.value)} placeholder="Preencha apenas para vincular uma conta existente"/></Label></>}
    <Label label="Nome de usuário"><input required minLength={3} maxLength={64} pattern="[A-Za-z0-9_.\-]{3,64}" autoComplete="off" className={field} value={username} onChange={e=>setUsername(e.target.value)} placeholder="usuario_"/></Label>
    <Label label={create?"Senha inicial":"Nova senha (opcional)"}><input required={create||!item?.username} minLength={8} maxLength={72} type="password" autoComplete="new-password" className={field} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Mínimo de 8 caracteres"/></Label>
    <Label label="Perfil de acesso"><select className={field} value={newRole} onChange={e=>setNewRole(e.target.value)}>{["SALES","AFFILIATE","CONTENT"].map(r=><option key={r} value={r}>{roles[r]}</option>)}</select></Label>
    {!create&&<Label label="Acesso"><select className={field} value={active?"ACTIVE":"INACTIVE"} onChange={e=>setActive(e.target.value==="ACTIVE")}><option value="ACTIVE">Ativo</option><option value="INACTIVE">Inativo</option></select></Label>}
    {sales&&<><Label label="Cupom de divulgação"><input className={field+" uppercase"} value={code} onChange={e=>setCode(e.target.value)} placeholder={create?"Gerado automaticamente":"Código exclusivo"} maxLength={64}/></Label><Label label="Comissão (%)"><input type="number" min="0" max="100" step="0.01" required className={field} value={rate} onChange={e=>setRate(e.target.value)} placeholder="10"/></Label></>}
    </div>
    {sales&&<div className="mt-4 rounded-xl border border-teal-100 bg-teal-50/70 px-4 py-3 text-xs leading-relaxed text-teal-900"><strong>Desconto ao cliente: 5%.</strong> A comissão é independente do desconto e calculada sobre pagamentos confirmados, não apenas aplicações do cupom.</div>}
    {error&&<Notice>{error}</Notice>}<FormActions onClose={onClose} busy={busy} create={create} createLabel="Criar acesso"/>
  </form></FormModal>;
}
function Collaborators({role}){
  const [removed,setRemoved]=useState(false);
  const list=useList("/staff/collaborators",{role,...(removed?{removed:"true"}:{})}),[editor,setEditor]=useState(null),[message,setMessage]=useState(""),[decision,setDecision]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const meta=staffPage[role],sales=salesRoles.includes(role);
  async function changeAccess(){
    if(busy||!decision?.item)return;
    setBusy(true);setError("");
    try{
      const url="/staff/collaborators/"+encodeURIComponent(decision.item.studentId||decision.item.id);
      if(decision.type==="remove"){await api.delete(url);setMessage("Colaborador excluído. O acesso foi revogado.");}
      else{await api.patch(url,{restore:true,active:false});setMessage("Colaborador restaurado com acesso inativo. Edite para reativar.");}
      setDecision(null);list.reload();
    }catch(e){setError(errText(e));}finally{setBusy(false);}
  }
  return <>
    <Header title={meta.title} subtitle={meta.subtitle}><button type="button" className={primary} onClick={()=>{setRemoved(false);list.setPage(1);setEditor({create:true});}}><Plus className="size-4"/>{meta.add}</button></Header>
    <section className={panel}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-semibold text-[#17332f]">Acessos cadastrados</h2><p className="mt-1 text-xs text-slate-500">{list.data?.total??"—"} registro(s)</p></div><div className="w-full min-w-0 sm:max-w-md"><SearchBar list={list} placeholder="Pesquisar nome, usuário ou cupom"/></div></div>
      <div className="mb-5 inline-flex max-w-full gap-1 rounded-xl bg-slate-100 p-1">{[[false,"Cadastrados"],[true,"Excluídos"]].map(([val,label])=><button type="button" key={String(val)} onClick={()=>{setRemoved(val);list.setPage(1);setMessage("");}} className={"cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm "+(removed===val?"bg-white text-teal-800 shadow-sm":"text-slate-500 hover:text-teal-800")}>{label}</button>)}</div>
      {message&&<Notice kind="success">{message}</Notice>}
      <ListState list={list}><Table columns={["Colaborador","Usuário",removed?"Exclusão":"Status",...(sales?["Cupom","Comissão"]:[]),"Ações"]} items={(list.data?.items||[]).filter(i=>i.role===role)} keyFn={x=>x.studentId||x.id} empty={removed?"Nenhum colaborador excluído.":meta.empty} render={i=><><td className={td}><Person value={i}/></td><td className={td}><span className="font-semibold text-slate-800">{i.username||"Não definido"}</span></td><td className={td}>{removed?<div className="whitespace-nowrap"><Badge value={false}/><p className="mt-1 text-xs text-slate-500">{fmtDate(i.removedAt)}</p></div>:<Badge value={Boolean(i.active)}/>}</td>{sales&&<><td className={td}><code className="rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">{i.promoCode||"—"}</code></td><td className={td+" font-semibold tabular-nums"}>{fmtRate(i.commissionBps)}</td></>}
        <td className={td}>{i.role==="ADMIN"?<span className="text-xs font-medium text-slate-500">Protegido</span>:removed?<button type="button" className={secondary} onClick={()=>{setDecision({type:"restore",item:i});setError("");setMessage("");}}>Restaurar</button>:<div className="flex items-center gap-2"><button className={secondary} type="button" onClick={()=>{setEditor(i);setMessage("");}}><Pencil className="size-3.5"/>Editar</button><button type="button" className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-rose-100 bg-white px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-200 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-rose-500" onClick={()=>{setDecision({type:"remove",item:i});setError("");setMessage("");}}>Excluir</button></div>}</td></>}/><Pager list={list}/></ListState>
    </section>
    {editor&&<CollaboratorEditor key={editor.studentId||"new"} role={role} item={editor.create?null:editor} onClose={()=>setEditor(null)} onSaved={msg=>{setEditor(null);setMessage(msg);list.reload();}}/>}
    {decision&&<FormModal title={decision.type==="remove"?"Excluir colaborador":"Restaurar colaborador"} subtitle={decision.item.student?.name||decision.item.username||"Colaborador"} onClose={()=>{if(!busy)setDecision(null);}}><div className="p-5 sm:p-6"><p className="text-sm leading-relaxed text-slate-600">{decision.type==="remove"?"O acesso ao painel e as sessões ativas serão revogados imediatamente. A conta de estudante, as vendas, comissões e os registros de auditoria serão preservados. Você poderá restaurar esse colaborador pela aba Excluídos.":"O registro será restaurado com acesso inativo. Para conceder acesso novamente, edite o colaborador e confirme a reativação."}</p>{error&&<Notice>{error}</Notice>}<div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" className={secondary} disabled={busy} onClick={()=>setDecision(null)}>Cancelar</button><button type="button" disabled={busy} onClick={changeAccess} className={decision.type==="remove"?"inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-800 disabled:opacity-50":primary}>{busy?<><LoaderCircle className="size-4 animate-spin"/>Processando…</>:decision.type==="remove"?"Excluir colaborador":"Restaurar colaborador"}</button></div></div></FormModal>}
  </>;
}

function Audit(){
  const list=useList("/staff/audit");
  return <><Header title="Auditoria" subtitle="Acompanhe o histórico das ações administrativas registradas pelo servidor."/><section className={panel}><div className="mb-5"><SearchBar list={list} placeholder="Pesquisar ação ou alvo"/></div><ListState list={list}><Table columns={["Data","Colaborador","Ação","Alvo"]} items={list.data?.items} render={a=><><td className={td+" whitespace-nowrap text-xs"}>{fmtDate(a.createdAt)}</td><td className={td}>{a.actorName||a.actorStudentId||"—"}</td><td className={td}><strong className="font-semibold">{a.action||"—"}</strong></td><td className={td}><p>{a.targetType||"—"}</p><p className="mt-1 break-all text-xs text-slate-500">{a.targetId||"—"}</p></td></>}/><Pager list={list}/></ListState></section></>;
}
function Commissions({isAdmin}){
  const list=useList(isAdmin?"/staff/commissions":"/staff/commissions/me"),[copied,setCopied]=useState("");
  const totals=list.data?.totals,coupon=list.data?.coupon;
  async function copy(){try{await navigator.clipboard.writeText(coupon.code);setCopied("Cupom copiado!");}catch{setCopied("Selecione e copie o código manualmente.");}}
  const stats=totals?[{label:"Conversões confirmadas",value:Number(totals.confirmedCount||0).toLocaleString("pt-BR"),Icon:Check},{label:"Vendas confirmadas",value:fmtMoney(totals.paidCents),Icon:Activity},{label:"Comissões apuradas",value:fmtMoney(totals.commissionCents),Icon:Wallet},...(isAdmin?[]:[{label:"Sua taxa atual",value:fmtRate(coupon?.commissionBps),Icon:TicketPercent}])]:[];
  return <><Header title={isAdmin?"Cupons e comissões":"Meu cupom e ganhos"} subtitle={isAdmin?"Acompanhe vendas confirmadas atribuídas aos colaboradores e as comissões apuradas.":"Acompanhe seus clientes, vendas confirmadas e sua comissão por cupom."}/>
    <ListState list={list}>{!isAdmin&&<section className="relative isolate mb-6 overflow-hidden rounded-[24px] bg-[#073D3B] p-6 text-white sm:p-8"><BrandMotionLines dark/><div className="relative"><div className="text-xs font-semibold text-[#9DEBDD]">Código exclusivo · 5% de desconto ao cliente</div><h2 className="mt-4 text-[clamp(1.75rem,4vw,2.8rem)] font-semibold tracking-[-.035em]">{coupon?.code||"Cupom não cadastrado"}</h2><div className="mt-4 flex flex-wrap gap-3">{coupon?.code&&<><button type="button" className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#073D3B] hover:bg-teal-50" onClick={copy}><Copy className="size-4"/>Copiar cupom</button><span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 text-xs font-semibold">{coupon.active?"Ativo":"Inativo"}</span></>}</div>{copied&&<p role="status" className="mt-3 text-xs text-teal-100">{copied}</p>}</div></section>}
    <StatGrid items={stats}/><section className={panel+" mt-6"}><div className="mb-5 flex flex-wrap justify-between gap-4"><div><h2 className="font-semibold text-[#17332f]">{isAdmin?"Histórico de conversões":"Clientes e conversões"}</h2><p className="mt-1 text-xs text-slate-500">Somente pagamentos confirmados. Aplicar um cupom não gera comissão.</p></div>{isAdmin&&<div className="w-full min-w-0 sm:max-w-md"><SearchBar list={list} placeholder="Buscar por colaborador, cupom ou cliente"/></div>}</div>
      <Table columns={[...(isAdmin?["Colaborador"]:[]),"Cliente","Cupom","Plano","Venda","Comissão","Data"]} items={list.data?.items} empty="Nenhum pagamento confirmado com cupom até agora. Quando houver uma venda confirmada, ela será registrada aqui." render={row=><>{isAdmin&&<td className={td}><p className="font-semibold">{row.seller?.name||row.seller?.username||"—"}</p><p className="mt-1 text-xs text-slate-500">{row.seller?.username||""}</p></td>}<td className={td}><Person value={row.buyer}/></td><td className={td}><code className="rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">{row.promoCode||"—"}</code></td><td className={td}><Badge value={row.plan}/><p className="mt-1 text-xs text-slate-500">{row.billing==="annual"?"Anual":row.billing==="monthly"?"Mensal":row.billing||""}</p></td><td className={td+" whitespace-nowrap"}>{fmtMoney(row.paidCents)}</td><td className={td+" whitespace-nowrap"}><strong className="text-teal-800">{fmtMoney(row.commissionCents)}</strong><p className="mt-1 text-xs text-slate-500">{fmtRate(row.commissionBps)}</p></td><td className={td+" whitespace-nowrap text-xs"}>{fmtDate(row.createdAt)}</td></>}/><Pager list={list}/></section><p className="mt-4 text-xs leading-relaxed text-slate-500">Os valores indicam comissão apurada, não comprovante de repasse. Estornos não entram nos totais. O histórico depende da integração de pagamentos.</p></ListState></>;
}
export default function StaffPanel(){
  const [staff,setStaff]=useState(null),[status,setStatus]=useState(()=>getStaffSessionToken()?"loading":"login"),[retry,setRetry]=useState(0),[mobileMenu,setMobileMenu]=useState(false),[loggingOut,setLoggingOut]=useState(false);
  const [params,setParams]=useSearchParams();
  const requested=params.get("view"),institutionId=requested==="institutions"?params.get("institution"):null;
  useEffect(()=>{
    let alive=true;
    const expire=()=>{if(alive)setStatus("login");};
    window.addEventListener("vestibule:staff-session-expired",expire);
    if(!getStaffSessionToken()){expire();return()=>window.removeEventListener("vestibule:staff-session-expired",expire);}
    setStatus("loading");
    api.get("/staff/me").then(r=>{if(!alive)return;const s=r.data?.staff;if(!s?.active||!roles[s.role]){setStatus("denied");return;}setStaff(s);setStatus("ready");}).catch(e=>{if(alive)setStatus(e.response?.status===401?"login":e.response?.status===403?"denied":"error");});
    return()=>{alive=false;window.removeEventListener("vestibule:staff-session-expired",expire);};
  },[retry]);
  const availableGroups=groups.map(group=>({...group,tabs:group.tabs.filter(t=>staff&&t.roles.includes(staff.role))})).filter(g=>g.tabs.length);
  const available=availableGroups.flatMap(g=>g.tabs);
  const tab=available.some(t=>t.id===requested)?requested:available[0]?.id;
  useEffect(()=>{
    const name=available.find(t=>t.id===tab)?.label;
    if(name)document.title=name+" | Vestibule";
    window.scrollTo(0,0);
  },[tab,institutionId]); // eslint-disable-line react-hooks/exhaustive-deps
  const onTab=id=>{if(available.some(t=>t.id===id)){setParams({view:id});setMobileMenu(false);}};
  async function logout(){if(loggingOut)return;setLoggingOut(true);try{await staffLogout();}finally{setStatus("login");setLoggingOut(false);}}
  if(status==="login")return <Navigate to="/staff/login" replace/>;
  if(status!=="ready")return <main className="grid min-h-dvh place-items-center bg-[#f7faf9] p-5"><div className={panel+" w-full max-w-md text-center"}><img src={VestibuleLogo} className="mx-auto h-12 w-auto max-w-full object-contain" alt="Vestibule"/>{status==="loading"?<div className="mt-5"><Busy/></div>:<><h1 className="mt-5 text-xl font-semibold text-[#17332f]">{status==="denied"?"Acesso não autorizado":"Não foi possível verificar seu acesso"}</h1><p className="mt-2 text-sm leading-relaxed text-slate-500">{status==="denied"?"Esta área é exclusiva para colaboradores autorizados.":"Verifique sua conexão e tente novamente."}</p><div className="mt-5 flex flex-wrap justify-center gap-2"><button className={secondary} type="button" onClick={logout}>Trocar usuário</button>{status==="error"&&<button type="button" onClick={()=>setRetry(n=>n+1)} className={primary}>Tentar novamente</button>}</div></>}</div></main>;
  const contents={
    overview:<Overview staff={staff} onTab={onTab}/>,users:<UsersView staffRole={staff.role}/>,institutions:<><div className={institutionId?"hidden":""}><Institutions onOpen={id=>setParams({view:"institutions",institution:id})}/></div>{institutionId&&<InstitutionDetail key={institutionId} institutionId={institutionId} staffRole={staff.role} onBack={()=>setParams({view:"institutions"})}/>}</>,support:<SupportPage/>,attempts:<Attempts/>,
    commercial:<Collaborators key="SALES" role="SALES"/>,affiliates:<Collaborators key="AFFILIATE" role="AFFILIATE"/>,content:<Collaborators key="CONTENT" role="CONTENT"/>,
    simulations:<StaffSimulations staff={staff} role={staff.role}/>,commissions:<Commissions isAdmin/>,"my-sales":<Commissions isAdmin={false}/>,audit:<Audit/>
  };
  const fullName=staff.student?.name||staff.username||"Colaborador",tabLabel=available.find(t=>t.id===tab)?.label||"Gestão";
  return <main className="min-h-dvh bg-[#f7faf9] text-slate-900">
    <aside className="z-30 border-b border-slate-200/90 bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[270px] lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex min-h-[84px] items-center justify-between gap-3 px-5 py-4 lg:px-6"><Link to="/staff" onClick={()=>setMobileMenu(false)} aria-label="Vestibule, visão geral" className="flex items-center"><img src={VestibuleLogo} alt="Vestibule" className="h-12 w-auto max-w-[205px] object-contain sm:h-14 lg:h-16 lg:max-w-[218px]"/></Link><button aria-label={mobileMenu?"Fechar menu":"Abrir menu"} aria-expanded={mobileMenu} onClick={()=>setMobileMenu(v=>!v)} type="button" className={secondary+" lg:hidden"}>{mobileMenu?<X className="size-5"/>:<Menu className="size-5"/>}</button></div>
      <div className={(mobileMenu?"block":"hidden")+" border-t border-slate-100 px-4 pb-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:border-t-0 lg:px-4 lg:pb-3"}>
        <nav aria-label="Navegação da gestão" className="flex-1 space-y-5 overflow-y-auto py-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200">{availableGroups.map(group=><div key={group.label}><p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">{group.label}</p><div className="space-y-1">{group.tabs.map(({id,label,Icon})=><button key={id} type="button" aria-current={tab===id?"page":undefined} onClick={()=>onTab(id)} className={"group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-teal-600 "+(tab===id?"bg-[#E9F7F4] text-[#087E76]":"text-slate-600 hover:bg-slate-50 hover:text-teal-800")}>{createElement(Icon,{className:"size-[17px] flex-none "+(tab===id?"text-teal-700":"text-slate-400 group-hover:text-teal-700")})}<span className="min-w-0 flex-1">{label}</span>{tab===id&&<span className="h-2 w-1.5 rounded-full bg-[#087E76]"/>}</button>)}</div></div>)}</nav>
        <div className="mt-3 border-t border-slate-100 pt-3"><Link to="/student" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-teal-800"><ArrowLeft className="size-4"/>Área do aluno</Link><button type="button" onClick={logout} disabled={loggingOut} className="mt-1 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"><LogOut className="size-4"/>{loggingOut?"Encerrando…":"Sair do painel"}</button></div>
      </div>
    </aside>
    <div className="lg:ml-[270px]">
      <header className="border-b border-slate-200/80 bg-white px-5 py-3.5 md:px-8 lg:px-10"><div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-400 sm:text-sm"><span className="hidden sm:inline">Gestão</span><ChevronRight className="hidden size-3.5 sm:block"/><span className="truncate font-semibold text-[#17332f]">{tabLabel}</span></div><div className="flex min-w-0 items-center gap-3"><div className="hidden text-right sm:block"><p className="max-w-[220px] truncate text-xs font-semibold text-slate-800">{fullName}</p><p className="mt-0.5 text-[11px] font-medium text-teal-700">{roles[staff.role]}</p></div><Avatar name={fullName}/></div></div></header>
      <section key={tab} className="mx-auto max-w-[1500px] p-5 md:p-8 lg:p-10">{contents[tab]}</section>
    </div>
  </main>;
}
