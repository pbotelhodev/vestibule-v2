# Checklist de integração do gateway — Vestibule

## Antes de iniciar
- Usar sandbox do provedor escolhido. Nunca registrar número completo do cartão, CVV ou segredo no frontend, banco ou Git. Usar tokenização/checkout seguro do provedor e variáveis de ambiente no backend.
- Confirmar modalidades: Pro R$ 24,90 / Premium R$ 44,90, anual individual 10× mensal, cupons e benefícios conforme regras atuais. Para escolas, manter valor mensal negociado por aluno; a previsão original não é limite nem base mínima.
- Validar a regra contratual de ajustes anuais e proporcionais por novos vínculos antes de criar a rotina de cobrança.

## Cobranças e confirmação
- Na data de fechamento institucional, consultar apenas vínculos aprovados, ativos e da escola correta. Registrar referência imutável do ciclo, quantidade, preço unitário e total em centavos; nenhum dado de cartão fica na aplicação. Não cobrar se o contrato não estiver vigente.
- Idempotência por pedido/ciclo; reenvio de webhook e timeout não podem gerar duas cobranças ou dois créditos/assinaturas.
- Verificar assinatura e autoria do webhook; confrontar identificador, valor, modalidade e conta com o pedido no backend. Liberar plano/comissões apenas após confirmação real.
- Testes: cartão aprovado/recusado, Pix expirado/confirmado, Pix automático autorizado e revogado, upgrade anual com saldo proporcional, renovação, concurso/ranking e cupons, crédito de simulado e transição de plano após cancelamento.

## Cancelamento, reembolso e comissões
- Corrigida a elegibilidade local de mensalidade próxima da virada de mês: mantém-se a política de pedidos do mês atual, e uma compra mensal dos últimos 7 dias continua disponível mesmo no mês seguinte. Exemplo de sandbox: compra 30/12, pedido 02/01.
- Antes de ativar cobranças reais, validar com assessoria jurídica o direito de arrependimento de contratações online (CDC art. 49; Decreto 7.962/2013 art. 5). Caminho claro no mesmo ambiente, confirmação imediata, comunicação ao provedor e reembolso nos casos aplicáveis. A análise comercial e decisão discricionária não devem impedir o exercício desse direito, nem exigir fotos como condição. Confirmar regras de renovação e de contratos B2B. Fontes oficiais: https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm#art49 e https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm#art5 .
- Separar solicitação/autorização do estorno de dinheiro confirmado pelo provedor. Em sucesso, atualizar cobrança e acesso do plano correto, sem apagar estudos. Em falha, manter estado auditável e permitir tratar o erro sem duplicar retorno de dinheiro.
- Comissão: somente venda confirmada; estorno ajusta crédito uma vez; se já paga, descontar do saldo seguinte; saque mínimo R$ 50 e liquidação mensal.

## Pronto para primeiro piloto externo
- Validar publicação do frontend, DNS wildcard e TLS, login externo do estudante e equipe, isolamento de dois colégios, backup/restore de PostgreSQL e storage local, disponibilidade do túnel e de seu PC. Não expor chaves de gateway ou registros de cobrança de demonstração publicamente.
- Até esses testes, a simulação institucional mostra uma projeção: ainda não emite faturas nem cobra o cartão.
