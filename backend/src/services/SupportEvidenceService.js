const path=require("node:path"),os=require("node:os");
const {createMediaStore,decodeImage}=require("./LocalMediaService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const MAX_IMAGES=3,MAX_TICKET_IMAGES=24;
// A separate private filesystem bucket. It is not exposed via static serving or synced project folders.
const fallbackRoot=process.platform==="win32"?path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),"AppData","Local"),"Vestibule","support-evidence"):path.join(os.homedir(),".local","share","vestibule","support-evidence");
const configured=process.env.SUPPORT_EVIDENCE_HOME||fallbackRoot;
const repo=path.resolve(__dirname,"../../..");
function privatePath(root){
 const resolved=path.resolve(root),relative=path.relative(repo,resolved);
 if(!path.isAbsolute(root)||(process.platform==="win32"&&!/^[A-Za-z]:[\\/]/.test(root))||!relative||(!relative.startsWith(".."+path.sep)&&relative!==".."&&!path.isAbsolute(relative))||resolved.split(/[\\/]/).some(p=>/^onedrive(?:$|[ _-])/i.test(p)))throw fail("Armazenamento de evidências indisponível.",503);
 return resolved;
}
let store;
function getSupportEvidenceStore(){if(!store)store=createMediaStore({root:privatePath(configured)});return store;}
function normalizeAttachments(input){
 if(input==null)return [];
 if(!Array.isArray(input)||input.length>MAX_IMAGES)throw fail("Anexe até 3 imagens por envio.");
 return input.map((item,i)=>{
  if(!item||typeof item!=="object"||Array.isArray(item)||Object.keys(item).some(k=>!["name","mime","data"].includes(k))||!["image/png","image/jpeg","image/webp"].includes(item.mime)||typeof item.data!=="string")throw fail("Use imagens PNG, JPEG ou WebP válidas com até 800 KB.");
  const dataUrl="data:"+item.mime+";base64,"+item.data;
  const decoded=decodeImage(dataUrl,"support-evidence");
  // Filename is not retained (may include name/documents or device path).
  return {name:"Imagem "+(i+1),mime:decoded.mime,dataUrl,size:decoded.size};
 });
}
function refs(value){return Array.isArray(value)?value:[];}
async function checkTicketLimit(tx,ticketId,count){
 if(!count)return;
 const ticket=await tx.supportTicket.findUnique({where:{id:ticketId},select:{attachments:true}});
 const messages=await tx.supportMessage.findMany({where:{ticketId},select:{attachments:true}});
 const total=refs(ticket?.attachments).length+messages.reduce((n,m)=>n+refs(m.attachments).length,0);
 if(total+count>MAX_TICKET_IMAGES)throw fail("Este chamado já atingiu o limite de 24 imagens.",409);
}
async function saveEvidence(images,{store=getSupportEvidenceStore(),actor,ticketId,scope,tenantId=null,stage="MESSAGE"},saved){
 const attachments=[];
 for(const image of images){
  const media=await store.write(image.dataUrl,{kind:"support-evidence",scope,ownerId:actor,tenantId,relatedId:ticketId});
  saved.push({store,media,ticketId});
  attachments.push({name:image.name,mime:media.meta.mime,url:media.url,size:media.meta.size,stage});
 }
 return attachments;
}
// Only discard a file when DB confirms it was never attached. If uncertain, keep it private and inaccessible for maintenance.
async function cleanupUnreferenced(db,saved){
 for(const {store,media,ticketId} of saved){
  try{
   const ticket=await db.supportTicket.findUnique({where:{id:ticketId},select:{attachments:true}});
   const messages=await db.supportMessage.findMany({where:{ticketId},select:{attachments:true}});
   let linked=refs(ticket?.attachments).some(a=>a?.url===media.url)||messages.some(m=>refs(m.attachments).some(a=>a?.url===media.url));
   if(media.meta?.kind==="evidence"){const refund=await db.refundRequest.findUnique({where:{ticketId},select:{evidence:true,previousReview:true}});linked=linked||refs(refund?.evidence).some(a=>a?.url===media.url)||refs(refund?.previousReview?.evidence).some(a=>a?.url===media.url);}
   if(!linked)await store.discard(media);
  }catch{}
 }
}
async function withEvidence(db,work){const saved=[];try{return await work(saved);}catch(e){await cleanupUnreferenced(db,saved);throw e;}}
module.exports={MAX_IMAGES,MAX_TICKET_IMAGES,getSupportEvidenceStore,normalizeAttachments,checkTicketLimit,saveEvidence,cleanupUnreferenced,withEvidence,refs,privatePath};
