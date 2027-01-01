/* Integration QA ONLY: creates and drops a uniquely named synthetic PostgreSQL database.
 * No production rows copied or modified. Uses the real advertiser migration and
 * minimal synthetic admin/audit schema. All creative files use a temp directory. */
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto"),{Client}=require("pg");
const {PrismaClient}=require("@prisma/client"),{PrismaPg}=require("@prisma/adapter-pg");
const dbName="vestibule_ads_test_"+crypto.randomBytes(6).toString("hex"),rootPrefix="vestibule-ad-qa-";
const safeName=/^vestibule_ads_test_[a-f0-9]{12}$/.test(dbName);
async function main(){
 const current=new URL(process.env.DATABASE_URL||"");
 assert.ok(["localhost","127.0.0.1","[::1]"].includes(current.hostname),"QA requires local PostgreSQL");
 assert.ok(process.env.ASAAS_ENV==="sandbox","QA requires local sandbox mode");
 assert.ok(safeName);
 const adminUrl=new URL(current);adminUrl.pathname="/postgres";adminUrl.search="";
 const cloneUrl=new URL(adminUrl);cloneUrl.pathname="/"+dbName;
 const admin=new Client({connectionString:adminUrl.href}),root=await fs.mkdtemp(path.join(os.tmpdir(),rootPrefix));
 let create=false,db,server;
 try{
  await admin.connect();await admin.query('CREATE DATABASE "'+dbName+'" TEMPLATE template0');create=true;
  const clone=new Client({connectionString:cloneUrl.href});await clone.connect();
  try{
   const migration=await fs.readFile(path.join(__dirname,"../prisma/migrations/20261226063000_advertiser_campaigns/migration.sql"),"utf8");
   await clone.query(migration);
   await clone.query(`CREATE TYPE "StaffRole" AS ENUM ('ADMIN','SALES','AFFILIATE','CONTENT');
     CREATE TYPE "UserStatus" AS ENUM ('ACTIVE');
     CREATE TABLE "Student" (id TEXT PRIMARY KEY, status "UserStatus" NOT NULL);
     CREATE TABLE "StaffAccess" ("studentId" TEXT PRIMARY KEY REFERENCES "Student"(id), role "StaffRole" NOT NULL, roles "StaffRole"[] NOT NULL, active boolean NOT NULL, "removedAt" TIMESTAMP(3));
     CREATE TABLE "StaffAudit" (id TEXT PRIMARY KEY, "actorStudentId" TEXT NOT NULL,action TEXT NOT NULL,"targetType" TEXT NOT NULL,"targetId" TEXT NOT NULL,details JSONB,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
     INSERT INTO "Student" VALUES ('qa-director','ACTIVE'); INSERT INTO "StaffAccess" VALUES ('qa-director','ADMIN',ARRAY['ADMIN']::"StaffRole"[],true,NULL);`);
  }finally{await clone.end();}
  process.env.VESTIBULE_ADVERTISING_STORAGE_ROOT=root;
  const {resolveMode,loadAssets,applySeed,DEMO_CAMPAIGNS}=require("./seedAdvertisingDemos.cjs"),svc=require("../src/services/AdvertisingService");
  const mode=resolveMode(["--apply","--confirm-db="+dbName,"--approve"],{VESTIBULE_AD_DEMO_DATABASE_URL:cloneUrl.href,VESTIBULE_AD_DEMO_CONFIRM:"HOUSE_ADS_TEST",VESTIBULE_AD_DEMO_ADMIN_STUDENT_ID:"qa-director",VESTIBULE_AD_DEMO_STORAGE_ROOT:root});
  db=new PrismaClient({adapter:new PrismaPg({connectionString:mode.connectionString})});
  const assets=await loadAssets(),store=svc.createCreativeStore(root),now=new Date();
  const applied=await applySeed(db,store,assets,mode,now);
  assert.equal(applied.filter(x=>x.status==="APPROVED").length,3);
  assert.equal(await db.advertiserCampaign.count(),3);assert.equal(await db.staffAudit.count(),6);
  const again=await applySeed(db,store,assets,mode,new Date(+now+1000));assert.equal(again.filter(x=>x.existing).length,3);assert.equal(await db.staffAudit.count(),6);
  const audit=await db.staffAudit.findMany({where:{action:"AD_CAMPAIGN_DEMO_SEED"}});assert.equal(audit.length,3);
  for(const row of audit)assert.equal(row.details.kind,"HOUSE_AD_DEMO");
  const picked=await svc.pick(db,{accountScope:"PERSONAL",planActive:"FREE"},now);assert.equal(picked.demo,true);assert.ok(picked.website.startsWith("https://vestibule.com.br/"));
  assert.equal(await svc.pick(db,{accountScope:"PERSONAL",planActive:"PREMIUM"},now),null);
  const pathDb=require.resolve("../src/db/prisma");require.cache[pathDb]={id:pathDb,filename:pathDb,loaded:true,exports:db};
  const express=require("express"),{publicRoute,staff}=require("../src/routes/AdvertisingRoute"),app=express();
  app.use("/api/advertising",publicRoute);app.use("/api/staff",express.json(),(req,res,next)=>{req.staff={studentId:"qa-director",active:true,roles:[req.get("x-qa-role")||"ADMIN"]};next();},staff);
  server=app.listen(0,"127.0.0.1");await new Promise((r,j)=>{server.once("listening",r);server.once("error",j);});
  const base="http://127.0.0.1:"+server.address().port;
  const read=await fetch(base+"/api/advertising/media/"+picked.id,{headers:{Range:"bytes=0-15"}});
  assert.equal(read.status,206);assert.equal(read.headers.get("content-type"),"image/png");assert.equal((await read.arrayBuffer()).byteLength,16);
  const listing=await fetch(base+"/api/staff/advertising?status=ACTIVE");assert.equal(listing.status,200);assert.equal((await listing.json()).total,3);
  assert.equal((await fetch(base+"/api/staff/advertising",{headers:{"x-qa-role":"SALES"}})).status,403);
  const dataUrl="data:image/png;base64,"+assets[0].buffer.toString("base64");
  const form={company:"Solicitante QA sintético",contactName:"Pessoa de teste",email:"qa-advertiser@example.invalid",phone:"00000000000",website:"https://vestibule.com.br/planos",title:"Solicitação fictícia",description:"Material sintético para teste local.",dataUrl,consent:true};
  const submit=await fetch(base+"/api/advertising",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});
  assert.equal(submit.status,201);const receipt=await submit.json();assert.equal(receipt.status,"PENDING");assert.equal(receipt.email,undefined);assert.match(receipt.secret,/^[A-Za-z0-9_-]{32}$/);
  assert.equal((await fetch(base+"/api/advertising/media/"+receipt.id)).status,404);
  const status=await fetch(base+"/api/advertising/consulta",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:receipt.id,secret:receipt.secret})});
  assert.equal(status.status,200);assert.equal((await status.json()).item.status,"PENDING");
  assert.equal((await fetch(base+"/api/advertising/consulta",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:receipt.id,secret:"A".repeat(32)})})).status,404);
  const pause=await fetch(base+"/api/staff/advertising/"+DEMO_CAMPAIGNS[0].id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"PAUSE",note:"Pausa QA."})});
  assert.equal(pause.status,200);assert.equal((await fetch(base+"/api/advertising/media/"+DEMO_CAMPAIGNS[0].id)).status,404);
  await applySeed(db,store,assets,mode,new Date());assert.equal((await db.advertiserCampaign.findUnique({where:{id:DEMO_CAMPAIGNS[0].id}})).status,"PAUSED");
  console.log(JSON.stringify({pass:true,syntheticDatabase:dbName,assets:3,seedAudit:3,approveAudit:3,http:["submit","lookup","media range","staff list","roles","pause"],productionRowsTouched:false}));
 }finally{
  if(server)await new Promise(r=>server.close(r));
  if(db)await db.$disconnect();
  if(create&&safeName)await admin.query('DROP DATABASE "'+dbName+'" WITH (FORCE)');
  await admin.end();
  const actual=path.resolve(root),temp=path.resolve(os.tmpdir());
  if(actual.startsWith(temp+path.sep)&&path.basename(actual).startsWith(rootPrefix))await fs.rm(actual,{recursive:true,force:true});
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
