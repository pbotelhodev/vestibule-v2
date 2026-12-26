# Checklist de lançamento — Vestibule

## 1. Ambiente e segurança
- [ ] Conferir domínio principal, redirecionamento de www, HTTPS e API externa.
- [ ] Conferir subdomínio de duas instituições e isolamento entre alunos, professores e gestores.
- [ ] Rodar testes de backend, lint e build do frontend.
- [ ] Fazer backup do banco PostgreSQL e do storage local e testar restauração em ambiente isolado.
- [ ] Confirmar que nenhum segredo, token, CPF ou arquivo de aluno foi versionado.
- [ ] Confirmar política de privacidade e termos, incluindo publicidade contextual e menores de idade; não comercializar dados dos estudantes.

## 2. Pagamentos e assinaturas
- Sandbox: validação técnica sem dinheiro real. Não aceitar dados reais de cartão nesse ambiente.
- [ ] Configurar a conta Asaas de produção, credenciais e webhook separados; comparar com o cadastro oficial antes de ativar.
- [ ] Validar cartão com recorrência mensal, anual à vista/parcelado, Pix mensal/anual, descontos, comissões, upgrade proporcional anual, vencimento e tratamento de falhas.
- [ ] Validar idempotência, webhook, cancelamento, estorno e conciliação do líquido e taxas.
- [ ] Pix automático: somente oferecer após habilitação pelo provedor e testes de autorização e revogação. Até lá, manter Pix avulso.
- [ ] Conferir regras de cancelamento, direito de arrependimento e reembolso antes de cobrança real.
- [ ] Validar cobrança institucional separadamente: contrato vigente, vínculos ativos, preço por aluno e ciclo.

## 3. Comunicação e inteligência artificial
- [ ] E-mail: validar envio/recebimento de cadastro, recuperação e troca de endereço com remetente autenticado.
- [ ] Google: testar login novo e existente, sessão e retorno ao checkout.
- [ ] Telefone: o Twilio trial somente permite números autorizados. Antes do uso geral, configurar canal de produção e testar com número novo.
- [ ] Redação: ativar um provedor de IA com chave própria, orçamento e condições de privacidade adequadas. Validar qualidade com redações de exemplo, limites e tratamento de falha. Até ativar, não vender como serviço já operacional.

## 4. Operação e aquisição orgânica
- [ ] Aluno Free, Pro e Premium: cadastro, meta, catálogo, filtros, resultado, ranking, suporte, plano e responsividade.
- [ ] Admin: usuários, instituições, equipe, conteúdo, aprovações, chamados, financeiro e estorno; verificar permissões de colaborador, divulgador e instituição.
- [ ] Anunciantes: enviar campanha, aprovar/rejeitar, exibir apenas material aprovado e ativo, pausar campanha.
- [ ] Divulgadores: solicitar cadastro, aprovar/rejeitar, validar cupom individual único, 5% ao cliente, comissão configurável e link de indicação.
- [ ] Verificar os dados reais do painel; não usar vendas, alunos ou conversões fictícias como prova.
- [ ] Checar antes de aumentar gasto de divulgação: cadastros, conclusão dos primeiros simulados, retorno e assinaturas confirmadas.

**Gate de lançamento:** o código pode estar pronto para homologação sem os provedores externos estarem prontos para produção. Não ativar cobrança real ou prometer uma funcionalidade externa antes de verificar as credenciais e o respectivo fluxo.
