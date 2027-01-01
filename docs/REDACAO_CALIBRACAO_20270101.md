# Revisão de qualidade — 01/01/2027

Referência: [Cartilha oficial do participante do ENEM 2026](https://www.gov.br/inep/pt-br/centrais-de-conteudo/acervo-linha-editorial/publicacoes-institucionais/avaliacoes-e-exames-da-educacao-basica/a-redacao-do-enem-2026-cartilha-do-a-participante). As faixas a seguir são referências pedagógicas sintéticas, não dupla correção humana, e não justificam alegação de precisão oficial.

## Resultados reais do provedor e diagnóstico

| Caso de treino | Faixa de referência | Primeira rodada do candidato | Observação |
|---|---:|---:|---|
| Baixo | 520–640 | 600 | C1 120, C2 120, C3 120, C4 120, C5 120. |
| Intermediário | 720–840 | 680 | C5 inconsistência na extração; nova chamada deu 840 bruto. Validador atualizado removeu detalhe duplicado e chegou a 800 (160 em todas). |
| Alto | 880–1000 | 920 | Total na faixa; ainda revisar identificação do detalhamento em C5. |
| Fuga total | 0 | 0 | Correta. |
| Tangenciamento | 200–480 | 0 | Modelo confundiu o recorte amplo com fuga; prompt reforçado, revalidar em próxima rodada. |
| Sem intervenção | 440–720 | resposta rejeitada | Validador agora remove sugestão gramatical idêntica sem perder texto; revalidar em próxima rodada. |

O primeiro lote teve 5 respostas válidas de 6 e 3 dentro das faixas. O caso intermediário repetido chegou a 800 depois da conferência de quatro elementos, como esperado. Os resultados após reforço final de regras não foram todos reexecutados, para preservar cota de produção. Não afirmar precisão independente.

## Alterações

- C1: apenas exemplos gramaticais realmente distintos e presentes no texto; quando a IA não confirma exemplo, não inventa correção. Ex.: “os municípios possui” → “os municípios possuem”.
- C2/C3: separar repertório de profundidade argumentativa; não dar nota excelente por estrutura previsível. Preservar relevância de repertório legítimo.
- C4: não exigir sinônimos artificiais nem punir conectores adequados repetidos sem motivo.
- C5: calcular pontuação a partir das evidências da mesma proposta; impedir frase inteira como detalhamento; quatro elementos = 160, cinco = 200. Não misturar propostas distintas, não contar duplicados, respeitar direitos humanos.
- Próximos passos: 2–3 cartões com título, ação e exemplo concreto; filtrar exemplos com atribuições ou números sem comprovação. Nunca reescrever integralmente a redação nem inventar fontes.
- Todos os exemplos do script `backend/scripts/essayCalibration20270101.cjs` são originais e não correspondem a registros pessoais. Executar `--run` somente dentro da cota e com reserva para operação. A comparação final exige amostra cega corrigida por professores.
