# Parâmetros de itens do ENEM (INEP)

Fonte: https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/enem
Edições verificadas e incluídas: 2017-2025. O manifesto registra os arquivos de origem, hash do CSV e contagens. Foram extraídos somente os arquivos ITENS_PROVA; nenhum registro de participante é armazenado.
Cada caderno é identificado por CO_PROVA. Cada item guarda posição, TP_LINGUA (0 inglês, 1 espanhol, vazio para demais questões), CO_ITEM, gabarito e parâmetros a, b e c, além da área e cor do caderno. Itens anulados, ambíguos ou sem parâmetros válidos são excluídos. Os parâmetros não são enviados antes da conclusão do simulado.
O cálculo usa a função logística de três parâmetros e a média posterior (EAP) com referência normal N(0,1), transformada para 500+100θ. Não é a nota oficial. Amostras com menos de dez itens calibrados por área não geram estimativa; abaixo de 45 itens, o resultado é identificado como parcial. Não se mistura TRI com percentual de acertos.
Para atualizar uma edição, extraia a tabela ITENS_PROVA_YYYY.csv do arquivo oficial e execute node scripts/importEnemParameters.cjs <pasta-de-CSVs> a partir do backend, preservando os arquivos de todas as edições existentes.

In 2017, the official position is area-relative. The importer preserves official CO_PROVA and CO_POSICAO, without changing references or attempts already stored.
