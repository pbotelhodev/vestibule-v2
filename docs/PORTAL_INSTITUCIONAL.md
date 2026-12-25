# Portal institucional — operação e testes

## Primeiro acesso da instituição

1. No painel da Vestibule, entre como administrador da plataforma e abra **Instituições**.
2. Cadastre a instituição. O sistema cria automaticamente o seu usuário institucional master, separado do login do administrador da Vestibule.
3. Em **Equipe**, localize o master. O administrador da Vestibule usa **Gerenciar acesso** para configurar as credenciais iniciais com segurança, sem senha padrão compartilhada.
4. Abra o subdomínio da escola ou /instituicao/login. Entre com o código institucional, e-mail e senha do master.
5. Pelo master, cadastre o gestor responsável. O gestor pode gerenciar professores, alunos e simulados dentro da instituição; não pode assumir, desativar ou substituir o master.
6. Em **Contrato**, configure vigência, previsão de alunos e situação **Ativo** somente quando o contrato estiver efetivamente vigente.

As contas institucionais são independentes dos usuários comuns e dos colaboradores da Vestibule. A gestão pode cadastrar professores (inclusive matérias autorizadas), novos estudantes, analisar solicitações de vínculo e desvincular alunos sem apagar suas contas pessoais. O professor só acessa recursos e matérias atribuídos. Nenhum gestor pode modificar a assinatura pessoal de um aluno, credenciais de contas existentes de terceiros ou dados de outra instituição.

O gestor e o master podem atualizar contatos institucionais permitidos e solicitar aditivo contratual para novos recursos. Crescimento de matrículas não exige aditivo. Solicitações ficam pendentes para análise da Vestibule e não alteram automaticamente o contrato, a cobrança ou os limites; a decisão e o ajuste contratual são registrados no painel administrativo.

## Simulados

- O contratante escolhe acervo Vestibule, acervo próprio ou ambos.
- Com o recurso de simulados próprios, professores criam rascunhos nas suas matérias. A gestão revisa e publica. Provas próprias ficam privadas aos alunos vinculados àquela instituição com contrato vigente.
- Simulados cobertos pelo contrato institucional não usam os dois créditos mensais pessoais Free, têm uma tentativa por aluno, e não integram o ranking público de prêmios. Planos pessoais pagos e seus recursos permanecem independentes.
- As notas de referência podem conter texto, imagens ou ambos e ser associadas a intervalos de questões. As imagens enviadas pela aplicação são lidas pela API autenticada.
- Publicação, arquivamento e permissões preservam resultados históricos. O administrador da Vestibule pode consultar uma prova própria pelo dossiê da instituição.
- A seção de resultados do aluno e relatórios institucionais respeita o vínculo e os recursos contratados. O banco de questões reutilizável independente e a correção de redações por IA ainda dependem de funcionalidades específicas; a seleção contratual, por si só, não cria esses serviços.

## Endereço de cada escola
O código institucional, já gerado na criação da escola, também é o nome do subdomínio. Exemplo: `elpidiofonseca.vestibule.com.br`. O painel de administração apresenta o link correspondente. Na página de entrada, o visitante escolhe Estudante ou Gestor/Professor. O subdomínio identifica automaticamente o código, sem exibir o campo de código no login. O cadastro de estudante cria a solicitação de vínculo naquela escola. Sessões de outra escola não acessam as rotas daquela instituição; os dados da conta individual seguem separados.

Para publicação, adicione o domínio wildcard `*.vestibule.com.br` ao projeto frontend na Vercel e configure o DNS/SSL conforme a verificação do provedor. Não é necessário cadastrar cada subdomínio individualmente. O endereço principal continua funcionando. Desenvolvimento local: `http://<codigo>.localhost:5173`. O endereço somente estará acessível externamente após validar DNS, HTTPS e publicar a versão do frontend.

## Identidade e armazenamento

Em **Identidade visual**, a gestão pode selecionar entre dez paletas fixas e carregar a logo da instituição. Estudantes vinculados recebem sua identidade visual quando o contrato está vigente. Fotos de perfil podem ser enviadas por alunos, colaboradores, gestores e professores.

Os arquivos ficam no computador do backend, em `backend/storage`, separados por tipo (avatares, logos, avaliacões do Vestibule ou institucionais, evidências de suporte e metadados). Imagens PNG, JPEG e WebP são validadas antes da gravação e servidas por endpoints autenticados, sem publicar a pasta. A única exceção é a logo de marca atualmente escolhida pela gestão, exibida na página pública do próprio subdomínio; avatares e imagens de avaliações continuam protegidos. Consulte `backend/storage/README.md` para limites e backup.

**Backup:** preserve tanto o PostgreSQL quanto a pasta inteira de storage, inclusive metadados. O frontend publicado continua dependendo do backend no PC: se o servidor ou túnel estiver desligado, não terá acesso às imagens da biblioteca nem à API.

## Teste inicial

- Entrar como gestor, cadastrar professor e relacionar matérias.
- Entrar como professor, criar simulado e nota de referência, enviar para aprovação.
- Entrar como gestor, aprovar a prova.
- Criar aluno na escola ou aprovar solicitação de vínculo de aluno existente; verificar acesso à prova em Simulados.
- Verificar que um aluno de outra escola não acessa a prova nem suas imagens, e que o aluno vinculado não gasta crédito pessoal nas avaliações institucionais.
- Escolher outra paleta e trocar logo / foto; conferir também com o usuário aluno.
- Desvincular um aluno de teste: histórico pessoal permanece e novos acessos institucionais são revogados.
- Conferir contratos vencidos, professor sem matéria ou integrante inativo, e garantir que nenhum deles ganha permissões indevidas.

