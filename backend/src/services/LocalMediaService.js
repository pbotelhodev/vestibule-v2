const fs=require("node:fs/promises");
const path=require("node:path");
const {randomUUID}=require("node:crypto");
const {constants}=require("node:fs");

const ID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const REFERENCE=/^\/api\/media\/([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i;
const LIMITS={avatar:3*1024*1024,logo:3*1024*1024,exam:5*1024*1024,evidence:800*1024,"support-evidence":800*1024};
const TYPES={png:"image/png",jpeg:"image/jpeg",webp:"image/webp"};
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const missing=()=>fail("Imagem não encontrada.",404);
function isMediaReference(url){return typeof url==="string"&&REFERENCE.test(url);}
function parseReference(url){return isMediaReference(url)?url.match(REFERENCE)[1].toLowerCase():null;}
function dimensionCheck(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>6000||height>6000||width*height>24000000)throw fail("A imagem deve ter no máximo 6000 × 6000 pixels e 24 megapixels.");
}
function imageDimensions(bytes,type){
 if(type==="png"){
  if(bytes.length<33||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.readUInt32BE(8)!==13||bytes.subarray(12,16).toString()!=="IHDR")throw fail("Formato PNG inválido.");
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  if(!bytes.subarray(-8,-4).equals(Buffer.from("IEND")))throw fail("Arquivo PNG incompleto.");
  return [width,height];
 }
 if(type==="jpeg"){
  if(bytes.length<16||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw fail("Formato JPEG inválido.");
  let pos=2;
  while(pos+4<bytes.length){
   if(bytes[pos++]!==255)throw fail("Formato JPEG inválido.");
   while(bytes[pos]===255)pos++;
   const marker=bytes[pos++];
   if(marker===217||marker===218)break;
   if(marker===1||marker>=208&&marker<=215)continue;
   if(pos+2>bytes.length)break;
   const len=bytes.readUInt16BE(pos);
   if(len<2||pos+len>bytes.length)break;
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
    if(len<8)break;
    return [bytes.readUInt16BE(pos+5),bytes.readUInt16BE(pos+3)];
   }
   pos+=len;
  }
  throw fail("Não foi possível identificar as dimensões do JPEG.");
 }
 if(bytes.length<30||bytes.subarray(0,4).toString()!=="RIFF"||bytes.subarray(8,12).toString()!=="WEBP"||bytes.readUInt32LE(4)+8!==bytes.length)throw fail("Formato WebP inválido.");
 const chunk=bytes.subarray(12,16).toString();
 if(chunk==="VP8X")return [1+bytes.readUIntLE(24,3),1+bytes.readUIntLE(27,3)];
 if(chunk==="VP8 "&&bytes.length>=30&&bytes.subarray(23,26).equals(Buffer.from([157,1,42])))return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff];
 if(chunk==="VP8L"&&bytes[20]===47){const bits=bytes.readUInt32LE(21);return [1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];}
 throw fail("Formato WebP inválido.");
}
function decodeImage(dataUrl,kind){
 const max=LIMITS[kind];
 if(!max||typeof dataUrl!=="string"||dataUrl.length>Math.ceil(max/3)*4+40)throw fail("Imagem inválida ou acima do limite permitido.",413);
 const m=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
 if(!m)throw fail("Selecione uma imagem PNG, JPEG ou WebP válida.");
 const buffer=Buffer.from(m[2],"base64");
 if(buffer.length>max)throw fail("Imagem acima do limite permitido.",413);
 if(buffer.toString("base64")!==m[2])throw fail("Imagem inválida.");
 const [width,height]=imageDimensions(buffer,m[1]);dimensionCheck(width,height);
 if(kind==="logo"&&width!==height)throw fail("A logo da instituição deve ser quadrada (1:1), com largura e altura iguais. Ex.: 512 × 512 pixels.");
 return {buffer,ext:m[1],mime:TYPES[m[1]],size:buffer.length,width,height};
}
function bucket(meta){
 if(meta.kind==="support-evidence"&&((["student","staff"].includes(meta.scope)&&!meta.tenantId)||(meta.scope==="institution"&&meta.tenantId))&&typeof meta.relatedId==="string"&&meta.relatedId)return ["support","attachments"];
 if(meta.kind==="evidence"&&meta.scope==="staff"&&!meta.tenantId&&typeof meta.relatedId==="string"&&meta.relatedId)return ["support","evidence"];
 if(meta.kind==="logo"&&meta.scope==="institution"&&meta.tenantId)return ["logos","institutions"];
 if(meta.kind==="avatar"){
  if(meta.scope==="student"&&!meta.tenantId)return ["avatars","students"];
  if(meta.scope==="staff"&&!meta.tenantId)return ["avatars","staff"];
  if(meta.scope==="institution"&&meta.tenantId)return ["avatars","institution-team"];
 }
 if(meta.kind==="exam"){
  if(meta.scope==="staff"&&!meta.tenantId)return ["assessments","platform"];
  if(meta.scope==="institution"&&meta.tenantId)return ["assessments","institutions"];
 }
 throw fail("Tipo de armazenamento não permitido.");
}
const defaultRoot=path.resolve(__dirname,"../../storage");
function createMediaStore({root=defaultRoot}={}){
 root=path.resolve(root);
 async function safeDirectory(parts){
  await fs.mkdir(root,{recursive:true});
  const baseStat=await fs.lstat(root);
  if(!baseStat.isDirectory()||baseStat.isSymbolicLink())throw fail("Armazenamento indisponível.",503);
  const actualRoot=await fs.realpath(root);
  let dir=root;
  for(const part of parts){
   if(!/^[a-z-]+$/.test(part))throw fail("Armazenamento indisponível.",503);
   dir=path.join(dir,part);await fs.mkdir(dir,{recursive:true});
   const stat=await fs.lstat(dir),actual=await fs.realpath(dir);
   const relative=path.relative(actualRoot,actual);
   if(stat.isSymbolicLink()||!stat.isDirectory()||relative.startsWith("..")||path.isAbsolute(relative))throw fail("Armazenamento indisponível.",503);
  }
  return dir;
 }
 async function safeRead(file,maximum){
  try{
   const info=await fs.lstat(file);
   if(!info.isFile()||info.isSymbolicLink()||info.size>maximum)throw missing();
   const handle=await fs.open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
   try{const stat=await handle.stat();if(!stat.isFile()||stat.size>maximum)throw missing();const bytes=await handle.readFile();if(bytes.length>maximum)throw missing();return bytes;}
   finally {await handle.close();}
  }catch(err){if(["ENOENT","ENOTDIR","ELOOP"].includes(err.code))throw missing();throw err;}
 }
 async function write(dataUrl,{kind,scope,ownerId,tenantId=null,relatedId=null}){
  if(typeof ownerId!=="string"||!ownerId||ownerId.length>200||tenantId!==null&&(typeof tenantId!=="string"||!tenantId||tenantId.length>200)||relatedId!==null&&(typeof relatedId!=="string"||!relatedId||relatedId.length>200))throw fail("Proprietário inválido.");
  const media=decodeImage(dataUrl,kind),id=randomUUID(),url="/api/media/"+id;
  const meta={id,kind,scope,ownerId,tenantId,relatedId,ext:media.ext,mime:media.mime,size:media.size,width:media.width,height:media.height,createdAt:new Date().toISOString()};
  const dataDir=await safeDirectory(bucket(meta)),metadataDir=await safeDirectory(["metadata"]);
  const imagePath=path.join(dataDir,id+"."+meta.ext),metadataPath=path.join(metadataDir,id+".json");
  let wroteImage=false;
  try{
   await fs.writeFile(imagePath,media.buffer,{flag:"wx",mode:0o600});wroteImage=true;
   await fs.writeFile(metadataPath,JSON.stringify(meta),{flag:"wx",mode:0o600});
  }catch(err){
   if(wroteImage)await fs.unlink(imagePath).catch(()=>{});
   if(["ENOSPC","EDQUOT","EACCES","EROFS"].includes(err.code))throw fail("Não foi possível salvar a imagem no armazenamento.",503);
   throw err;
  }
  return {url,meta};
 }
 async function lookup(id){
  if(typeof id!=="string"||!ID.test(id))throw missing();
  const normalized=id.toLowerCase(),dir=await safeDirectory(["metadata"]);
  let meta;
  try{meta=JSON.parse((await safeRead(path.join(dir,normalized+".json"),4096)).toString("utf8"));}
  catch(err){if(err instanceof SyntaxError)throw missing();throw err;}
  if(meta.id!==normalized||!Object.hasOwn(TYPES,meta.ext)||meta.mime!==TYPES[meta.ext]||!LIMITS[meta.kind]||!Number.isInteger(meta.size)||meta.size<1||meta.size>LIMITS[meta.kind]||typeof meta.ownerId!=="string")throw missing();
  try{bucket(meta);}catch{throw missing();}
  return meta;
 }
 async function read(meta){
  const dir=await safeDirectory(bucket(meta)),buffer=await safeRead(path.join(dir,meta.id+"."+meta.ext),LIMITS[meta.kind]);
  if(buffer.length!==meta.size)throw missing();
  return buffer;
 }
 // Remove only a newly written, unreferenced file with matching ownership.
 async function discard(saved){
  const id=parseReference(saved?.url);
  if(!id||saved?.meta?.id!==id)return false;
  const meta=await lookup(id);
  if(meta.ownerId!==saved.meta.ownerId||meta.kind!==saved.meta.kind||meta.scope!==saved.meta.scope||meta.tenantId!==saved.meta.tenantId||meta.relatedId!==saved.meta.relatedId)return false;
  const dir=await safeDirectory(bucket(meta)),metadataDir=await safeDirectory(["metadata"]);
  await fs.unlink(path.join(metadataDir,id+".json"));
  await fs.unlink(path.join(dir,id+"."+meta.ext));
  return true;
 }
 return {root,write,lookup,read,discard};
}
const defaultStore=createMediaStore();
async function validateMediaReference(url,{kind,scope,tenantId,ownerId}={},store=defaultStore){
 const id=parseReference(url);
 if(!id)throw fail("Referência de imagem inválida.");
 let meta;try{meta=await store.lookup(id);}catch(err){if(err.status===404)throw fail("Imagem inexistente.");throw err;}
 if(meta.kind!==kind||tenantId!==undefined&&meta.tenantId!==tenantId||scope!==undefined&&meta.scope!==scope||ownerId!==undefined&&meta.ownerId!==ownerId)throw fail("A imagem não pertence ao acervo autorizado.",403);
 return meta;
}
function simulationImageUrls(simulation={}){
 const urls=[];
 for(const q of Array.isArray(simulation.questions)?simulation.questions:[]){
  if(q?.imageUrl)urls.push(q.imageUrl);
  for(const alternative of Array.isArray(q?.alternatives)?q.alternatives:[])if(alternative?.imageUrl)urls.push(alternative.imageUrl);
 }
 for(const reference of Array.isArray(simulation.references)?simulation.references:[])if(reference?.imageUrl)urls.push(reference.imageUrl);
 return urls;
}
async function validateSimulationMedia(simulation,tenantId=null,store=defaultStore){
 const refs=[...new Set(simulationImageUrls(simulation).filter(isMediaReference))];
 for(const ref of refs)await validateMediaReference(ref,{kind:"exam",tenantId,scope:tenantId?"institution":"staff"},store);
}
module.exports={LIMITS,createMediaStore,defaultStore,isMediaReference,parseReference,decodeImage,validateMediaReference,validateSimulationMedia,simulationImageUrls};
