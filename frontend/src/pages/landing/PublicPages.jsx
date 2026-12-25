import { createElement } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Mail, MessageCircle, GraduationCap, Building2, Target, ChartNoAxesCombined, BookOpen, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "../../components/ui/Logo";
import Footer from "../../components/ui/Footer";
import { usePageTitle } from "../../components/hooks/usePageTitle";
import { faqs } from "../../services/faqs";
import { LEGAL_VERSION, LEGAL_DATE } from "../../services/legalVersion";

const contactEmail = "pbotelhodev@gmail.com";
const mail = (subject) => "mailto:" + contactEmail + "?subject=" + encodeURIComponent(subject);
const primary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#087E76] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#076961] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const secondary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const links = [{to:"/sobre",label:"Sobre"},{to:"/ajuda",label:"Ajuda"},{to:"/contato",label:"Contato"},{to:"/termos-e-privacidade",label:"Termos e privacidade"}];

function PageShell({ page, kicker, title, intro, children }) {
  usePageTitle(page);
  return <div className="min-h-screen bg-white text-slate-900">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link to="/" aria-label="Ir à página inicial" className="block w-fit"><Logo variant="teal"/></Link>
        <nav aria-label="Navegação institucional" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-slate-600">{links.map(l=><Link key={l.to} className={"hover:text-teal-800 "+(page===l.label||page==="Suporte e ajuda"&&l.label==="Ajuda"?"text-teal-800":"")} to={l.to}>{l.label}</Link>)}</nav>
        <Link to="/login" className="hidden rounded-xl border border-teal-100 bg-teal-50 px-4 py-2 text-sm font-bold text-teal-800 sm:inline-flex">Entrar <ArrowRight className="ml-2 size-4"/></Link>
      </div>
    </header>
    <main>
      <section className="relative isolate overflow-hidden border-b border-teal-100 bg-[#073D3B] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 -z-10 h-[480px] w-[680px] rotate-[-20deg] rounded-full border border-white/10 bg-teal-800/20"/>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 right-[8%] -z-10 size-[350px] rounded-full border border-white/10"/>
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-16">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-teal-100 hover:text-white"><ArrowLeft className="size-4"/>Página inicial</Link>
          <p className="mt-6 text-xs font-bold uppercase tracking-[.17em] text-[#9DEBDD]">{kicker}</p>
          <h1 className="mt-3 max-w-3xl text-[clamp(2rem,5vw,3.8rem)] font-extrabold leading-[1.07] tracking-[-.05em]">{title}</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-teal-50/85 sm:text-lg">{intro}</p>
        </div>
      </section>
      {children}
    </main>
    <Footer/>
  </div>;
}

function ActionRow({Icon, title, description, to, label, href}) {
  const action=to?<Link to={to} className={secondary}>{label}<ArrowRight className="size-4"/></Link>:<a href={href} className={secondary}>{label}<ArrowRight className="size-4"/></a>;
  return <div className="flex flex-col gap-4 border-b border-slate-200 py-6 last:border-b-0 sm:flex-row sm:items-center">
    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800">{createElement(Icon,{className:"size-5"})}</span>
    <div className="flex-1"><h3 className="font-extrabold tracking-tight text-slate-950">{title}</h3><p className="mt-1 max-w-lg text-sm leading-6 text-slate-500">{description}</p></div>
    {action}
  </div>;
}

