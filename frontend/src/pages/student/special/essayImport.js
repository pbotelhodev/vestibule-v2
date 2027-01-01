export const ESSAY_MAX_CHARS=18000;
export const IMPORT_MAX_BYTES=10*1024*1024;
export function fileKind(file){
 if(!file||!Number.isFinite(file.size)||file.size<=0)throw Error("Selecione um arquivo não vazio.");
 if(file.size>IMPORT_MAX_BYTES)throw Error("O arquivo precisa ter até 10 MB.");
 const name=String(file.name||"").toLowerCase();
 if(/\.(jpe?g|png|webp)$/.test(name)&&(!file.type||["image/jpeg","image/png","image/webp"].includes(file.type)))return "image";
 if(name.endsWith(".txt")&&(!file.type||["text/plain","application/octet-stream"].includes(file.type)))return "text";
 throw Error("Formato não aceito. Use JPG, PNG, WEBP ou TXT; para PDF, exporte a página como imagem.");
}
export function decodeText(bytes){
 let text;
 try{text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}catch{text=new TextDecoder("windows-1252").decode(bytes);}
 if(Array.from(text).some(c=>c.charCodeAt(0)<32&&!["\t","\n","\r"].includes(c)))throw Error("O arquivo não parece conter texto simples.");
 return text.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
}
export function composeImportedText(current,imported,mode){
 if(!String(imported).trim())throw Error("Confirme ou digite o texto antes de continuar.");
 const result=mode==="append"&&current?current+"\n\n"+imported:imported;
 if(result.length>ESSAY_MAX_CHARS)throw Error("O editor aceita até 18.000 caracteres. Revise o texto ou escolha substituir.");
 return result;
}
export async function verifyImageSignature(file){
 const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
 if(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return;
 if(b.length>=8&&[137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n))return;
 if(b.length>=12&&String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP")return;
 throw Error("A imagem não pôde ser reconhecida. Exporte como JPG, PNG ou WEBP.");
}
export async function prepareImage(file){
 await verifyImageSignature(file);
 const bitmap=await createImageBitmap(file);
 try{
  if(bitmap.width*bitmap.height>36_000_000)throw Error("Imagem muito grande. Reduza a resolução da foto e tente novamente.");
  const scale=Math.min(1,2600/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  return canvas;
 }finally{bitmap.close();}
}

// Detect a printed page-number column, not arbitrary numeral prefixes.
// Require a long, ordered sequence in a narrow left column with smaller glyphs
// substantially separated from the handwritten body. Without convincing geometry, retain the image unchanged.
export function detectMarginColumn(blocks,imageWidth){
 if(!Array.isArray(blocks)||!Number.isFinite(imageWidth)||imageWidth<100)return null;
 const lines=blocks.flatMap(b=>(b.paragraphs||[]).flatMap(p=>p.lines||[]));
 const quantile=(values,q)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.floor((sorted.length-1)*q)];};
 const candidates=[];
 for(const [index,line] of lines.entries()){
  const first=line.words?.[0],box=first?.bbox,match=String(first?.text||"").match(/^(\d{1,2})[.)|,/]*$/);
  if(!box||!match||Number(match[1])<1||box.x0<0||box.x0>imageWidth*.12||box.x1-box.x0>imageWidth*.06)continue;
  const next=line.words.slice(1).find(w=>/[\p{L}\p{N}]/u.test(w.text||"")&&w.bbox);
  const h=box.y1-box.y0,bodyH=next?.bbox.y1-next?.bbox.y0,gap=next?.bbox.x0-box.x1;
  if(!(h>0)||!next||!(bodyH>0)||!(gap>0))continue;
  candidates.push({index,n:Number(match[1]),left:box.x0,right:box.x1,next:next.bbox.x0,h,bodyH,gap,y:box.y0});
 }
 if(candidates.length<8)return null;
 let best=[];
 for(const seed of candidates){
  const aligned=candidates.filter(c=>Math.abs(c.left-seed.left)<=Math.max(4,imageWidth*.012)).sort((a,b)=>a.y-b.y);
  let run=[];
  for(const c of aligned){
   const last=run.at(-1);
   if(last&&(c.n<=last.n||c.n-last.n>3||c.index-last.index>3)){if(run.length>best.length)best=run;run=[];}
   run.push(c);
  }
  if(run.length>best.length)best=run;
 }
 if(best.length<8||best.filter((c,i)=>i>0&&c.n===best[i-1].n+1).length<6)return null;
 const h=quantile(best.map(c=>c.h),.5),bodyH=quantile(best.map(c=>c.bodyH),.5),gap=quantile(best.map(c=>c.gap),.5);
 // Same-size numbered lists are likely genuine content. A printed margin is typically significantly smaller.
 if(h>=bodyH*.8||gap<h*.65)return null;
 const cut=Math.min(Math.floor(quantile(best.map(c=>c.next),.1)-1),Math.ceil(quantile(best.map(c=>c.right),.8)+h*.4));
 if(cut<=quantile(best.map(c=>c.right),.5)||cut>imageWidth*.15)return null;
 return {cut,matched:best.length};
}

