const test=require("node:test"),assert=require("node:assert/strict"),express=require("express"),Module=require("node:module"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=";
test("support evidence HTTP: auth before parser, owner can upload/read, other account cannot, oversized blocked",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"support-evidence-http-")),oldRoot=process.env.SUPPORT_EVIDENCE_HOME;
 process.env.SUPPORT_EVIDENCE_HOME=root;
 const tickets=[],rows=[],audits=[],profile={id:"student",role:"STUDENT",status:"ACTIVE",accountScope:"PERSONAL",studentType:"PERSONAL"};
 const matches=(row,where)=>Object.entries(where).every(([k,v])=>k==="subject"||k==="NOT"?true:v&&typeof v==="object"&&"in" in v?v.in.includes(row[k]):row[k]===v);
 const db={
  student:{findFirst:async({where})=>["student","other"].includes(where.id)?{id:where.id}:null},
  supportTicket:{count:async()=>0,create:async({data})=>{const row={id:"ticket"+tickets.length,status:"OPEN",assigneeId:null,...data};tickets.push(row);return row;},findUnique:async({where})=>tickets.find(x=>x.id===where.id)||null,findFirst:async({where})=>tickets.find(x=>matches(x,where))||null,update:async({where,data})=>Object.assign(tickets.find(x=>x.id===where.id),data),updateMany:async({where,data})=>{const row=tickets.find(x=>matches(x,where));if(!row)return {count:0};Object.assign(row,data);return {count:1};}},
  supportMessage:{findMany:async({where})=>rows.filter(x=>matches(x,where)),create:async({data})=>{const row={id:"message"+rows.length,...data};rows.push(row);return row;}},
  staffAudit:{create:async({data})=>audits.push(data)}
 };db.$transaction=async fn=>fn(db);
 const prisma=require.resolve("../src/db/prisma"),user=require.resolve("../src/services/UserService"),old=new Map([prisma,user].map(p=>[p,require.cache[p]]));
 function replace(p,exports){const m=new Module(p);m.filename=p;m.loaded=true;m.exports=exports;require.cache[p]=m;}
 replace(prisma,db);replace(user,{getSession:async token=>token==="student.valid.session"?{id:"a",student:profile}:token==="other.valid.session"?{id:"b",student:{...profile,id:"other"}}:null});
 const identity=require("../src/middlewares/attemptIdentity");
 const {getSupportEvidenceStore}=require("../src/services/SupportEvidenceService"),store=getSupportEvidenceStore();
 const app=express();app.post("/api/student/support",identity,express.json({limit:"4mb"}));app.post("/api/student/support/:id/messages",identity,express.json({limit:"4mb"}));app.use(express.json());app.use("/api/student/support",require("../src/routes/StudentSupportRoute"));app.use("/api/student/media",require("../src/routes/MediaRoute").createMediaRouter("student",{db,store}));app.use((e,req,res,next)=>res.status(e.status||500).json({message:"error"}));
 const server=app.listen(0,"127.0.0.1");
 try{
  await new Promise(r=>server.once("listening",r));const host="http://127.0.0.1:"+server.address().port,endpoint=host+"/api/student/support",headers={Authorization:"Bearer student.valid.session","Content-Type":"application/json"};
  let res;try{res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});}catch(e){if(e.cause?.code==="EACCES"){t.skip("Loopback blocked.");return;}throw e;}assert.equal(res.status,401);
  const payload={title:"Redação e revisão",description:"Teste fictício",attachments:[{mime:"image/png",name:"private.png",data:png}]};
  res=await fetch(endpoint,{method:"POST",headers,body:JSON.stringify(payload)});assert.equal(res.status,201);const {item}=await res.json();assert.equal(item.attachments.length,1);assert.equal(item.attachments[0].name,"Imagem 1");
  const media=host+"/api/student/media/"+item.attachments[0].url.split("/").at(-1);
  res=await fetch(media,{headers});assert.equal(res.status,200);assert.equal(res.headers.get("content-type"),"image/png");assert.equal(Buffer.from(await res.arrayBuffer()).toString("base64"),png);
  assert.equal((await fetch(media,{headers:{Authorization:"Bearer other.valid.session"}})).status,404);
  assert.equal((await fetch(media)).status,401);
  res=await fetch(endpoint+"/"+item.id+"/messages",{method:"POST",headers,body:JSON.stringify({body:"",attachments:payload.attachments})});assert.equal(res.status,201);assert.equal((await res.json()).item.attachments.length,1);
  assert.equal((await fetch(endpoint+"/"+item.id+"/messages",{headers:{Authorization:"Bearer other.valid.session"}})).status,404);
  const oversized=JSON.stringify({...payload,attachments:[{mime:"image/png",data:"A".repeat(4*1024*1024+100)}]});
  assert.equal((await fetch(endpoint,{method:"POST",headers,body:oversized})).status,413);
  assert.equal((await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:oversized})).status,401);
  assert.equal(tickets.length,1);assert.equal(rows.length,1);assert.doesNotMatch(JSON.stringify(audits),/iVBORw0|private.png/);
 }finally{await new Promise(r=>server.close(r));for(const [p,m] of old){if(m)require.cache[p]=m;else delete require.cache[p];}if(oldRoot==null)delete process.env.SUPPORT_EVIDENCE_HOME;else process.env.SUPPORT_EVIDENCE_HOME=oldRoot;assert.ok(root.startsWith(os.tmpdir()));await fs.rm(root,{recursive:true,force:true});}
});
