# Portal institucional — operação e testes

## Primeiro acesso do gestor

1. No painel da Vestibule, entre como administrador da plataforma e abra **Instituições**.
2. Cadastre/edite a instituição e selecione os recursos do contrato. Em **Contrato**, configure vigência, vagas e situação **Ativo** quando o contrato estiver efetivamente vigente.
3. Em **Equipe**, cadastre um integrante com função Gestor ou Administrador institucional e e-mail.
4. No integrante, use **Gerenciar acesso** para definir a senha inicial. Este cadastro é separado dos usuários comuns e dos colaboradores da Vestibule.
5. Abra `/instituicao/login`. Informe código institucional, e-mail do integrante e senha.

A gestão pode cadastrar professores (inclusive matérias autorizadas), novos estudantes, analisar solicitações de vínculo e desvincular alunos sem apagar suas contas pessoais. O professor só acessa os recursos e matérias atribuídos. O gestor não pode modificar a assinatura pessoal do estudante, credenciais de contas existentes de terceiros, ou dados de outra instituição.

## Simulados

- O contratante escolhe acervo Vestibule, acervo próprio ou ambos.
- Com o recurso de simulados próprios, professores criam rascunhos nas suas matérias. A gestão revisa e publica. Provas próprias ficam privadas aos alunos vinculados àquela instituição com contrato vigente.
- Simulados cobertos pelo contrato institucional não usam os dois créditos mensais pessoais Free, têm uma tentativa por aluno, e não integram o ranking público de prêmios. Planos pessoais pagos e seus recursos permanecem independentes.
- As notas de referência podem conter texto, imagens ou ambos e ser associadas a intervalos de questões. As imagens enviadas pela aplicação são lidas pela API autenticada.
- Publicação, arquivamento e permissões preservam resultados históricos. O administrador da Vestibule pode consultar uma prova própria pelo dossiê da instituição.
- A seção de resultados do aluno e relatórios institucionais respeita o vínculo e os recursos contratados. O banco de questões reutilizável independente e a correção de redações por IA ainda dependem de funcionalidades específicas; a seleção contratual, por si só, não cria esses serviços.

## Endereço de cada escola
O código institucional, já gerado na criação da escola, também é o nome do subdomínio. Exemplo: `elpidiofonseca.vestibule.com.br`. O painel de administração apresenta o link correspondente. Na página de entrada, o visitante escolhe Estudante ou Gestor/Professor. O código fica preenchido e o cadastro de estudante cria a solicitação de vínculo naquela escola. Sessões de outra escola não acessam as rotas daquela instituição; os dados da conta individual seguem separados.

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
