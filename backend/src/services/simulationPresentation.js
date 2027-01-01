'use strict';
const {formatReferenceText}=require('./formatReferenceText');

// Only known, machine-added editorial wrappers are removed. Keep the complete
// academic question, its original item number when it points into a shared
// reference image, and any meaningful content after the header.
function cleanStatement(value, hasImage=false) {
  if (typeof value !== 'string') return value;
  let text=value;
  const header=/^\s*(?:quest\s*[aã]o\s*original\s*\d+\s*(?:[,;—-]\s*item\s+\d+)?|item\s*original\s*\d+)(?:\s*[.,;—-]\s*(?:etapa|caderno)\s+[^\r\n]+)?\.?[ \t]*\r?\n[ \t\r\n]*/i;
  const next=text.replace(header,'');
  if(next.trim())text=next;
  const item=/^Julgue o item (\d+) da quest[aã]o original \d+\. Consulte a refer[eê]ncia do caderno acima\.$/i.exec(text.trim());
  if(item)return 'Julgue o item '+item[1]+' da referência acima.';
  if(!hasImage)return text;
  if(/^Quest[aã]o \d+ do ENEM \d{4}\. Leia o enunciado e marque a alternativa correspondente\.$/i.test(text))return 'Leia o enunciado e marque a alternativa correspondente.';
  if(/^Quest[aã]o \d+ [—-] leia o enunciado e as quatro alternativas na reprodu[cç][aã]o original abaixo e selecione a letra correspondente\.$/i.test(text))return 'Leia o enunciado e selecione a alternativa correspondente.';
  if(/^Quest[aã]o \d+ [—-] leia o enunciado original\.$/i.test(text)||/^(?:Leia o enunciado original da quest[aã]o na imagem|Enunciado original na imagem)\.$/i.test(text))return 'Leia o enunciado na imagem.';
  if(/^Leia o enunciado original na imagem, observando o termo destacado\.$/i.test(text))return 'Leia o enunciado na imagem, observando o termo destacado.';
  return text;
}
const isSourceReference=ref=>!!ref&&!ref.imageUrl&&/^Fonte e licen[cç]a(?: de utiliza[cç][aã]o)?$/i.test(ref.title||'')&&typeof ref.text==='string';
function cleanReferenceTitle(title) {
  if(typeof title!=='string')return title;
  return title.replace(/^Quest[aã]o original \d+ [—-] (itens \d+ a \d+|contexto e itens)$/i,(_,suffix)=>'Referência — '+suffix);
}
function cleanImageCaption(caption){
  if(typeof caption!=='string')return caption;
  // These are exact generated labels; real source captions and credits are retained.
  if(/^(?:Caderno oficial do ENEM \d{4} · quest[aã]o \d+|TJGO, \d+º Concurso, quest[aã]o \d+, p[aá]gina \d+(?:[–-]\d+)?\. Reprodu[cç][aã]o do original\.|Inep — (?:Encceja \d{4}|Enade \d{4}, componente espec[ií]fico), quest[aã]o \d+\. (?:Reprodu[cç][aã]o fiel, )?CC BY-ND 3\.0(?:, reprodu[cç][aã]o fiel do item)?\.)$/i.test(caption))return null;
  return caption;
}
function cleanReference(ref){const title=cleanReferenceTitle(ref.title),text=formatReferenceText(ref.title,ref.text);return title===ref.title&&text===ref.text?ref:{...ref,title,text};}
function cadernoFromSource(source){
 if(typeof source!=='string')return '';
 const n=source.match(/_CD(\d+)(?:_|\.|-)/i);if(n)return 'Caderno '+Number(n[1]);
 const color=source.match(/[_-](amarel[oa]|azul|branc[oa]|ros[ao]|cinza|verde)(?:\.|_|-)/i);
 return color?'Caderno '+color[1].toLowerCase().replace('amarela','amarelo').replace('branca','branco'):'';
}
function conciseDescription(sim, provenance={}, sourceRefs=[]){
 const d=sim.description||'';
 const title=String(sim.title||'').trim();
 // Authorial descriptions describe content rather than a source exam.
 if(!title||/\b(?:autoral|autorais)\b/i.test(d)||/^(?:Simulado (?:autoral|original|demonstrativo)|Revis[aã]o de)/i.test(d))return sim.description;
 const official=!!provenance.source||sourceRefs.length>0||/^Prova oficial|^Aplica[cç][aã]o regular|\b(?:itens|quest[oõ]es da prova oficial|quest[oõ]es v[aá]lidas)\b/i.test(d);
 if(!official)return sim.description;
 let name=title;
 const year=Number.isInteger(provenance.year)?provenance.year:null;
 if(year&&!/\b(?:19|20)\d{2}\b/.test(title))name+=' '+year;
 const stageText=[d,provenance.edition||'',provenance.stage||''].join(' ');
 const stage=stageText.match(/\b(?:etapa|fase)\s+(?:\d+[ºª]?|[IVX]+)\b|\b\d+[ºª]?\s+dia\b|\b(?:primeira|segunda|terceira)\s+(?:etapa|fase)\b/i)?.[0] ||
  (Number.isInteger(provenance.day)&&provenance.day>0?provenance.day+'º dia':'') ||
  (typeof provenance.source==='string'&&provenance.source.match(/(?:^|[_/-])(?:prova[-_])?etapa[-_](\d+|[IVX]+)(?:[_.\/-]|$)/i)?.[1]?'Etapa '+provenance.source.match(/(?:^|[_/-])(?:prova[-_])?etapa[-_](\d+|[IVX]+)(?:[_.\/-]|$)/i)[1]:'') ||
  (typeof provenance.source==='string'&&provenance.source.match(/_(\d+)Et\.pdf$/i)?.[1]?'Etapa '+provenance.source.match(/_(\d+)Et\.pdf$/i)[1]:'');
 if(stage&&!/\b(?:etapa|fase|dia)\b/i.test(name))name+=' — '+stage.charAt(0).toUpperCase()+stage.slice(1);
 if(!/\bcaderno\s+/i.test(title)){
  const book=d.match(/\bcaderno\s+(?:\d+(?:\s*\([^)]+\))?|amarel[oa]|azul|branc[oa]|ros[ao]|cinza|verde)/i)?.[0]||cadernoFromSource(provenance.source);
  if(book)name+=' — '+book.charAt(0).toUpperCase()+book.slice(1);
 }
 let out='Prova: '+name.replace(/[.]$/,'')+'.';
 // Selection scope and scoring changes are material to interpreting results.
 const partial=d.match(/\b(\d+)\s+de\s+(\d+)\s+(quest[oõ]es|itens)\b/i);
 if(partial&&Number(partial[1])<Number(partial[2]))out+=' Seleção: '+partial[1]+' de '+partial[2]+' '+partial[3]+'.';
 if(!partial&&Array.isArray(provenance.excluded)&&provenance.excluded.some(x=>typeof x==='object'&&!/anulad/i.test(x.reason||'')))out+=' Seleção de questões.';
 if(/Certo\/Errado, sem desconto por erro/i.test(d))out+=' Certo/errado, sem desconto por erro.';
 if(/tempo de treino estimado/i.test(d))out+=' Tempo estimado.';
 if(/edi[cç][aã]o hist[oó]rica|quest[oõ]es hist[oó]ricas/i.test(d))out+=' Edição histórica.';
 // Move attribution out of question panels, but retain concise source/license.
 const src=provenance.source||sourceRefs.map(r=>r.text.match(/Caderno:\s*(https?:\/\/[^\s]+?)(?:\.\s|$)/i)?.[1]||r.text.match(/consultada em\s+(https?:\/\/[^\s]+?)(?:\.\s|$)/i)?.[1]).find(Boolean);
 const lic=provenance.license||d.match(/https?:\/\/creativecommons\.org\/[^\s)]+/i)?.[0]||sourceRefs.map(r=>r.text.match(/https?:\/\/creativecommons\.org\/[^\s)]+/i)?.[0]).find(Boolean);
 const attribution=d.match(/Fonte:\s*([^.!\r\n]+)/i)?.[1]||sourceRefs.map(r=>r.text.match(/^Fonte:\s*([^.!\r\n]+)/i)?.[1]||r.text.match(/prova original de (.+?), sem adapta[cç][aã]o\./i)?.[1]).find(Boolean)||provenance.institution;
 if(attribution)out+=' Fonte: '+attribution.trim()+'.'; else if(/^ENEM\b/i.test(title)||/^(?:Encceja|Enade|Saeb|Revalida)\b/i.test(title))out+=' Fonte: Inep.';

 if(lic&&lic!==src&&/^https:\/\/creativecommons\.org\//i.test(lic))out+=' Licença: '+lic.replace(/[.]$/,''); else if(typeof provenance.license==='string'&&!/^https?:\/\//i.test(provenance.license)&&/^CC\s/i.test(provenance.license))out+=' Licença: '+provenance.license;
 return out;
}
function cleanQuestionPresentation(question,description=''){
 const statement=cleanStatement(question.statement,!!question.imageUrl);
 const imageCaption=question.imageCaption&&/CC BY-ND/i.test(question.imageCaption)&&!/creativecommons\.org/i.test(description)?question.imageCaption:cleanImageCaption(question.imageCaption);
 return statement===question.statement&&imageCaption===question.imageCaption?question:{...question,statement,imageCaption};
}
function hasAttributionFor(ref,description){
 if(!isSourceReference(ref))return false;
 const source=ref.text.match(/^Fonte:\s*([^.!\r\n]+)/i)?.[1]||ref.text.match(/prova original de (.+?), sem adapta[cç][aã]o\./i)?.[1];
 const license=ref.text.match(/https?:\/\/creativecommons\.org\/[^\s)]+/i)?.[0];
 return !!source&&typeof description==='string'&&description.toLocaleLowerCase('pt-BR').includes(source.trim().toLocaleLowerCase('pt-BR'))&&(!license||description.includes(license.replace(/[.]$/,'')));
}
function preparePresentation({title,description,questions=[],references=[],provenance={}}){
 const sourceRefs=references.filter(isSourceReference);
 const visibleDescription=conciseDescription({title,description},provenance,sourceRefs);
 // Keep source metadata in internal audit; academic references stay attached.
 const visibleReferences=references.filter(r=>!isSourceReference(r)||!hasAttributionFor(r,visibleDescription)).map(cleanReference);
 const visibleQuestions=questions.map(q=>cleanQuestionPresentation(q,visibleDescription||''));
 const editorialMetadata={previousDescription:description,sourceReferences:sourceRefs,
  referenceLabels:references.filter(r=>!isSourceReference(r)&&cleanReference(r)!==r).map(r=>({from:r.from,to:r.to,title:r.title})),
  questionLabels:questions.flatMap((q,i)=>{const clean=visibleQuestions[i];return clean===q?[]:[{order:q.order,originalHeader:clean.statement!==q.statement?q.statement.split(/\r?\n/)[0]:null,originalCaption:clean.imageCaption!==q.imageCaption?q.imageCaption:null}]})
 };
 return {description:visibleDescription,questions:visibleQuestions,references:visibleReferences,editorialMetadata};
}
module.exports={cleanStatement,cleanImageCaption,cleanReference,cleanReferenceTitle,isSourceReference,conciseDescription,cadernoFromSource,cleanQuestionPresentation,preparePresentation,hasAttributionFor};
