# Armazenamento local do Vestibule

Imagens ficam no disco do backend (não no frontend/Vercel). As pastas de dados são criadas automaticamente:

- avatars/students, avatars/staff, avatars/institution-team
- logos/institutions
- assessments/platform, assessments/institutions
- support/evidence: imagens novas encaminhadas em solicitações de estorno
- metadata: metadados privados vinculados aos UUIDs.

Não exponha este diretório como conteúdo estático. As imagens são servidas exclusivamente pela API autenticada; os nomes físicos são gerados pelo servidor. A API não aceita SVG, vídeos, executáveis, paths fornecidos pelo usuário ou redirecionamentos externos.

Inclua a pasta storage inteira (inclusive metadata) e o banco PostgreSQL no backup do servidor. Os uploads ficam fora do Git. Imagens substituídas ou não mais utilizadas são preservadas no disco para evitar apagar referências históricas; uma rotina futura de expurgo deve verificar todas as referências antes de removê-las.
