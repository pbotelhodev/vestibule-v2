import {
  ArrowDown, ArrowRight, ArrowUpRight, BookOpenCheck, Building2,
  Check, ChevronDown, ClipboardList, GraduationCap,
  Palette, Play, UsersRound, X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { createElement, useEffect, useRef, useState } from "react";
import Logo from "../../components/ui/Logo";
import InstitutionProductDemo from "../../components/ui/InstitutionProductDemo";
import { EnterpriseHeroVisual, EnterpriseRoleVisual, EnterpriseBrandPreview } from "../../components/ui/EnterpriseVisuals";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import { enterpriseBase, enterpriseMinimumStudents, enterpriseDefaultModules, enterpriseEvaluationModules, enterpriseServices, hasEnterpriseEvaluation, hasBothEnterpriseEvaluations, enterpriseProposalPath, money } from "../../services/pricing";

const proposalPath="/planos?view=enterprise#proposta-institucional";
const primary="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#076961] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const outline="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-[#073D3B] transition hover:border-teal-300 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const shell="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12";
const headline="text-[clamp(2rem,4.2vw,3.25rem)] font-bold leading-[1.1] tracking-[-.045em] text-[#102b3b]";
const sections=[
  {id:"plataforma",label:"Plataforma"},
  {id:"avaliacoes",label:"Avaliações"},
  {id:"implantacao",label:"Implantação"},
  {id:"precos",label:"Valores"},
];
const profiles=[
  {id:"gestao",label:"Direção e coordenação",title:"Uma visão que ajuda a decidir.",text:"A gestão acompanha a evolução do trabalho pedagógico em um ambiente organizado, com dados por aluno e avaliação e recortes por período.",items:["Indicadores e desempenho institucional","Gestão de estudantes e equipe pedagógica","Identificação de conteúdos que precisam de atenção"],menu:["Visão geral","Desempenho","Estudantes","Equipe"],focus:"Desempenho por matéria"},
  {id:"docencia",label:"Professores",title:"Menos dispersão, mais direção para ensinar.",text:"Planeje avaliações digitais, reúna questões e acompanhe como os estudantes responderam. Use esses resultados para preparar a próxima aula.",items:["Criação de simulados e banco de questões","Tempo de prova configurável","Resultados, assuntos e acompanhamento das entregas"],menu:["Visão geral","Avaliações","Banco de questões","Resultados"],focus:"Avaliações e aprendizagem"},
  {id:"estudo",label:"Estudantes",title:"Um lugar para praticar e acompanhar o próprio progresso.",text:"O aluno acessa o ambiente da escola, realiza as avaliações disponíveis e consulta o próprio histórico. A preparação fica organizada no mesmo lugar.",items:["Simulados disponíveis no ambiente escolar","Histórico, resultados e correção","Ranking exclusivo da instituição, quando aplicável"],menu:["Início","Simulados","Desempenho","Ranking"],focus:"Seu próximo simulado"}
];
const faq=[
 ["O que está incluso na base institucional?","Cadastro de alunos, professores e turmas, acompanhamento básico, ambiente exclusivo, implantação guiada e uma modalidade de avaliação à escolha. A instituição pode contratar as duas modalidades e outros recursos avançados."],
 ["Podemos criar avaliações próprias e utilizar as do Vestibule?","Sim. O plano base de R$ 7 por aluno/mês inclui uma modalidade de avaliação à escolha. Se preferir utilizar as duas, a equipe pode montar uma proposta com ambas."],
 ["A escola terá um endereço próprio?","O portal institucional utiliza um subdomínio, com identidade visual personalizada e acessos separados de acordo com a instituição."],
 ["Como o preço é calculado?","O preço base é por aluno ativo por mês. Recursos opcionais são considerados na proposta personalizada. A contratação anual conta com desconto."],
 ["Como os alunos e professores acessam?","Cada pessoa possui um perfil no ambiente institucional; as permissões dependem de seu papel. A gestão organiza o acesso dos usuários e seus vínculos."],
 ["Como funciona a aprovação das avaliações?","Avaliações oficiais do Vestibule seguem o fluxo de revisão e aprovação da equipe; as avaliações próprias são administradas pelo ambiente institucional, conforme as permissões e regras disponíveis."],
 ["Preciso instalar um programa?","A plataforma funciona no navegador, em computadores, tablets e celulares compatíveis. Não é necessária uma instalação dedicada para o uso web."],
 ["Como recebo uma proposta?","Informe os dados da instituição, a quantidade de alunos e os módulos desejados na página de proposta. A equipe comercial analisa a solicitação e entra em contato."],
];

function ProposalButton({children="Solicitar proposta",className=primary}){
 return <Link to={proposalPath} state={{view:"enterprise"}} className={className}>{children}<ArrowRight className="size-4 shrink-0"/></Link>;
}

function DemoDialog({onClose}){
 const ref=useRef(null);
 useEffect(()=>{const node=ref.current;node.showModal();return()=>{if(node.open)node.close();};},[]);
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();onClose();}} aria-labelledby="demo-title" className="m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-6xl overflow-y-auto rounded-2xl border border-slate-200 bg-[#f5f8f7] p-3 text-[#102b3b] shadow-2xl backdrop:bg-slate-950/75 sm:p-5"><header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4"><div><h2 id="demo-title" className="text-lg font-bold">Demonstração institucional</h2><p className="mt-1 text-xs text-slate-600">Veja a interface real em ação, com dados fictícios de uma instituição demonstrativa.</p></div><button type="button" onClick={onClose} aria-label="Fechar demonstração" className="grid size-10 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white hover:bg-teal-50"><X className="size-5"/></button></header><div className="mt-3 min-w-0"><InstitutionProductDemo/></div><div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4"><button type="button" onClick={onClose} className="cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-50">Voltar</button><ProposalButton/></div></dialog>;
}