Para execução local: no backend, `npm run db:migrate`, `npm run db:generate`, `npm test`; no frontend, `npm run build` e `npm run lint`.

## Dados cadastrais e aditivos

- No portal de gestão, **Dados da instituição** permite alterar responsável, cidade/UF e telefone/WhatsApp. Código, razão/nome cadastral, e-mail e CNPJ são exibidos para conferência, mas alterações legais devem ser tratadas com o comercial. O servidor restringe o acesso a gestores da própria escola e exige a versão atual do cadastro.
- Em **Contrato e recursos**, um gestor com contrato vigente solicita aumento de vagas ou inclusão de recursos, sem retirar os atuais. O motivo é obrigatório. O histórico distingue solicitações pendentes, aprovadas e rejeitadas e mostra o preço aprovado; somente um aditivo pode ficar pendente por escola.
- No admin da Vestibule, **Instituições → Aprovações**, a equipe comercial pode consultar os aditivos, mas só o administrador global pode rejeitar ou aprovar. A aprovação exige o valor mensal por aluno negociado e confirmação explícita das condições. A vigência e modalidade originais são mantidas; não há cobrança automática. Se os termos contratuais mudarem depois do pedido, o sistema impede a aprovação desatualizada e exige novo envio. As decisões ficam auditadas.

## Quantidade de alunos e cobrança institucional
A quantidade registrada na proposta é uma previsão, nunca um limite de matrícula nem um valor mínimo. A gestão cadastra e aprova quantos alunos precisar com contrato vigente, ou para preparar a matrícula quando o cadastro estiver em proposta. Estudantes pré-vinculados não recebem recursos institucionais nem geram cobrança antes da vigência. A projeção de cobrança usa os alunos ativos, não excluídos, com vínculo aprovado e código correspondente à instituição, contados uma única vez. Multiplica-se esse total pelo valor mensal negociado por aluno; para contratos anuais, a projeção anual usa doze meses da composição atual. Não há cobrança automática nem fatura criada nesta etapa. Na integração do gateway, cada cobrança deve usar uma fotografia imutável da base e do preço daquele ciclo, com idempotência e confirmação do provedor; eventuais ajustes proporcionais e vigências seguem o contrato.

## Área exclusiva do aluno vinculado
O acesso pelo subdomínio da escola leva a `/aluno`, com identidade visual, catálogo, resultados e perfil próprios. A conta particular do Vestibule permanece disponível pelo botão **Vestibule individual**; nela valem apenas os recursos e créditos do plano pessoal. O retorno à escola fica disponível no topo do painel individual. Tentativas escolares são associadas à instituição, não entram no histórico, ranking ou limite mensal particular. Um simulado institucional concluído não pode ser repetido no portal da escola. Contrato proposto, suspenso ou vencido não libera novas avaliações nem cobrança. O histórico escolar fica preservado mesmo após expiração.

Em **Meu perfil → Vínculo com a instituição**, o aluno pode solicitar desvinculação. O gestor analisa e decide na área de estudantes; um pedido só vale para o vínculo original. O administrador global também pode desvincular diretamente em **Instituições → detalhes da escola → alunos**. A operação encerra o acesso institucional sem apagar a conta, assinatura individual, tentativas ou histórico. A escola não pode consultar as tentativas particulares do aluno.

## Separação por endereço
O domínio principal apenas localiza a escola por código; ele não apresenta login ou páginas de gestão/escolar. Alunos, gestores e professores acessam o subdomínio da escola; links para conta particular abrem o domínio principal. As sessões permanecem isoladas por origem, sem transportar token pela URL. Os endpoints escolares exigem origem institucional e mantêm a verificação de identidade e vínculo. O aluno recebe somente a disponibilidade dos recursos, sem dados sobre contrato, valores, vigência ou cobrança; a área de gestão conserva essas informações. Em 25/12/2026 a resolução DNS pública de colegiofoco.vestibule.com.br ainda não existia; o endereço local foi validado, e a publicação precisa do wildcard no DNS/hosting e HTTPS.
## Troca do código institucional
O administrador global e o master ativo da própria escola podem alterar o código diretamente. A equipe comercial solicita aprovação pela rotina existente. A mudança grava o novo código na instituição e em todos os alunos que utilizam o código anterior, em uma única transação serializável. O ID da escola, membros, solicitações de vínculo, simulados, tentativas, contratos, planos e faturamento permanecem intactos. Códigos duplicados e vínculos ambíguos são rejeitados. A equipe deverá entrar novamente no novo endereço; o master é redirecionado após salvar. A área do aluno continua protegida pelo vínculo e pelo subdomínio correto.

## Recuperação de senha de alunos
No portal da instituição, somente o master ativo pode abrir **Estudantes → Redefinir senha** para um aluno ativo com vínculo aprovado. O servidor envia ao e-mail cadastrado do próprio aluno um link de uso único (30 minutos) no subdomínio correto; o master não visualiza o link, o token ou a nova senha. A senha existente permanece até a confirmação. O token é armazenado somente como hash; a confirmação exige o vínculo original, a escola correta, o e-mail e a credencial ainda correspondentes e um master ativo. Após a troca, todas as sessões do aluno são revogadas. Operações ficam auditadas sem tokens ou senhas. Para o envio real, configure RESEND_API_KEY, EMAIL_FROM verificado e APP_PUBLIC_URL=https://vestibule.com.br, além do DNS e HTTPS dos subdomínios. Se o serviço não estiver configurado, nenhum link é enviado nem senha alterada. O teste local utiliza um remetente simulado e é revertido no banco.
