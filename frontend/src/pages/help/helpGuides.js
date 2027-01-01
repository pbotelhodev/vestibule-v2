const individual=["free","pro","premium"];
const school=["gestor","professor","escolar"];
const everyone=[...individual,...school];
export const helpProfiles=[["all","Todos"],["free","Aluno Free"],["pro","Aluno Pro"],["premium","Aluno Premium"],["gestor","Responsável da instituição"],["professor","Professor"],["escolar","Aluno da escola"]];
export const helpCategories=[["all","Todos os assuntos"],["acesso","Primeiros passos"],["simulados","Simulados e provas"],["resultados","Resultados e estudos"],["gestao","Gestão institucional"],["contrato","Planos e contratos"],["suporte","Conta e suporte"]];
const step=(title,screen,action,body,tip)=>({title,screen,action,body,tip});
export const helpGuides=[
 {id:"criar-conta",title:"Crie sua conta individual",description:"Comece gratuitamente e saiba como entrar pela primeira vez.",category:"acesso",profiles:individual,tags:"cadastro signup login criar conta e-mail senha",steps:[
  step("Abra a página inicial","Página inicial","Criar conta","No navegador do celular ou computador, abra o site do Vestibule e selecione Criar conta. Não é preciso ter uma escola vinculada."),
  step("Preencha seus dados","Cadastro","Dados da conta","Informe os dados solicitados com atenção, use um e-mail que você consegue acessar e crie uma senha segura.","Leia os termos e confira tudo antes de confirmar. Nunca compartilhe sua senha."),
  step("Confirme e entre","Entrar","Acessar minha conta","Siga a confirmação exibida pelo sistema, se solicitada. Entre com o seu acesso e abra o Painel do aluno."),
  step("Conheça a página inicial do aluno","Painel","Simulados","O painel mostra seu progresso, atalhos e as opções do seu plano. Para começar, abra Simulados.")
 ]},
 {id:"planos-individuais",title:"Entenda Free, Pro e Premium",description:"Saiba o que cada plano permite e como conferir sua assinatura.",category:"contrato",profiles:individual,tags:"planos preço assinatura crédito tentativas refazer upgrade pagamento",steps:[
  step("Comece pelo Free","Planos","Free","A conta individual começa no plano gratuito. O Free inclui duas tentativas mensais no total, conforme as regras e o saldo mostrados no painel."),
  step("Compare o Pro","Planos","Pro","O Pro dá acesso a simulados distintos ilimitados, sem repetir os concluídos. Inclui relatórios por matéria e TRI estimada no ENEM quando disponível."),
  step("Conheça o Premium","Planos","Premium","O Premium também permite refazer simulados, consultar relatórios avançados e praticar redação quando o recurso estiver disponível."),
  step("Confira antes de contratar","Meu perfil / assinatura","Ver planos","Consulte benefícios, preço e forma de contratação na página oficial de Planos. Confirme apenas se quiser assinar. O pagamento deve ser confirmado antes da liberação.","Os planos individuais são independentes de contratos escolares.")
 ]},
 {id:"encontrar-simulado",title:"Encontre seu primeiro simulado",description:"Use pesquisa e filtros para achar a avaliação certa.",category:"simulados",profiles:individual,tags:"catálogo busca pesquisar assunto matéria prova ENEM vestibular concurso bloqueado",steps:[
  step("Abra o catálogo","Menu do aluno","Simulados","Entre no seu Painel e toque em Simulados. No celular, abra o menu se necessário."),
  step("Pesquise a prova","Simulados","Buscar simulado","Digite o nome, matéria ou assunto que procura. Use os filtros para reduzir os resultados."),
  step("Confira os detalhes","Cartão do simulado","Ver detalhes","Leia o título, quantidade de questões e disponibilidade. O catálogo indica as avaliações acessíveis ao plano."),
  step("Comece quando estiver pronto","Detalhes do simulado","Iniciar","Confira as instruções e o tempo antes de iniciar. Se estiver bloqueado, leia o motivo indicado; seu plano ou a quantidade de tentativas pode limitar o acesso.")
 ]},
 {id:"fazer-simulado",title:"Responda e entregue uma prova",description:"Aprenda a navegar pelas questões e finalizar sem perder a tentativa.",category:"simulados",profiles:[...individual,"escolar"],tags:"questões alternativas marcar revisão tempo finalizar entregar prova",steps:[
  step("Prepare-se antes de iniciar","Detalhes do simulado","Iniciar simulado","Escolha um local tranquilo e confira a duração. Evite fechar a aba durante a avaliação."),
  step("Selecione sua resposta","Questão atual","Alternativa","Leia o enunciado e toque na alternativa escolhida. Use os controles da prova para navegar entre questões."),
  step("Revise o que ficou pendente","Navegação da prova","Revisar questões","Se a tela permitir marcar questões para revisão, use essa opção para voltar nelas antes de entregar. Confira respostas em branco e o tempo disponível."),
  step("Entregue com atenção","Finalização","Finalizar simulado","Quando terminar, selecione a opção de finalização e confirme a entrega conforme solicitado.","Não confirme a entrega por engano: uma tentativa concluída entra no histórico. Se houver problema, abra chamado em vez de repetir a prova.")
 ]},
 {id:"resultado-e-revisao",title:"Veja o resultado e o gabarito",description:"Interprete acertos, erros e as questões para revisão.",category:"resultados",profiles:[...individual,"escolar"],tags:"resultado gabarito acertos incorreta branco questões revisar exclusão tentativa",steps:[
  step("Abra um resultado concluído","Resultado / histórico","Ver resultado","Depois de entregar, acesse o resultado da tentativa. Se sair da página, procure a tentativa no histórico quando disponível."),
  step("Entenda o resumo","Resultado","Acertos e percentual","O resumo mostra as questões corretas, incorretas e em branco. O percentual de acertos não é, por si só, uma nota TRI."),
  step("Confira o gabarito","Correção","Questões","Leia a resposta correta e compare com a sua. A seção de revisão aparece quando há questões a revisar e o recurso é disponibilizado."),
  step("Solicite ajuda se algo estiver errado","Resultado ou suporte","Solicitar ajuda","Se encontrar divergência no gabarito ou tiver problema com a tentativa, informe o simulado, número da questão e identificação da tentativa ao atendimento.","Uma solicitação de exclusão precisa ser analisada; não é uma exclusão automática.")
 ]},
 {id:"acompanhar-desempenho",title:"Acompanhe sua evolução",description:"Aprenda a ler os relatórios de estudo e a TRI estimada.",category:"resultados",profiles:individual,tags:"desempenho matérias evolução gráficos comparativo TRI ENEM relatório ranking",steps:[
  step("Abra Desempenho","Menu do aluno","Desempenho","O painel de desempenho reúne seus resultados e ajuda a acompanhar os estudos."),
  step("Compare com seus objetivos","Desempenho","Histórico e evolução","Use os indicadores disponíveis para observar se os acertos estão evoluindo. Nos planos Pro e Premium consulte também o acompanhamento por matéria e comparação mensal."),
  step("Entenda a TRI","Resultado ENEM","TRI estimada","A Teoria de Resposta ao Item (TRI) estima o desempenho na avaliação ENEM quando o caderno e o plano oferecem esse recurso.","A nota estimada não é a nota oficial do exame. Outros vestibulares e concursos usam os indicadores próprios apresentados no resultado."),
  step("Planeje a próxima sessão","Desempenho / perfil","Meta de aprovação","Revise assuntos com menor aproveitamento, escolha um novo simulado e ajuste seu objetivo no perfil. O Premium pode mostrar recomendações avançadas quando disponíveis.")
 ]},
 {id:"redacao",title:"Pratique redação",description:"Abra a área de redações, escreva e consulte o histórico.",category:"resultados",profiles:["premium","escolar"],tags:"redação tema editor rascunho histórico correção pedagógica",steps:[
  step("Confira se você tem acesso","Menu","Redação","Procure a opção Redação. Na conta individual, o recurso de prática faz parte do Premium; na escola, depende dos recursos contratados."),
  step("Leia o tema","Redação","Tema de redação","Abra o tema disponibilizado e leia a proposta. No ambiente escolar, siga as orientações da equipe pedagógica."),
  step("Escreva e revise","Editor","Salvar ou enviar","Use o editor e confira o texto antes de finalizar. Salve o rascunho, se a opção estiver disponível."),
  step("Acompanhe seu texto","Histórico","Minhas redações","Consulte os textos enviados e o estado da correção. A avaliação automática não é garantida; no ambiente escolar a equipe pode fazer a correção pedagógica.")
 ]},
 {id:"primeiro-acesso-escola",title:"Entre no ambiente da sua escola",description:"Use o endereço institucional e o perfil correto.",category:"acesso",profiles:school,tags:"escola subdomínio login endereço institucional conta master professor aluno senha temporária",steps:[
  step("Abra o endereço correto","Endereço da instituição","Entrar","Use o endereço que a escola forneceu. Ele identifica o ambiente institucional; não substitua pelo login individual sem orientação."),
  step("Informe seus dados de acesso","Login institucional","E-mail e senha","Use o perfil correspondente: responsável, professor ou aluno. O mesmo e-mail pode ter mais de um perfil; selecione o ambiente certo se houver opção."),
  step("Troque a senha temporária","Primeiro acesso","Nova senha","Se recebeu uma senha temporária, entre e siga a exigência de alteração. Escolha uma senha particular para os próximos acessos.","Não envie a senha temporária ou códigos de confirmação ao suporte. A senha temporária deve ser entregue pelo responsável por canal seguro."),
  step("Confira o seu menu","Ambiente institucional","Início / Visão geral","As opções do menu dependem do perfil, da instituição e dos recursos vigentes. Se um acesso não aparecer, confirme com a gestão.")
 ]},
 {id:"equipe-pedagogica",title:"Organize a equipe pedagógica",description:"Guia para quem administra as contas de professores e gestores.",category:"gestao",profiles:["gestor"],tags:"gestão diretor coordenador supervisor professor equipe cadastro permissões matérias",steps:[
  step("Abra Equipe pedagógica","Menu da instituição","Equipe pedagógica","Entre com o perfil autorizado e consulte os integrantes que já têm acesso."),
  step("Cadastre um integrante","Equipe pedagógica","Cadastrar integrante","Se você tem permissão, escolha Cadastrar integrante e informe os dados de contato e a função correta."),
  step("Defina a função e as matérias","Cadastro de integrante","Função e matérias","Atribua apenas as permissões necessárias. Para professores, confira as matérias vinculadas antes de confirmar."),
  step("Revise o acesso","Equipe pedagógica","Ver dados / Editar","Confira a situação e oriente o integrante a acessar pelo endereço institucional. Se necessário, utilize as opções de edição disponíveis.","A conta master possui permissões especiais. Não compartilhe esse acesso.")
 ]},
 {id:"estudantes-e-turmas",title:"Acompanhe estudantes e vínculos",description:"Cadastre ou vincule alunos, confira dados e organize turmas quando disponíveis.",category:"gestao",profiles:["gestor","professor"],tags:"estudante aluno matrícula turma vínculos cadastro escola",steps:[
  step("Entre em Estudantes","Menu da instituição","Estudantes","Use esta área para consultar os estudantes vinculados à instituição. Professores podem ver os dados conforme sua permissão."),
  step("Cadastre ou analise um vínculo","Estudantes / Solicitações de vínculo","Cadastrar estudante","Se a sua função permitir, cadastre o estudante ou analise uma solicitação de vínculo. Confira os dados e confirme apenas a ação correta."),
  step("Organize os alunos","Estudantes","Turma","Quando a opção de turmas estiver disponível no seu ambiente, confira o grupo correto antes de associar estudantes.","Não presuma que uma função está disponível para todos os perfis ou contratos."),
  step("Consulte os resultados escolares","Estudantes","Ver dados","Abra os dados do aluno para acompanhar as atividades institucionais disponíveis. O histórico individual do Vestibule é separado da escola.")
 ]},
 {id:"criar-prova-escola",title:"Crie um simulado da instituição",description:"Passo a passo do professor ou gestor para preparar avaliações próprias.",category:"simulados",profiles:["gestor","professor"],tags:"novo simulado criar avaliação questões alternativas gabarito publicar aprovação professor",steps:[
  step("Abra Simulados","Menu institucional","Simulados","Entre no ambiente da escola e abra a área Simulados. Confira se seu contrato e suas permissões permitem criar uma avaliação."),
  step("Crie a avaliação","Simulados","Novo simulado","Escolha Novo simulado, preencha título, matéria e instruções. Professores criam conforme as matérias autorizadas."),
  step("Adicione as questões","Editor de simulado","Questões e alternativas","Informe enunciados, alternativas e gabarito. Revise cuidadosamente as respostas e a configuração da prova."),
  step("Encaminhe para revisão","Editor / detalhes","Salvar ou enviar para aprovação","Salve o rascunho e siga a opção de aprovação mostrada. O professor pode precisar encaminhar à gestão; a publicação depende da autorização e dos recursos vigentes.","Caso a configuração de público ou agendamento esteja disponível, confira atentamente quem poderá realizar a avaliação e a vigência.")
 ]},
 {id:"relatorios-escola",title:"Consulte resultados da instituição",description:"Acompanhe avaliações e desempenho pedagógico autorizado.",category:"resultados",profiles:["gestor","professor"],tags:"resultados relatórios pedagógicos desempenho estudantes simulados",steps:[
  step("Localize a avaliação","Simulados","Detalhes do simulado","Escolha uma avaliação da instituição e abra seus detalhes."),
  step("Abra os resultados","Detalhes do simulado","Resultados","Quando houver tentativas concluídas, consulte os resultados disponíveis e compare os acertos."),
  step("Consulte relatórios pedagógicos","Menu institucional","Relatórios pedagógicos","Se o contrato e a sua função permitirem, abra os relatórios para acompanhar indicadores das avaliações e dos estudantes."),
  step("Use os dados com cuidado","Relatório","Revisar resultados","Use os dados para planejar revisões e orientar os alunos. Preserve informações pessoais; não compartilhe relatórios escolares com pessoas sem autorização.")
 ]},
 {id:"contrato-institucional",title:"Entenda teste, contrato e contratação",description:"Veja vigência e recursos; saiba o que acontece ao terminar o período gratuito.",category:"contrato",profiles:["gestor"],tags:"teste gratuito expiração contrato recursos primeira contratação mensal anual pagamento preço",steps:[
  step("Consulte contrato e recursos","Menu institucional","Contrato e recursos","Abra a área do contrato para conferir a situação, vigência e módulos registrados."),
  step("Experimente quando autorizado","Visão geral","Período de teste","Se a instituição recebeu um teste gratuito, o painel informa o prazo. Os recursos disponíveis ficam temporariamente liberados conforme o ambiente."),
  step("Escolha após o teste","Contrato e recursos","Escolher recursos","Quando o teste terminar, o administrador institucional pode escolher os módulos de interesse para a equipe comercial. A solicitação não é uma contratação automática."),
  step("Acompanhe a contratação","Renovações","Proposta e documentos","A equipe prepara as condições comerciais. O aceite e o pagamento confirmado são necessários para liberar o contrato pago. Seus dados são preservados durante o processo.")
 ]},
 {id:"renovacoes-instituicao",title:"Aceite e acompanhe uma proposta",description:"Consulte documentos e a situação de contratação ou renovação pelo portal.",category:"contrato",profiles:["gestor"],tags:"renovações contrato proposta aceite comprovante pagamento boleto prazo",steps:[
  step("Abra Renovações","Menu institucional","Renovações","Procure a proposta disponível. Confira o valor, os recursos e a vigência prevista antes de seguir."),
  step("Leia o contrato","Proposta","Baixar contrato","Baixe e leia o documento fornecido pela equipe comercial. Apenas o administrador da instituição pode confirmar o aceite."),
  step("Consulte as instruções","Proposta aceita","Instruções de pagamento","Após o aceite, veja as instruções fornecidas pela equipe. Siga somente os canais oficiais indicados, confira o valor e não compartilhe dados sensíveis."),
  step("Aguarde a confirmação","Renovações","Situação do pagamento","Acompanhe a atualização da proposta. O contrato pago só é liberado com o recebimento confirmado; antecipar uma renovação anual não interrompe a vigência anterior.","Não pague boletos marcados como TESTE ou SANDBOX com dinheiro real. Se aparecer um documento de teste, fale com a equipe.")
 ]},
 {id:"aluno-institucional",title:"Faça as avaliações da sua escola",description:"Aprenda a encontrar simulados escolares, resultados e acesso ao perfil.",category:"simulados",profiles:["escolar"],tags:"aluno escola simulados ranking vínculo atividades notas",steps:[
  step("Entre na sua escola","Área do estudante","Início","Use o endereço institucional e o perfil de aluno. A área escolar é diferente da sua conta pessoal."),
  step("Procure avaliações","Área escolar","Simulados","Abra a lista de simulados da escola e localize a avaliação orientada pelo professor. Verifique se ela está disponível no seu ambiente."),
  step("Faça e entregue","Simulado escolar","Iniciar / Finalizar","Siga as instruções e responda as questões. Revise as respostas antes de entregar."),
  step("Veja resultados escolares","Área escolar","Desempenho / Histórico","Acompanhe resultados e, quando disponível, o ranking da escola. Se a avaliação não aparecer, confirme com a coordenação se seu vínculo e o acesso estão ativos.")
 ]},
 {id:"perfil-e-seguranca",title:"Atualize seu perfil e proteja sua conta",description:"Confira dados, objetivo de estudos e opções de segurança.",category:"suporte",profiles:everyone,tags:"perfil foto senha recuperar alterar e-mail meta suporte segurança",steps:[
  step("Abra Meu perfil","Menu","Meu perfil","Acesse o perfil dentro do ambiente correto. Confira nome, e-mail e os demais dados disponíveis."),
  step("Ajuste suas informações","Meu perfil","Editar / Salvar","Atualize os campos que a tela permite. Confira antes de salvar; no perfil individual, defina seu objetivo de aprovação quando disponível."),
  step("Recupere o acesso com segurança","Entrar","Recuperar acesso","Se esqueceu a senha, procure Recuperar acesso na tela de login. No ambiente escolar, pode ser necessário pedir ajuda à gestão."),
  step("Proteja seus dados","Meu perfil / suporte","Atendimento","Nunca compartilhe senha, código de autenticação ou dados completos de cartão. Se notar acesso suspeito, registre atendimento e proteja suas credenciais.")
 ]},
 {id:"pedir-ajuda",title:"Peça ajuda e acompanhe um chamado",description:"Saiba o que informar para a equipe resolver seu problema com segurança.",category:"suporte",profiles:everyone,tags:"suporte chamado contato gabarito pagamento estorno erro login protocolo",steps:[
  step("Escolha o canal do seu ambiente","Perfil / Suporte","Chamados ou Suporte","No perfil individual, consulte Chamados. No portal da instituição, use Suporte. Se não conseguir entrar, consulte a página pública de ajuda."),
  step("Descreva o problema","Atendimento","Abrir solicitação","Informe o que aconteceu, a tela onde ocorreu e o que já tentou. Para dúvidas de prova, indique o simulado e identificação da tentativa se disponível."),
  step("Inclua o contexto sem segredos","Chamado","Descrição","Evite enviar senhas, códigos, documentos sensíveis ou dados completos do cartão. Se precisar solicitar estorno, siga a opção correspondente nos chamados do perfil quando disponível."),
  step("Acompanhe a resposta","Chamados","Consultar solicitação","Consulte o estado e as respostas no canal onde abriu o chamado. Se utilizou atendimento público, guarde o protocolo e o código privado.")
 ]},
 {id:"problemas-frequentes",title:"Resolva problemas frequentes",description:"Checklist para bloqueios de acesso, telas que não carregam e provas indisponíveis.",category:"suporte",profiles:everyone,tags:"erro tela branca carregar lento acesso bloqueado sem internet navegador atualizar",steps:[
  step("Confira a conexão","Navegador","Atualizar página","Verifique se a internet está funcionando e se está no endereço correto. Atualize a página se não estiver respondendo uma prova em andamento."),
  step("Confira a conta e o ambiente","Login","Conta correta","Certifique-se de ter entrado no perfil certo: individual ou escolar. Caso haja mais de um acesso, confira qual foi escolhido."),
  step("Entenda a indisponibilidade","Área da prova / contrato","Ver motivo","Leia a mensagem de bloqueio. Ela pode estar relacionada a saldo, permissão, vigência, publicação ou situação do vínculo."),
  step("Se continuar, registre atendimento","Suporte","Abrir chamado","Informe a mensagem exibida e a tela em que surgiu. Se possível, anote o momento e o dispositivo usado.","Não tente repetir pagamentos ou entregas quando o sistema ainda não confirmou a operação.")
 ]}
];
export const normalizeHelpText=value=>String(value??"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().trim();
export function findHelpGuides({profile="all",category="all",search=""}={}){
 const terms=normalizeHelpText(search).split(/\s+/).filter(Boolean);
 return helpGuides.filter(guide=>{
  if(profile!=="all"&&!guide.profiles.includes(profile)||category!=="all"&&guide.category!==category)return false;
  const text=normalizeHelpText([guide.title,guide.description,guide.tags,...guide.steps.flatMap(s=>[s.title,s.screen,s.action,s.body,s.tip])].join(" "));
  return terms.every(term=>text.includes(term));
 });
}