export default function EnterprisePage(){
 usePageTitle("Simulados e gestão pedagógica para instituições");
 const [demoActive,setDemoActive]=useState(false),[role,setRole]=useState("gestao"),[quantity,setQuantity]=useState("100"),[investmentModules,setInvestmentModules]=useState(()=>[...enterpriseDefaultModules]);
 const customInvestment=hasBothEnterpriseEvaluations(investmentModules)||enterpriseServices.some(service=>service.price>0&&investmentModules.includes(service.id));
 function toggleInvestment(id){setInvestmentModules(current=>{const next=current.includes(id)?current.filter(value=>value!==id):[...current,id];return hasEnterpriseEvaluation(next)?next:current;});}
 const current=profiles.find(p=>p.id===role)||profiles[0];
 const qtd=/^[1-9]\d{0,5}$/.test(quantity)&&Number(quantity)>=enterpriseMinimumStudents&&Number(quantity)<=100000?Number(quantity):0;
 const demoTrigger=useRef(null);
 function closeDemo(){setDemoActive(false);demoTrigger.current?.focus();}
 return <div className="min-h-dvh bg-white text-[#102b3b]">
  <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-lg">
   <div className={shell+" flex min-h-[72px] flex-wrap items-center justify-between gap-3 py-2"}>
    <Link to="/" aria-label="Página inicial" className="min-w-0 shrink [&_img]:h-11 sm:[&_img]:h-14"><Logo variant="teal"/></Link>
    <nav aria-label="Navegação institucional" className="hidden items-center gap-6 text-sm font-semibold text-slate-600 lg:flex">{sections.map(s=><a key={s.id} href={"#"+s.id} className="hover:text-teal-800">{s.label}</a>)}</nav>
    <div className="flex shrink-0 items-center gap-2"><Link to="/instituicao/login" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 text-xs font-bold text-teal-800 hover:bg-teal-50 sm:px-4 sm:text-sm">Entrar</Link><Link to={proposalPath} state={{view:"enterprise"}} aria-label="Solicitar proposta" className={primary+" !min-h-10 !px-3 !py-2 !text-xs sm:!px-4 sm:!text-sm"}><span className="sm:hidden">Proposta</span><span className="hidden sm:inline">Solicitar proposta</span><ArrowRight className="hidden size-4 shrink-0 sm:block"/></Link></div>
   </div>
  </header>
  <main>
   <section className="relative isolate overflow-hidden border-b border-teal-100 bg-[#f1f8f6]"><BrandMotionLines className="-z-10"/><div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_45%,rgba(13,148,136,.12),transparent_55%)]"/><div className={shell+" grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[.9fr_1.1fr] lg:gap-12 lg:py-24"}>
    <div className="min-w-0"><p className="mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.13em] text-[#087E76]"><span className="size-2 rounded-full bg-[#087E76]"/>Vestibule para instituições</p><h1 className="max-w-xl text-[clamp(2.55rem,5.4vw,4.4rem)] font-bold leading-[1.03] tracking-[-.06em] text-[#102b3b]">Seu próximo passo na educação começa com <span className="text-[#087E76]">dados melhores.</span></h1><p className="mt-5 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">O Vestibule conecta avaliação digital, acompanhamento pedagógico e gestão de estudantes em um ambiente com a identidade da sua escola ou cursinho.</p><div className="mt-7 flex flex-col gap-3 sm:flex-row"><ProposalButton/><button ref={demoTrigger} type="button" onClick={()=>setDemoActive(true)} className={outline}><Play className="size-4 fill-current"/> Ver demonstração</button></div><div className="mt-7 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-slate-600"><span className="flex items-center gap-1.5"><Check className="size-4 text-teal-700"/>Portal exclusivo</span><span className="flex items-center gap-1.5"><Check className="size-4 text-teal-700"/>Recursos modulares</span><span className="flex items-center gap-1.5"><Check className="size-4 text-teal-700"/>A partir de {money(enterpriseBase)}/aluno/mês</span></div></div>
    <EnterpriseHeroVisual/>
   </div></section>
   <section aria-label="Principais usos" className="border-b border-slate-200 bg-white"><div className={shell+" grid gap-y-5 py-7 sm:grid-cols-3 sm:divide-x sm:divide-slate-200"}>{[[Building2,"Escolas","Acompanhamento da aprendizagem"],[GraduationCap,"Cursinhos","Preparação para provas e vestibulares"],[UsersRound,"Equipes pedagógicas","Dados para orientar o ensino"]].map(([Icon,label,desc],i)=><div key={label} className={"flex items-center gap-4 "+(i?"sm:pl-6 lg:pl-10":"")}><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800">{/* Explicit createElement supports the existing lint configuration. */}{createElement(Icon,{className:"size-5"})}</span><div><p className="font-bold">{label}</p><p className="mt-1 text-xs leading-5 text-slate-500">{desc}</p></div></div>)}</div></section>
   <section id="plataforma" className="scroll-mt-24"><div className={shell+" py-14 lg:py-20"}><div className="grid items-end gap-6 lg:grid-cols-[1fr_.9fr]"><h2 className={headline}>Uma plataforma. Três perspectivas sobre a aprendizagem.</h2><p className="text-base leading-8 text-slate-600">Diretores, professores e estudantes têm necessidades diferentes. Cada perfil encontra as ferramentas relevantes ao seu papel, dentro do mesmo ambiente institucional.</p></div>
    <div className="mt-8 grid grid-cols-1 gap-1 rounded-xl border border-slate-200 bg-[#f5f8f7] p-1 sm:grid-cols-3" role="group" aria-label="Explorar perfis da plataforma">{profiles.map(p=><button key={p.id} type="button" onClick={()=>setRole(p.id)} aria-pressed={role===p.id} className={"min-h-12 cursor-pointer rounded-lg px-4 py-3 text-sm font-bold transition "+(role===p.id?"bg-white text-teal-800 shadow-sm ring-1 ring-slate-200":"text-slate-600 hover:bg-white/70")}>{p.label}</button>)}</div>
    <div className="mt-7 grid items-center gap-8 rounded-[28px] border border-slate-200 bg-white p-5 sm:p-8 lg:grid-cols-[.82fr_1.18fr] lg:p-10"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-teal-700">{current.label}</p><h3 className="mt-3 text-2xl font-bold leading-tight tracking-[-.035em] sm:text-3xl">{current.title}</h3><p className="mt-4 text-sm leading-7 text-slate-600">{current.text}</p><ul className="mt-6 space-y-3 text-sm font-semibold text-slate-700">{current.items.map(item=><li className="flex gap-2" key={item}><Check className="mt-0.5 size-4 shrink-0 text-teal-700"/>{item}</li>)}</ul><ProposalButton className={outline+" mt-7"}/></div><EnterpriseRoleVisual role={current.id}/></div>
   </div></section>
   <section id="avaliacoes" className="scroll-mt-24 border-y border-teal-100 bg-[#f4f8f7]"><div className={shell+" grid items-center gap-10 py-14 lg:grid-cols-2 lg:gap-16 lg:py-20"}><div><h2 className={headline}>As avaliações da sua escola, com a flexibilidade que ela precisa.</h2><p className="mt-5 text-base leading-8 text-slate-600">Preserve a autonomia dos professores, amplie a preparação dos alunos e reúna os resultados em um só ambiente. Sua equipe decide o que aplicar e acompanha a evolução com dados concretos.</p><div className="mt-7 divide-y divide-teal-100 border-y border-teal-100">
      {[
        {title:"Avaliações próprias",Icon:ClipboardList,text:"Crie provas com questões, imagens e textos de apoio. Defina o tempo de aplicação e acompanhe os resultados assim que os alunos concluírem."},
        {title:"Catálogo Vestibule",Icon:BookOpenCheck,text:"Use os simulados do Vestibule para ampliar a preparação para o ENEM e vestibulares, sem precisar começar cada avaliação do zero."},
        {title:"Controle pedagógico",Icon:Check,text:"Mantenha o controle sobre o conteúdo publicado, as permissões da equipe e os ajustes de gabarito. A gestão acompanha cada etapa."},
      ].map(({title,Icon,text})=><div key={title} className="grid grid-cols-[24px_minmax(0,1fr)] gap-3 py-5"><span className="mt-0.5 text-[#087E76]">{createElement(Icon,{className:"size-5",strokeWidth:1.8,"aria-hidden":true})}</span><div><h3 className="text-lg font-bold tracking-tight">{title}</h3><p className="mt-1.5 text-sm leading-7 text-slate-600">{text}</p></div></div>)}
    </div></div>
    <div className="relative isolate overflow-hidden rounded-[28px] border border-teal-900 bg-[#073D3B] p-6 text-white shadow-xl sm:p-10"><BrandMotionLines dark className="-z-10"/><p className="text-xs font-bold uppercase tracking-widest text-[#9DEBDD]">Da avaliação à ação</p><h3 className="mt-5 text-3xl font-bold tracking-tight">O ciclo pedagógico fica mais claro.</h3><div className="mt-8 space-y-4">{[["01","Planejar","Escolha as questões e a configuração da avaliação."],["02","Aplicar","Disponibilize a atividade aos estudantes autorizados."],["03","Analisar","Observe resultados, erros e oportunidades de reforço."],["04","Agir","Oriente a próxima etapa de estudo com informações relevantes."]].map(([n,t,d])=><div key={n} className="flex gap-4 border-t border-white/15 pt-4"><span className="mt-0.5 text-2xl font-bold text-[#9DEBDD]">{n}</span><div><h4 className="font-bold">{t}</h4><p className="mt-1 text-sm leading-6 text-teal-50/75">{d}</p></div></div>)}</div><ProposalButton className={primary+" mt-8 !bg-white !text-teal-950 hover:!bg-teal-50"}>Conhecer módulos</ProposalButton></div>
   </div></section>
   <section className={shell+" py-14 lg:py-20"}><div className="grid items-center gap-8 lg:grid-cols-[1.06fr_.94fr] lg:gap-16"><EnterpriseBrandPreview/><div><Palette className="size-8 text-teal-700"/><h2 className={headline+" mt-4"}>A tecnologia é nossa. A identidade é da sua instituição.</h2><p className="mt-5 text-base leading-8 text-slate-600">Um endereço próprio, sua marca e suas cores fazem o ambiente de preparação parecer parte da sua escola, não uma plataforma desconectada da rotina pedagógica.</p><ul className="mt-6 space-y-4 text-sm font-semibold text-slate-700">{["Subdomínio individual da instituição","Personalização de logotipo e cores","Perfis de alunos, professores e gestão","Históricos e permissões separados por ambiente"].map(v=><li key={v} className="flex gap-3"><Check className="size-5 shrink-0 text-teal-700"/>{v}</li>)}</ul></div></div></section>
   <section id="implantacao" className="scroll-mt-24 border-t border-slate-200 bg-white"><div className={shell+" py-14 lg:py-20"}><div className="max-w-2xl"><h2 className={headline}>Começar pode ser simples.</h2><p className="mt-4 text-base leading-8 text-slate-600">Da definição do escopo à organização do portal, a implantação guiada ajuda sua equipe a estruturar o ambiente conforme a realidade da instituição.</p></div><ol className="mt-9 grid gap-6 border-t border-slate-200 pt-8 md:grid-cols-3">{[["01","Defina o escopo","Informe a quantidade estimada de estudantes e escolha os recursos necessários."],["02","Configure seu ambiente","Organize a identidade visual, os perfis de acesso e os conteúdos."],["03","Comece a acompanhar","Disponibilize avaliações e use os resultados para orientar os próximos estudos."]].map(([n,t,d])=><li key={n} className="min-w-0 border-l-2 border-teal-100 pl-5"><span className="text-3xl font-bold tracking-tight text-teal-700/50">{n}</span><h3 className="mt-3 text-xl font-bold">{t}</h3><p className="mt-2 text-sm leading-7 text-slate-600">{d}</p></li>)}</ol></div></section>
   <section id="precos" className="scroll-mt-24 bg-[#073D3B] text-white">
    <div className={shell+" grid items-center gap-8 py-10 lg:grid-cols-[1fr_.9fr] lg:gap-12 lg:py-12"}>
      <div className="min-w-0">
        <h2 className={headline+" !text-white"}>Investimento proporcional à sua instituição.</h2>
        <p className="mt-4 text-base leading-7 text-teal-50/80">Comece com o essencial para avaliar e acompanhar seus estudantes. Personalize os recursos conforme a realidade da sua escola ou cursinho.</p>
        <p className="mt-4 text-sm font-semibold text-[#9DEBDD]">Plano base</p>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2"><strong className="text-[clamp(3rem,6vw,4.25rem)] font-bold leading-none tracking-tight">{money(enterpriseBase)}</strong><span className="text-sm text-teal-50/80">/ aluno ativo / mês</span></div><p className="mt-3 text-sm font-semibold text-teal-50/85">Contratação a partir de {enterpriseMinimumStudents} alunos.</p>
        <ul className="mt-4 space-y-2 text-sm leading-5 text-teal-50/90">
          {["Portal exclusivo com a sua identidade visual","Gestão de estudantes e equipe pedagógica","Uma modalidade de avaliação à escolha","Acompanhamento básico e implantação guiada"].map(item=><li key={item} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-[#9DEBDD]"/>{item}</li>)}
        </ul>
        <div className="mt-5 border-t border-white/15 pt-3">
          <p className="text-sm font-bold text-[#9DEBDD]">Condições especiais para contratação anual.</p>
          <p className="mt-2 max-w-xl text-sm leading-6 text-teal-50/75">Sua instituição pode expandir os recursos e receber uma proposta ajustada às suas necessidades.</p>
        </div>
      </div>
      <div className="min-w-0 rounded-2xl border border-white/15 bg-white p-4 text-slate-900 shadow-2xl sm:p-6">
        <h3 className="text-xl font-bold">Monte sua solução.</h3>
        <p className="mt-1 text-sm leading-5 text-slate-500">Escolha os recursos de que sua instituição precisa.</p>
        <div className="mt-4 grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]"><div><label htmlFor="enterprise-quantity" className="block text-sm font-bold">Alunos ativos estimados</label><p className="mt-1 text-xs text-slate-500">Mínimo de {enterpriseMinimumStudents} alunos.</p></div><input id="enterprise-quantity" type="number" min={enterpriseMinimumStudents} max={100000} step={1} inputMode="numeric" value={quantity} onChange={e=>setQuantity(e.target.value)} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-lg font-bold outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"/></div>
        <fieldset className="mt-4">
          <legend className="text-sm font-bold">Modalidades de avaliação <span className="font-normal text-slate-500">(escolha pelo menos uma)</span></legend>
          <p className="mt-1 text-xs leading-5 text-slate-500">Uma está inclusa no plano base; é possível contratar ambas.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {enterpriseServices.filter(service=>enterpriseEvaluationModules.includes(service.id)).map(service=><label key={service.id} className={"flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition "+(investmentModules.includes(service.id)?"border-teal-300 bg-teal-50 text-teal-950":"border-slate-200 text-slate-600 hover:border-teal-300")}><input type="checkbox" checked={investmentModules.includes(service.id)} disabled={investmentModules.includes(service.id)&&!hasBothEnterpriseEvaluations(investmentModules)} onChange={()=>toggleInvestment(service.id)} className="size-4 shrink-0 accent-teal-700"/>{service.label}</label>)}
          </div>
        </fieldset>
        <fieldset className="mt-4">
          <legend className="text-sm font-bold">Recursos adicionais <span className="font-normal text-slate-500">(sob consulta)</span></legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {enterpriseServices.filter(service=>service.price>0).map(service=><label key={service.id} className={"flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition "+(investmentModules.includes(service.id)?"border-teal-300 bg-teal-50 text-teal-950":"border-slate-200 text-slate-600 hover:border-teal-300")}><span className="min-w-0">{service.label}</span><input type="checkbox" checked={investmentModules.includes(service.id)} onChange={()=>toggleInvestment(service.id)} className="size-4 shrink-0 accent-teal-700"/></label>)}
          </div>
        </fieldset>
        {customInvestment?<div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-3.5" role="status"><span className="text-xs font-bold text-teal-800">Proposta personalizada</span><p className="mt-2 text-2xl font-extrabold tracking-tight text-teal-950">Valor sob consulta</p><p className="mt-2 text-sm leading-6 text-teal-900">Os extras não estão inclusos no preço base. Converse com a equipe sobre condições para {qtd?qtd.toLocaleString("pt-BR")+" alunos":"sua instituição"} e desconto anual.</p></div>:<><div className="mt-4 rounded-xl bg-[#f3f8f6] p-3.5" aria-live="polite"><span className="text-xs font-semibold text-teal-800">Estimativa mensal do plano base</span><p className="mt-2 text-3xl font-bold tracking-tight text-[#073D3B]">{qtd?money(qtd*enterpriseBase):"Informe ao menos 20 alunos"}</p></div><p className="mt-2 text-xs leading-5 text-slate-500">Simulação sem compromisso. Planos anuais contam com desconto.</p></>}
        {qtd?<Link to={enterpriseProposalPath(qtd,investmentModules)} state={{view:"enterprise"}} className={primary+" mt-3 w-full"}>{customInvestment?"Solicitar proposta personalizada":"Montar minha proposta"}<ArrowRight className="size-4 shrink-0"/></Link>:<button type="button" disabled className={primary+" mt-3 w-full cursor-not-allowed opacity-50"}>Informe ao menos {enterpriseMinimumStudents} alunos</button>}
      </div>
    </div>
   </section>
   <section id="duvidas-institucionais" className={shell+" scroll-mt-24 grid gap-8 py-14 lg:grid-cols-[.72fr_1.28fr] lg:gap-14 lg:py-20"}><div><h2 className={headline}>Antes de decidir, tire suas dúvidas.</h2><p className="mt-4 leading-7 text-slate-600">Conheça as condições, os recursos e a experiência da instituição. Para questões específicas, fale com nossa equipe.</p><Link to="/contato" className={outline+" mt-6"}>Falar com a equipe <ArrowUpRight className="size-4"/></Link></div><div className="divide-y divide-slate-200 border-y border-slate-200">{faq.map(([q,a])=><details key={q} name="enterprise-faq" className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold sm:text-base [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-5 shrink-0 text-teal-700 transition group-open:rotate-180"/></summary><p className="mt-3 text-sm leading-7 text-slate-600">{a}</p></details>)}</div></section>
   <section id="contato" className={shell+" scroll-mt-24 pb-14 lg:pb-20"}><div className="relative isolate overflow-hidden rounded-[28px] border border-teal-100 bg-[#eaf5f1] px-6 py-10 sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:py-12"><BrandMotionLines className="-z-10"/><div className="max-w-2xl"><h2 className="text-3xl font-bold leading-tight tracking-[-.04em] sm:text-4xl">Vamos conversar sobre a sua escola?</h2><p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">Conte para nós o que sua equipe precisa. Monte uma proposta com os módulos e a quantidade de alunos que fazem sentido para sua operação.</p></div><ProposalButton className={primary+" mt-6 lg:mt-0 lg:shrink-0"}/></div></section>
  </main>
  <footer className="border-t border-slate-200"><div className={shell+" flex flex-wrap items-center justify-between gap-4 py-6 text-xs text-slate-500 sm:text-sm"}><p>© {new Date().getFullYear()} Vestibule</p><nav aria-label="Rodapé" className="flex flex-wrap gap-4 font-semibold"><Link to="/">Página inicial</Link><Link to="/instituicao/login">Portal da instituição</Link><Link to="#duvidas-institucionais">Dúvidas frequentes</Link><Link to="/ajuda">Ajuda</Link><Link to="/contato">Contato</Link><Link to="/termos-e-privacidade">Termos e privacidade</Link><a href="#plataforma" className="flex items-center gap-1">Conhecer plataforma <ArrowDown className="size-3"/></a></nav><span>Desenvolvido com tecnologia de ponta por <a href="https://smarttex.com.br" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-800">Smarttex</a></span></div></footer>
  {demoActive&&<DemoDialog onClose={closeDemo}/>}
 </div>;
}
