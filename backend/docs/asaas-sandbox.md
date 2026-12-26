# Asaas — homologação Vestibule

A implementação usa exclusivamente `https://api-sandbox.asaas.com/v3`. Produção permanece bloqueada. Não reutilize uma chave de produção e não utilize usuários, cartões, e-mails ou telefones de terceiros nos testes.

## Variáveis no backend/.env (não versionar)
- ASAAS_ENV=sandbox
- ASAAS_API_KEY: chave de sandbox com permissões Customer, Payment, Subscription e, se elegível, Pix Automatic. A conciliação de pedidos hospedados históricos ainda pode exigir Checkout.
- ASAAS_WEBHOOK_TOKEN: segredo exclusivo de webhook com pelo menos 32 caracteres aleatórios, diferente da chave API.
- ASAAS_WEBHOOK_READY=true: somente depois de registrar e conferir o webhook autenticado; enquanto ausente ou false, novos pedidos permanecem bloqueados.
- ASAAS_SANDBOX_TEST_ACCOUNT_IDS: IDs de contas pessoais de teste, separados por vírgula. Não inclua contas reais: pagamentos sandbox não movimentam dinheiro e o código testa vigência/comissões somente nessas contas.
- ASAAS_PIX_AUTOMATIC_ENABLED=true: somente após confirmar que a conta sandbox possui elegibilidade para Pix Automático. Caso contrário mantenha false.

Aplicar migração aditiva com `npm run db:migrate`, gerar cliente `npm run db:generate` e reiniciar o backend. Não criar pedidos antes de confirmar que webhook está acessível por HTTPS e seus eventos selecionados abaixo.

## Webhook
Endereço: HTTPS público do backend + `/api/checkout/asaas/webhook`. Configure o mesmo segredo exclusivo como authToken do webhook Asaas. O cabeçalho de entrada é `asaas-access-token`. Não use a chave API como authToken. Seleção de eventos:
- PAYMENT_CREATED, PAYMENT_UPDATED, PAYMENT_CONFIRMED, PAYMENT_RECEIVED, PAYMENT_OVERDUE, PAYMENT_DELETED, PAYMENT_REFUNDED, PAYMENT_REFUND_IN_PROGRESS, PAYMENT_PARTIALLY_REFUNDED, PAYMENT_CHARGEBACK_REQUESTED, PAYMENT_CHARGEBACK_DISPUTE.
- CHECKOUT_PAID, CHECKOUT_CANCELED, CHECKOUT_EXPIRED.
- SUBSCRIPTION_CREATED, SUBSCRIPTION_UPDATED, SUBSCRIPTION_DELETED.
- Quando a conta estiver elegível: PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CREATED, PIX_AUTOMATIC_RECURRING_AUTHORIZATION_ACTIVATED, PIX_AUTOMATIC_RECURRING_AUTHORIZATION_REFUSED, PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CANCELLED, PIX_AUTOMATIC_RECURRING_AUTHORIZATION_EXPIRED, PIX_AUTOMATIC_RECURRING_ELIGIBILITY_UPDATED.

A criação do pedido não confirma o pagamento. Somente um evento autenticado e consulta financeira ao provedor podem confirmar valor e conceder vigência. Falhas de comunicação deixam o pedido REVIEW, sem retry automático que possa duplicar uma cobrança. O webhook persiste eventos sanitizados e responde antes de consultar o provedor, com processamento e retentativas assíncronas. Se uma entrega atrasar, a consulta autenticada do pedido pode conciliar o status financeiro diretamente na API Sandbox, sem inventar evento. Para pedidos REVIEW consulte os registros do sandbox Asaas usando o identificador do pedido como referência externa antes de criar um novo. Cancelamento de recorrência não estorna o período já pago; estorno total confirmado pelo provedor atualiza fatura e comissão e, quando esse pagamento ainda é o termo atual, ajusta a vigência. Contestações e estornos parciais exigem conciliação manual.

## Verificação
Execute `node --test backend/test/asaas.test.js` a partir da raiz; os testes usam fixtures e cliente simulado local, não geram cobranças. Depois, homologação manual em conta descartável autorizada:
1. Checkout anual Pix — QR real do sandbox; confirmar em sandbox, observar evento, fatura e vigência. Repetir evento e verificar ausência de duplicidade.
2. Cartão anual — formulário incorporado, somente cartão fictício autorizado, cobrança única ou parcelada em até 10 vezes. Confirmar o valor integral conciliado e uma única vigência. Nenhuma informação do cartão persiste no Vestibule. Não oferecemos checkout hospedado novo no sandbox, para evitar desviar da validação de cartões fictícios.
3. Cartão mensal — formulário incorporado com consentimento de recorrência explícito e cartão fictício autorizado; observar criação da assinatura e pagamentos; cancelar recorrência pela conta, confirmar que a vigência já paga permanece.
4. Pix Automático mensal — somente se elegível, QR composto com consentimento, observar pagamento inicial separado da autorização ativa e cancelamento.
5. Estorno de um pagamento de teste no Asaas — conferir fatura, comissão e vigência, sem alterar outros termos.

Fontes oficiais: [Asaas Sandbox](https://docs.asaas.com/docs/sandbox), [Checkout recorrente](https://docs.asaas.com/docs/checkout-with-subscription-recurring), [checkout hospedado](https://docs.asaas.com/reference/criar-novo-checkout), [Pix Automático](https://docs.asaas.com/reference/criar-uma-autorizacao-pix-automatico), [eventos de pagamento](https://docs.asaas.com/docs/payment-events), [webhooks](https://docs.asaas.com/docs/about-webhooks).