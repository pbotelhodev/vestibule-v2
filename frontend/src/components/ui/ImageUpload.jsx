import {useRef,useState} from "react";
import {Camera,ImagePlus,LoaderCircle,X} from "lucide-react";
import MediaImage from "./MediaImage";
import AvatarCropper from "./AvatarCropper";
const mimeTypes=["image/png","image/jpeg","image/webp"];
const button="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50";
function fileDataUrl(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Não foi possível ler a imagem."));reader.readAsDataURL(file);});}
function requireSquareImage(src){return new Promise((resolve,reject)=>{const img=new window.Image();img.onload=()=>img.naturalWidth>0&&img.naturalWidth===img.naturalHeight?resolve():reject(new Error("Envie uma imagem quadrada (1:1), com largura e altura iguais. Ex.: 512 × 512 pixels."));img.onerror=()=>reject(new Error("Não foi possível ler a imagem."));img.src=src;});}
const errorMessage=error=>error.response?.data?.message||error.response?.data?.error||error.message||"Não foi possível enviar a imagem.";
export default function ImageUpload({api,endpoint,value,onChange,disabled=false,onBusyChange,context="student",preview=false,simulationId,label="Carregar imagem",remove=true,persisted=/(?:\/avatar|\/logo)$/.test(endpoint||""),className="",variant="default",fallback="?"}){
 const fileRef=useRef(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[cropSource,setCropSource]=useState(null);
 const maxMB=endpoint?.endsWith("/exam")?5:3;
 const squareOnly=endpoint?.endsWith("/logo"),cropAvatar=endpoint?.endsWith("/avatar");
 function setWorking(next){setBusy(next);onBusyChange?.(next);}
 async function upload(event){
  const file=event.target.files?.[0];event.target.value="";
  if(!file||disabled||busy)return;
  setError("");setNotice("");
  if(!mimeTypes.includes(file.type)||file.size>maxMB*1024*1024){setError("Use PNG, JPEG ou WebP de até "+maxMB+" MB.");return;}
  setWorking(true);
  try{
   const dataUrl=await fileDataUrl(file);
   if(cropAvatar){setCropSource(dataUrl);return;}
   if(squareOnly)await requireSquareImage(dataUrl);
   const {data}=await api.post(endpoint,{dataUrl});
   if(!/^\/api\/media\/[a-f0-9-]{36}$/.test(data?.url||""))throw new Error("O servidor não confirmou o upload.");
   onChange?.(data.url);setNotice("Imagem salva.");
  }catch(error){setError(errorMessage(error));}
  finally{setWorking(false);}
 }
 async function saveCropped(dataUrl){
  setWorking(true);setError("");setNotice("");
  try{const {data}=await api.post(endpoint,{dataUrl});if(!/^\/api\/media\/[a-f0-9-]{36}$/.test(data?.url||""))throw Error("O servidor não confirmou o upload.");onChange?.(data.url);setCropSource(null);setNotice("Foto de perfil salva.");}
  finally{setWorking(false);}
 }
 async function removeImage(){
  if(disabled||busy)return;
  setError("");setNotice("");setWorking(true);
  try{
   if(persisted)await api.delete(endpoint);
   onChange?.("");setNotice("Imagem removida.");
  }catch(error){setError(errorMessage(error));}
  finally{setWorking(false);}
 }
 return <div className={"min-w-0 "+className}>
  {cropSource&&<AvatarCropper source={cropSource} onCancel={()=>setCropSource(null)} onConfirm={saveCropped} busy={busy}/>}
  {variant==="avatar"?<>
   <input ref={fileRef} type="file" accept={mimeTypes.join(",")} className="sr-only" aria-label="Selecionar foto de perfil" disabled={disabled||busy} onChange={upload}/>
   <div className="flex items-center gap-3">
    <div className="relative shrink-0">
     <MediaImage api={api} context={context} src={value} alt="Foto de perfil" className="grid size-[76px] place-items-center rounded-full border-2 border-white bg-teal-100 object-cover text-xl font-bold text-teal-800 shadow-sm ring-1 ring-slate-200" fallback={fallback}/>
     <button type="button" aria-label="Alterar foto do perfil" title="Alterar foto" disabled={disabled||busy} onClick={()=>fileRef.current?.click()} className="absolute -bottom-1 -right-1 grid size-8 cursor-pointer place-items-center rounded-full border-2 border-white bg-teal-700 text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-50">{busy?<LoaderCircle size={14} className="animate-spin"/>:<Camera size={15}/>}</button>
    </div>
    <div className="min-w-0 flex-1">
     <button type="button" disabled={disabled||busy} onClick={()=>fileRef.current?.click()} className="cursor-pointer text-sm font-semibold text-teal-800 hover:underline disabled:opacity-50">{busy?"Salvando…":value?"Alterar foto":"Adicionar foto"}</button>
     <p className="mt-1 text-[11px] leading-4 text-slate-500">PNG, JPG ou WebP · até {maxMB} MB</p>
     {remove&&value&&<button type="button" disabled={disabled||busy} onClick={removeImage} className="mt-1 cursor-pointer text-[11px] font-medium text-slate-500 hover:text-rose-700 hover:underline disabled:opacity-50">Remover foto</button>}
    </div>
   </div>
  </>:<>
  {preview&&value&&<div className="mb-2 rounded-lg border border-slate-100 bg-white p-2"><MediaImage api={api} context={context} simulationId={simulationId} src={value} alt="Prévia da imagem" className="max-h-44 max-w-full rounded-md object-contain"/></div>}
  <div className="flex flex-wrap items-center gap-2"><input ref={fileRef} type="file" accept={mimeTypes.join(",")} className="sr-only" aria-label={label} disabled={disabled||busy} onChange={upload}/>
   <button type="button" className={button+" !border-teal-200 !text-teal-800"} disabled={disabled||busy} onClick={()=>fileRef.current?.click()}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<ImagePlus className="size-4"/>}{busy?"Salvando…":value?"Trocar imagem":label}</button>
   {remove&&value&&<button type="button" disabled={disabled||busy} className={button+" !text-rose-700"} onClick={removeImage}><X className="size-3.5"/>Remover</button>}
   <span className="text-[11px] text-slate-500">PNG, JPEG, WebP · até {maxMB} MB{squareOnly?" · 1:1":""}</span>
  </div>
  </>}
  {error&&<p role="alert" className="mt-1 text-xs font-semibold text-rose-700">{error}</p>}
  {notice&&<p role="status" className="mt-1 text-xs font-medium text-teal-700">{notice}</p>}
 </div>;
}
