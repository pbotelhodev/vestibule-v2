# Nova tentativa de redacao pelo suporte

- Chamados > Redacao > detalhes > Nova tentativa de redacao. O comercial responsavel pelo chamado pode solicitar; nao consegue autorizar.
- Administracao: Chamados > Solicitacoes > Redacao: novas tentativas. Autoriza ou recusa o pedido; pode liberar diretamente em um chamado de redacao ativo.
- A nova tentativa pertence exclusivamente ao estudante do chamado e ao ambiente de redacao ativo, com o mesmo tema e envio original intacto. A regra existente exige envio no dia corrente de Brasilia, sem correcao em andamento e respeitando o limite diario de cinco tentativas. Chamados institucionais gerais nao identificam um estudante: use um chamado vinculado a conta correta.
- A autorizacao cria um rascunho vazio, registra os eventos de solicitacao/decisao e vincula o chamado a auditoria da tentativa. O aluno recebe uma resposta no chamado; no portal, volta ao tema do dia. Uma solicitacao por chamado; um pedido pendente precisa ser decidido antes de concluir ou mudar o assunto. A autorizacao da tentativa nao implica habilitar IA ou enviar textos a terceiros.
- Rotas: GET/POST /staff/support/:id/essay-retry; listagem administrativa `essayRetryPending=true`. A operacao de escrita usa uma transacao serializavel e a mesma rotina de tentativa usada na pagina Staff Redacoes. Nenhuma migracao necessaria.

## Verificacao

`node --test test/staffEssaySupport.test.js test/staffEssay.test.js test/staffSupport.test.js test/supportCategoriesSchool.test.js test/supportMessages.test.js test/essay.test.js` (backend). Frontend `npm run build` e `node test/staffEssayRetry.browser.mjs` com Playwright e Chrome. Fixtures sinteticas, sem criar tickets reais.
