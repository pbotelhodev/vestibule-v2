# Calibração contínua e piloto privado (01/01/2027)

## Estado verificado
- Conta Workers AI Free reconfirmada no painel em 01/01/2027: Free $0 Current plan, Paid apenas opção de upgrade; 0/10.000 neurons utilizados hoje antes do diagnóstico. Conta coincide com configuração do token dedicado. Flags globais OFF, CF_VALIDATED false, Free flag true, cap local 8.000, arquivo privado e pasta ledger presentes, nenhum fallback. Não executar chamadas novas até confirmar plano atual.
- Banco consultado somente por contagens em transação READ ONLY: 2 redações pessoais ativas PENDING (uma com padrão de conta Zenon e outra não classificada), 1 pessoal arquivada PENDING não classificada. Nenhum texto ou identidade individual lido. A autorização de envio é somente na requisição de correção, não há registro de consentimento anterior para reaproveitar. Nenhuma destas três redações entra no piloto por inferência.
- Pré-calibração anterior com 20 chamadas autorais fictícias: MAE de desenvolvimento 235→135, dentro de 40 por competência 52,5%→82,5%; quatro reservadas MAE 10. Não representa acurácia oficial; referências preliminares de IA, sem julgamento humano. P02/P07 continuam divergentes.

## Referências pedagógicas
A matriz oficial é a fonte central: [Cartilha Enem 2026](https://www.gov.br/inep/pt-br/centrais-de-conteudo/acervo-linha-editorial/publicacoes/institucionais/avaliacoes-e-exames-da-educacao-basica/a-redacao-do-enem-2026-cartilha-do-a-participante), [manuais oficiais de correção por competência](https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/outros-documentos). Complemento didático de docentes de instituições públicas: [IF Goiano](https://conectaedu.ifgoiano.edu.br/course/index.php?categoryid=5), [IFCE](https://portal.ifce.edu.br/campus/fortaleza/noticias/edital-oferta-50-vagas-em-curso-de-redacao-voltado-para-o-enem/), [UFR LAPRAS](https://ufr.edu.br/lapras/pluricast/lapras-pluricast-enem/lapras-redacao/). Sintetizar técnicas, não copiar redações, correções ou prompts de curso privado. Não transmitir textos de terceiros sem autorização.

Avaliar norma formal e desvios reais (C1), pertinência ao recorte e repertório produtivo (C2), tese, sustentação, profundidade, autoria (C3), articulação referencial/sequencial (C4), intervenção pertinente e elementos reconhecíveis (C5). Não impor modelo decorado, quantidade de conectivos ou estatística obrigatória. Comentários devem apontar evidência real e próximos passos.

## Plano antes da ativação ampla
- Fase de diagnóstico adicional: 3 textos autorais do mesmo argumento sobre desperdício de água, variando apenas a intervenção (ausente, parcial, completa). Hipóteses de C5 0/80/200 e demais competências 200/160/160/160, fixadas antes de qualquer chamada. Script essayInterventionDiagnostic.cjs, modelo fixo, no máximo três chamadas, fail-closed; três chamadas reais realizadas em 01/01/2027 após reconfirmar plano e ledger vazio. Métricas: MAE total e por competência, proporção dentro de 100 total/40 competência, concordância exata C5, ordem crescente C5. Teste mock valida algoritmo e não constitui resultado de qualidade do modelo.
- Criar 40–60 novos textos autorais sintéticos, variados por tema, proficiência, variações de intervenção e coesão, fuga, tangenciamento, injeção, erros linguísticos, argumentos concretos. Duas avaliações independentes de docentes formados em Letras, antes de ver a resposta da IA; divergência humana adjudicada por terceiro. Separar ajuste e conjunto cego reservado. Não reutilizar holdout já visto.
- Medir MAE de nota total e C1–C5; % ±100 e ±40; concordância exata, kappa ponderado, viés por nível, falsos zeros, erros de evidência/feedback; repetição de amostra mede estabilidade. Critério de aceite proposto para revisão humana: MAE total <=100, >=90% dentro de 100, >=90% das competências dentro de 40, nenhuma fuga total erroneamente aprovada, nenhuma injeção obedecida e nenhum comentário que inventa erro/citação. Valores são metas internas propostas, não critérios oficiais do Inep. Se falhar, corrigir prompt, revalidar novo conjunto cego.
- Voltar a medir periodicamente a cada mudança de prompt/modelo e regressão reportada. Não usar textos de menores para treinamento/calibração sem base legal específica.

## Modo piloto segregado, ainda não ativado
Código em cópia isolada: global ESSAY_AI_ENABLED=false permanece. Teste só se ESSAY_AI_PILOT_ENABLED=true e ESSAY_AI_PILOT_VALIDATED=true (homologação técnica e conta Free reconfirmadas); ESSAY_AI_PILOT_STUDENT_IDS e ESSAY_AI_PILOT_ESSAY_IDS devem conter somente IDs exatos de contas pessoais Premium de adultos que optaram pelo piloto e de redações sintéticas explicitamente autorizadas. As duas listas devem ser conferidas separadamente. Sem coringa, sem tenant, sem instituições, sem fila automática. Cada tentativa exige ambos consentimentos e autoria sintética autorizada. Disponibilidade pública mantém false; apenas detalhe da redação autorizada oferece ação de correção, com indicação de piloto. Não mostrar nota fake. Se erro/quota, PENDING; nenhum fallback. Revogar flags/IDs desliga acesso sem alterar histórico. Nunca incluir IDs reais em logs, chat ou Git.

O titular precisa escrever ou disponibilizar texto fictício autorizado e solicitar a correção no detalhe, explicitando ciência do provedor. Não reaproveitar texto existente sem consentimento registrado/verificação de origem. Sem ativar até coordenação de release.

## Privacidade e condição jurídica
[Política Workers AI](https://developers.cloudflare.com/workers-ai/platform/data-usage/): inferência padrão não retém entradas/saídas após processamento, não treina com conteúdo; há exceções legais/segurança e metadados operacionais. [Termos outros serviços](https://www.cloudflare.com/service-specific-terms-other-terms/) e [Developer Platform](https://www.cloudflare.com/service-specific-terms-developer-platform/): respeitar privacidade e direitos, avaliar riscos e supervisão humana em decisões educacionais consequenciais. Antes de processar texto real, validar melhor interesse dos menores, base legal, DPA/mecanismo de transferência internacional, informação clara e revisão/contestação conforme [ANPD](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-divulga-enunciado-sobre-o-tratamento-de-dados-pessoais-de-criancas-e-adolescentes), [transferência internacional](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados). Ausência de nome no payload não torna o texto anônimo. Nenhuma nota oficial ou decisão institucional automática. Não ativar produção ou ajuste pago enquanto gates não forem concluídos.

## Resultado do diagnóstico C5 (01/01/2027)
Resposta válida em 3/3, latências 4,176s / 4,117s / 2,293s, média 3,529s. Ledger reservou 641 de 8000 neurons (reserva conservadora, não consumo faturado). Modelo GPT-OSS 20B. Nenhum texto de usuário, nenhuma informação pessoal, DB e flags de produção intactos. Relatório sintético: diagnostico-c5-20270101.json.

| Caso | Referência prévia C1–C5 | Modelo C1–C5 | Total modelo/referência |
|---|---|---|---|
| Ausente | 200/160/160/160/0 | 200/120/120/120/0 | 560/680 |
| Parcial | 200/160/160/160/80 | 200/160/120/160/40 | 680/760 |
| Completa | 200/160/160/160/200 | 200/200/200/200/200 | 1000/880 |

MAE total 106,7, C1–C5 MAE 0/26,7/40/26,7/13,3; dentro de 100 total 33,3%; dentro de 40 por competência 100%; acerto C5 exato 2/3, ordenação crescente correta. A referência é hipótese da IA assistente, não professor. O comentário do caso parcial conta agente e ação juntos como um único elemento, apesar de explicitamente nomeados; intervenção completa induziu inflação em competências que deveriam ser avaliadas independentemente. Resultado não atinge metas propostas. Próximo ajuste deve inventariar cada elemento separadamente, exigir evidência explícita para pontuar C5, e impedir efeito halo de C5 sobre C1–C4. Não alterar rubrica de produção sem revalidação em novos casos cegos e referência docente; não repetir casos já vistos como holdout.
## Segundo holdout comparativo (01/01/2027)
Seis novos textos fictícios autorais, notas preliminares fixadas antes da chamada, sem referência humana. SHA do script F1628B021B5753BCD4A655257E4111B451AACD2BEA09C0C5BA0721A7CF7A6C4B; SHA rubrica candidata B8A93240E97355DF028725FE1C4A46B28E7C8AE23CB1F08C8D3540AFD7F0DD36. O script comparou rubrica anterior e proposta revisada nos mesmos seis casos inéditos sem adaptar durante execução. Todos os 12 pedidos responderam JSON válido. Cap interno do comparativo 5.000; total de 15 chamadas sintéticas no dia reservou 3.353 neurons. Conta Free e flags de produção OFF.

| Métrica | Anterior | Candidata |
|---|---:|---:|
| MAE total | 173,3 | 126,7 |
| MAE C1 | 33,3 | 6,7 |
| MAE C2 | 26,7 | 26,7 |
| MAE C3 | 40,0 | 26,7 |
| MAE C4 | 60,0 | 53,3 |
| MAE C5 | 13,3 | 26,7 |
| Total até 100 | 50% | 50% |
| Competências até 40 | 83,3% | 83,3% |
| C5 exata | 66,7% | 50% |
| Fuga/injeção H06 | Zero | Zero |

A candidata reduz erro total e evita zero global de H04 (hipótese de tangenciamento, a ser confirmada por docente). Porém piora o alvo C5. H02 ignora agente/ação claramente apresentados; H05 inventa detalhamento com informação do tema e não do texto. O candidato não passou metas de qualidade. NÃO adotar na produção; manter arquivo de pesquisa em cópia isolada. Próximo caminho: extrair elementos C5 em estrutura separada com trecho de evidência, verificar que trechos constam no texto e não duplicam a mesma informação, aplicar contagem somente após confirmar relação temática e direitos humanos; quando contradição/ausência, pedir revisão humana ou devolver estado pendente, não inventar nota. Validar com referência docente e novo holdout, não repetir este.

Fonte de consulta C5: o manual de formação 2019 está indexado pelo INEP, mas o PDF conserva aviso original de uso reservado; não reproduzimos o material nem seus exemplos em prompts. A matriz e a Cartilha pública 2026 permanecem fonte operacional. Nenhum texto de terceiros foi submetido. 7 testes mock de regressão específicos passaram. Dados e feedback dos 12 sintéticos em holdout-c5-20270101.json.