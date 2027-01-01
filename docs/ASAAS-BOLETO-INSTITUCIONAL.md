# Boleto institucional — homologação e segurança

## Fluxo
1. A instituição é cadastrada, com ou sem teste; sem contrato pago, não há módulos contratados ativos. O teste, quando vigente, mantém o acesso já previsto; nenhuma cobrança automática.
2. Staff > Renovações distingue contratação inicial, conversão de teste e renovação anual. Comercial prepara a proposta, módulos, valores, contrato PDF e instruções; ADMIN revisa e libera. O responsável institucional aceita a proposta no portal. Os documentos são privados e protegidos por autorização.
3. Somente ADMIN, em uma proposta aceita e aguardando pagamento, pode emitir o boleto. O valor deriva da proposta persistida e aprovada. Vencimento: hoje a 365 dias, data no fuso de São Paulo. Usa CNPJ válido da instituição; cliente Asaas deduplicado. O boleto não pode coexistir com comprovação manual.
4. A emissão é **sandbox**, com autorização do ambiente/conta; nenhum link ou linha fora do domínio de homologação validado. Cliente e cobrança possuem referência exclusiva e impedimento durável de repetir POST. Se a resposta se perder, conciliar por consulta autenticada; nunca reenviar sem saber o resultado. Cobrança não é confirmação.
5. A conta master precisa trocar a senha temporária e confirmar o próprio e-mail. ADMIN pode revisar a prévia com destinatário, valor e link, e confirmar o envio. O recurso não envia e-mail automaticamente. Se envio transacional ambíguo, mantém estado UNCERTAIN e evita repetição. O link do portal requer login. O e-mail identifica que é um boleto de teste, não uma cobrança real.
6. Apenas evento/consulta autenticados de cobrança recebida no sandbox, com ID, cliente, referência, valor, método e estado consistentes com a ordem local, confirmam a liquidação e liberam módulos. Pagamento anual antecipado agenda a nova vigência; preserva a atual até seu vencimento. Retornos inconsistentes não ativam. O caminho manual exige confirmação e prova, e é bloqueado se já existir boleto.
7. Não há emissão de nota fiscal. NF permanece externa/manual.

## Configuração e publicação
- Migration aditiva: backend/prisma/migrations/20270102150000_institution_boleto/migration.sql. Backup verificado antes de aplicar, geração Prisma e deploy coordenado. Não aplicar ao banco ativo até aprovação e janela de publicação. Em rollback de código, preservar migration aditiva, registros financeiros e auditoria; não apagar registros de conciliação.
- Asaas reaproveita o cliente existente, forçado a https://api-sandbox.asaas.com/v3, com credenciais de homologação, token webhook válido, webhook pronto e conta institucional na allowlist de sandbox existente.
- E-mail desativado por padrão. Exige adicionalmente ASAAS_INSTITUTION_BOLETO_EMAIL_ENABLED=true, destinatário efetivamente confirmado e na lista explícita ASAAS_INSTITUTION_BOLETO_EMAIL_ALLOWLIST (separada por vírgulas), configuração transacional já existente (Resend). Não mudar esses valores nem habilitar produção durante QA.
- Não existe automatismo de produção neste recurso e não se promete cobrança real. Homologação externa autorizada separadamente é pré-requisito para disponibilização comercial.
- Uma resposta de cobrança ou e-mail perdida exige conciliação humana. Nenhum envio financeiro, estorno, e-mail real ou NF foi realizado no desenvolvimento.
- Conferir rejeição de token inválido, discrepância de valor, referência, conta, estado e método. Conferir isolamento multi-tenant, privilégios, links e replays no ambiente de teste. Verificar recebimento de boleto em sandbox somente com autorização separada do responsável e credenciais/test accounts preparadas.

## Documentação oficial
- https://docs.asaas.com/docs/cobrancas-via-boleto
- https://docs.asaas.com/reference/criar-nova-cobranca
- https://docs.asaas.com/reference/obter-linha-digitavel-do-boleto
- https://docs.asaas.com/reference/listar-cobrancas
- https://docs.asaas.com/docs/criando-um-cliente