export function SupportPage(){
  const questions=[...faqs,
    {question:"Como recupero minha senha?",answer:"Use a opção de recuperação na tela de login. Se sua conta for de uma instituição, procure a equipe responsável da escola para solicitar a redefinição."},
    {question:"Já tenho conta individual. Como me vinculo a outra escola?",answer:"No perfil da sua conta individual, informe o código da instituição e envie a solicitação. Acompanhe a aprovação. Seu perfil escolar tem acesso independente."},
    {question:"Como solicito ajuda sobre uma cobrança ou estorno?",answer:"Acesse seu perfil, abra um chamado e escolha o assunto relacionado à cobrança ou ao estorno. Se não conseguir entrar, envie um e-mail pelo canal de contato; não inclua senhas ou dados completos do cartão."}
  ];
  return <PageShell page="Suporte e ajuda" kicker="Central de ajuda" title="Como podemos ajudar?" intro="Encontre respostas sobre sua conta, simulados, assinaturas e acesso institucional.">
    <section className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_.8fr] lg:py-16">
      <div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Perguntas frequentes</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight">O que você precisa saber</h2>
        <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {questions.map((q,i)=><details name="support-faq" key={i} className="group p-4 sm:p-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">{q.question}<ChevronDown className="size-5 shrink-0 text-teal-800 transition group-open:rotate-180"/></summary><p className="mt-3 text-sm leading-7 text-slate-600">{q.answer}</p></details>)}
        </div>
      </div>
      <aside className="self-start rounded-2xl border border-teal-100 bg-[#f7faf9] p-5 sm:p-7"><MessageCircle className="size-7 text-teal-700"/><h2 className="mt-4 text-xl font-extrabold">Precisa de atendimento?</h2><p className="mt-2 text-sm leading-6 text-slate-600">Se você tem conta, abra um chamado no perfil. Assim é possível acompanhar solicitações e respostas.</p>
        <Link to="/student/perfil" className={primary+" mt-5 w-full"}>Acessar meu perfil <ArrowRight className="size-4"/></Link>
        <Link to="/credenciais/recuperar" className={secondary+" mt-3 w-full"}>Recuperar acesso</Link>
        <div className="mt-5 border-t border-teal-100 pt-5 text-sm text-slate-600">Não tem acesso à conta? <Link to="/contato" className="font-bold text-teal-800 hover:underline">Entre em contato.</Link></div>
      </aside>
    </section>
  </PageShell>;
}

export function AboutPage(){
  return <PageShell page="Sobre" kicker="Conheça o Vestibule" title="Estudar melhor começa com clareza." intro="Uma plataforma que aproxima estudantes e educadores de uma preparação mais organizada, prática e consciente.">
    <section className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:py-16">
      <div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Nosso propósito</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight">Do simulado à próxima conquista.</h2><p className="mt-4 text-base leading-8 text-slate-600">O Vestibule reúne prática, resultados, histórico e acompanhamento de estudos. A proposta é tornar cada tentativa útil para que o estudante entenda onde evoluir, sem prometer uma aprovação ou nota específica.</p><Link to="/signup" className={primary+" mt-6"}>Começar gratuitamente <ArrowRight className="size-4"/></Link></div>
      <div className="divide-y divide-slate-200 border-y border-slate-200">
        {[{Icon:Target,title:"Preparação com propósito",text:"Defina suas metas, pratique e acompanhe seus pontos fortes e oportunidades de melhoria."},{Icon:ChartNoAxesCombined,title:"Desempenho que orienta",text:"Consulte suas tentativas, correções e os recursos de acompanhamento disponíveis no seu plano."},{Icon:Building2,title:"Estrutura para instituições",text:"Escolas e cursinhos contam com um ambiente institucional, perfis e avaliações organizados de acordo com os recursos contratados."}].map(({Icon,title,text})=><div key={title} className="flex gap-4 py-6">{createElement(Icon,{className:"mt-1 size-7 shrink-0 text-teal-700"})}<div><h3 className="text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-600">{text}</p></div></div>)}
      </div>
    </section>
    <section className="border-y border-teal-100 bg-[#f7faf9]"><div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:grid-cols-2 sm:px-8">
      <div><GraduationCap className="size-7 text-teal-700"/><h2 className="mt-3 text-xl font-bold">Para estudantes</h2><p className="mt-2 text-sm leading-6 text-slate-600">Conheça os planos e os recursos de preparação individual.</p><Link to="/planos" className={secondary+" mt-4"}>Ver planos <ArrowRight className="size-4"/></Link></div>
      <div><Building2 className="size-7 text-teal-700"/><h2 className="mt-3 text-xl font-bold">Para instituições</h2><p className="mt-2 text-sm leading-6 text-slate-600">Entenda como a plataforma pode apoiar sua equipe pedagógica.</p><Link to="/enterprise" className={secondary+" mt-4"}>Solução institucional <ArrowRight className="size-4"/></Link></div>
    </div></section>
  </PageShell>;
}

