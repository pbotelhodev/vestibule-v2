// Read-only presentation parser: no stored exam text is rewritten.
// Explicit delimiters are authoritative; legacy normalization is conservative.
export const MAX_FORMULA_LENGTH=4000;
export const academicCreditLine=/^\s*(?:Fonte(?: dos dados| da imagem| do gráfico| do texto)?\s*:|Cr[ée]ditos?\s*:|Autor(?:a|es)?\s*:|Adaptad[oa] (?:de|do|da|dos|das)\b|Internet\s*:)/i;
const mathematicalWords=/\b(?:matem[aá]tica|f[ií]sica|qu[ií]mica|equa[cç][aã]o|equa[cç][oõ]es|fra[cç][aã]o|fra[cç][oõ]es|probabilidade|propor[cç][aã]o|radicia[cç][aã]o|pot[eê]ncia|logaritmo|matriz|matrizes|trigonometria|calcule|c[aá]lculo|racioc[ií]nio l[oó]gico|fun[cç][aã]o|fun[cç][oõ]es)\b/i;
export function academicMathContext(question={}){
  if(typeof question==="string")return mathematicalWords.test(question);
  const subject=String(question?.subject??"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toUpperCase();
  return /^(?:MATEMATICA|FISICA|QUIMICA|BIOLOGIA|TECNOLOGIA|CIENCIAS[_ -]NATUREZA|EXATAS)$/.test(subject)
    || mathematicalWords.test(String(question?.topic??"")+" "+String(question?.statement??""));
}
const escapes=(text,index)=>{let count=0;for(let i=index-1;i>=0&&text[i]==="\\";i--)count++;return count%2===1;};
const textToken=raw=>({kind:"text",raw});
const mathToken=(raw,tex,display=false)=>({kind:"math",raw,tex,display});
const balancedEnvironment=/^\\begin\{(equation\*?|align\*?|aligned|gather\*?|gathered|split|matrix\*?|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|smallmatrix|cases|dcases|array)\}/;
const forbiddenCommand=/\\(?:href|url|includegraphics|htmlClass|htmlId|htmlStyle|htmlData|def|gdef|edef|xdef|let|futurelet|newcommand|renewcommand|providecommand|require|write|input|include|catcode)\b/i;
export const canRenderAcademicMath=tex=>typeof tex==="string"&&tex.trim().length>0&&tex.length<=MAX_FORMULA_LENGTH&&!forbiddenCommand.test(tex);
export function academicKatexOptions(display=false){
  return {displayMode:display,output:"htmlAndMathml",trust:false,throwOnError:true,strict:"ignore",maxExpand:100,maxSize:20,globalGroup:false,macros:Object.create(null)};
}
function closingIndex(text,marker,start,singleDollar=false){
  let index=text.indexOf(marker,start);
  while(index>=0&&index-start<=MAX_FORMULA_LENGTH){
    if(singleDollar&&text.slice(start,index).includes("\n"))return -1;
    if(!escapes(text,index)&&(!singleDollar||(text[index-1]!=="$"&&text[index+1]!=="$"&&!/[\p{L}\p{N}]/u.test(text[index+1]??""))))return index;
    index=text.indexOf(marker,index+marker.length);
  }
  return -1;
}
function readGroup(text,start,open="{",close="}"){
  if(text[start]!==open)return -1;
  let depth=0;
  for(let i=start;i<text.length&&i-start<=MAX_FORMULA_LENGTH;i++){
    if(escapes(text,i))continue;
    if(text[i]===open)depth++;
    if(text[i]===close&&--depth===0)return i+1;
  }
  return -1;
}
function explicitAt(text,index){
  if(escapes(text,index))return null;
  const rest=text.slice(index);
  let open="",close="",display=false;
  if(rest.startsWith("$$")&&text[index-1]!=="$"){open="$$";close="$$";display=true;}
  else if(rest.startsWith("\\[")){open="\\[";close="\\]";display=true;}
  else if(rest.startsWith("\\(")){open="\\(";close="\\)";}
  // $ in BRL/US currency and currency prices is never an opening delimiter.
  else if(rest.startsWith("$")&&text[index-1]!=="$"&&!/[\p{L}\p{N}]/u.test(text[index-1]??"")&&rest[1]!=="$"){open="$";close="$";}
  if(open){
    const end=closingIndex(text,close,index+open.length,open==="$");
    if(end>=0){
      const raw=text.slice(index,end+close.length),body=text.slice(index+open.length,end);
      // A single-dollar pair made only of price-like prose is not math.
      if(body.trim()&&!(open==="$"&&/^\s*\d[\d.,]*\s+(?:e|a|ou|até|and|or)\s*$/i.test(body)))return {end:end+close.length,token:mathToken(raw,body,display)};
    }
    if(open!=="$"){
      const lineEnd=text.indexOf("\n",index);
      const end=display||lineEnd<0?text.length:lineEnd;
      return {end,token:textToken(text.slice(index,end))};
    }
    return null;
  }
  const env=rest.match(balancedEnvironment);
  if(env){
    const marker="\\end{"+env[1]+"}";
    const end=closingIndex(text,marker,index+env[0].length);
    if(end>=0){const raw=text.slice(index,end+marker.length);return {end:end+marker.length,token:mathToken(raw,raw,true)};}
  }
  // Legacy importers occasionally leave an unmistakable raw TeX fraction/root
  // in prose without delimiters. Only consume complete, balanced commands.
  const command=rest.match(/^\\(frac|dfrac|tfrac|sqrt)\b/);
  if(command){
    let offset=index+command[0].length;
    while(/[ \t]/.test(text[offset]??""))offset++;
    if(command[1]==="sqrt"&&text[offset]==="["){offset=readGroup(text,offset,"[","]");if(offset<0)return null;while(/[ \t]/.test(text[offset]??""))offset++;}
    offset=readGroup(text,offset);
    if(offset<0)return null;
    if(command[1]!=="sqrt"){while(/[ \t]/.test(text[offset]??""))offset++;offset=readGroup(text,offset);if(offset<0)return null;}
    const raw=text.slice(index,offset);
    return {end:offset,token:mathToken(raw,raw)};
  }
  return null;
}
const normalizeLegacyTex=value=>value.replace(/(\d),(\d)/g,"$1{,}$2").replace(/−/g,"-").replace(/×/g,"\\times ").replace(/÷/g,"\\div ").replace(/π/g,"\\pi ").replace(/θ/g,"\\theta ").replace(/Δ/g,"\\Delta ");
function rootAt(text,index){
  if(/[\p{L}\p{N}_./]/u.test(text[index-1]??""))return null;
  const start=text.slice(index).match(/^(?:(\d+(?:[,.]\d+)?)\s*)?([√∛])/);
  if(!start)return null;
  let offset=index+start[0].length;
  while(/[ \t]/.test(text[offset]??""))offset++;
  let atom;
  if(text[offset]==="("){
    const end=readGroup(text,offset,"(",")");
    if(end<0)return null;
    atom=text.slice(offset+1,end-1);
    if(!/^[\dA-Za-zπθΔ\s+−*/^.,()²³⁰-⁹-]+$/.test(atom)||/[A-Za-z]{3,}/.test(atom))return null;
    offset=end;
  }else{
    const match=text.slice(offset).match(/^(?:\d+(?:[,.]\d+)?|[A-Za-z]|π|θ)/);
    if(!match)return null;
    atom=match[0];offset+=atom.length;
  }
  if(/[\p{L}\p{N}_]/u.test(text[offset]??""))return null;
  const raw=text.slice(index,offset);
  return {end:offset,token:mathToken(raw,normalizeLegacyTex(start[1]??"")+"\\sqrt"+(start[2]==="∛"?"[3]":"")+"{"+normalizeLegacyTex(atom)+"}")};
}
function powerAt(text,index,mathContext){
  if(/[\p{L}\p{N}_./]/u.test(text[index-1]??""))return null;
  const match=text.slice(index).match(/^((?:\d+(?:[,.]\d+)?|[A-Za-z]))([\^_])(?:\{([-+A-Za-z0-9]+)\}|([-+]?\d+|[A-Za-z]))/);
  if(!match||(match[2]==="_"&&!mathContext))return null;
  const end=index+match[0].length;
  if(/[\p{L}\p{N}_/]/u.test(text[end]??"")||text[end]==="."&&/[\p{L}\p{N}]/u.test(text[end+1]??""))return null;
  return {end,token:mathToken(match[0],normalizeLegacyTex(match[1])+match[2]+"{"+(match[3]??match[4])+"}")};
}
const fractionNumber="[-+−]?\\d+(?:[,.]\\d+)?";
const numericFraction=new RegExp("^("+fractionNumber+")\\s*/\\s*("+fractionNumber+")(?![\\p{L}\\p{N}_\\/]|\\.[\\p{L}\\p{N}])","u");
function fractionAt(text,index,mathContext){
  if(!mathContext||/[\p{L}\p{N}_./]/u.test(text[index-1]??""))return null;
  const match=text.slice(index).match(numericFraction);
  if(!match)return null;
  const end=index+match[0].length,previous=text.slice(0,index),following=text.slice(end);
  // Whole alternatives and visibly mathematical contexts only. Slash dates,
  // references, units, URLs, legislation and ordinary prose stay unchanged.
  const whole=!previous.trim()&&!following.trim();
  if(whole&&/^\d{1,2}\/0\d$/.test(match[0])&&Number(match[1])>=1&&Number(match[1])<=31&&Number(match[2])>=1&&Number(match[2])<=12)return null;
  const mathematicalContext=/(?:\b(?:calcule|some|divida|multiplique|fra[cç][aã]o|raz[aã]o|probabilidade|propor[cç][aã]o)\s*(?:de\s+)?)$/i.test(previous) || /[=+×÷^√]/.test(text) && /[=+(]\s*$/.test(previous)
    || /^\s*(?:do total\b|dos valores\b|da quantidade\b)/i.test(following) || /[=+×÷^√]/.test(text) && /^\s*[+×÷)]/.test(following);
  if(!whole&&!mathematicalContext)return null;
  return {end,token:mathToken(match[0],"\\frac{"+normalizeLegacyTex(match[1])+"}{"+normalizeLegacyTex(match[2])+"}")};
}
function legacyLine(line,mathContext){
  if(academicCreditLine.test(line)||/^\s*(?:Dispon[ií]vel em|Acesso em)\s*:/i.test(line))return [textToken(line)];
  // Entire radical fraction (e.g. √3/2), without guessing general OCR algebra.
  if(mathContext){
    const start=line.search(/\S/);
    if(start>=0){
      const radical=rootAt(line,start);
      if(radical){
        const denominator=line.slice(radical.end).match(new RegExp("^\\s*/\\s*("+fractionNumber+")\\s*$"));
        if(denominator){
          const trail=line.match(/\s*$/)[0],end=line.length-trail.length;
          return [textToken(line.slice(0,start)),mathToken(line.slice(start,end),"\\frac{"+radical.token.tex+"}{"+normalizeLegacyTex(denominator[1])+"}"),textToken(trail)].filter(x=>x.raw);
        }
      }
    }
  }
  const tokens=[];let plain=0;
  for(let i=0;i<line.length;){
    const found=rootAt(line,i)||powerAt(line,i,mathContext)||fractionAt(line,i,mathContext);
    if(!found){i++;continue;}
    if(i>plain)tokens.push(textToken(line.slice(plain,i)));
    tokens.push(found.token);i=found.end;plain=i;
  }
  if(plain<line.length)tokens.push(textToken(line.slice(plain)));
  return tokens;
}
const legacyText=(text,mathContext)=>text.split(/(\r?\n)/).flatMap(line=>/^\r?\n$/.test(line)?[textToken(line)]:legacyLine(line,mathContext));
export function tokenizeAcademicMath(text,{mathContext=false}={}){
  if(typeof text!=="string"||!text)return [];
  const result=[];let plain=0;
  for(let i=0;i<text.length;){
    const marker=text[i];
    if(marker!=="$"&&marker.charCodeAt(0)!==92){i++;continue;}
    const lineStart=text.lastIndexOf("\n",i)+1;
    const linePrefix=text.slice(lineStart,i);
    if(academicCreditLine.test(linePrefix)||/^\s*(?:Dispon[ií]vel em|Acesso em)\s*:/i.test(linePrefix)){i++;continue;}
    const found=explicitAt(text,i);
    if(!found){i++;continue;}
    if(i>plain)result.push(...legacyText(text.slice(plain,i),mathContext));
    result.push(found.token);i=found.end;plain=i;
  }
  if(plain<text.length)result.push(...legacyText(text.slice(plain),mathContext));
  return result;
}
