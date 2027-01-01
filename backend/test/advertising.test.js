const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const crypto=require("node:crypto");
const service=require("../src/services/AdvertisingService");
const NOW=new Date("2026-12-26T10:00:00Z");
const image="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=";
const request={company:"Empresa de exemplo",contactName:"Responsável de exemplo",email:"contato@example.com",phone:"(31) 99999-9999",website:"https://example.com.br",title:"Campanha educativa",description:"Conteúdo próprio e apropriado para todos os estudantes.",consent:true,dataUrl:image};
const admin={studentId:"director",active:true,roles:["ADMIN"]};
const user={studentId:"other",active:true,roles:["SALES"]};
function fixture(){
 const campaigns=new Map(),files=new Map(),audit=[];
 const select=(row,projection)=>typeof row==="undefined"?null:Object.fromEntries(Object.keys(projection||row).map(k=>[k,row[k]]));
 const matches=(row,where={})=>Object.entries(where).every(([key,v])=>v&&typeof v==="object"?(!("lte" in v)||row[key]!=null&&+row[key]<=+v.lte)&&(!("gt" in v)||row[key]!=null&&+row[key]>+v.gt)&&(!("gte" in v)||row[key]!=null&&+row[key]>=+v.gte):row[key]===v);
 const db={
   advertiserCampaign:{
     async count({where}){return [...campaigns.values()].filter(row=>matches(row,where)).length;},
     async create({data,select:fields}){const row={status:"PENDING",createdAt:NOW,updatedAt:NOW,...data};campaigns.set(row.id,row);return select(row,fields);},
     async findFirst({where,select:fields}){return select([...campaigns.values()].find(row=>matches(row,where)),fields);},
     async findMany({where,select:fields,skip=0,take=1000}){return [...campaigns.values()].filter(row=>matches(row,where)).slice(skip,skip+take).map(row=>select(row,fields));},
     async findUnique({where,select:fields}){return select(campaigns.get(where.id),fields);},
     async update({where,data,select:fields}){const row={...campaigns.get(where.id),...data};campaigns.set(where.id,row);return select(row,fields);}
   },
   staffAccess:{async findUnique({where}){return where.studentId===admin.studentId?{...admin,student:{status:"ACTIVE"}}:null;}},
   staffAudit:{async create({data}){audit.push(data);return data;}},
   async $transaction(fn){return fn(db);}
 };
 const store={async write(id,buffer){files.set(id,buffer);},async read(id,size){const data=files.get(id);if(!data||data.length!==size)throw Object.assign(Error("missing"),{status:404});return data;},async remove(id){files.delete(id);}};
 return {db,store,campaigns,files,audit};
}
test("creative restricts MIME, magic bytes, file size and advertiser consent",()=>{
 assert.equal(service.decodeCreative(image).mime,"image/png");
 assert.throws(()=>service.decodeCreative("data:image/svg+xml;base64,PHN2Zz4="),/Envie uma imagem/);
 assert.throws(()=>service.decodeCreative("data:video/mp4;base64,"+Buffer.from("<html>Not a video payload here!</html>").toString("base64")),/MP4 válido/);
 assert.throws(()=>service.decodeCreative("data:video/webm;base64,"+Buffer.alloc(100).toString("base64")),/WebM válido/);
 assert.throws(()=>service.normalize({...request,consent:false}),/condições/);
 assert.throws(()=>service.normalize({...request,website:"javascript:alert(1)"}),/HTTPS/);
 assert.throws(()=>service.normalize({...request,status:"APPROVED"}),/condições/);
});
test("public applicant sees only own campaign with its private secret",async()=>{
 const {db,store,campaigns}=fixture();
 const result=await service.submit(db,request,store,NOW);
 assert.match(result.secret,/^[A-Za-z0-9_-]{32}$/);
 assert.equal(result.status,"PENDING");
 assert.equal(result.email,undefined);
 assert.equal(campaigns.get(result.id).lookupHash.length,64);
 assert.notEqual(campaigns.get(result.id).lookupHash,result.secret);
 const item=await service.lookup(db,{id:result.id,secret:result.secret});
 assert.equal(item.title,request.title);
 assert.equal(item.secret,undefined);
 assert.equal(item.email,undefined);
 await assert.rejects(service.lookup(db,{id:result.id,secret:"A".repeat(32)}),e=>e.status===404);
});
test("campaign is private until manual approval; Free-only contextual placement expires and pauses",async()=>{
 const {db,store,audit}=fixture();
 const {id}=await service.submit(db,request,store,NOW);
 const free={accountScope:"PERSONAL",planActive:"FREE"};
 assert.equal(await service.pick(db,free,NOW),null);
 await assert.rejects(service.creative(db,id,{store,now:NOW}),e=>e.status===404);
 await assert.rejects(service.creative(db,id,{staff:user,store,now:NOW}),e=>e.status===403);
 assert.equal((await service.creative(db,id,{staff:admin,store,now:NOW})).mime,"image/png");
 await assert.rejects(service.review(db,user,id,{action:"APPROVE",days:3,confirmed:true},store,NOW),e=>e.status===403);
 await assert.rejects(service.review(db,admin,id,{action:"APPROVE",days:3},store,NOW),/Confirme a revisão/);
 await service.review(db,admin,id,{action:"APPROVE",days:3,confirmed:true,note:"Adequada."},store,NOW);
 assert.equal((await service.pick(db,free,NOW)).id,id);
 assert.equal((await service.pick(db,free,NOW)).email,undefined);
 assert.equal(await service.pick(db,{...free,planActive:"PRO"},NOW),null);
 assert.equal(await service.pick(db,{...free,accountScope:"SCHOOL:example"},NOW),null);
 assert.equal((await service.creative(db,id,{store,now:NOW})).mime,"image/png");
 const end=new Date(+NOW+3*86400000);
 assert.equal(await service.pick(db,free,end),null);
 await assert.rejects(service.creative(db,id,{store,now:end}),e=>e.status===404);
 await service.review(db,admin,id,{action:"PAUSE",note:"Pausa solicitada."},store,new Date(+NOW+3600000));
 assert.equal(await service.pick(db,free,NOW),null);
 assert.equal(audit.length,2);
 assert.equal(audit[0].targetType,"ADVERTISER_CAMPAIGN");
});
test("sales staff cannot list applicants and list is paginated",async()=>{
 const {db,store}=fixture();
 await service.submit(db,request,store,NOW);
 await assert.rejects(service.list(db,user),e=>e.status===403);
 const list=await service.list(db,admin,{status:"PENDING",page:"1",pageSize:"30"},NOW);
 assert.equal(list.counts.pending,1);
 assert.equal(list.items[0].company,request.company);
 assert.equal(list.items[0].lookupHash,undefined);
 assert.equal(list.pageSize,30);
});
test("public submissions are limited per email; storage validates identity and bytes",async()=>{
 const {db,store,files}=fixture();
 for(let i=0;i<3;i++)await service.submit(db,request,store,NOW);
 await assert.rejects(service.submit(db,request,store,NOW),e=>e.status===429);
 assert.equal(files.size,3);
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"vestibule-ads-"));
 const disk=service.createCreativeStore(root),id=crypto.randomUUID(),bytes=Buffer.from("test content");
 try{
   await disk.write(id,bytes);
   assert.deepEqual(await disk.read(id,bytes.length),bytes);
   await assert.rejects(disk.read("../another",bytes.length),e=>e.status===404);
   await assert.rejects(disk.read(id,bytes.length+1),e=>e.status===404);
 }finally{
   await disk.remove(id);await fs.rmdir(path.join(root,"advertising"));await fs.rmdir(root);
 }
});
const {resolveMode,loadAssets,applySeed,DEMO_IDENTITY,DEMO_CAMPAIGNS}=require("../scripts/seedAdvertisingDemos.cjs");
test("safe public HTTPS destination is returned; private and malicious destinations never appear",async()=>{
 const {db,store,campaigns}=fixture();
 for(const website of ["https://127.0.0.1","https://example.local","https://school.internal","https://user:pass@example.com","javascript:alert(1)","https://[::1]"])assert.throws(()=>service.normalize({...request,website}),/HTTPS/);
 const {id}=await service.submit(db,request,store,NOW);
 await service.review(db,admin,id,{action:"APPROVE",days:2,confirmed:true},store,NOW);
 const free={accountScope:"PERSONAL",planActive:"FREE"};
 assert.equal((await service.pick(db,free,NOW)).website,"https://example.com.br/");
 campaigns.get(id).website="http://127.0.0.1";assert.equal((await service.pick(db,free,NOW)).website,null);
 assert.equal((await service.pick(db,free,NOW)).demo,false);
 assert.deepEqual(Object.keys(await service.pick(db,free,NOW)).sort(),["company","demo","id","mediaType","title","website"]);
});
test("seed defaults to dry run and prelaunch requires exact local database, sandbox, admin and explicit guard",()=>{
 assert.deepEqual(resolveMode([],{}),{dryRun:true});
 const env={DATABASE_URL:"postgresql://fixture@localhost/vestibule_db",ASAAS_ENV:"sandbox",VESTIBULE_AD_DEMO_CONFIRM:"HOUSE_ADS_PRELAUNCH",VESTIBULE_AD_DEMO_ADMIN_STUDENT_ID:"director"};
 const args=["--apply-prelaunch","--confirm-db=vestibule_db","--approve"];
 assert.equal(resolveMode(args,env,env).database,"vestibule_db");
 assert.equal(resolveMode(args,env,env).approve,true);
 for(const bad of [{...env,ASAAS_ENV:"production"},{...env,VESTIBULE_AD_DEMO_CONFIRM:""},{...env,DATABASE_URL:"postgresql://fixture@remote.example/vestibule_db"},{...env,DATABASE_URL:"postgresql://fixture@localhost/other"},{...env,VESTIBULE_AD_DEMO_ADMIN_STUDENT_ID:""}])assert.throws(()=>resolveMode(args,bad,env));
 assert.throws(()=>resolveMode(args,env,{...env,ASAAS_ENV:"production"}));
 assert.throws(()=>resolveMode(args,env,{...env,DATABASE_URL:"postgresql://fixture@localhost/another"}));
 assert.throws(()=>resolveMode(["--apply","--confirm-db=vestibule_db"],{...env,VESTIBULE_AD_DEMO_DATABASE_URL:env.DATABASE_URL,VESTIBULE_AD_DEMO_CONFIRM:"HOUSE_ADS_TEST"}));
});
test("three original 1280x720 assets seed once, are approved through audited admin flow, and preserve paused or third-party records",async()=>{
 const assets=await loadAssets(),{db,store,campaigns,files,audit}=fixture();
 assert.equal(assets.length,3);assert.equal(new Set(assets.map(a=>a.sha256)).size,3);
 const before=await service.submit(db,request,store,NOW);
 const first=await applySeed(db,store,assets,{adminId:admin.studentId,approve:true},NOW);
 assert.equal(first.filter(x=>x.status==="APPROVED").length,3);assert.equal(campaigns.size,4);assert.equal(files.size,4);
 assert.equal(campaigns.get(before.id).title,request.title);assert.equal(campaigns.get(before.id).status,"PENDING");
 assert.equal(audit.filter(x=>x.action==="AD_CAMPAIGN_DEMO_SEED").length,3);
 assert.equal(audit.filter(x=>x.action==="AD_CAMPAIGN_APPROVE").length,3);
 for(const asset of assets){const row=campaigns.get(asset.id);assert.equal(row.email,DEMO_IDENTITY.email);assert.equal(row.website,asset.website);assert.equal(row.mediaBytes,asset.buffer.length);assert.equal(row.status,"APPROVED");}
 const free={accountScope:"PERSONAL",planActive:"FREE"};
 assert.equal((await service.pick(db,free,NOW)).demo,true);
 const expiration=campaigns.get(DEMO_CAMPAIGNS[0].id).expiresAt;
 const repeat=await applySeed(db,store,assets,{adminId:admin.studentId,approve:true},new Date(+NOW+3600000));
 assert.equal(repeat.filter(x=>x.existing).length,3);assert.equal(campaigns.get(DEMO_CAMPAIGNS[0].id).expiresAt,expiration);
 assert.equal(audit.length,6);
 await service.review(db,admin,DEMO_CAMPAIGNS[0].id,{action:"PAUSE",note:"Teste de pausa."},store,NOW);
 await applySeed(db,store,assets,{adminId:admin.studentId,approve:true},NOW);
 assert.equal(campaigns.get(DEMO_CAMPAIGNS[0].id).status,"PAUSED");assert.equal(audit.length,7);
 campaigns.set(DEMO_CAMPAIGNS[2].id,{...campaigns.get(DEMO_CAMPAIGNS[2].id),email:"third-party@example.com"});
 await assert.rejects(()=>applySeed(db,store,assets,{adminId:admin.studentId,approve:true},NOW),/outro registro/);
 assert.equal(campaigns.get(DEMO_CAMPAIGNS[2].id).email,"third-party@example.com");
});
