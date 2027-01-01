# Correção automática de redação

A autorização é apresentada antes de enviar. O aluno pode enviar sem a IA. Para Workers AI, confirmar maioridade e autorizar por redação; textos com padrões comuns de e-mail, telefone ou documento são recusados. O backend verifica plano ou contrato, salva a autorização e a fila na mesma transação. Worker a cada 5s; não varre textos anteriores sem autorização. A página acompanha o resultado, mesmo após sair e voltar. Falhas transitórias preservam o texto e permitem até seis tentativas, respeitando o limite gratuito. Feedback de treino, não nota oficial. Menores sem autorização válida não usam a via externa; instituição pode corrigir manualmente. A avaliação não deve ser utilizada como nota escolar oficial sem revisão humana.

Referências: https://developers.cloudflare.com/workers-ai/platform/data-usage/ ; https://www.cloudflare.com/service-specific-terms-other-terms/ .

O sinalizador `ESSAY_AI_CF_PRACTICE_ENABLED=true` autoriza somente a oferta de avaliação estimada, após verificação técnica com textos fictícios e autorização individual; `ESSAY_AI_CF_VALIDATED` continua falso até validação pedagógica independente. A nota não é homologada pelo INEP. A cota grátis permanece obrigatória. Deploy: aplicar a migração aditiva, gerar Prisma Client, construir frontend, reiniciar apenas o backend. Não enfileirar redações antigas sem nova autorização.