export function ContactPage(){
  return <PageShell page="Contato" kicker="Fale conosco" title="Vamos conversar." intro="Escolha o canal mais adequado para sua necessidade.">
    <section className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1.2fr_.8fr] lg:py-16">
      <div><h2 className="text-2xl font-extrabold tracking-tight">Encontre o canal certo</h2>
      <div className="mt-4">
        <ActionRow Icon={MessageCircle} title="Atendimento ao aluno" description="Problemas de acesso, simulados, desempenho, cobrança ou estorno. Pelo perfil, você acompanha seus chamados." to="/student/perfil" label="Abrir chamado"/>
        <ActionRow Icon={Building2} title="Escolas e cursinhos" description="Conheça os recursos para instituições e solicite uma proposta comercial." to="/enterprise" label="Área institucional"/>
        <ActionRow Icon={ShieldCheck} title="Privacidade e seus dados" description="Solicitações de acesso, correção ou eliminação de dados e outras dúvidas sobre privacidade." href={mail("Vestibule | Privacidade")} label="Enviar e-mail"/>
      </div></div>
      <aside className="self-start rounded-2xl border border-teal-100 bg-[#f7faf9] p-6 sm:p-8"><Mail className="size-8 text-teal-700"/><h2 className="mt-4 text-xl font-extrabold">Contato geral</h2><p className="mt-3 text-sm leading-6 text-slate-600">Para assuntos gerais ou quando não for possível acessar sua conta, escreva diretamente para:</p><a className="mt-3 block break-all text-sm font-bold text-teal-800 hover:underline" href={mail("Vestibule | Contato")}>{contactEmail}</a><a href={mail("Vestibule | Contato")} className={primary+" mt-5 w-full"}>Enviar e-mail <ArrowRight className="size-4"/></a><p className="mt-5 border-t border-teal-100 pt-4 text-xs leading-6 text-slate-500">O botão abre seu aplicativo de e-mail. Não envie sua senha, códigos de acesso ou números completos de cartão.</p></aside>
    </section>
  </PageShell>;
}

