# Armazenamento local do Vestibule

Imagens ficam no disco do backend (não no frontend/Vercel). As pastas de dados são criadas automaticamente:

- avatars/students, avatars/staff, avatars/institution-team
- logos/institutions
- assessments/platform, assessments/institutions
- support/evidence: imagens novas encaminhadas em solicitações de estorno
- advertising: criativos publicitários de campanhas; peças privadas até aprovação e durante o período válido servidas individualmente pela API.
- metadata: metadados privados vinculados aos UUIDs.

Não exponha este diretório como conteúdo estático. As imagens pessoais e as peças publicitárias não aprovadas são servidas exclusivamente pela API autenticada. Criativos ativos são servidos sem cache pela API publicitária, com verificação de aprovação e vigência a cada requisição. Os nomes físicos são gerados pelo servidor. As rotas não aceitam SVG, executáveis, paths fornecidos pelo usuário ou redirecionamentos externos; somente a rota específica de publicidade aceita vídeos MP4 ou WebM validados e limitados a 12 MB.

Inclua a pasta storage inteira (inclusive metadata) e o banco PostgreSQL no backup do servidor. Os uploads ficam fora do Git. Imagens substituídas ou não mais utilizadas são preservadas no disco para evitar apagar referências históricas; uma rotina futura de expurgo deve verificar todas as referências antes de removê-las.
