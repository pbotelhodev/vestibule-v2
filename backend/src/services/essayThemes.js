const legacyThemes=[
 {id:"digital-access",title:"Inclusão digital e cidadania no Brasil",prompt:"Discuta os desafios de garantir acesso significativo à tecnologia e proponha medidas para ampliar a participação cidadã."},
 {id:"urban-mobility",title:"Mobilidade urbana e qualidade de vida",prompt:"Analise os obstáculos para deslocamentos sustentáveis e acessíveis nas cidades brasileiras e apresente uma proposta de intervenção."},
 {id:"food-waste",title:"Desperdício de alimentos e responsabilidade coletiva",prompt:"Examine os fatores que contribuem para o desperdício de alimentos e proponha ações que respeitem os direitos humanos."},
 {id:"school-wellbeing",title:"Bem-estar e convivência no ambiente escolar",prompt:"Reflita sobre estratégias para promover a convivência respeitosa e a saúde emocional na comunidade escolar."},
 {id:"water",title:"Uso responsável da água e segurança hídrica",prompt:"Apresente argumentos sobre a preservação dos recursos hídricos e as responsabilidades de cidadãos e instituições."}
];

const additionalThemes=[
 {
  "id": "educacao-01",
  "category": "educacao",
  "title": "Alfabetização na idade adequada",
  "prompt": "Analise os obstáculos à melhoria de alfabetização na idade adequada no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-02",
  "category": "educacao",
  "title": "Educação financeira no ensino básico",
  "prompt": "Analise os obstáculos à melhoria de educação financeira no ensino básico no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-03",
  "category": "educacao",
  "title": "Incentivo à leitura na adolescência",
  "prompt": "Analise os obstáculos à melhoria de incentivo à leitura na adolescência no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-04",
  "category": "educacao",
  "title": "Evasão escolar no ensino médio",
  "prompt": "Analise os obstáculos à melhoria de evasão escolar no ensino médio no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-05",
  "category": "educacao",
  "title": "Valorização dos profissionais da educação",
  "prompt": "Analise os obstáculos à melhoria de valorização dos profissionais da educação no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-06",
  "category": "educacao",
  "title": "Acessibilidade nas escolas públicas",
  "prompt": "Analise os obstáculos à melhoria de acessibilidade nas escolas públicas no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-07",
  "category": "educacao",
  "title": "Formação científica de jovens",
  "prompt": "Analise os obstáculos à melhoria de formação científica de jovens no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-08",
  "category": "educacao",
  "title": "Educação ambiental nas escolas",
  "prompt": "Analise os obstáculos à melhoria de educação ambiental nas escolas no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-09",
  "category": "educacao",
  "title": "Participação das famílias na vida escolar",
  "prompt": "Analise os obstáculos à melhoria de participação das famílias na vida escolar no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-10",
  "category": "educacao",
  "title": "Aprendizagem de línguas estrangeiras",
  "prompt": "Analise os obstáculos à melhoria de aprendizagem de línguas estrangeiras no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-11",
  "category": "educacao",
  "title": "Educação de jovens e adultos",
  "prompt": "Analise os obstáculos à melhoria de educação de jovens e adultos no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-12",
  "category": "educacao",
  "title": "Ensino profissionalizante e inclusão produtiva",
  "prompt": "Analise os obstáculos à melhoria de ensino profissionalizante e inclusão produtiva no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-13",
  "category": "educacao",
  "title": "Combate à violência escolar",
  "prompt": "Analise os obstáculos à melhoria de combate à violência escolar no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-14",
  "category": "educacao",
  "title": "Acesso à educação nas zonas rurais",
  "prompt": "Analise os obstáculos à melhoria de acesso à educação nas zonas rurais no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-15",
  "category": "educacao",
  "title": "Educação para cidadania digital",
  "prompt": "Analise os obstáculos à melhoria de educação para cidadania digital no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-16",
  "category": "educacao",
  "title": "Mediação de conflitos em sala de aula",
  "prompt": "Analise os obstáculos à melhoria de mediação de conflitos em sala de aula no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-17",
  "category": "educacao",
  "title": "Inclusão de alunos com altas habilidades",
  "prompt": "Analise os obstáculos à melhoria de inclusão de alunos com altas habilidades no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-18",
  "category": "educacao",
  "title": "Formação continuada de professores",
  "prompt": "Analise os obstáculos à melhoria de formação continuada de professores no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-19",
  "category": "educacao",
  "title": "Escola em tempo integral",
  "prompt": "Analise os obstáculos à melhoria de escola em tempo integral no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-20",
  "category": "educacao",
  "title": "Preservação das bibliotecas escolares",
  "prompt": "Analise os obstáculos à melhoria de preservação das bibliotecas escolares no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-21",
  "category": "educacao",
  "title": "Aprendizagem de matemática no cotidiano",
  "prompt": "Analise os obstáculos à melhoria de aprendizagem de matemática no cotidiano no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-22",
  "category": "educacao",
  "title": "Educação midiática contra desinformação",
  "prompt": "Analise os obstáculos à melhoria de educação midiática contra desinformação no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-23",
  "category": "educacao",
  "title": "Transição entre escola e mercado de trabalho",
  "prompt": "Analise os obstáculos à melhoria de transição entre escola e mercado de trabalho no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "educacao-24",
  "category": "educacao",
  "title": "Participação estudantil nas decisões escolares",
  "prompt": "Analise os obstáculos à melhoria de participação estudantil nas decisões escolares no contexto brasileiro. Defenda uma tese sobre as responsabilidades da escola, do poder público e da sociedade e proponha intervenção."
 },
 {
  "id": "ambiente-01",
  "category": "ambiente",
  "title": "Proteção dos manguezais brasileiros",
  "prompt": "Examine as causas e as consequências dos desafios relativos a proteção dos manguezais brasileiros. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-02",
  "category": "ambiente",
  "title": "Recuperação de nascentes urbanas",
  "prompt": "Examine as causas e as consequências dos desafios relativos a recuperação de nascentes urbanas. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-03",
  "category": "ambiente",
  "title": "Descarte de resíduos eletrônicos",
  "prompt": "Examine as causas e as consequências dos desafios relativos a descarte de resíduos eletrônicos. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-04",
  "category": "ambiente",
  "title": "Redução do plástico descartável",
  "prompt": "Examine as causas e as consequências dos desafios relativos a redução do plástico descartável. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-05",
  "category": "ambiente",
  "title": "Prevenção de enchentes nas cidades",
  "prompt": "Examine as causas e as consequências dos desafios relativos a prevenção de enchentes nas cidades. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-06",
  "category": "ambiente",
  "title": "Conservação do Cerrado",
  "prompt": "Examine as causas e as consequências dos desafios relativos a conservação do Cerrado. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-07",
  "category": "ambiente",
  "title": "Acesso democrático a áreas verdes",
  "prompt": "Examine as causas e as consequências dos desafios relativos a acesso democrático a áreas verdes. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-08",
  "category": "ambiente",
  "title": "Proteção dos polinizadores",
  "prompt": "Examine as causas e as consequências dos desafios relativos a proteção dos polinizadores. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-09",
  "category": "ambiente",
  "title": "Produção agrícola de baixo impacto",
  "prompt": "Examine as causas e as consequências dos desafios relativos a produção agrícola de baixo impacto. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-10",
  "category": "ambiente",
  "title": "Prevenção de incêndios florestais",
  "prompt": "Examine as causas e as consequências dos desafios relativos a prevenção de incêndios florestais. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-11",
  "category": "ambiente",
  "title": "Preservação das praias",
  "prompt": "Examine as causas e as consequências dos desafios relativos a preservação das praias. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-12",
  "category": "ambiente",
  "title": "Combate ao tráfico de animais silvestres",
  "prompt": "Examine as causas e as consequências dos desafios relativos a combate ao tráfico de animais silvestres. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-13",
  "category": "ambiente",
  "title": "Uso responsável de agrotóxicos",
  "prompt": "Examine as causas e as consequências dos desafios relativos a uso responsável de agrotóxicos. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-14",
  "category": "ambiente",
  "title": "Descarte de medicamentos vencidos",
  "prompt": "Examine as causas e as consequências dos desafios relativos a descarte de medicamentos vencidos. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-15",
  "category": "ambiente",
  "title": "Economia circular nas cidades",
  "prompt": "Examine as causas e as consequências dos desafios relativos a economia circular nas cidades. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-16",
  "category": "ambiente",
  "title": "Eficiência energética nas residências",
  "prompt": "Examine as causas e as consequências dos desafios relativos a eficiência energética nas residências. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-17",
  "category": "ambiente",
  "title": "Proteção das comunidades atingidas pela seca",
  "prompt": "Examine as causas e as consequências dos desafios relativos a proteção das comunidades atingidas pela seca. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-18",
  "category": "ambiente",
  "title": "Recuperação de solos degradados",
  "prompt": "Examine as causas e as consequências dos desafios relativos a recuperação de solos degradados. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-19",
  "category": "ambiente",
  "title": "Gestão de resíduos da construção civil",
  "prompt": "Examine as causas e as consequências dos desafios relativos a gestão de resíduos da construção civil. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-20",
  "category": "ambiente",
  "title": "Redução da poluição sonora",
  "prompt": "Examine as causas e as consequências dos desafios relativos a redução da poluição sonora. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-21",
  "category": "ambiente",
  "title": "Monitoramento da qualidade do ar",
  "prompt": "Examine as causas e as consequências dos desafios relativos a monitoramento da qualidade do ar. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-22",
  "category": "ambiente",
  "title": "Preservação da biodiversidade amazônica",
  "prompt": "Examine as causas e as consequências dos desafios relativos a preservação da biodiversidade amazônica. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-23",
  "category": "ambiente",
  "title": "Adaptação das cidades às ondas de calor",
  "prompt": "Examine as causas e as consequências dos desafios relativos a adaptação das cidades às ondas de calor. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "ambiente-24",
  "category": "ambiente",
  "title": "Responsabilidade ambiental nas cadeias produtivas",
  "prompt": "Examine as causas e as consequências dos desafios relativos a responsabilidade ambiental nas cadeias produtivas. Discuta soluções que conciliem preservação ambiental, desenvolvimento e justiça social."
 },
 {
  "id": "saude-01",
  "category": "saude",
  "title": "Acesso à vacinação nas comunidades isoladas",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em acesso à vacinação nas comunidades isoladas no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-02",
  "category": "saude",
  "title": "Promoção da atividade física entre idosos",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em promoção da atividade física entre idosos no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-03",
  "category": "saude",
  "title": "Prevenção de acidentes domésticos",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em prevenção de acidentes domésticos no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-04",
  "category": "saude",
  "title": "Combate ao estigma dos transtornos mentais",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em combate ao estigma dos transtornos mentais no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-05",
  "category": "saude",
  "title": "Acesso à saúde bucal",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em acesso à saúde bucal no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-06",
  "category": "saude",
  "title": "Prevenção da dengue nas cidades",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em prevenção da dengue nas cidades no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-07",
  "category": "saude",
  "title": "Apoio às famílias de pessoas com doenças raras",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em apoio às famílias de pessoas com doenças raras no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-08",
  "category": "saude",
  "title": "Incentivo à doação de sangue",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em incentivo à doação de sangue no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-09",
  "category": "saude",
  "title": "Prevenção da obesidade infantil sem estigmatização",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em prevenção da obesidade infantil sem estigmatização no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-10",
  "category": "saude",
  "title": "Acesso a serviços de reabilitação",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em acesso a serviços de reabilitação no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-11",
  "category": "saude",
  "title": "Segurança alimentar nas periferias urbanas",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em segurança alimentar nas periferias urbanas no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-12",
  "category": "saude",
  "title": "Valorização da atenção primária à saúde",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em valorização da atenção primária à saúde no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-13",
  "category": "saude",
  "title": "Promoção da saúde dos trabalhadores rurais",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em promoção da saúde dos trabalhadores rurais no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-14",
  "category": "saude",
  "title": "Prevenção de acidentes no trânsito",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em prevenção de acidentes no trânsito no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-15",
  "category": "saude",
  "title": "Acolhimento de pessoas em sofrimento emocional",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em acolhimento de pessoas em sofrimento emocional no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-16",
  "category": "saude",
  "title": "Acesso à informação sobre saúde menstrual",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em acesso à informação sobre saúde menstrual no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-17",
  "category": "saude",
  "title": "Combate à automedicação perigosa",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em combate à automedicação perigosa no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-18",
  "category": "saude",
  "title": "Atenção à saúde de cuidadores familiares",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em atenção à saúde de cuidadores familiares no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-19",
  "category": "saude",
  "title": "Prevenção de doenças relacionadas ao saneamento",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em prevenção de doenças relacionadas ao saneamento no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-20",
  "category": "saude",
  "title": "Promoção de hábitos de sono saudáveis",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em promoção de hábitos de sono saudáveis no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-21",
  "category": "saude",
  "title": "Saúde auditiva da população",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em saúde auditiva da população no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-22",
  "category": "saude",
  "title": "Acesso a atividades de lazer como promoção da saúde",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em acesso a atividades de lazer como promoção da saúde no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-23",
  "category": "saude",
  "title": "Atenção integral à primeira infância",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em atenção integral à primeira infância no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "saude-24",
  "category": "saude",
  "title": "Humanização do atendimento hospitalar",
  "prompt": "Discuta os fatores sociais e institucionais envolvidos em humanização do atendimento hospitalar no Brasil. Proponha estratégias de promoção da saúde e de acesso equitativo aos serviços."
 },
 {
  "id": "tecnologia-01",
  "category": "tecnologia",
  "title": "Proteção de dados pessoais de crianças e adolescentes",
  "prompt": "Analise os desafios de proteção de dados pessoais de crianças e adolescentes na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-02",
  "category": "tecnologia",
  "title": "Inclusão de idosos em serviços digitais",
  "prompt": "Analise os desafios de inclusão de idosos em serviços digitais na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-03",
  "category": "tecnologia",
  "title": "Uso ético de inteligência artificial nas escolas",
  "prompt": "Analise os desafios de uso ético de inteligência artificial nas escolas na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-04",
  "category": "tecnologia",
  "title": "Combate aos golpes digitais",
  "prompt": "Analise os desafios de combate aos golpes digitais na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-05",
  "category": "tecnologia",
  "title": "Acessibilidade de aplicativos públicos",
  "prompt": "Analise os desafios de acessibilidade de aplicativos públicos na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-06",
  "category": "tecnologia",
  "title": "Transparência dos algoritmos de recomendação",
  "prompt": "Analise os desafios de transparência dos algoritmos de recomendação na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-07",
  "category": "tecnologia",
  "title": "Descarte responsável de baterias",
  "prompt": "Analise os desafios de descarte responsável de baterias na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-08",
  "category": "tecnologia",
  "title": "Democratização do acesso à programação",
  "prompt": "Analise os desafios de democratização do acesso à programação na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-09",
  "category": "tecnologia",
  "title": "Direitos dos trabalhadores de plataformas digitais",
  "prompt": "Analise os desafios de direitos dos trabalhadores de plataformas digitais na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-10",
  "category": "tecnologia",
  "title": "Confiabilidade das informações nas redes sociais",
  "prompt": "Analise os desafios de confiabilidade das informações nas redes sociais na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-11",
  "category": "tecnologia",
  "title": "Uso equilibrado de telas na infância",
  "prompt": "Analise os desafios de uso equilibrado de telas na infância na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-12",
  "category": "tecnologia",
  "title": "Preservação da memória cultural em acervos digitais",
  "prompt": "Analise os desafios de preservação da memória cultural em acervos digitais na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-13",
  "category": "tecnologia",
  "title": "Acesso a internet em comunidades remotas",
  "prompt": "Analise os desafios de acesso a internet em comunidades remotas na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-14",
  "category": "tecnologia",
  "title": "Segurança digital de pequenos empreendedores",
  "prompt": "Analise os desafios de segurança digital de pequenos empreendedores na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-15",
  "category": "tecnologia",
  "title": "Participação cidadã em consultas públicas digitais",
  "prompt": "Analise os desafios de participação cidadã em consultas públicas digitais na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-16",
  "category": "tecnologia",
  "title": "Impactos da automação sobre a qualificação profissional",
  "prompt": "Analise os desafios de impactos da automação sobre a qualificação profissional na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-17",
  "category": "tecnologia",
  "title": "Uso de tecnologia no combate ao desperdício de energia",
  "prompt": "Analise os desafios de uso de tecnologia no combate ao desperdício de energia na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-18",
  "category": "tecnologia",
  "title": "Inclusão de pessoas com deficiência em ambientes virtuais",
  "prompt": "Analise os desafios de inclusão de pessoas com deficiência em ambientes virtuais na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-19",
  "category": "tecnologia",
  "title": "Uso de tecnologias assistivas na comunicação",
  "prompt": "Analise os desafios de uso de tecnologias assistivas na comunicação na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-20",
  "category": "tecnologia",
  "title": "Combate a ofensas e perseguição virtuais",
  "prompt": "Analise os desafios de combate a ofensas e perseguição virtuais na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-21",
  "category": "tecnologia",
  "title": "Desigualdade no acesso a equipamentos de informática",
  "prompt": "Analise os desafios de desigualdade no acesso a equipamentos de informática na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-22",
  "category": "tecnologia",
  "title": "Preservação da privacidade em espaços monitorados",
  "prompt": "Analise os desafios de preservação da privacidade em espaços monitorados na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-23",
  "category": "tecnologia",
  "title": "Uso de ciência de dados em políticas públicas",
  "prompt": "Analise os desafios de uso de ciência de dados em políticas públicas na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "tecnologia-24",
  "category": "tecnologia",
  "title": "Responsabilidade na criação de conteúdo sintético",
  "prompt": "Analise os desafios de responsabilidade na criação de conteúdo sintético na sociedade brasileira. Argumente sobre os impactos da transformação digital e apresente uma proposta de intervenção responsável."
 },
 {
  "id": "cultura-01",
  "category": "cultura",
  "title": "Valorização da literatura regional",
  "prompt": "Reflita sobre a importância de valorização da literatura regional para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-02",
  "category": "cultura",
  "title": "Preservação dos saberes tradicionais indígenas",
  "prompt": "Reflita sobre a importância de preservação dos saberes tradicionais indígenas para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-03",
  "category": "cultura",
  "title": "Acesso ao teatro nas cidades pequenas",
  "prompt": "Reflita sobre a importância de acesso ao teatro nas cidades pequenas para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-04",
  "category": "cultura",
  "title": "Preservação das festas populares",
  "prompt": "Reflita sobre a importância de preservação das festas populares para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-05",
  "category": "cultura",
  "title": "Valorização da música produzida nas periferias",
  "prompt": "Reflita sobre a importância de valorização da música produzida nas periferias para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-06",
  "category": "cultura",
  "title": "Acesso aos museus brasileiros",
  "prompt": "Reflita sobre a importância de acesso aos museus brasileiros para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-07",
  "category": "cultura",
  "title": "Proteção do patrimônio arquitetônico",
  "prompt": "Reflita sobre a importância de proteção do patrimônio arquitetônico para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-08",
  "category": "cultura",
  "title": "Valorização das culturas afro-brasileiras",
  "prompt": "Reflita sobre a importância de valorização das culturas afro-brasileiras para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-09",
  "category": "cultura",
  "title": "Inclusão de pessoas com deficiência nas atividades culturais",
  "prompt": "Reflita sobre a importância de inclusão de pessoas com deficiência nas atividades culturais para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-10",
  "category": "cultura",
  "title": "Incentivo à produção audiovisual independente",
  "prompt": "Reflita sobre a importância de incentivo à produção audiovisual independente para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-11",
  "category": "cultura",
  "title": "Preservação das línguas indígenas",
  "prompt": "Reflita sobre a importância de preservação das línguas indígenas para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-12",
  "category": "cultura",
  "title": "Valorização do artesanato local",
  "prompt": "Reflita sobre a importância de valorização do artesanato local para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-13",
  "category": "cultura",
  "title": "Democratização do acesso ao cinema",
  "prompt": "Reflita sobre a importância de democratização do acesso ao cinema para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-14",
  "category": "cultura",
  "title": "Promoção da leitura em espaços públicos",
  "prompt": "Reflita sobre a importância de promoção da leitura em espaços públicos para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-15",
  "category": "cultura",
  "title": "Combate ao preconceito linguístico",
  "prompt": "Reflita sobre a importância de combate ao preconceito linguístico para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-16",
  "category": "cultura",
  "title": "Formação de público para exposições de arte",
  "prompt": "Reflita sobre a importância de formação de público para exposições de arte para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-17",
  "category": "cultura",
  "title": "Preservação de acervos comunitários",
  "prompt": "Reflita sobre a importância de preservação de acervos comunitários para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-18",
  "category": "cultura",
  "title": "Valorização das tradições culinárias regionais",
  "prompt": "Reflita sobre a importância de valorização das tradições culinárias regionais para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-19",
  "category": "cultura",
  "title": "Incentivo à produção literária juvenil",
  "prompt": "Reflita sobre a importância de incentivo à produção literária juvenil para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-20",
  "category": "cultura",
  "title": "Participação das comunidades na gestão cultural",
  "prompt": "Reflita sobre a importância de participação das comunidades na gestão cultural para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-21",
  "category": "cultura",
  "title": "Valorização da dança como expressão cultural",
  "prompt": "Reflita sobre a importância de valorização da dança como expressão cultural para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-22",
  "category": "cultura",
  "title": "Acesso à cultura nas escolas rurais",
  "prompt": "Reflita sobre a importância de acesso à cultura nas escolas rurais para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-23",
  "category": "cultura",
  "title": "Preservação da memória das migrações brasileiras",
  "prompt": "Reflita sobre a importância de preservação da memória das migrações brasileiras para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cultura-24",
  "category": "cultura",
  "title": "Integração entre gerações por meio da cultura",
  "prompt": "Reflita sobre a importância de integração entre gerações por meio da cultura para a identidade e a diversidade brasileiras. Identifique barreiras de acesso ou reconhecimento e proponha ações culturais inclusivas."
 },
 {
  "id": "cidadania-01",
  "category": "cidadania",
  "title": "Garantia do registro civil para todos",
  "prompt": "Examine os obstáculos relacionados a garantia do registro civil para todos no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-02",
  "category": "cidadania",
  "title": "Acessibilidade nas calçadas",
  "prompt": "Examine os obstáculos relacionados a acessibilidade nas calçadas no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-03",
  "category": "cidadania",
  "title": "Participação juvenil na política local",
  "prompt": "Examine os obstáculos relacionados a participação juvenil na política local no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-04",
  "category": "cidadania",
  "title": "Combate à discriminação de pessoas com deficiência",
  "prompt": "Examine os obstáculos relacionados a combate à discriminação de pessoas com deficiência no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-05",
  "category": "cidadania",
  "title": "Acolhimento de migrantes e refugiados",
  "prompt": "Examine os obstáculos relacionados a acolhimento de migrantes e refugiados no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-06",
  "category": "cidadania",
  "title": "Proteção de consumidores idosos",
  "prompt": "Examine os obstáculos relacionados a proteção de consumidores idosos no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-07",
  "category": "cidadania",
  "title": "Garantia dos direitos das crianças",
  "prompt": "Examine os obstáculos relacionados a garantia dos direitos das crianças no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-08",
  "category": "cidadania",
  "title": "Construção de espaços públicos seguros para mulheres",
  "prompt": "Examine os obstáculos relacionados a construção de espaços públicos seguros para mulheres no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-09",
  "category": "cidadania",
  "title": "Redução das desigualdades no acesso à justiça",
  "prompt": "Examine os obstáculos relacionados a redução das desigualdades no acesso à justiça no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-10",
  "category": "cidadania",
  "title": "Ações de combate ao racismo recreativo",
  "prompt": "Examine os obstáculos relacionados a ações de combate ao racismo recreativo no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-11",
  "category": "cidadania",
  "title": "Promoção do respeito entre diferentes crenças",
  "prompt": "Examine os obstáculos relacionados a promoção do respeito entre diferentes crenças no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-12",
  "category": "cidadania",
  "title": "Inclusão social de pessoas em situação de rua",
  "prompt": "Examine os obstáculos relacionados a inclusão social de pessoas em situação de rua no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-13",
  "category": "cidadania",
  "title": "Fortalecimento de conselhos comunitários",
  "prompt": "Examine os obstáculos relacionados a fortalecimento de conselhos comunitários no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-14",
  "category": "cidadania",
  "title": "Enfrentamento da violência contra idosos",
  "prompt": "Examine os obstáculos relacionados a enfrentamento da violência contra idosos no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-15",
  "category": "cidadania",
  "title": "Promoção dos direitos de povos tradicionais",
  "prompt": "Examine os obstáculos relacionados a promoção dos direitos de povos tradicionais no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-16",
  "category": "cidadania",
  "title": "Combate à xenofobia",
  "prompt": "Examine os obstáculos relacionados a combate à xenofobia no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-17",
  "category": "cidadania",
  "title": "Acesso a informações sobre serviços públicos",
  "prompt": "Examine os obstáculos relacionados a acesso a informações sobre serviços públicos no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-18",
  "category": "cidadania",
  "title": "Prevenção da violência doméstica",
  "prompt": "Examine os obstáculos relacionados a prevenção da violência doméstica no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-19",
  "category": "cidadania",
  "title": "Garantia da convivência comunitária de idosos",
  "prompt": "Examine os obstáculos relacionados a garantia da convivência comunitária de idosos no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-20",
  "category": "cidadania",
  "title": "Responsabilidade social no uso de espaços coletivos",
  "prompt": "Examine os obstáculos relacionados a responsabilidade social no uso de espaços coletivos no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-21",
  "category": "cidadania",
  "title": "Promoção do voluntariado com respeito à autonomia",
  "prompt": "Examine os obstáculos relacionados a promoção do voluntariado com respeito à autonomia no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-22",
  "category": "cidadania",
  "title": "Participação de mulheres nos espaços de decisão",
  "prompt": "Examine os obstáculos relacionados a participação de mulheres nos espaços de decisão no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-23",
  "category": "cidadania",
  "title": "Combate ao preconceito contra pessoas LGBTQIA+",
  "prompt": "Examine os obstáculos relacionados a combate ao preconceito contra pessoas LGBTQIA+ no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "cidadania-24",
  "category": "cidadania",
  "title": "Transparência na aplicação de recursos públicos",
  "prompt": "Examine os obstáculos relacionados a transparência na aplicação de recursos públicos no Brasil. Defenda uma posição e apresente medidas capazes de fortalecer a cidadania e os direitos humanos."
 },
 {
  "id": "trabalho-01",
  "category": "trabalho",
  "title": "Inclusão de jovens no primeiro emprego",
  "prompt": "Discuta os desafios de inclusão de jovens no primeiro emprego no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-02",
  "category": "trabalho",
  "title": "Valorização dos trabalhadores de limpeza urbana",
  "prompt": "Discuta os desafios de valorização dos trabalhadores de limpeza urbana no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-03",
  "category": "trabalho",
  "title": "Qualificação profissional de pessoas com deficiência",
  "prompt": "Discuta os desafios de qualificação profissional de pessoas com deficiência no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-04",
  "category": "trabalho",
  "title": "Reconhecimento do trabalho doméstico e de cuidado",
  "prompt": "Discuta os desafios de reconhecimento do trabalho doméstico e de cuidado no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-05",
  "category": "trabalho",
  "title": "Combate ao trabalho infantil",
  "prompt": "Discuta os desafios de combate ao trabalho infantil no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-06",
  "category": "trabalho",
  "title": "Promoção da segurança no trabalho rural",
  "prompt": "Discuta os desafios de promoção da segurança no trabalho rural no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-07",
  "category": "trabalho",
  "title": "Acesso ao empreendedorismo na periferia",
  "prompt": "Discuta os desafios de acesso ao empreendedorismo na periferia no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-08",
  "category": "trabalho",
  "title": "Equidade salarial entre homens e mulheres",
  "prompt": "Discuta os desafios de equidade salarial entre homens e mulheres no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-09",
  "category": "trabalho",
  "title": "Proteção do trabalhador informal",
  "prompt": "Discuta os desafios de proteção do trabalhador informal no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-10",
  "category": "trabalho",
  "title": "Requalificação profissional frente à automação",
  "prompt": "Discuta os desafios de requalificação profissional frente à automação no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-11",
  "category": "trabalho",
  "title": "Conciliar maternidade e trabalho remunerado",
  "prompt": "Discuta os desafios de conciliar maternidade e trabalho remunerado no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-12",
  "category": "trabalho",
  "title": "Promoção de ambientes profissionais respeitosos",
  "prompt": "Discuta os desafios de promoção de ambientes profissionais respeitosos no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-13",
  "category": "trabalho",
  "title": "Valorização do cooperativismo",
  "prompt": "Discuta os desafios de valorização do cooperativismo no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-14",
  "category": "trabalho",
  "title": "Combate ao assédio moral no ambiente de trabalho",
  "prompt": "Discuta os desafios de combate ao assédio moral no ambiente de trabalho no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-15",
  "category": "trabalho",
  "title": "Inclusão profissional de trabalhadores acima de cinquenta anos",
  "prompt": "Discuta os desafios de inclusão profissional de trabalhadores acima de cinquenta anos no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-16",
  "category": "trabalho",
  "title": "Acesso ao crédito por pequenos produtores",
  "prompt": "Discuta os desafios de acesso ao crédito por pequenos produtores no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-17",
  "category": "trabalho",
  "title": "Fortalecimento das economias locais",
  "prompt": "Discuta os desafios de fortalecimento das economias locais no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-18",
  "category": "trabalho",
  "title": "Apoio à inovação em pequenas empresas",
  "prompt": "Discuta os desafios de apoio à inovação em pequenas empresas no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-19",
  "category": "trabalho",
  "title": "Proteção social nas novas relações de trabalho",
  "prompt": "Discuta os desafios de proteção social nas novas relações de trabalho no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-20",
  "category": "trabalho",
  "title": "Incentivo à economia solidária",
  "prompt": "Discuta os desafios de incentivo à economia solidária no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-21",
  "category": "trabalho",
  "title": "Sucessão familiar na agricultura",
  "prompt": "Discuta os desafios de sucessão familiar na agricultura no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-22",
  "category": "trabalho",
  "title": "Redução da informalidade entre jovens trabalhadores",
  "prompt": "Discuta os desafios de redução da informalidade entre jovens trabalhadores no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-23",
  "category": "trabalho",
  "title": "Promoção da cultura de segurança ocupacional",
  "prompt": "Discuta os desafios de promoção da cultura de segurança ocupacional no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "trabalho-24",
  "category": "trabalho",
  "title": "Valorização dos trabalhadores da reciclagem",
  "prompt": "Discuta os desafios de valorização dos trabalhadores da reciclagem no mundo do trabalho brasileiro. Apresente argumentos e uma intervenção que combine dignidade, oportunidades e proteção social."
 },
 {
  "id": "espaco-01",
  "category": "espaco",
  "title": "Acesso à moradia digna",
  "prompt": "Analise as desigualdades e os desafios de acesso à moradia digna no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-02",
  "category": "espaco",
  "title": "Universalização do saneamento básico",
  "prompt": "Analise as desigualdades e os desafios de universalização do saneamento básico no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-03",
  "category": "espaco",
  "title": "Planejamento urbano orientado para pedestres",
  "prompt": "Analise as desigualdades e os desafios de planejamento urbano orientado para pedestres no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-04",
  "category": "espaco",
  "title": "Acessibilidade do transporte coletivo",
  "prompt": "Analise as desigualdades e os desafios de acessibilidade do transporte coletivo no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-05",
  "category": "espaco",
  "title": "Regularização de assentamentos urbanos",
  "prompt": "Analise as desigualdades e os desafios de regularização de assentamentos urbanos no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-06",
  "category": "espaco",
  "title": "Proteção dos moradores de áreas de risco",
  "prompt": "Analise as desigualdades e os desafios de proteção dos moradores de áreas de risco no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-07",
  "category": "espaco",
  "title": "Requalificação de praças públicas",
  "prompt": "Analise as desigualdades e os desafios de requalificação de praças públicas no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-08",
  "category": "espaco",
  "title": "Preservação de rios em áreas urbanizadas",
  "prompt": "Analise as desigualdades e os desafios de preservação de rios em áreas urbanizadas no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-09",
  "category": "espaco",
  "title": "Infraestrutura de lazer em bairros periféricos",
  "prompt": "Analise as desigualdades e os desafios de infraestrutura de lazer em bairros periféricos no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-10",
  "category": "espaco",
  "title": "Valorização das feiras livres",
  "prompt": "Analise as desigualdades e os desafios de valorização das feiras livres no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-11",
  "category": "espaco",
  "title": "Gestão comunitária de hortas urbanas",
  "prompt": "Analise as desigualdades e os desafios de gestão comunitária de hortas urbanas no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-12",
  "category": "espaco",
  "title": "Segurança de ciclistas no trânsito",
  "prompt": "Analise as desigualdades e os desafios de segurança de ciclistas no trânsito no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-13",
  "category": "espaco",
  "title": "Iluminação pública e circulação noturna",
  "prompt": "Analise as desigualdades e os desafios de iluminação pública e circulação noturna no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-14",
  "category": "espaco",
  "title": "Revitalização inclusiva dos centros históricos",
  "prompt": "Analise as desigualdades e os desafios de revitalização inclusiva dos centros históricos no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-15",
  "category": "espaco",
  "title": "Acesso à água potável nas zonas rurais",
  "prompt": "Analise as desigualdades e os desafios de acesso à água potável nas zonas rurais no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-16",
  "category": "espaco",
  "title": "Redução de conflitos pelo uso da terra",
  "prompt": "Analise as desigualdades e os desafios de redução de conflitos pelo uso da terra no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-17",
  "category": "espaco",
  "title": "Integração de bairros por transporte público",
  "prompt": "Analise as desigualdades e os desafios de integração de bairros por transporte público no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-18",
  "category": "espaco",
  "title": "Qualidade das habitações populares",
  "prompt": "Analise as desigualdades e os desafios de qualidade das habitações populares no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-19",
  "category": "espaco",
  "title": "Planejamento de abrigos em desastres climáticos",
  "prompt": "Analise as desigualdades e os desafios de planejamento de abrigos em desastres climáticos no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-20",
  "category": "espaco",
  "title": "Acesso a equipamentos esportivos municipais",
  "prompt": "Analise as desigualdades e os desafios de acesso a equipamentos esportivos municipais no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-21",
  "category": "espaco",
  "title": "Proteção de patrimônios naturais nas cidades",
  "prompt": "Analise as desigualdades e os desafios de proteção de patrimônios naturais nas cidades no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-22",
  "category": "espaco",
  "title": "Descentralização dos serviços públicos",
  "prompt": "Analise as desigualdades e os desafios de descentralização dos serviços públicos no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-23",
  "category": "espaco",
  "title": "Redução de ilhas de calor em bairros vulneráveis",
  "prompt": "Analise as desigualdades e os desafios de redução de ilhas de calor em bairros vulneráveis no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "espaco-24",
  "category": "espaco",
  "title": "Fortalecimento das infraestruturas de pequenas cidades",
  "prompt": "Analise as desigualdades e os desafios de fortalecimento das infraestruturas de pequenas cidades no território brasileiro. Proponha medidas viáveis para a gestão do espaço e a inclusão social."
 },
 {
  "id": "esporte-01",
  "category": "esporte",
  "title": "Incentivo à prática esportiva feminina",
  "prompt": "Discuta as barreiras e possibilidades de incentivo à prática esportiva feminina no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-02",
  "category": "esporte",
  "title": "Acesso ao esporte paralímpico",
  "prompt": "Discuta as barreiras e possibilidades de acesso ao esporte paralímpico no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-03",
  "category": "esporte",
  "title": "Combate ao racismo no futebol",
  "prompt": "Discuta as barreiras e possibilidades de combate ao racismo no futebol no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-04",
  "category": "esporte",
  "title": "Valorização de esportes comunitários",
  "prompt": "Discuta as barreiras e possibilidades de valorização de esportes comunitários no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-05",
  "category": "esporte",
  "title": "Prevenção do abandono esportivo na adolescência",
  "prompt": "Discuta as barreiras e possibilidades de prevenção do abandono esportivo na adolescência no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-06",
  "category": "esporte",
  "title": "Acesso a atividades recreativas na terceira idade",
  "prompt": "Discuta as barreiras e possibilidades de acesso a atividades recreativas na terceira idade no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-07",
  "category": "esporte",
  "title": "Incentivo a modalidades esportivas regionais",
  "prompt": "Discuta as barreiras e possibilidades de incentivo a modalidades esportivas regionais no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-08",
  "category": "esporte",
  "title": "Combate à violência entre torcidas",
  "prompt": "Discuta as barreiras e possibilidades de combate à violência entre torcidas no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-09",
  "category": "esporte",
  "title": "Equidade de oportunidades para atletas de base",
  "prompt": "Discuta as barreiras e possibilidades de equidade de oportunidades para atletas de base no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-10",
  "category": "esporte",
  "title": "Inclusão de crianças com deficiência em aulas de educação física",
  "prompt": "Discuta as barreiras e possibilidades de inclusão de crianças com deficiência em aulas de educação física no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-11",
  "category": "esporte",
  "title": "Acesso a piscinas públicas",
  "prompt": "Discuta as barreiras e possibilidades de acesso a piscinas públicas no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-12",
  "category": "esporte",
  "title": "Formação cidadã por meio do esporte escolar",
  "prompt": "Discuta as barreiras e possibilidades de formação cidadã por meio do esporte escolar no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-13",
  "category": "esporte",
  "title": "Financiamento de projetos esportivos sociais",
  "prompt": "Discuta as barreiras e possibilidades de financiamento de projetos esportivos sociais no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-14",
  "category": "esporte",
  "title": "Valorização dos profissionais da educação física",
  "prompt": "Discuta as barreiras e possibilidades de valorização dos profissionais da educação física no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-15",
  "category": "esporte",
  "title": "Combate ao assédio em ambientes esportivos",
  "prompt": "Discuta as barreiras e possibilidades de combate ao assédio em ambientes esportivos no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-16",
  "category": "esporte",
  "title": "Preservação de espaços comunitários para brincadeiras",
  "prompt": "Discuta as barreiras e possibilidades de preservação de espaços comunitários para brincadeiras no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-17",
  "category": "esporte",
  "title": "Uso de bicicletas como atividade recreativa",
  "prompt": "Discuta as barreiras e possibilidades de uso de bicicletas como atividade recreativa no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-18",
  "category": "esporte",
  "title": "Acesso a competições esportivas em áreas rurais",
  "prompt": "Discuta as barreiras e possibilidades de acesso a competições esportivas em áreas rurais no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-19",
  "category": "esporte",
  "title": "Promoção de jogos cooperativos na infância",
  "prompt": "Discuta as barreiras e possibilidades de promoção de jogos cooperativos na infância no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-20",
  "category": "esporte",
  "title": "Esporte como ferramenta de reinserção social",
  "prompt": "Discuta as barreiras e possibilidades de esporte como ferramenta de reinserção social no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-21",
  "category": "esporte",
  "title": "Democratização do acesso a trilhas e parques",
  "prompt": "Discuta as barreiras e possibilidades de democratização do acesso a trilhas e parques no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-22",
  "category": "esporte",
  "title": "Proteção de jovens atletas contra exploração comercial",
  "prompt": "Discuta as barreiras e possibilidades de proteção de jovens atletas contra exploração comercial no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-23",
  "category": "esporte",
  "title": "Inclusão de meninas em modalidades tradicionalmente masculinas",
  "prompt": "Discuta as barreiras e possibilidades de inclusão de meninas em modalidades tradicionalmente masculinas no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "esporte-24",
  "category": "esporte",
  "title": "Respeito à diversidade nos eventos esportivos",
  "prompt": "Discuta as barreiras e possibilidades de respeito à diversidade nos eventos esportivos no Brasil. Defenda uma tese e apresente ações que ampliem o acesso e o respeito no esporte e lazer."
 },
 {
  "id": "convivencia-01",
  "category": "convivencia",
  "title": "Fortalecimento dos vínculos comunitários nas cidades",
  "prompt": "Reflita sobre os desafios de fortalecimento dos vínculos comunitários nas cidades na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-02",
  "category": "convivencia",
  "title": "Valorização dos cuidadores de pessoas idosas",
  "prompt": "Reflita sobre os desafios de valorização dos cuidadores de pessoas idosas na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-03",
  "category": "convivencia",
  "title": "Combate ao isolamento social na velhice",
  "prompt": "Reflita sobre os desafios de combate ao isolamento social na velhice na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-04",
  "category": "convivencia",
  "title": "Respeito às diferenças geracionais",
  "prompt": "Reflita sobre os desafios de respeito às diferenças geracionais na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-05",
  "category": "convivencia",
  "title": "Promoção de ambientes de convivência inter-religiosa",
  "prompt": "Reflita sobre os desafios de promoção de ambientes de convivência inter-religiosa na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-06",
  "category": "convivencia",
  "title": "Prevenção da violência contra animais domésticos",
  "prompt": "Reflita sobre os desafios de prevenção da violência contra animais domésticos na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-07",
  "category": "convivencia",
  "title": "Incentivo à adoção responsável de animais",
  "prompt": "Reflita sobre os desafios de incentivo à adoção responsável de animais na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-08",
  "category": "convivencia",
  "title": "Promoção da solidariedade em emergências",
  "prompt": "Reflita sobre os desafios de promoção da solidariedade em emergências na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-09",
  "category": "convivencia",
  "title": "Uso responsável da comunicação em grupos comunitários",
  "prompt": "Reflita sobre os desafios de uso responsável da comunicação em grupos comunitários na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-10",
  "category": "convivencia",
  "title": "Proteção da infância nas áreas de lazer públicas",
  "prompt": "Reflita sobre os desafios de proteção da infância nas áreas de lazer públicas na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-11",
  "category": "convivencia",
  "title": "Apoio a famílias monoparentais",
  "prompt": "Reflita sobre os desafios de apoio a famílias monoparentais na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-12",
  "category": "convivencia",
  "title": "Promoção da convivência entre vizinhos",
  "prompt": "Reflita sobre os desafios de promoção da convivência entre vizinhos na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-13",
  "category": "convivencia",
  "title": "Combate à estigmatização de pessoas egressas do sistema prisional",
  "prompt": "Reflita sobre os desafios de combate à estigmatização de pessoas egressas do sistema prisional na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-14",
  "category": "convivencia",
  "title": "Apoio a estudantes que conciliam trabalho e estudos",
  "prompt": "Reflita sobre os desafios de apoio a estudantes que conciliam trabalho e estudos na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-15",
  "category": "convivencia",
  "title": "Incentivo à participação de idosos em atividades culturais",
  "prompt": "Reflita sobre os desafios de incentivo à participação de idosos em atividades culturais na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-16",
  "category": "convivencia",
  "title": "Valorização do brincar livre na infância",
  "prompt": "Reflita sobre os desafios de valorização do brincar livre na infância na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-17",
  "category": "convivencia",
  "title": "Promoção da autonomia de pessoas com deficiência",
  "prompt": "Reflita sobre os desafios de promoção da autonomia de pessoas com deficiência na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-18",
  "category": "convivencia",
  "title": "Acolhimento de famílias deslocadas por desastres",
  "prompt": "Reflita sobre os desafios de acolhimento de famílias deslocadas por desastres na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-19",
  "category": "convivencia",
  "title": "Combate à exclusão social motivada pela aparência",
  "prompt": "Reflita sobre os desafios de combate à exclusão social motivada pela aparência na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-20",
  "category": "convivencia",
  "title": "Promoção da empatia nos espaços educativos",
  "prompt": "Reflita sobre os desafios de promoção da empatia nos espaços educativos na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-21",
  "category": "convivencia",
  "title": "Apoio a cuidadores de crianças com deficiência",
  "prompt": "Reflita sobre os desafios de apoio a cuidadores de crianças com deficiência na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-22",
  "category": "convivencia",
  "title": "Fortalecimento de iniciativas comunitárias de alimentação",
  "prompt": "Reflita sobre os desafios de fortalecimento de iniciativas comunitárias de alimentação na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-23",
  "category": "convivencia",
  "title": "Responsabilidade coletiva na prevenção do abandono animal",
  "prompt": "Reflita sobre os desafios de responsabilidade coletiva na prevenção do abandono animal na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 },
 {
  "id": "convivencia-24",
  "category": "convivencia",
  "title": "Construção de relações respeitosas nas redes sociais",
  "prompt": "Reflita sobre os desafios de construção de relações respeitosas nas redes sociais na sociedade brasileira. Apresente argumentos e uma intervenção que fortaleça relações respeitosas e a responsabilidade coletiva."
 }
];
module.exports=Object.freeze([...legacyThemes,...additionalThemes].map(Object.freeze));
