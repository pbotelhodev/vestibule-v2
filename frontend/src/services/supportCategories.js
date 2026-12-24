export const supportSubjects = Object.freeze([
  "Acesso à conta", "Dados do perfil", "Assinatura e cobrança", "Análise de estorno",
  "Simulados e resultados", "Redação e revisão", "Ranking e benefícios",
  "Vínculo institucional", "Problema técnico", "Dúvidas e orientações", "Sugestão", "Outros",
]);
export const refundReasons = Object.freeze([
  "Desistência da assinatura", "Expectativas não atendidas", "Cobrança duplicada ou indevida",
  "Problema técnico", "Plano contratado incorretamente", "Outros",
]);
export const appealReasons = Object.freeze([
  "Informações adicionais", "Divergência na análise", "Cobrança indevida",
  "Problema técnico não resolvido", "Outros",
]);
export const formatSupportReason = (category, details) => category + ": " + String(details).trim();
