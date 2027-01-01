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
export async function recognizeImage(file,{onProgress=()=>{},onWorker=()=>{},isCancelled=()=>false}={}){
 const canvas=await prepareImage(file);
 if(isCancelled())throw Error("Leitura cancelada.");
 const {createWorker,OEM,PSM}=await import("tesseract.js");
 const root=new URL("/ocr/",window.location.origin).href;
 let worker;
 try{
  worker=await createWorker("por",OEM.LSTM_ONLY,{workerPath:root+"worker.min.js",corePath:root,langPath:root,workerBlobURL:false,cacheMethod:"none",logger:m=>onProgress(m.status==="recognizing text"?Math.round(20+80*m.progress):Math.round(20*(m.progress||0)))},{load_system_dawg:"0",load_freq_dawg:"0",load_punc_dawg:"0",load_number_dawg:"0",load_unambig_dawg:"0",load_bigram_dawg:"0"});
  onWorker(worker);if(isCancelled())throw Error("Leitura cancelada.");
  await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_BLOCK,preserve_interword_spaces:"0"});
  const {data}=await worker.recognize(canvas);
  return {text:String(data.text||""),confidence:Number.isFinite(data.confidence)?data.confidence:null};
 }finally{if(worker){onWorker(null);await worker.terminate().catch(()=>{});}canvas.width=canvas.height=1;}
}