const terms = [
 {id:"uso",title:"1. Serviço e uso da plataforma",body:"O Vestibule oferece recursos de preparação educacional, incluindo simulados, resultados e acompanhamento de desempenho, conforme o ambiente e os recursos disponíveis. Não é uma instituição de ensino, não substitui orientação pedagógica e não garante aprovação, nota ou resultado em processos seletivos. Use a plataforma para fins legítimos de estudo e respeite os direitos de terceiros."},
 {id:"conta",title:"2. Conta e responsabilidades",body:"Informe dados corretos, mantenha suas credenciais em sigilo e comunique acessos indevidos. Não compartilhe contas, tente acessar perfis alheios, manipule resultados ou rankings, distribua conteúdo protegido sem autorização ou interfira na segurança da plataforma. O acesso pode ser restringido em caso de fraude, risco à segurança ou violação das regras aplicáveis, preservados os direitos legais do usuário."},
 {id:"planos",title:"3. Planos e contratação",body:"O cadastro individual começa no plano Free. Os recursos, limites e valores dos planos Pro e Premium são os exibidos nas páginas de planos e na contratação. A assinatura só é ativada depois da confirmação do pagamento. Antes de contratar, confira o valor total, a duração, a forma de pagamento e as condições de renovação. Se houver cobrança recorrente, ela depende de autorização e das condições informadas na contratação. Quando a compra estiver indisponível, não efetue pagamento por canais não confirmados."},
 {id:"cancelamento",title:"4. Cancelamento e reembolso",body:"Solicite o cancelamento, a interrupção de futuras cobranças ou o reembolso pelo atendimento do perfil ou pelo e-mail de contato. Compras a distância estão sujeitas ao direito de arrependimento previsto no art. 49 do Código de Defesa do Consumidor, no prazo legal de sete dias. O atendimento não elimina ou limita esse direito nem outros direitos obrigatórios. Guarde a confirmação e o protocolo da solicitação."},
 {id:"instituicoes",title:"5. Ambientes institucionais",body:"Escolas e cursinhos administram seus ambientes e aprovam solicitações de vínculo. Perfis escolares e individuais são separados; um vínculo não transfere automaticamente a assinatura pessoal ou o histórico privado para a instituição. A experiência escolar depende dos recursos contratados e das permissões concedidas ao perfil."},
 {id:"conteudo",title:"6. Conteúdo, disponibilidade e alterações",body:"Respeite os direitos autorais dos materiais e não reproduza ou redistribua conteúdo sem autorização. Os recursos podem ser atualizados ou temporariamente ficar indisponíveis. Mudanças relevantes deverão ser informadas de modo adequado, sem suprimir direitos legais ou condições já contratadas. Para dúvidas, procure o atendimento."}
];
const privacy = [
 {id:"dados",title:"7. Dados tratados",body:"Podemos tratar dados de cadastro e autenticação (nome, e-mail, apelido, credencial protegida e registros de acesso); telefone, foto, endereço e objetivos quando preenchidos; respostas, resultados e registros de estudo; informações de vínculo institucional, assinatura, cobrança, pedidos de suporte e registros técnicos necessários. Não informe dados sensíveis ou credenciais de terceiros nos chamados."},
 {id:"finalidade",title:"8. Por que tratamos dados",body:"Para criar e proteger sua conta, fornecer os recursos solicitados, registrar avaliações, gerar indicadores, organizar vínculos escolares, atender solicitações, administrar contratações e cumprir obrigações legais. Conforme a finalidade, o tratamento pode se apoiar na execução de contrato, cumprimento de obrigação legal ou outra hipótese legal aplicável. A leitura desta política não é autorização genérica para usos opcionais."},
 {id:"compartilhamento",title:"9. Compartilhamento e ambientes escolares",body:"Os dados relevantes ao perfil institucional podem ser acessados pela escola e por profissionais autorizados, para atividades pedagógicas e administração do vínculo. Serviços técnicos necessários à operação podem tratar informações sob condições adequadas de proteção. Ao consultar voluntariamente um CEP, somente o CEP é enviado ao serviço de consulta. Se houver integração de pagamento, os dados necessários à transação serão tratados pelo provedor indicado no checkout. Não compartilhe dados de cartão em mensagens."},
 {id:"publicidade",title:"10. Comunicações, publicidade e armazenamento local",body:"Podemos usar os recursos de sessão e armazenamento do navegador necessários ao login, à segurança e às preferências. Caso sejam adotadas comunicações promocionais ou publicidade personalizada, seu tratamento será informado separadamente, com os controles e bases legais adequados. O aceite obrigatório dos termos não equivale a consentimento para anúncios personalizados."},
 {id:"menores",title:"11. Crianças e adolescentes",body:"O tratamento de dados de crianças e adolescentes deve considerar seu melhor interesse. Usuários menores de idade devem usar a plataforma com orientação de seu responsável legal e, quando necessário, autorização e acompanhamento apropriados. A instituição e o responsável podem solicitar orientações e exercer os direitos aplicáveis. Não utilizamos este aceite como substituto da autorização de responsável legal quando ela for exigida."},
 {id:"retencao",title:"12. Segurança e conservação",body:"Buscamos limitar o acesso aos dados às pessoas e serviços autorizados e aplicar medidas de segurança. Informações são mantidas enquanto necessárias para as finalidades descritas, obrigações legais, segurança, defesa de direitos e gestão de solicitações. Os prazos dependem da categoria e do contexto da informação. Nenhum sistema pode garantir segurança absoluta; comunique incidentes suspeitos pelo contato oficial."},
 {id:"direitos",title:"13. Seus direitos e contato",body:"Nos termos da LGPD, você pode solicitar confirmação de tratamento, acesso, correção, portabilidade quando aplicável, informações sobre compartilhamento, anonimização, bloqueio ou eliminação quando cabível, revisão de decisões automatizadas nas hipóteses legais, oposição e revogação de consentimento quando essa for a base utilizada. Envie sua solicitação para o canal de privacidade. Poderemos confirmar sua identidade para evitar acesso indevido aos dados. Você também pode recorrer à Autoridade Nacional de Proteção de Dados."}
];
function LegalSection({entries}){return <div className="divide-y divide-slate-200">{entries.map(s=><section id={s.id} key={s.id} className="scroll-mt-6 py-5"><h3 className="text-lg font-extrabold tracking-tight text-slate-900">{s.title}</h3><p className="mt-3 text-sm leading-7 text-slate-600">{s.body}</p></section>)}</div>}

