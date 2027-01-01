'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {cleanStatement,cleanReference,cleanImageCaption,preparePresentation}=require('../src/services/simulationPresentation');
test('only editorial headers are removed, not academic numbering or references',()=>{
 assert.equal(cleanStatement('Questão original 43, item 5\n\nAnalise os dados da etapa 2.\nI. Texto.'),'Analise os dados da etapa 2.\nI. Texto.');
 assert.equal(cleanStatement('QUESTÃOORIGINAL 5, item 2.\r\n\r\nCompare as etapas.'),'Compare as etapas.');
 assert.equal(cleanStatement('Questão 12 da atividade anterior trata da etapa 2.'),'Questão 12 da atividade anterior trata da etapa 2.');
 assert.equal(cleanStatement('Questão original 7'),'Questão original 7');
 assert.equal(cleanStatement('Julgue o item 3 da questão original 38. Consulte a referência do caderno acima.'),'Julgue o item 3 da referência acima.');
 assert.equal(cleanStatement('Questão 55 do ENEM 2003. Leia o enunciado e marque a alternativa correspondente.',true),'Leia o enunciado e marque a alternativa correspondente.');
 assert.equal(cleanStatement('Leia o enunciado original na imagem, observando o termo destacado.',true),'Leia o enunciado na imagem, observando o termo destacado.');
});
test('official descriptions identify exam and caderno; source-only panel is archived, academic references remain',()=>{
 const source={from:1,to:1,title:'Fonte e licença',text:'Fonte: Inep. Licença: https://creativecommons.org/licenses/by-nd/3.0/',imageUrl:null};
 const shared={from:1,to:5,title:'Questão original 1 — itens 1 a 5',imageUrl:'/api/media/example',text:'Contexto real'};
 const q={order:1,statement:'Questão original 1, item 1\n\nEnunciado com etapa 2',imageUrl:'/api/media/question',imageCaption:'Caderno oficial do ENEM 2025 · questão 3',alternatives:[{letter:'A',isCorrect:true}]};
 const result=preparePresentation({title:'ENEM 2025 - 1º dia',description:'10 de 90 questões da prova oficial.',questions:[q],references:[source,shared],provenance:{source:'https://download.inep.gov.br/enem/2025_PV_impresso_D1_CD1.pdf',license:'https://creativecommons.org/licenses/by-nd/3.0/'}});
 assert.match(result.description,/ENEM 2025.*Caderno 1/);
 assert.match(result.description,/10 de 90/);
 assert.match(result.description,/Fonte: Inep/);
 assert.equal(result.questions[0].statement,'Enunciado com etapa 2');
 assert.equal(result.questions[0].imageCaption,null);
 assert.deepEqual(result.questions[0].alternatives,q.alternatives);
 assert.equal(result.references.length,1);assert.equal(result.references[0].imageUrl,shared.imageUrl);assert.equal(result.references[0].text,'Contexto real');assert.match(result.references[0].title,/itens 1 a 5/);
 assert.deepEqual(result.editorialMetadata.sourceReferences,[source]);
 assert.equal(result.editorialMetadata.questionLabels[0].originalHeader,'Questão original 1, item 1');
});
test('authorial descriptions stay meaningful and caption containing attribution is retained if no equivalent license',()=>{
 const desc='Pratique sintaxe com questões autorais de múltipla escolha.';
 const p=preparePresentation({title:'Sintaxe',description:desc,provenance:{source:'user-created'}});
 assert.equal(p.description,desc);
 const q={order:1,statement:'Texto',imageUrl:'/api/media/id',imageCaption:'Inep — Encceja 2020, questão 1. Reprodução fiel, CC BY-ND 3.0.'};
 assert.equal(preparePresentation({title:'Encceja 2020',description:'',questions:[q]}).questions[0].imageCaption,q.imageCaption);
});
