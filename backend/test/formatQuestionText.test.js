'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {formatQuestionText}=require('../src/services/formatQuestionText');
const p=s=>{const f=formatQuestionText(s);assert.equal(f.replace(/\s/g,''),s.replace(/\s/g,''));assert.equal(formatQuestionText(f),f);return f};
test('Roman assertions on one line are separated without changing labels or text',()=>{
 assert.equal(p('Considere as afirmativas: I - Alfa II - Beta III - Gama.'),'Considere as afirmativas:\n\nI - Alfa\n\nII - Beta\n\nIII - Gama.');
 assert.equal(p('Julgue os itens:\nI A informação é correta.\nII Outra informação.\nIII Uma terceira.'),'Julgue os itens:\n\nI A informação é correta.\n\nII Outra informação.\n\nIII Uma terceira.');
 assert.equal(p('Analise I. Uma afirmação; II. Outra; III. Mais uma. As afirmativas corretas são:'),'Analise I. Uma afirmação;\n\nII. Outra;\n\nIII. Mais uma.\n\nAs afirmativas corretas são:');
});
test('Texto labels and numbered excerpts separate distinct blocks without splitting references in prose',()=>{
 assert.equal(p('Texto I - Alfa texto II - Beta'), 'Texto I - Alfa\n\ntexto II - Beta');
 assert.equal(p('TEXTO 1\nPrimeiro trecho.\nTEXTO 2\nSegundo trecho.'),'TEXTO 1\n\nPrimeiro trecho.\n\nTEXTO 2\n\nSegundo trecho.');
 assert.equal(p('Fragmento I: Um trecho. Fragmento II: Outro trecho. Veja o fragmento I.'),'Fragmento I: Um trecho.\n\nFragmento II: Outro trecho. Veja o fragmento I.');
 assert.equal(p('No texto I o autor critica o texto II.'),'No texto I o autor critica o texto II.');
});
test('bullet, numbered choice and true/false blocks add visual separation',()=>{
 assert.equal(p('Lista:\n- alfa;\n- beta.\nQual deles?'),'Lista:\n\n- alfa;\n\n- beta.\n\nQual deles?');
 assert.equal(p('Etapas: 1. Primeira; 2. Segunda; 3. Última.'),'Etapas:\n\n1. Primeira;\n\n2. Segunda;\n\n3. Última.');
 assert.equal(p('Assinale:\n( ) Afirmação A\n( ) Afirmação B'),'Assinale:\n\n( ) Afirmação A\n\n( ) Afirmação B');
});
test('citations and question prompts remain intact and separate',()=>{
 let s='Este texto trata de mudanças sociais e culturais.\nDisponível em: www.exemplo.com. Acesso em: 24 maio 2024 (adaptado).\nQual aspecto é discutido?';
 assert.equal(p(s),'Este texto trata de mudanças sociais e culturais.\n\nDisponível em: www.exemplo.com. Acesso em: 24 maio 2024 (adaptado).\n\nQual aspecto é discutido?');
 const citation='A história.\n\nSILVA, P. A. Livro.\nRevista Brasileira de Linguagem. Disponível em: www.exemplo.com.\nAcesso em: 24 maio 2024.\n\nQual ideia?';
 assert.equal(p(citation),citation);
});
test('math, dates, references and grammatically embedded quotes are unchanged',()=>{
 for(const s of ['As lâmpadas (6 V – 9 W) e (12 V – 18 W) foram ligadas.','O século IV e o século V são períodos distintos.','Segundo o item I, a afirmação II é incompatível.','Compare o texto I e o texto II.','x = 1.23; y = 2.34','No século I, em 23 de abril, iniciou-se o processo.','A regra afirma: “Uma proposição longa que não deve ser separada por intervenções de formatação quando faz parte da gramática” is part of a sentence.']) assert.equal(p(s),s);
});
