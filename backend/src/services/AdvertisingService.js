const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const {isIP}=require("node:net");
const {DEMO_CAMPAIGNS}=require("./advertisingDemoCatalog");
const { constants } = require("node:fs");
const { decodeImage } = require("./LocalMediaService");
const { hasStaffRole } = require("./staffRoles");
const { effectivePlan } = require("./subscriptionPeriod");

const MAX_MEDIA_BYTES = 12 * 1024 * 1024;
const STATUSES = ["PENDING", "APPROVED", "PAUSED", "REJECTED"];
const MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm"];
const ID = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const missing = () => fail("Campanha não encontrada.", 404);
const hash = value => crypto.createHash("sha256").update(value).digest("hex");

function clean(value, min, max, label) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length < min || text.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) throw fail(label + " inválido.");
  return text;
}
function validId(id) {
  if (typeof id !== "string" || !ID.test(id)) throw missing();
  return id.toLowerCase();
}
function canonicalAdvertiserWebsite(value) {
  if(!value)return null;
  try{
    const url=new URL(value),host=url.hostname.toLowerCase().replace(/\.$/,"");
    if(url.protocol!=="https:"||url.username||url.password||url.port||!host.includes(".")||isIP(host)||host.startsWith("[")||/^[\d.]+$/.test(host)||/(?:^|\.)(?:localhost|local|internal|invalid|test|example|onion|home|lan)$/.test(host))throw Error();
    if(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host))throw Error();
    url.hostname=host;
    return url.href;
  }catch{throw fail("Informe um endereço público HTTPS válido.");}
}
function normalize(input, now = new Date()) {
  const fields = ["company","contactName","email","phone","website","title","description","dataUrl","consent","honey"];
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(k => !fields.includes(k)) || input.honey || input.consent !== true) throw fail("Preencha os dados e confirme as condições da campanha.");
  const email = clean(input.email, 6, 254, "E-mail").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail("Informe um e-mail válido.");
  const phone = clean(input.phone, 8, 30, "Telefone").replace(/\D/g, "");
  if (phone.length < 10 || phone.length > 15) throw fail("Informe um telefone válido.");
  const website=canonicalAdvertiserWebsite(clean(input.website,0,300,"Site"));
  return { company:clean(input.company,2,120,"Empresa"), contactName:clean(input.contactName,2,120,"Responsável"), email, phone, website:website||null, title:clean(input.title,3,120,"Título"), description:clean(input.description,10,1500,"Descrição"), consentAt:now };
}
function decodeCreative(dataUrl) {
  if (typeof dataUrl !== "string" || dataUrl.length > Math.ceil(MAX_MEDIA_BYTES / 3) * 4 + 48) throw fail("Arquivo inválido ou acima de 12 MB.", 413);
  const match = /^data:(image\/(?:png|jpeg|webp)|video\/(?:mp4|webm));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw fail("Envie uma imagem PNG, JPEG ou WebP, ou um vídeo MP4 ou WebM.");
  if (match[1].startsWith("image/")) {
    const image = decodeImage(dataUrl, "exam");
    return {buffer:image.buffer,mime:image.mime,size:image.buffer.length};
  }
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length < 32 || bytes.length > MAX_MEDIA_BYTES || bytes.toString("base64") !== match[2]) throw fail("Vídeo inválido ou acima de 12 MB.");
  if (match[1] === "video/mp4") {
    // An ISO-BMFF file needs a valid file-type box and both movie and media data.
    let offset=0, type=false, movie=false, data=false, boxes=0;
    while(offset+8<=bytes.length && boxes++<100000) {
      let count=bytes.readUInt32BE(offset), header=8;
      const name=bytes.toString("ascii",offset+4,offset+8);
      if (count===1) { if(offset+16>bytes.length)break;const big=bytes.readBigUInt64BE(offset+8);if(big>BigInt(bytes.length))break;count=Number(big);header=16; }
      else if (count===0) count=bytes.length-offset;
      if(count<header||offset+count>bytes.length)break;
      if(offset===0&&name==="ftyp"&&count>=16)type=true;
      if(name==="moov"&&count>header)movie=true;
      if(name==="mdat"&&count>header)data=true;
      offset+=count;
    }
    if(!type||!movie||!data||offset!==bytes.length)throw fail("O arquivo não é um MP4 válido.");
  } else {
    // EBML header with WebM document type, followed by a segment.
    if(!bytes.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))||!bytes.subarray(0,Math.min(4096,bytes.length)).includes(Buffer.from("webm"))||bytes.indexOf(Buffer.from([0x18,0x53,0x80,0x67]))<4)throw fail("O arquivo não é um WebM válido.");
  }
  return {buffer:bytes,mime:match[1],size:bytes.length};
}
function createCreativeStore(root = path.resolve(__dirname,"../../storage")) {
  root=path.resolve(root);
  async function directory() {
    await fs.mkdir(root,{recursive:true});
    const stat=await fs.lstat(root);
    if(!stat.isDirectory()||stat.isSymbolicLink())throw fail("Armazenamento indisponível.",503);
    const dir=path.join(root,"advertising");
    await fs.mkdir(dir,{recursive:true});
    const info=await fs.lstat(dir);
    const relative=path.relative(await fs.realpath(root),await fs.realpath(dir));
    if(!info.isDirectory()||info.isSymbolicLink()||relative!=="advertising")throw fail("Armazenamento indisponível.",503);
    return dir;
  }
  async function filename(id) { return path.join(await directory(),validId(id)+".bin"); }
  return {
    async write(id,buffer) {
      if(!Buffer.isBuffer(buffer)||buffer.length<1||buffer.length>MAX_MEDIA_BYTES)throw fail("Criativo inválido.");
      await fs.writeFile(await filename(id),buffer,{flag:"wx",mode:0o600});
    },
    async remove(id) { await fs.unlink(await filename(id)).catch(error=>{if(error.code!=="ENOENT")throw error;}); },
    async read(id,size) {
      if(!Number.isSafeInteger(size)||size<1||size>MAX_MEDIA_BYTES)throw missing();
      try {
        const file=await filename(id),stat=await fs.lstat(file);
        if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==size)throw missing();
        const handle=await fs.open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
        try {
          const info=await handle.stat();
          if(!info.isFile()||info.size!==size)throw missing();
          const buffer=await handle.readFile();
          if(buffer.length!==size)throw missing();
          return buffer;
        } finally {await handle.close();}
      } catch(error){if(["ENOENT","ENOTDIR","ELOOP"].includes(error.code))throw missing();throw error;}
    },
  };
}
const defaultStore=createCreativeStore(process.env.VESTIBULE_ADVERTISING_STORAGE_ROOT||undefined);
const publicSelect={id:true,title:true,status:true,reviewNote:true,startsAt:true,expiresAt:true,createdAt:true,updatedAt:true};
const staffSelect={...publicSelect,company:true,contactName:true,email:true,phone:true,website:true,description:true,mediaType:true,mediaBytes:true,consentAt:true,reviewedBy:true,reviewedAt:true};
const activeWhere=now=>({status:"APPROVED",startsAt:{lte:now},expiresAt:{gt:now}});
function requireAdmin(staff) {
  if (!staff?.active || staff.removedAt || !staff.studentId || !hasStaffRole(staff,"ADMIN")) throw fail("Acesso não autorizado.",403);
}
async function submit(db,input,store=defaultStore,now=new Date()) {
  const data=normalize(input,now),creative=decodeCreative(input.dataUrl);
  const id=crypto.randomUUID(),secret=crypto.randomBytes(24).toString("base64url");
  let written=false;
  try {
    const item=await db.$transaction(async(tx)=>{
      const recent=await tx.advertiserCampaign.count({where:{email:data.email,createdAt:{gte:new Date(+now-3600000)}}});
      if(recent>=3)throw fail("Muitas campanhas enviadas. Aguarde antes de enviar outra.",429);
      await store.write(id,creative.buffer);written=true;
      return tx.advertiserCampaign.create({data:{id,...data,lookupHash:hash(secret),mediaType:creative.mime,mediaBytes:creative.size},select:publicSelect});
    },{isolationLevel:"Serializable"});
    return {...item,secret};
  } catch(error) {
    if(written)await store.remove(id).catch(()=>{});
    if(error.code==="P2034")throw fail("Solicitação simultânea. Tente novamente.",409);
    throw error;
  }
}
async function lookup(db,input) {
  const id=validId(input?.id),secret=input?.secret;
  if(typeof secret!=="string"||!/^[A-Za-z0-9_-]{32}$/.test(secret))throw missing();
  const item=await db.advertiserCampaign.findFirst({where:{id,lookupHash:hash(secret)},select:publicSelect});
  if(!item)throw missing();
  return item;
}
async function list(db,staff,query={},now=new Date()) {
  requireAdmin(staff);
  const status=["ALL","ACTIVE","EXPIRED",...STATUSES].includes(query.status)?query.status:"PENDING";
  const where=status==="ALL"?{}:status==="ACTIVE"?activeWhere(now):status==="EXPIRED"?{status:"APPROVED",expiresAt:{lte:now}}:{status};
  const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1));
  const pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
  const [items,total,pending,active,paused,rejected,expired]=await Promise.all([
    db.advertiserCampaign.findMany({where,select:staffSelect,orderBy:[{createdAt:"desc"},{id:"asc"}],skip:(page-1)*pageSize,take:pageSize}),
    db.advertiserCampaign.count({where}),
    db.advertiserCampaign.count({where:{status:"PENDING"}}),
    db.advertiserCampaign.count({where:activeWhere(now)}),
    db.advertiserCampaign.count({where:{status:"PAUSED"}}),
    db.advertiserCampaign.count({where:{status:"REJECTED"}}),
    db.advertiserCampaign.count({where:{status:"APPROVED",expiresAt:{lte:now}}}),
  ]);
  return {items,total,page,pageSize,counts:{pending,active,paused,rejected,expired}};
}
async function review(db,staff,id,input,store=defaultStore,now=new Date()) {
  requireAdmin(staff);validId(id);
  if(!input||Object.keys(input).some(k=>!["action","days","note","confirmed"].includes(k)))throw fail("Dados inválidos.");
  const action=input.action;
  if(!["APPROVE","PAUSE","REJECT"].includes(action))throw fail("Ação inválida.");
  const note=clean(input.note,action==="APPROVE"?0:3,1000,"Observação")||null;
  const days=Number(input.days);
  if(action==="APPROVE"&&input.confirmed!==true)throw fail("Confirme a revisão do material e sua adequação ao público.");
  if(action==="APPROVE"&&(!Number.isInteger(days)||days<1||days>90))throw fail("Defina de 1 a 90 dias de veiculação.");
  try {
    return await db.$transaction(async(tx)=>{
      const current=await tx.staffAccess.findUnique({where:{studentId:staff.studentId},select:{active:true,removedAt:true,studentId:true,roles:true,role:true,student:{select:{status:true}}}});
      requireAdmin(current);
      if(current.student?.status!=="ACTIVE")throw fail("Acesso não autorizado.",403);
      const campaign=await tx.advertiserCampaign.findUnique({where:{id},select:{status:true,mediaBytes:true,mediaType:true,expiresAt:true}});
      if(!campaign)throw missing();
      if(action==="PAUSE"&&(campaign.status!=="APPROVED"||+campaign.expiresAt<=+now))throw fail("A campanha não está ativa.",409);
      if(action==="REJECT"&&campaign.status==="REJECTED")throw fail("Campanha já recusada.",409);
      if(action==="APPROVE"){
        if(!MIME_TYPES.includes(campaign.mediaType))throw fail("Criativo indisponível.",409);
        await store.read(id,campaign.mediaBytes);
      }
      const status=action==="APPROVE"?"APPROVED":action==="PAUSE"?"PAUSED":"REJECTED";
      const item=await tx.advertiserCampaign.update({where:{id},data:{status,reviewNote:note,reviewedAt:now,reviewedBy:staff.studentId,...(action==="APPROVE"?{startsAt:now,expiresAt:new Date(+now+days*86400000)}:{})},select:staffSelect});
      await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"AD_CAMPAIGN_"+action,targetType:"ADVERTISER_CAMPAIGN",targetId:id,details:{status,days:action==="APPROVE"?days:null}}});
      return item;
    },{isolationLevel:"Serializable"});
  }catch(error){if(error.code==="P2034")throw fail("Alteração simultânea. Tente novamente.",409);throw error;}
}
async function pick(db,student,now=new Date()) {
  // Contextual placement only. No student ID, address, age, behaviour, interests, tracking or profiling.
  if(student?.accountScope!=="PERSONAL"||effectivePlan(student,now)!=="free")return null;
  const where=activeWhere(now);
  const total=await db.advertiserCampaign.count({where});
  if(!total)return null;
  const [ad]=await db.advertiserCampaign.findMany({where,select:{id:true,title:true,company:true,mediaType:true,website:true},orderBy:{id:"asc"},skip:crypto.randomInt(total),take:1});
  if(!ad)return null;
  let website=null;try{website=canonicalAdvertiserWebsite(ad.website);}catch{/* Do not expose an unsafe legacy destination. */}
  return {id:ad.id,title:ad.title,company:ad.company,mediaType:ad.mediaType,website,demo:DEMO_CAMPAIGNS.some(item=>item.id===ad.id)};
}
async function creative(db,id,{staff=null,store=defaultStore,now=new Date()}={}) {
  validId(id);
  if(staff)requireAdmin(staff);
  const row=await db.advertiserCampaign.findFirst({where:{id,...(!staff?activeWhere(now):{})},select:{mediaType:true,mediaBytes:true}});
  if(!row||!MIME_TYPES.includes(row.mediaType))throw missing();
  return {mime:row.mediaType,buffer:await store.read(id,row.mediaBytes)};
}
module.exports={MAX_MEDIA_BYTES,STATUSES,canonicalAdvertiserWebsite,normalize,decodeCreative,createCreativeStore,submit,lookup,list,review,pick,creative,activeWhere};
