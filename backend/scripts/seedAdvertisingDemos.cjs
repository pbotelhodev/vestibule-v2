const fs=require("node:fs/promises");
const path=require("node:path");
const crypto=require("node:crypto");
const {DEMO_IDENTITY,DEMO_CAMPAIGNS}=require("../src/services/advertisingDemoCatalog");
const service=require("../src/services/AdvertisingService");
const {decodeImage}=require("../src/services/LocalMediaService");
const {hasStaffRole}=require("../src/services/staffRoles");
const productionStorage=path.resolve(__dirname,"../storage");
const assetsDirectory=path.resolve(__dirname,"advertising-demo-assets");
const note="Demonstração autorizada pela administração: material próprio Vestibule, sem cobrança nem registros artificiais de impressões ou cliques.";
const hash=buffer=>crypto.createHash("sha256").update(buffer).digest("hex");
const fail=message=>{throw new Error(message);};

function resolveMode(argv,env=process.env,appConfig=null){
 const allowed=argv.every(arg=>["--apply","--apply-prelaunch","--approve"].includes(arg)||/^--confirm-db=[a-zA-Z0-9_-]+$/.test(arg));
 if(!allowed)fail("Opção inválida.");
 const apply=argv.includes("--apply"),prelaunch=argv.includes("--apply-prelaunch"),approve=argv.includes("--approve");
 if(apply&&prelaunch)fail("Escolha apenas um modo de aplicação.");
 if(!apply&&!prelaunch){if(approve)fail("A aprovação exige modo de aplicação.");return {dryRun:true};}
 let url;
 try{url=new URL(prelaunch?(env.VESTIBULE_AD_DEMO_DATABASE_URL||env.DATABASE_URL):env.VESTIBULE_AD_DEMO_DATABASE_URL);}catch{fail("A conexão explícita do banco de demonstração é obrigatória.");}
 const database=decodeURIComponent(url.pathname.replace(/^\//,""));
 const confirmed=argv.find(s=>s.startsWith("--confirm-db="))?.slice("--confirm-db=".length);
 if(!["postgres:","postgresql:"].includes(url.protocol)||!["localhost","127.0.0.1","[::1]"].includes(url.hostname)||confirmed!==database||!database||url.searchParams.has("options")||url.searchParams.has("service")||url.searchParams.has("host")||url.searchParams.has("dbname"))fail("Banco PostgreSQL local e confirmação exata do nome são obrigatórios.");
 if(prelaunch){
   let configured;try{configured=new URL(appConfig?.DATABASE_URL);}catch{fail("Configuração real do backend não identificada.");}
   if(database!=="vestibule_db"||env.ASAAS_ENV!=="sandbox"||appConfig.ASAAS_ENV!=="sandbox"||configured.href!==url.href||env.VESTIBULE_AD_DEMO_CONFIRM!=="HOUSE_ADS_PRELAUNCH")fail("Modo pré-lançamento exige vestibule_db, configuração real sandbox e VESTIBULE_AD_DEMO_CONFIRM=HOUSE_ADS_PRELAUNCH.");
 }else if(!/(?:^|[_-])(test|sandbox|prelaunch)(?:[_-]|$)/i.test(database)||database==="vestibule_db"||env.VESTIBULE_AD_DEMO_CONFIRM!=="HOUSE_ADS_TEST")fail("Modo teste exige banco separado com nome test/sandbox/prelaunch e confirmação HOUSE_ADS_TEST.");
 const adminId=String(env.VESTIBULE_AD_DEMO_ADMIN_STUDENT_ID||"").trim();
 if(!adminId)fail("Informe explicitamente o ID de um administrador ativo.");
 const storage=path.resolve(env.VESTIBULE_AD_DEMO_STORAGE_ROOT|| (prelaunch?productionStorage:""));
 if(prelaunch){
   if(storage!==productionStorage||(env.VESTIBULE_ADVERTISING_STORAGE_ROOT&&path.resolve(env.VESTIBULE_ADVERTISING_STORAGE_ROOT)!==storage)||(appConfig.VESTIBULE_ADVERTISING_STORAGE_ROOT&&path.resolve(appConfig.VESTIBULE_ADVERTISING_STORAGE_ROOT)!==storage))fail("No pré-lançamento local, a raiz precisa ser exatamente o storage do backend (o mesmo usado pelo servidor).");
 }else{
   if(!env.VESTIBULE_AD_DEMO_STORAGE_ROOT||storage===productionStorage||storage.startsWith(productionStorage+path.sep)||productionStorage.startsWith(storage+path.sep))fail("O modo teste exige armazenamento isolado fora da pasta storage do servidor.");
 }
 return {dryRun:false,prelaunch,approve,database,connectionString:url.href,storage,adminId};
}

async function loadAssets(directory=assetsDirectory){
 return Promise.all(DEMO_CAMPAIGNS.map(async campaign=>{
   const buffer=await fs.readFile(path.join(directory,campaign.slug+".png"));
   const dataUrl="data:image/png;base64,"+buffer.toString("base64");
   const image=decodeImage(dataUrl,"exam");
   if(image.width!==1280||image.height!==720)fail("Dimensões incorretas no criativo "+campaign.slug);
   const creative=service.decodeCreative(dataUrl);
   const normalized=service.normalize({...DEMO_IDENTITY,title:campaign.title,description:campaign.description,website:campaign.website,dataUrl,consent:true});
   return {...campaign,buffer,mediaType:creative.mime,mediaBytes:creative.size,sha256:hash(buffer),data:normalized};
 }));
}
const matching=(row,asset)=>row&&row.id===asset.id&&row.email===DEMO_IDENTITY.email&&row.company===DEMO_IDENTITY.company&&row.contactName===DEMO_IDENTITY.contactName&&row.phone===DEMO_IDENTITY.phone&&row.title===asset.title&&row.description===asset.description&&row.website===asset.website&&row.mediaType===asset.mediaType&&row.mediaBytes===asset.mediaBytes;

async function ensureAdmin(db,adminId){
 const staff=await db.staffAccess.findUnique({where:{studentId:adminId},select:{active:true,removedAt:true,roles:true,role:true,studentId:true,student:{select:{status:true}}}});
 if(!staff?.active||staff.removedAt||staff.student?.status!=="ACTIVE"||!hasStaffRole(staff,"ADMIN"))fail("A conta indicada não é um administrador ativo e autorizado.");
 return staff;
}
async function applySeed(db,store,assets,{adminId,approve=false},now=new Date()){
 const admin=await ensureAdmin(db,adminId),written=[],result=[];
 try{
   await db.$transaction(async tx=>{
     // Validate every existing row before writing any media; never take over an ID.
     const rows=new Map();
     for(const asset of assets){const row=await tx.advertiserCampaign.findUnique({where:{id:asset.id}});if(row&&!matching(row,asset))fail("O identificador "+asset.id+" pertence a outro registro; nenhuma campanha será sobrescrita.");rows.set(asset.id,row);}
     for(const asset of assets){
       const row=rows.get(asset.id);
       if(row&&["PAUSED","REJECTED"].includes(row.status)){result.push({id:row.id,status:row.status,skipped:true});continue;}
       const current=await store.read(asset.id,asset.mediaBytes).catch(error=>{if(error.status===404)return null;throw error;});
       if(current&&hash(current)!==asset.sha256)fail("Mídia existente não corresponde ao asset de demonstração: "+asset.slug);
       // Do not restore missing files for old/expired campaigns, nor renew an old ad.
       if(row&&row.status!=="PENDING"&&!(row.status==="APPROVED"&&+row.expiresAt>+now)){result.push({id:row.id,status:row.status,skipped:true});continue;}
       if(!current){await store.write(asset.id,asset.buffer);written.push(asset.id);}
       if(row){result.push({id:row.id,status:row.status,existing:true});continue;}
       const secret=crypto.randomBytes(24).toString("base64url");
       await tx.advertiserCampaign.create({data:{id:asset.id,...asset.data,consentAt:now,lookupHash:hash(secret),mediaType:asset.mediaType,mediaBytes:asset.mediaBytes,status:"PENDING"}});
       await tx.staffAudit.create({data:{actorStudentId:adminId,action:"AD_CAMPAIGN_DEMO_SEED",targetType:"ADVERTISER_CAMPAIGN",targetId:asset.id,details:{kind:"HOUSE_AD_DEMO",note,mediaSha256:asset.sha256}}});
       result.push({id:asset.id,status:"PENDING",created:true});
     }
   },{isolationLevel:"Serializable"});
 }catch(error){for(const id of written)await store.remove(id).catch(()=>{});throw error;}
 if(approve){
   for(const item of result){
     if(item.status!=="PENDING")continue;
     // The existing authenticated service revalidates admin, media and audit.
     const reviewed=await service.review(db,admin,item.id,{action:"APPROVE",days:30,note,confirmed:true},store,now);
     item.status=reviewed.status;
     item.expiresAt=reviewed.expiresAt;
   }
 }
 return result;
}
async function main(){
 const argv=process.argv.slice(2);
 let appConfig=null;
 if(argv.includes("--apply-prelaunch")){
   try{appConfig=require("dotenv").parse(await fs.readFile(path.resolve(__dirname,"../.env")));}catch{fail("Não foi possível validar a configuração real do backend (.env).");}
 }
 const mode=resolveMode(argv,process.env,appConfig);
 const assets=await loadAssets();
 const plan=assets.map(({id,title,website,mediaBytes,sha256})=>({id,title,website,mediaBytes,sha256,width:1280,height:720}));
 if(mode.dryRun){console.log(JSON.stringify({dryRun:true,identity:DEMO_IDENTITY.company,plan},null,2));return;}
 // Deliberately do not load .env here. For prelaunch, the operator can invoke
 // node --env-file=.env after checking the target; isolated test mode needs an explicit URL.
 const {PrismaClient}=require("@prisma/client"),{PrismaPg}=require("@prisma/adapter-pg");
 const db=new PrismaClient({adapter:new PrismaPg({connectionString:mode.connectionString})});
 try{
   const store=service.createCreativeStore(mode.storage);
   const applied=await applySeed(db,store,assets,mode);
   console.log(JSON.stringify({dryRun:false,mode:mode.prelaunch?"prelaunch":"test",database:mode.database,storage:mode.storage,applied},null,2));
 }finally{await db.$disconnect();}
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={resolveMode,loadAssets,applySeed,DEMO_IDENTITY,DEMO_CAMPAIGNS};
