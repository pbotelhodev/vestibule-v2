'use strict';

// Preserve all academic characters. Only whitespace at recognizably structural
// boundaries is promoted to paragraph breaks; literal lines, equations,
// citations, reference numbers, tables and internal word spacing remain intact.
const romanValues={I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8,IX:9,X:10,XI:11,XII:12};
const standalone=(s,i)=>!s.slice(s.lastIndexOf('\n',i-1)+1,i).trim();
const previousText=(s,i)=>s.slice(0,i).trimEnd();
const endsBoundary=(s,i)=>/[:;.!?)]$/.test(previousText(s,i));
const hasWhitespace=(s,i)=>i>0&&/\s/.test(s[i-1]);
const precedingNamedLabel=(s,i)=>/\b(?:tipo|jogador|supermercado|autom[oó]vel|candidato|grupo|regi[aã]o|etapa|fase|parte|se[cç][aã]o|inciso|artigo|cap[ií]tulo|texto|trecho|fragmento|item|op[cç][aã]o|lente|sensor|pilha|figura|letra|alternativa|tabela|quadro|caderno|modelo|produto)\s*$/i.test(s.slice(Math.max(0,i-80),i));
const introList=/\b(?:afirmativas?|afirma[cç][oõ]es|itens|proposi[cç][oõ]es|incisos|assertivas?|caracter[ií]sticas|procedimentos|considere|julgue|fundamentos|crit[eé]rios|observe)\b/i;
function candidatesForSequence(s){
 const roman=[];
 const re=/\b(XII|XI|IX|VIII|VII|VI|IV|III|II|I|V|X)(?:[ \t]*([–—\-.:)])[ \t]+|[ \t]+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ]))/g;
 for(const m of s.matchAll(re)){
  if(m.index>0&&!hasWhitespace(s,m.index))continue;
  const line=standalone(s,m.index),boundary=endsBoundary(s,m.index),dash=/^[–—-]$/.test(m[2]||'');
  if(!line&&(!m[2]||precedingNamedLabel(s,m.index)))continue;
  const intro=introList.test(s.slice(Math.max(0,m.index-180),m.index));
  if(line||boundary||dash||intro)roman.push({index:m.index,n:romanValues[m[1]],strong:line||boundary||intro,dash,kind:'roman'});
 }
 const nums=[];
 for(const m of s.matchAll(/\b([1-9]|1\d|20)[ \t]*([–—\-.)])[ \t]+(?=[\p{L}“"'])/gu)){
  if(m.index>0&&!hasWhitespace(s,m.index))continue;
  const line=standalone(s,m.index),boundary=endsBoundary(s,m.index),intro=introList.test(s.slice(Math.max(0,m.index-180),m.index));
  if(line||boundary||intro)nums.push({index:m.index,n:Number(m[1]),strong:line||boundary||intro,kind:'number'});
 }
 return [roman,nums];
}
function structuralSequence(items){
 const groups=[];let group=[];
 const finish=()=>{if(group.length>=2&&group[0].strong&&group.some(x=>x.n===group[0].n+1))groups.push(group);group=[]};
 for(const item of items){
  if(group.length&&(item.n<=group.at(-1).n||item.n-group.at(-1).n>6))finish();
  if(!group.length&&!item.strong)continue;
  group.push(item);
 }
 finish();return groups;
}
const afterListPattern=/^[ \t]*(?:Assinale|Marque|Indique|Responda|A partir|Nessas condi[cç][oõ]es|Com base|De acordo|Qual|Quais|Considerando|Em rela[cç][aã]o|Est[aá] correto|Est[aã]o corretas|A alternativa|O resultado|[ÉE] correto|Pode-se concluir|Essas informa[cç][oõ]es)\b/gm;
function formatQuestionText(value){
 if(typeof value!=='string'||!value.length)return value;
 const s=value, breaks=new Set();
 const add=i=>{if(i>0&&hasWhitespace(s,i))breaks.add(i);};
 const groups=candidatesForSequence(s).flatMap(structuralSequence);
 // Real standalone bullets and V/F checks, not mathematical unary negatives
 // or punctuation-fill blanks embedded inside a sentence.
 const bullet=[...s.matchAll(/(?:^|\n)[ \t]*(?:[•●▪◦]|[-–—](?=[ \t]+[\p{L}“"']))[ \t]+(?=\S)/gu)].map(m=>({index:m.index+m[0].indexOf(m[0].trimStart()[0]),kind:'bullet'}));
 // A bullet glyph is distinctive even when multiple items were flattened into one line.
 for(const m of s.matchAll(/[•●▪◦][ \t]+(?=\S)/g))if(!bullet.some(x=>x.index===m.index)&&hasWhitespace(s,m.index))bullet.push({index:m.index,kind:'bullet'});
 if(bullet.length>=2)groups.push(bullet.sort((a,b)=>a.index-b.index));
 const checks=[...s.matchAll(/^[ \t]*\([ \t]*\)[ \t]+(?=[\p{L}“"'])/gmu)].map(m=>({index:m.index+m[0].indexOf('('),kind:'check'}));
 if(checks.length>=2)groups.push(checks);
 for(const group of groups){
  for(const item of group)add(item.index);
  const last=group.at(-1);
  const tail=s.slice(last.index);
  const inlinePrompt=/[.;!?][ \t]+(?=(?:As afirmativas|As afirma[cç][oõ]es|Est[aã]o corretas?|Est[aá] correto|Assinale|Marque|Indique|Quais|Qual|Considerando que|A alternativa)\b)/g;
  const match=inlinePrompt.exec(tail);
  if(match)add(last.index+match.index+match[0].length);
  // A fresh question instruction after a list should not appear as its last item.
  for(const m of s.matchAll(afterListPattern)){
   const i=m.index+m[0].search(/\S/);if(i<=last.index)continue;
   if(endsBoundary(s,i)&&i-last.index<2500){add(i);break;}
  }
 }
 // Separate distinct text excerpts. Accept standalone heading lines and
 // explicit label+colon/dash items, but never split phrases such as "no texto II".
 const headings=[];
 for(const m of s.matchAll(/\b(texto|trecho|fragmento)[ \t]+(XII|XI|IX|VIII|VII|VI|IV|III|II|I|V|X|\d{1,2})\b/gi)){
  const i=m.index,line=standalone(s,i),after=s.slice(i+m[0].length),labelSep=/^[ \t]*[:–—-](?:[ \t]+|\r?\n|$)/.test(after),bare=/^[ \t]*(?:\r?\n|$)/.test(after);
  if((line&&(bare||labelSep))||(!line&&labelSep&&hasWhitespace(s,i)&&!/(?:\b(?:no|na|do|da|o|a|ao|com|pelo|pela|segundo)\s+)$/i.test(s.slice(Math.max(0,i-24),i))))headings.push({i,end:i+m[0].length,bare,n:romanValues[m[2].toUpperCase()]||Number(m[2]),kind:m[1].toLowerCase()});
 }
 for(const h of headings){
  if(!headings.some(k=>k.kind===h.kind&&k.n!==h.n))continue;
  add(h.i);
  if(h.bare){const next=h.end+s.slice(h.end).search(/\S/);if(next>h.end&&next<s.length)add(next);}
 }
 // A standalone source/citation block separated from surrounding prose.
 // Do not split an author/title/year line from its URL or the access date.
 for(const m of s.matchAll(/\b(?:Dispon[ií]vel em|Fonte)[ \t]*:[ \t]*(?=(?:https?:\/\/|www\.|\w+\.\w+\b))/gi)){
  const i=m.index;if(!i)continue;
  const preceding=s.slice(0,i),before=preceding.trimEnd(),near=before.slice(before.lastIndexOf('\n')+1);
  const priorBlock=before.slice(Math.max(0,before.lastIndexOf('\n\n')+2));
  const bibBlock=/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}(?:[ ,;.'’-]+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]+)*[.,; ]/.test(priorBlock)||/\b(?:Fonte|Dispon[ií]vel em|Acesso em)\s*:/i.test(priorBlock);
  const authorLine=/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}(?:[ ,;.'’\-]+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]+)*[.,; ]/.test(near)||/\b(?:In:|Vol\.|ed\.|p\.|\d{4})[.,;]?$/i.test(near)&&near.length<150;
  const standaloneSource=standalone(s,i)&&!authorLine&&!bibBlock&&!/\b(?:Dispon[ií]vel em|Acesso em)\s*:/i.test(near);
  const flattenedSource=!standalone(s,i)&&/[.!?”)]$/.test(before)&&priorBlock.length>100&&!authorLine&&!bibBlock&&!/\b(?:Dispon[ií]vel em|Acesso em)\s*:/i.test(priorBlock);
  if(standaloneSource||flattenedSource)add(i);
 }
 // Access date closes the citation; separate a prompt appended by PDF extraction.
 const access=/\bAcesso em[ \t]*:[ \t]*\d{1,2}[ \t]+(?:[\p{L}.]+[ \t]+)+\d{4}(?:[ \t]*\((?:adaptad[oa]s?|com adapta[cç][oõ]es)[^)]*\))?\./giu;
 for(const m of s.matchAll(access)){
  const rest=s.slice(m.index+m[0].length),first=rest.search(/\S/);
  if(first>0&&/^(?:Nesse|Nessa|Nesses|Nessas|No texto|Na |Nos |Nas |O |A |Os |As |Em |Com |De acordo|Ao |Para |Qual|Considerando|Assinale|Marque|Indique|A partir|Segundo)/.test(rest.slice(first)))add(m.index+m[0].length+first);
 }
 // A clear colon introduces a long direct quotation. Keep every character and
 // don't reflow poetic lines or alter punctuation inside the quote.
 for(const m of s.matchAll(/:[ \t\r\n]+([“"])(?=\S)/g)){
  const i=m.index+m[0].length-1,closing=m[1]==='“'?'”':'"',end=s.indexOf(closing,i+1);
  if(end-i>=80){
   const after=s.slice(end+1),terminal=/^[.!?…]?(?:[ \t\r\n]+|$)/.exec(after);
   if(terminal){
    const next=after.slice(terminal[0].length);
    // Quotes grammatically integrated into the sentence (e.g. '... is')
    // stay inline. Separate independent excerpt and subsequent prose.
    if(!next||/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(next)){
     add(i);const nextIndex=end+1+terminal[0].length;if(next&&hasWhitespace(s,nextIndex))add(nextIndex);
    }
   }
  }
 }
 let out=s;
 for(const i of [...breaks].sort((a,b)=>b-a)){
  let start=i;while(start>0&&/[ \t\r\n]/.test(s[start-1]))start--;
  const between=s.slice(start,i);
  if(!between||/\n[ \t\r]*\n/.test(between)||start===0)continue;
  out=out.slice(0,start)+'\n\n'+out.slice(i);
 }
 // Defensive guarantee: no word, punctuation, citation or formula character
 // may be added, removed or replaced by the presentation formatter.
 if(out.replace(/\s/g,'')!==s.replace(/\s/g,''))throw new Error('Question formatting attempted to change non-whitespace characters');
 return out;
}
module.exports={formatQuestionText};
