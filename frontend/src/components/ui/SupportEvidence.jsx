import {useState} from "react";
import {FileImage,X} from "lucide-react";
import MediaImage from "./MediaImage";
import ActionSpinner from "./ActionSpinner";
const max=800*1024;
const types=["image/png","image/jpeg","image/webp"];
function fileData(file){return new Promise((resolve,reject)=>{
 if(!types.includes(file.type)||!file.size||file.size>max){reject(new Error("Use PNG, JPEG ou WebP de até 800 KB por imagem."));return;}
 const reader=new FileReader();reader.onerror=()=>reject(new Error("Não foi possível ler a imagem."));
 reader.onload=()=>{const result=String(reader.result);resolve({name:"Imagem",mime:file.type,data:result.split(",")[1]});};reader.readAsDataURL(file);
});}
export function EvidencePicker({images=[],onChange,disabled=false,onBusyChange}){
 const [reading,setReading]=useState(false),[error,setError]=useState("");
 async function select(e){
  const files=Array.from(e.target.files||[]);e.target.value="";if(!files.length||reading||disabled)return;
  setError("");if(images.length+files.length>3){setError("Anexe até três imagens por envio.");return;}
  setReading(true);onBusyChange?.(true);
  try{const loaded=await Promise.all(files.map(fileData));onChange([...images,...loaded].slice(0,3));}
  catch(e){setError(e.message);}finally{setReading(false);onBusyChange?.(false);}
 }
 return <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-xs font-bold text-slate-700">Imagens como evidência (opcional)</h4><p className="mt-1 text-xs text-slate-500">Até 3 PNG, JPEG ou WebP, 800 KB cada. Oculte senhas, cartão, documentos e dados desnecessários.</p></div><label className={"inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 "+(disabled||reading||images.length>=3?"cursor-not-allowed opacity-50":"hover:bg-slate-50")}>{reading?<ActionSpinner label="Lendo imagens"/>:<FileImage size={16}/>}Anexar imagens<input type="file" className="sr-only" multiple accept="image/png,image/jpeg,image/webp" disabled={disabled||reading||images.length>=3} onChange={select}/></label></div>
  {images.length>0&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{images.map((image,i)=><figure key={i} className="relative overflow-hidden rounded-lg border border-slate-200"><img src={"data:"+image.mime+";base64,"+image.data} alt={"Imagem "+(i+1)} className="h-24 w-full bg-slate-50 object-contain"/><button disabled={disabled||reading} type="button" aria-label={"Remover imagem "+(i+1)} onClick={()=>onChange(images.filter((_,n)=>i!==n))} className="absolute right-1 top-1 rounded-md bg-white p-1.5 shadow"><X size={15}/></button></figure>)}</div>}
  {error&&<p role="alert" className="text-xs text-rose-700">{error}</p>}
 </div>;
}
export function EvidenceGallery({images=[],api,context="student",title="Imagens anexadas"}){
 const valid=Array.isArray(images)?images.filter(i=>typeof i?.url==="string"&&i.url.startsWith("/api/media/")):[];
 if(!valid.length)return null;
 return <section className="mt-3 space-y-2"><h4 className="text-xs font-semibold text-slate-600">{title}</h4><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{valid.map((image,i)=><figure key={image.url} className="overflow-hidden rounded-lg border border-slate-200 bg-white"><MediaImage api={api} context={context} src={image.url} alt={"Evidência "+(i+1)} expandable className="h-28 w-full bg-slate-50 object-contain"/><figcaption className="px-2 py-1 text-xs text-slate-500">Imagem {i+1}</figcaption></figure>)}</div></section>;
}
