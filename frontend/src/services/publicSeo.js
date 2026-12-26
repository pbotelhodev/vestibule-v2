export const SITE_ORIGIN = "https://vestibule.com.br";
export const SITE_HOST = "vestibule.com.br";
export const SOCIAL_IMAGE = SITE_ORIGIN + "/og-vestibule.png";
export const PUBLIC_PAGES = {
  "/": {
    label: "Início",
    title: "Vestibule | Simulados e preparação para ENEM, vestibulares e concursos",
    description: "Pratique com simulados online e acompanhe seu desempenho na preparação para ENEM, vestibulares e concursos. Conheça os recursos para estudantes e instituições.",
    heading: "Prepare-se com simulados para provas e acompanhe sua evolução",
    sections: [["Sua preparação", "Para quem se prepara para ENEM, vestibulares ou concursos: pratique questões, acompanhe seus acertos, estabeleça metas e use seu histórico para orientar os estudos."], ["Estude no seu ritmo", "Conheça os planos Free, Pro e Premium para diferentes necessidades de preparação."], ["Para escolas e cursinhos", "Organize avaliações, acompanhe estudantes e resultados em um ambiente institucional."]]
  },
  "/enterprise": {
    label: "Instituições",
    title: "Simulados e gestão pedagógica para instituições | Vestibule",
    description: "Avaliações digitais, desempenho por matéria, portal institucional personalizado e recursos modulares para escolas e cursinhos. Consulte a proposta por aluno ativo.",
    heading: "Avaliações digitais e acompanhamento pedagógico para escolas e cursinhos",
    sections: [["Avaliações próprias e catálogo Vestibule", "Escolha avaliações próprias ou o catálogo de simulados Vestibule no plano base a partir de R$ 7 por aluno ativo ao mês. A combinação e os recursos adicionais estão disponíveis na proposta."],["Acompanhamento pedagógico", "Organize perfis de gestão, professores e estudantes, consulte resultados e acompanhe dificuldades por matéria."],["Portal da sua instituição", "Personalize a identidade visual e acesse um ambiente institucional em subdomínio próprio."],["Proposta institucional", "Conheça a contratação modular por aluno ativo e solicite uma proposta."]]
  },
  "/planos": {
    label: "Planos",
    title: "Planos Free, Pro e Premium | Vestibule",
    description: "Compare os planos individuais do Vestibule e escolha os recursos para sua preparação. Consulte também as opções de contratação institucional.",
    heading: "Escolha seu plano de estudos", sections: [["Free", "Comece a estudar com simulados e recursos essenciais."],["Pro", "Amplie sua experiência de estudos e acompanhe seu desempenho."],["Premium", "Conheça o plano mais completo, com recursos avançados de preparação."],["Institucional", "Escolas e cursinhos podem solicitar propostas personalizadas."]]
  },
  "/sobre": {
    label: "Sobre",
    title: "Sobre o Vestibule | Plataforma de preparação e aprendizagem",
    description: "Conheça a proposta do Vestibule: conectar prática, avaliação e desempenho para orientar estudantes, escolas e cursinhos em sua evolução.",
    heading: "Conheça o Vestibule",
    sections: [["Nossa proposta", "Transformar preparação em progresso, reunindo simulados e acompanhamento de resultados para que estudantes saibam onde evoluir."],["Para instituições de ensino", "Apoiar equipes pedagógicas com ferramentas de avaliação e acompanhamento de aprendizagem."]]
  },
  "/ajuda": {
    label: "Ajuda",
    title: "Central de ajuda | Vestibule",
    description: "Encontre orientações sobre conta, simulados, desempenho, planos e atendimento do Vestibule.",
    heading: "Central de ajuda do Vestibule",
    sections: [["Conta e acesso", "Encontre orientações para criar e acessar sua conta."],["Estudos", "Consulte ajuda sobre simulados e acompanhamento de desempenho."],["Atendimento", "Acesse a página de contato para receber suporte."]]
  },
  "/contato": {
    label: "Contato",
    title: "Contato e atendimento | Vestibule",
    description: "Entre em contato com o Vestibule para dúvidas, suporte a estudantes e atendimento comercial para escolas e cursinhos.",
    heading: "Fale com o Vestibule",
    sections: [["Suporte", "Envie suas dúvidas e solicitações pela página de contato."],["Instituições", "Conheça nossas soluções institucionais e solicite atendimento comercial."]]
  },
  "/termos-e-privacidade": {
    label: "Termos e privacidade",
    title: "Termos de uso e política de privacidade | Vestibule",
    description: "Consulte os termos de uso, as regras do Vestibule e as informações sobre tratamento de dados pessoais.",
    heading: "Termos de uso e privacidade",
    sections: [["Transparência", "Conheça as regras de utilização da plataforma e as informações sobre tratamento de dados pessoais na página oficial."]]
  }
};
export function publicPage(pathname) {
  const path = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  return Object.hasOwn(PUBLIC_PAGES, path) ? { ...PUBLIC_PAGES[path], path, url: SITE_ORIGIN + path } : null;
}
export function structuredData(page) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {"@type":"Organization", "@id":SITE_ORIGIN + "/#organization", name:"Vestibule", url:SITE_ORIGIN + "/", logo:SITE_ORIGIN + "/brand-icon.png"},
      {"@type":"WebSite", "@id":SITE_ORIGIN + "/#website", name:"Vestibule", url:SITE_ORIGIN + "/", inLanguage:"pt-BR", publisher:{"@id":SITE_ORIGIN + "/#organization"}},
      {"@type":"WebPage", "@id": page.url + "#webpage", name:page.title, description:page.description, url:page.url, inLanguage:"pt-BR", isPartOf:{"@id":SITE_ORIGIN + "/#website"}}
    ]
  };
}

