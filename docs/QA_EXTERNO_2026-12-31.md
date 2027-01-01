# QA externo — 31/12/2026 (Brasília)

## Estado
Versão pública e versão local diferentes. Ajustes validados no checkout local, sem publicação/reinício nesta rodada. Asaas permanece sandbox; IA de redação desligada. Nenhum dado de aluno, tentativa ou cobrança foi alterado por esta rodada de QA.

## Resolvidos ou esclarecidos
- Home e /planos públicos confirmados em 31/12 às 20h57: Premium R$ 44,90/mês, Pro R$ 24,90/mês; anuais R$ 449 e R$ 249 na fonte canônica do checkout. Não foram reproduzidos os preços R$ 34,90/R$ 39,90 reportados em versões anteriores. A interface pública ainda contém textos antigos sobre IA e TRI Free; versão local atual não os promete.
- Catálogo: debounce, filtros preservados, contagem de acesso distinta da cota, estados de bloqueio com motivo e retorno. Títulos por página e percentual com até uma decimal.
- Free: cota global de duas tentativas por mês, renovação em 01/01/2027 às 03:00 UTC (00:00 Brasília). Fixture com uma tentativa em dezembro comprovou saldo 1 na meia-noite UTC e 02:59:59, saldo 2 às 03:00 e saldo 1 após nova tentativa. Histórico preservado.
- Ranking: contas/tentativas QA excluídas de ranking e premiação por decisão de produto, explicação agora explícita. Conta comum em fixture entra nos três planos; nenhum rank simulado para QA.
- Desempenho: denominadores conciliáveis, duração em segundos e taxa decimal; matéria histórica desconhecida em Geral, sem classificação inventada. Free sem TRI/análise paga; não tratar pontuação bruta como nota ENEM.
- Premium: refazer + prática diária/editor/histórico de redação. 245 temas, sorteio diário, rascunho vazio não polui histórico. Nenhuma avaliação falsa ou envio externo. Oferta institucional pública não inclui modalidade IA enquanto OFF, guard também no servidor da proposta; contratos vigentes intactos.
- Google: status público/local HTTP 200 available=true, CORS correto; aviso não aparece prematuramente durante verificação. Login OAuth completo ainda não exercitado. SMS em Twilio trial allowlist; verificação de e-mail dos Zenon realmente ausente (não marcar por conveniência).
- Vigências diferentes Pro/Premium nas contas QA são concessões manuais com planStartedAt/planPaidCents nulos, não compras. Planos e datas dos usuários preservados.
- Anúncio que prometia tentativa extra foi removido por não haver fluxo de incentivo implementado. Publicidade comercial do dashboard permanece, e foi compartilhada no resultado Free em lugar de paywall de revisão. Pro mantém recurso exclusivo Premium bloqueado, Premium real intacto.
- Resultado da tentativa: ID copiável e pedido de exclusão em barra compacta, 60px desktop/115px mobile 390px. Se não há erros, respostas em branco ou marcadas, revisar não ocupa tela; gabarito completo continua disponível. QA 4/4 desktop/mobile/Pro/Premium.

## Conteúdo de prova: correções ainda não publicadas
Auditoria estrutural de 153 questões e inspeção visual local dos PDFs já existentes: 4 problemas confirmados do ENEM 2005 (10,22,50,52) e 12 do ENEM 2020 dia 1; Q54 falso positivo. 16 propostas de correção preservam IDs/opções/gabaritos e mídias. Os cadernos têm uma tentativa existente cada; alterações exigem revisionamento, não sobrescrita do histórico. 10 propostas precisam permitir imagem antes do enunciado com complemento obrigatório; 6 já aceitas pelo normalizador. Prova de conceito SQLite isolada passou. Implementação PostgreSQL/integração/QA visual continuam em andamento; sem alteração no banco real.

## QA integrado
560 testes backend: primeira rodada 554 aprovados, 0 falhas, 6 skips do ambiente isolado. Rodada loopback separada: 31/31 aprovados, incluindo os cinco HTTP antes pulados. Total de casos únicos verificados: 559/560, 0 falhas; resta somente a migration legada de escopo, que requer banco descartável. Build de produção frontend aprovado, saída isolada, sem deploy. Lint/JSX dos componentes alterados e QA em navegador com mocks aprovados; testes reais de compra, OAuth e correção por IA não executados. O teste de histórico foi atualizado para exigir filtro de simulado pessoal no count e findMany, evitando misturar dados institucionais.

## Próximos passos
Aprovar integração de conteúdo versionado; validar ponta a ponta ambos os cadernos e resultados históricos; coordenar atualização frontend/backend sem interferir na rodada externa de QA. Não ativar cobrança real ou correção automática antes de autorização e validação necessárias.