// Only isolate blue ink when it dominates distributed dark strokes. Black/mixed
// writing and uncertain photos stay unchanged. Neutral very dark marks are retained.
export function isolateBlueInk(pixels,width,height){
 if(!pixels||pixels.length!==width*height*4||width<100||height<100)return null;
 const strong=(r,g,b)=>b-r>=15&&b-g>=10&&b<215&&Math.min(r,g)<150;
 const weak=(r,g,b)=>b-r>=8&&b-g>=5&&b<230&&Math.min(r,g)<175;
 let blue=0,other=0,innerBlue=0,innerDark=0;
 const bands=new Array(12).fill(0),column=new Uint32Array(width),row=new Uint32Array(height),strongMap=new Uint8Array(width*height);
 for(let i=0;i<pixels.length;i+=4){
  const r=pixels[i],g=pixels[i+1],b=pixels[i+2],index=i/4,x=index%width,y=Math.floor(index/width);
  const inner=x>width*.07&&x<width*.95&&y>height*.06&&y<height*.94;
  if(strong(r,g,b)){blue++;if(inner)innerBlue++;strongMap[index]=1;column[x]++;row[y]++;bands[Math.min(11,Math.floor(y*12/height))]++;}
  else if(Math.max(r,g,b)<145){other++;if(inner)innerDark++;}
 }
 if(blue<width*height*.003||innerBlue<blue*.8||innerDark>innerBlue*.25||bands.filter(n=>n>width*height*.00012).length<4)return null;
 // A notebook binding/dark table may occupy the outer edge, without being ink.
 // If darkness is substantial at the edges, skip color enhancement entirely.
 // For sufficiently clean blue pages, preserve stroke bounds with padding.
 const borderDark=other>blue*.25;
 if(borderDark)return null; // Binding/table or mixed dark content: retain the unfiltered original.
 const percentile=(hist,target)=>{let sum=0;for(let i=0;i<hist.length;i++){sum+=hist[i];if(sum>=target)return i;}return hist.length-1;};
 const bounds={left:percentile(column,blue*.002)-width*.008,right:percentile(column,blue*.998)+width*.015,top:percentile(row,blue*.002)-height*.015,bottom:percentile(row,blue*.998)+height*.015};
 // Real writing produces vertically thick rows of strokes. A ruled but otherwise
 // blank page produces isolated thin horizontal bands, even when the paper is blue.
 const textBands=[];let start=-1;
 for(let y=0;y<=height;y++){
  const active=y<height&&row[y]>=Math.max(5,width*.006);
  if(active&&start<0)start=y;
  if(!active&&start>=0){if(y-start>=6)textBands.push([start,y-1]);start=-1;}
 }
 if(textBands.length>=4){
  bounds.top=Math.max(bounds.top,textBands[0][0]-height*.012);
  bounds.bottom=Math.min(bounds.bottom,textBands.at(-1)[1]+height*.012);
 }
 const result=new Uint8ClampedArray(pixels.length);
 for(let i=0;i<pixels.length;i+=4){
  const r=pixels[i],g=pixels[i+1],b=pixels[i+2],index=i/4,x=index%width,y=Math.floor(index/width);
  let near=strongMap[index]===1;
  if(!near&&weak(r,g,b)){
   for(let dy=-1;dy<=1&&!near;dy++)for(let dx=-1;dx<=1&&!near;dx++){
    if(x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height&&strongMap[index+dy*width+dx])near=true;
   }
  }
  const inBlueBounds=x>=bounds.left&&x<=bounds.right&&y>=bounds.top&&y<=bounds.bottom;
  const inWriting=innerDark>innerBlue*.12||inBlueBounds;
  const keep=near&&inBlueBounds||inWriting&&Math.max(r,g,b)<80,v=keep?0:255;
  result[i]=result[i+1]=result[i+2]=v;result[i+3]=255;
 }
 return {pixels:result,bounds};
}
// The OCR's physical line wraps are not user-authored paragraph breaks. Use
// position of the written text, increased vertical spacing and explicit list
// markers; never infer or correct words. TXT bypasses this function entirely.
export function reconstructParagraphs(data,imageWidth){
 const lines=(data?.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>p.lines||[])).map(l=>{
  const text=String(l.text||"").replace(/\s*\n\s*/g," ").trim();
  const words=(l.words||[]).filter(w=>/[\p{L}\p{N}]/u.test(w.text||"")&&w.bbox);
  let first=words[0];
  const box=l.bbox||first?.bbox;
  const second=words[1],lineHeight=box?.y1-box?.y0;
  // An isolated tiny mark in the gutter may be read as "o." or "a".
  // Use the next word for indentation geometry only; keep the recognised text intact.
  if(first&&second&&String(first.text).length<=2&&/[^\p{L}\p{N}]/u.test(first.text)&&first.bbox.x1-first.bbox.x0<lineHeight*.75&&second.bbox.x0-first.bbox.x1>lineHeight*.65)first=second;
  return {text,x:first?.bbox.x0??box?.x0,y:box?.y0,h:box?.y1-box?.y0};
 }).filter(l=>l.text&&Number.isFinite(l.x)&&Number.isFinite(l.y)&&l.h>0).sort((a,b)=>a.y-b.y||a.x-b.x);
 if(lines.length<3)return String(data?.text||"");
 const quantile=(values,q)=>{const s=[...values].sort((a,b)=>a-b);return s[Math.floor((s.length-1)*q)];};
 const left=quantile(lines.map(l=>l.x),.25),height=quantile(lines.map(l=>l.h),.5);
 const distances=lines.slice(1).map((l,i)=>l.y-lines[i].y).filter(d=>d>height*.4);
 const step=distances.length?quantile(distances,.5):height;
 const indent=Math.max(imageWidth*.03,height*.85);
 let text=lines[0].text;
 for(let i=1;i<lines.length;i++){
  const l=lines[i],prev=lines[i-1],list=/^(?:\d{1,3}[.)]|[•])\s/.test(l.text);
  const newParagraph=l.x-left>=indent&&prev.x-left<indent || l.y-prev.y>step*1.6;
  text+=(newParagraph?"\n\n":list?"\n":" ")+l.text;
 }
 return text;
}
export async function recognizeImage(file,{onProgress=()=>{},onWorker=()=>{},isCancelled=()=>false,enhanceInk=true}={}){
 const canvas=await prepareImage(file);
 if(isCancelled())throw Error("Leitura cancelada.");
 if(enhanceInk){
  try{const {readWithPaddle}=await import("./essayPaddle");const result=await readWithPaddle(canvas,{onProgress,onWorker,isCancelled});canvas.width=canvas.height=1;return result;}
  catch(error){if(isCancelled()){canvas.width=canvas.height=1;throw error;}onProgress(0);}
 }
 const {createWorker,OEM,PSM}=await import("tesseract.js");
 const root=new URL("/ocr/",window.location.origin).href;
 let worker;
 try{
  worker=await createWorker("por",OEM.LSTM_ONLY,{workerPath:root+"worker.min.js",corePath:root,langPath:root,workerBlobURL:false,cacheMethod:"none",logger:m=>onProgress(m.status==="recognizing text"?Math.round(20+80*m.progress):Math.round(20*(m.progress||0)))},{load_system_dawg:"0",load_freq_dawg:"0",load_punc_dawg:"0",load_number_dawg:"0",load_unambig_dawg:"0",load_bigram_dawg:"0"});
  onWorker(worker);if(isCancelled())throw Error("Leitura cancelada.");
  await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_BLOCK,preserve_interword_spaces:"0"});
  const {data}=await worker.recognize(canvas,{}, {text:true,blocks:true});
  let final=data,marginRemoved=false,inkEnhanced=false,finalWidth=canvas.width;
  const margin=detectMarginColumn(data.blocks,canvas.width),ctx=canvas.getContext("2d",{willReadFrequently:true});
  const source=ctx.getImageData(0,0,canvas.width,canvas.height);
  const enhanced=enhanceInk?isolateBlueInk(source.data,canvas.width,canvas.height):null;
  if((margin||enhanced)&&!isCancelled()){
   const cropped=document.createElement("canvas");
   const left=Math.max(margin?.cut||0,enhanced?Math.floor(enhanced.bounds.left):0,0),top=enhanced?Math.max(0,Math.floor(enhanced.bounds.top)):0;
   const right=enhanced?Math.min(canvas.width,Math.ceil(enhanced.bounds.right)):canvas.width,bottom=enhanced?Math.min(canvas.height,Math.ceil(enhanced.bounds.bottom)):canvas.height;
   const width=right-left,height=bottom-top,pad=enhanced?12:0;
   cropped.width=width+pad*2;cropped.height=height+pad*2;
   try{
    const original=document.createElement("canvas");original.width=canvas.width;original.height=canvas.height;
    try{
     const originalCtx=original.getContext("2d");
     if(enhanced)originalCtx.putImageData(new ImageData(enhanced.pixels,canvas.width,canvas.height),0,0);
     else originalCtx.drawImage(canvas,0,0);
     const cropCtx=cropped.getContext("2d");cropCtx.fillStyle="#fff";cropCtx.fillRect(0,0,cropped.width,cropped.height);cropCtx.drawImage(original,left,top,width,height,pad,pad,width,height);
     const result=await worker.recognize(cropped,{}, {text:true,blocks:true});
     const detectedText=String(result.data.text||"").trim();
     if(detectedText&&(margin||detectedText.length>=String(data.text||"").trim().length*.65)){
      final=result.data;finalWidth=cropped.width;marginRemoved=!!margin;inkEnhanced=!!enhanced;
     }
    }finally{original.width=original.height=1;}
   }finally{cropped.width=cropped.height=1;}
  }
  return {text:reconstructParagraphs(final,finalWidth),confidence:Number.isFinite(final.confidence)?final.confidence:null,marginRemoved,inkEnhanced};
 }finally{if(worker){onWorker(null);await worker.terminate().catch(()=>{});}canvas.width=canvas.height=1;}
}
