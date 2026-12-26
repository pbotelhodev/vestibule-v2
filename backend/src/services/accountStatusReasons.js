const reasons=Object.freeze({
  PENDING:Object.freeze({
    PROFILE:"Aguardando confirmação dos dados cadastrais.",
    INSTITUTION:"Aguardando validação do vínculo institucional.",
    PAYMENT:"Aguardando regularização do pagamento.",
    REVIEW:"Aguardando análise da equipe de suporte."
  }),
  SUSPENDED:Object.freeze({
    INSTITUTION:"Seu acesso ao ambiente escolar está desativado. Procure a equipe da sua instituição para orientações.",
    SECURITY:"Acesso suspenso temporariamente para verificação de segurança.",
    TERMS:"Acesso suspenso para análise do cumprimento dos termos de uso.",
    PAYMENT:"Acesso suspenso por pendência financeira.",
    REQUEST:"Acesso suspenso a pedido do titular da conta.",
    REVIEW:"Acesso suspenso temporariamente para análise da equipe."
  })
});
const reasonText=(status,code)=>reasons[status]&&Object.hasOwn(reasons[status],code)?reasons[status][code]:null;
module.exports={reasons,reasonText};