export function TermsAndPrivacyPage(){
 return <PageShell page="Termos e privacidade" kicker="Transparência e confiança" title="Termos de uso e privacidade" intro="Conheça as regras de utilização do Vestibule e como os dados pessoais são tratados.">
   <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[230px_minmax(0,1fr)] lg:py-14">
     <aside className="self-start rounded-xl border border-slate-200 p-4 lg:sticky lg:top-5">
       <p className="flex items-center gap-2 text-sm font-extrabold"><BookOpen className="size-4 text-teal-700"/> Neste documento</p>
       <nav aria-label="Índice do documento" className="mt-3 space-y-1 text-xs leading-5">{[{title:"Termos de uso",id:"termos"},{title:"Política de privacidade",id:"privacidade"},...terms,...privacy].map(s=><a key={s.id} href={"#"+s.id} className="block rounded-md px-2 py-1.5 text-slate-600 hover:bg-teal-50 hover:text-teal-800">{s.title}</a>)}</nav>
     </aside>
     <article className="min-w-0">
       <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-xs text-teal-900"><span className="font-bold">Versão {LEGAL_VERSION}</span><span>Atualização: {LEGAL_DATE}</span></div>
       <h2 id="termos" className="mt-8 scroll-mt-6 text-2xl font-extrabold tracking-tight">Termos de uso</h2>
       <p className="mt-2 text-sm leading-7 text-slate-600">Estas condições regem o uso da plataforma Vestibule. Leia também os avisos de contratação no checkout e as regras próprias do ambiente institucional.</p>
       <LegalSection entries={terms}/>
       <h2 id="privacidade" className="mt-8 scroll-mt-6 text-2xl font-extrabold tracking-tight">Política de privacidade</h2>
       <p className="mt-2 text-sm leading-7 text-slate-600">O tratamento de informações deve respeitar a Lei Geral de Proteção de Dados Pessoais (LGPD) e as demais normas aplicáveis.</p>
       <LegalSection entries={privacy}/>
       <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5"><h3 className="font-extrabold">Contato e referências</h3><p className="mt-2 text-sm leading-6 text-slate-600">Questões sobre o serviço e tratamento de dados: <a href={mail("Vestibule | Privacidade")} className="break-all font-bold text-teal-800 hover:underline">{contactEmail}</a>.</p><div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-teal-800"><a href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm" target="_blank" rel="noopener noreferrer" className="underline">Lei nº 13.709/2018 (LGPD)</a><a href="https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm" target="_blank" rel="noopener noreferrer" className="underline">Código de Defesa do Consumidor</a><a href="https://www.gov.br/anpd/pt-br" target="_blank" rel="noopener noreferrer" className="underline">ANPD</a></div></div>
     </article>
   </div>
 </PageShell>;
}
