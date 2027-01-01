import { reconstructParagraphs } from "./essayImport.js";

const median=values=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)]||0;};
export function paddleLines(result){
 const width=result.image?.width||0;
 const lines=(result.items||[]).map(({poly,text,score})=>{
  if(!Array.isArray(poly)||poly.length!==4)return null;
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
  return {text:String(text||"").trim(),score,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
 }).filter(l=>l?.text&&Number.isFinite(l.x0)&&l.y1>l.y0);
 const body=lines.filter(l=>/\p{L}{2}/u.test(l.text)&&l.x1-l.x0>width*.14);
 const bodyLeft=median(body.map(l=>l.x0)),bodyHeight=median(body.map(l=>l.y1-l.y0));
 const candidates=lines.filter(l=>/^\d{1,2}$/.test(l.text)&&l.x0<width*.12&&l.x1<bodyLeft&&l.y1-l.y0<bodyHeight*.88&&l.x1-l.x0<width*.06)
  .sort((a,b)=>a.y0-b.y0);
 let best=[];
 for(const seed of candidates){
  const aligned=candidates.filter(l=>Math.abs(l.x0-seed.x0)<width*.025);
  let run=[];
  for(const l of aligned){
   const last=run.at(-1);
   if(last&&(+l.text<=+last.text||+l.text-+last.text>3)){if(run.length>best.length)best=run;run=[];}
   run.push(l);
  }
  if(run.length>best.length)best=run;
 }
 const margins=best.length>=8&&best.filter((l,i)=>i>0&&+l.text===+best[i-1].text+1).length>=6?new Set(best):new Set();
 const kept=lines.filter(l=>!margins.has(l));
 const rows=[];
 for(const l of [...kept].sort((a,b)=>a.y0-b.y0||a.x0-b.x0)){
  const row=rows.at(-1);
  if(row&&Math.abs((l.y0+l.y1)/2-(row.y0+row.y1)/2)<Math.min(l.y1-l.y0,row.y1-row.y0)*.35){
   row.parts.push(l);row.x0=Math.min(row.x0,l.x0);row.x1=Math.max(row.x1,l.x1);row.y0=Math.min(row.y0,l.y0);row.y1=Math.max(row.y1,l.y1);
  }else rows.push({...l,parts:[l]});
 }
 const joined=rows.map(r=>({text:r.parts.sort((a,b)=>a.x0-b.x0).map(l=>l.text).join(" "),bbox:r}));
 const data={text:joined.map(l=>l.text).join("\n"),blocks:[{paragraphs:[{lines:joined}]}]};
 return {text:reconstructParagraphs(data,width),marginRemoved:margins.size>0,inkEnhanced:false,confidence:kept.length?100*kept.reduce((s,l)=>s+(Number.isFinite(l.score)?l.score:0),0)/kept.length:null};
}

export async function readWithPaddle(canvas,{onProgress,onWorker,isCancelled}){
 const {PaddleOCR}=await import("@paddleocr/paddleocr-js");
 if(isCancelled())throw Error("Leitura cancelada.");
 const root=new URL("/ocr/paddle/",window.location.origin).href;
 let worker,timeout,abort;
 const stopped=new Promise((_,reject)=>{abort=reject;});
 const terminate=async()=>{worker?.terminate();abort(Error("Leitura cancelada."));};
 try{
  onWorker({terminate});
  if(isCancelled())throw Error("Leitura cancelada.");
  onProgress(10);
  timeout=setTimeout(()=>{worker?.terminate();abort(Error("Tempo de leitura excedido."));},75000);
  const run=async()=>{
   const ocr=await PaddleOCR.create({textDetectionModelName:"PP-OCRv6_tiny_det",textRecognitionModelName:"PP-OCRv6_tiny_rec",textDetectionModelAsset:{url:root+"PP-OCRv6_tiny_det.tar"},textRecognitionModelAsset:{url:root+"PP-OCRv6_tiny_rec.tar"},worker:{enabled:true,createWorker:()=>{worker=new Worker(root+"worker.js",{type:"module"});return worker;}},textDetectionBatchSize:1,textRecognitionBatchSize:2,ortOptions:{backend:"wasm",numThreads:1,wasmPaths:root}});
   onProgress(35);
   const [result]=await ocr.predict(canvas,{textDetLimitSideLen:1600,textDetMaxSideLimit:2048,textRecScoreThresh:0});
   return paddleLines(result);
  };
  const result=await Promise.race([run(),stopped]);
  if(!result.text.trim())throw Error("Nenhum texto reconhecido.");
  onProgress(100);return result;
 }finally{clearTimeout(timeout);worker?.terminate();onWorker(null);}
}
