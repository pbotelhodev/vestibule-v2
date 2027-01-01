export const supportCategories=Object.freeze([{"id":"CONTA","label":"Acesso à conta","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"PERFIL","label":"Dados do perfil","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"ASSINATURA","label":"Assinatura e cobrança","scopes":["PESSOAL"]},{"id":"ESTORNO","label":"Análise de estorno","scopes":["PESSOAL"]},{"id":"SIMULADOS","label":"Simulados e resultados","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"QUESTOES","label":"Questões e gabaritos","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"TENTATIVAS","label":"Tentativas e exclusões","scopes":["PESSOAL"]},{"id":"DESEMPENHO","label":"Desempenho e relatórios","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"REDACAO","label":"Redação e revisão","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"RANKING","label":"Ranking e benefícios","scopes":["PESSOAL","ESCOLA"]},{"id":"VINCULO","label":"Vínculo institucional","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"EQUIPE","label":"Equipe e permissões institucionais","scopes":["INSTITUICAO"]},{"id":"TURMAS","label":"Turmas e estudantes","scopes":["INSTITUICAO"]},{"id":"BANCO_QUESTOES","label":"Banco de questões institucional","scopes":["INSTITUICAO"]},{"id":"PEDAGOGICO","label":"Diagnósticos e relatórios pedagógicos","scopes":["INSTITUICAO"]},{"id":"CONTRATO","label":"Contrato e recursos institucionais","scopes":["INSTITUICAO"]},{"id":"IDENTIDADE","label":"Identidade visual institucional","scopes":["INSTITUICAO"]},{"id":"INDICACAO","label":"Indicações e comissões","scopes":["PESSOAL","INSTITUICAO"]},{"id":"ANUNCIOS","label":"Anúncios e publicidade","scopes":["PESSOAL","INSTITUICAO"]},{"id":"PRIVACIDADE","label":"Privacidade e segurança","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"ACESSIBILIDADE","label":"Acessibilidade","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"TECNICO","label":"Problema técnico","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"ORIENTACOES","label":"Dúvidas e orientações","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"SUGESTAO","label":"Sugestão","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]},{"id":"OUTROS","label":"Outros","scopes":["PESSOAL","ESCOLA","INSTITUICAO"]}]);
export const supportSubjectsFor=scope=>supportCategories.filter(c=>c.scopes.includes(scope)).map(c=>c.label);
export const supportSubjects=Object.freeze(supportSubjectsFor("PESSOAL"));
export const schoolSupportSubjects=Object.freeze(supportSubjectsFor("ESCOLA"));
export const institutionSupportSubjects=Object.freeze(supportSubjectsFor("INSTITUICAO"));
const teacherSubjects=new Set(["CONTA","PERFIL","SIMULADOS","QUESTOES","DESEMPENHO","REDACAO","VINCULO","BANCO_QUESTOES","PEDAGOGICO","PRIVACIDADE","ACESSIBILIDADE","TECNICO","ORIENTACOES","SUGESTAO","OUTROS"]);
export const institutionSupportSubjectsForRole=role=>supportCategories.filter(c=>c.scopes.includes("INSTITUICAO")&&(["ADMIN","MANAGER"].includes(role)||role==="TEACHER"&&teacherSubjects.has(c.id))).map(c=>c.label);
export const supportCategoryTitle=(id,scope)=>supportCategories.find(c=>c.id===id&&(!scope||c.scopes.includes(scope)))?.label||"";
export const supportGuidance=subject=>({
  "Redação e revisão":"Informe o tema, a data, o código da redação (se houver) e o problema. Não copie seu texto integral.",
  "Questões e gabaritos":"Informe o nome/ano da prova e o número da questão. Não cole o conteúdo integral da questão.",
  "Simulados e resultados":"Informe a prova, a data e o comportamento esperado.",
  "Tentativas e exclusões":"Informe a prova e a data; use o pedido específico de exclusão no perfil quando disponível.",
  "Desempenho e relatórios":"Informe a tela, o período e qual indicador está incorreto.",
  "Ranking e benefícios":"Informe o ranking, o período e o que não apareceu.",
  "Acesso à conta":"Descreva a etapa do acesso. Nunca informe senhas ou códigos.",
  "Dados do perfil":"Descreva o campo com problema sem informar documentos completos.",
  "Vínculo institucional":"Descreva a etapa de vínculo ou acesso. Não cole dados de outros alunos.",
})[subject]||"Descreva em qual tela ocorreu o problema e o que você esperava. Evite informações pessoais desnecessárias.";
export const refundReasons = Object.freeze([
  "Desistência da assinatura", "Expectativas não atendidas", "Cobrança duplicada ou indevida",
  "Problema técnico", "Plano contratado incorretamente", "Outros",
]);
export const appealReasons = Object.freeze([
  "Informações adicionais", "Divergência na análise", "Cobrança indevida",
  "Problema técnico não resolvido", "Outros",
]);
export const formatSupportReason = (category, details) => category + ": " + String(details).trim();
