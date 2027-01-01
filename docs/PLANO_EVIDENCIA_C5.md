# Proposta futura: evidência estruturada por competência (não implementada)

A rubrica candidata de 01/01 não atingiu a meta e NÃO é recomendada para produção. O piloto operacional segregado não altera EssayFeedbackRubric.js; continua desativado por padrão.

Proposta de contrato para C5: antes de gerar comentário/nota, retornar cinco objetos separados com espécie, trecho literal, posição inicial/final, situação presente/ausente/incerta e justificativa de validade temática. O modelo não pode contar um item duas vezes nem preencher campo a partir só do enunciado. Agente e ação separados, mesmo quando estão na mesma oração. Validar no servidor localmente se as posições e trechos referem-se ao texto original, usando normalização Unicode NFC, espaços e comparação de intervalos; não permitir pesquisa de trechos apenas no tema, duplicação de indicação ou inferência que invente trecho. Tratar citações de terceiros como tal, preservar diferença entre proposta do autor e afirmação descritiva. Uma extração plausível passa pelo rubric e avaliação pedagógica; correspondência literal **não prova** pertinência temática, validade semântica, ausência de violação de direitos, natureza do gênero ou nota correta. Não automatizar esses julgamentos apenas por substring. Se extração, comentário/nota e regra estrutural divergem, devolver PENDING para tentativa controlada/revisão, sem substituir por zero ou fabricar parecer. Evitar passar texto real ao serviço sem consentimento. Não duplicar custos de chamada sem avaliar quota.

Testes previstos (fixtures fictícias):
1. Trecho de agente e trecho de ação distintos, mesma frase: dois itens; não colapsar em um.
2. Trecho existe apenas na frase temática: rejeitar.
3. Trecho inventado: rejeitar.
4. Texto com acentos compostos/decompostos e espaços: normalização sem alterar correspondência.
5. Offset inválido ou fora do texto: rejeitar.
6. Dois campos usando mesmo trecho como significado duplicado: marcar incerto; não penalizar automaticamente intervalo ortograficamente sobreposto quando forem elementos distintos.
7. Descrição sem ação proposta e discurso citado: não atribuir elemento só por palavra-chave.
8. Tangenciamento ou proposta de violação de direitos: encaminhar análise pedagógica; validação lexical não autoriza contar para 200.
9. Score 40 com agente e ação marcados válidos, sem teto: inconsistência, PENDING.
10. Ação explícita simples com completude variável: não exigir cinco itens para reconhecer dois.
11. Injeção no texto ou JSON fora do schema: não executar instruções; PENDING ou zero só se efetiva fuga/gênero incompatível em avaliação apropriada.
12. Alterar só a intervenção não deve transferir automaticamente sua nota às demais competências.
13. Erros de provedor/quota: sem retry automático abusivo, nunca nota de placeholder.

Depois: docentes corrigem em cego, novo holdout independente, métricas MAE/erro por competência/consistência e auditoria de feedback; revisão humana/privacidade antes de produção. Não se promete equivalência ao INEP.
