const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/InstitutionSupportService");
const actor=(id,tenantId="school-a")=>({scope:"institution",id,tenantId});
const school={id:"school-a",role:"INSTITUTION",status:"ACTIVE",institutionCode:"escola-a",deletedAt:null,name:"Escola de teste",email:"school@example.invalid"};
const member=(id,role="TEACHER",active=true)=>({id,institutionId:school.id,role,active,email:id+"@example.invalid",passwordHash:"fake-hash",subjects:["PORTUGUES"],isMaster:false,name:"Teste"});
function fixture(){let tickets=[],messages=[],audits=[],writes=[];const members=[member("teacher-a"),member("teacher-b"),member("admin","ADMIN"),member("manager","MANAGER"),member("disabled","TEACHER",false)];
 const match=(row,where)=>Object.entries(where).every(([k,v])=>k==="subject"?row.subjectId===school.id:v&&typeof v==="object"&&"in" in v?v.in.includes(row[k]):row[k]===v);
 const db={staffAccess:{findUnique:async q=>({active:true,removedAt:null,role:q.where.studentId==="staff-admin"?"ADMIN":"SALES",roles:[q.where.studentId==="staff-admin"?"ADMIN":"SALES"],student:{status:"ACTIVE"}})},institutionTeamMember:{findFirst:async q=>members.find(x=>match(x,q.where))||null},student:{findFirst:async q=>match(school,q.where)?school:null,findMany:async q=>q.where.institutionCode?.equals===school.institutionCode?[{id:school.id}]:[]},institutionProfile:{findUnique:async()=>null},supportTicket:{findFirst:async q=>tickets.find(x=>match(x,q.where))||null,findUnique:async q=>tickets.find(x=>match(x,q.where))||null,findMany:async q=>tickets.filter(x=>match(x,q.where)).slice(q.skip,q.skip+q.take),count:async q=>tickets.filter(x=>match(x,q.where)).length,create:async q=>{const row={id:"ticket-"+(tickets.length+1),status:"OPEN",...q.data};tickets.push(row);return {...row}},update:async q=>{const row=tickets.find(x=>match(x,q.where));Object.assign(row,q.data);return {...row}},updateMany:async q=>{const row=tickets.find(x=>match(x,q.where));if(!row)return {count:0};Object.assign(row,q.data);return {count:1}}},supportMessage:{findMany:async q=>messages.filter(x=>match(x,q.where)),create:async q=>{const row={id:"message-"+(messages.length+1),...q.data};messages.push(row);return {...row}}},staffAudit:{create:async q=>audits.push(q.data)},$transaction:async fn=>fn(db)};
 const store={write:async(dataUrl,meta)=>{writes.push({dataUrl,meta});return {url:"/api/media/test-"+writes.length,meta:{mime:"image/png",size:68}}},discard:async()=>{}};
 return {db,tickets,messages,audits,members,store,writes};
}
const image={name:"aluno-documento.png",mime:"image/png",data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII="};
test("institution ticket requires live member, tenant, and role-specific subject; only titular can read",async()=>{
 const {db,tickets,audits}=fixture();const teacher=actor("teacher-a"),other=actor("teacher-b");
 for(const invalid of [actor("disabled"),actor("teacher-a","other-school"),{scope:"student",id:"teacher-a",tenantId:"school-a"}])await assert.rejects(svc.listOwnSupport(db,invalid),e=>[401,403].includes(e.status));
 await assert.rejects(svc.createOwnTicket(db,teacher,{title:"Contrato e recursos institucionais",description:"Dúvida"}),{status:403});
 await assert.rejects(svc.createOwnTicket(db,teacher,{title:"Redação",description:"Dúvida",subjectId:"other"}),{status:400});
 const t=await svc.createOwnTicket(db,teacher,{title:"Redação",description:"Dúvida sobre o tema"});
 assert.equal(t.title,"Redação e revisão");assert.equal(tickets[0].source,"INSTITUTION_PORTAL");assert.equal(tickets[0].createdBy,"teacher-a");assert.equal(tickets[0].subjectId,"school-a");assert.deepEqual(audits[0].details,{institutionId:"school-a",actorInstitutionMemberId:"teacher-a",attachmentCount:0});
 assert.equal((await svc.listOwnSupport(db,teacher)).total,1);assert.equal((await svc.listOwnSupport(db,other)).total,0);assert.equal((await svc.listOwnSupport(db,actor("admin"))).total,0);
 await assert.rejects(svc.authorizeInstitutionTicket(db,other,t.id),{status:404});await assert.rejects(svc.authorizeInstitutionTicket(db,actor("admin"),t.id),{status:404});assert.equal((await svc.authorizeInstitutionTicket(db,teacher,t.id)).id,t.id);
 await svc.createOwnTicket(db,actor("manager"),{title:"Contrato e recursos institucionais",description:"Solicitação de teste"});assert.equal((await svc.listOwnSupport(db,actor("manager"))).total,1);
});
test("institution messages are marked INSTITUTION, attachment metadata identifies tenant and only own thread replies",async()=>{
 const {db,tickets,messages,audits,store,writes}=fixture(),a=actor("teacher-a"),other=actor("teacher-b");
 const ticket=await svc.createOwnTicket(db,a,{title:"Redação e revisão",description:"Teste inicial",attachments:[image]},store);
 assert.equal(ticket.attachments[0].name,"Imagem 1");assert.deepEqual(writes[0].meta,{kind:"support-evidence",scope:"institution",ownerId:"teacher-a",relatedId:ticket.id,tenantId:"school-a"});
 assert.equal((await svc.listOwnMessages(db,a,ticket.id)).canReply,true);
 await assert.rejects(svc.createOwnMessage(db,other,ticket.id,{body:"Tentativa de leitura"}),{status:404});
 await assert.rejects(svc.createOwnMessage(db,a,ticket.id,{body:"Teste",authorType:"STAFF"}),{status:400});
 const reply=await svc.createOwnMessage(db,a,ticket.id,{body:"",attachments:[image]},store);assert.equal(reply.authorType,"INSTITUTION");assert.equal(reply.authorId,"teacher-a");assert.equal(reply.attachments[0].name,"Imagem 1");assert.equal(writes[1].meta.tenantId,"school-a");
 assert.equal((await svc.listOwnMessages(db,a,ticket.id)).messages.length,1);assert.equal(audits[1].details.attachmentCount,1);assert.equal(audits[1].details.body,undefined);
 // Closing the ticket must block later replies.
 tickets[0].status="RESOLVED";assert.equal((await svc.listOwnMessages(db,a,ticket.id)).canReply,false);await assert.rejects(svc.createOwnMessage(db,a,ticket.id,{body:"Tardia"}),{status:409});assert.equal(messages.length,1);
});
test("institution ticket cap, attachment cap, and router surface are restricted",async()=>{
 const {db,tickets,messages,store}=fixture(),a=actor("teacher-a");
 for(let n=0;n<5;n++)await svc.createOwnTicket(db,a,{title:"Redação e revisão",description:"Teste "+n});
 await assert.rejects(svc.createOwnTicket(db,a,{title:"Redação e revisão",description:"Limite"}),{status:409});
 for(let n=0;n<24;n++)messages.push({id:"existing-"+n,ticketId:tickets[0].id,attachments:[{url:"/api/media/old-"+n}]});
 await assert.rejects(svc.createOwnMessage(db,a,tickets[0].id,{body:"Teste",attachments:[image]},store),{status:409});
 const router=require("../src/routes/InstitutionSupportRoute"),paths=router.stack.filter(x=>x.route).map(x=>x.route.path);assert.deepEqual(paths,["/","/","/:id/messages","/:id/messages"]);
 const gate=router.stack.find(x=>x.handle.name==="tenantOnly").handle;for(const [code,accepted] of [["escola-a",true],["escola-b",false],[null,false]]){let next=false,codeOut;gate({tenantCode:code,institution:school},{status(v){codeOut=v;return this;},json(){}},()=>next=true);assert.equal(next,accepted);if(!accepted)assert.equal(codeOut,403);}
});


test("institution support HTTP route isolates session, tenant and member with no refund endpoint",async t=>{
 const express=require("express"),Module=require("node:module"),{db}=fixture();
 const prismaPath=require.resolve("../src/db/prisma"),authPath=require.resolve("../src/services/InstitutionPortalAuthService"),identityPath=require.resolve("../src/middlewares/institutionIdentity"),routePath=require.resolve("../src/routes/InstitutionSupportRoute");
 const old=new Map([prismaPath,authPath,identityPath,routePath].map(p=>[p,require.cache[p]]));const auth=require(authPath);
 function replace(p,exports){const entry=new Module(p);entry.filename=p;entry.loaded=true;entry.exports=exports;require.cache[p]=entry;}
 replace(prismaPath,db);replace(authPath,{...auth,getInstitutionSession:async(_,token)=>{const id=({"teacher.a.session":"teacher-a","teacher.b.session":"teacher-b","admin.a.session":"admin","manager.a.session":"manager","disabled.a.session":"disabled"})[token]||null;if(!id)return null;const context=await auth.contextFor(db,id,"school-a");return context?{id:"session",...context}:null;}});delete require.cache[identityPath];delete require.cache[routePath];
 const app=express();app.use(express.json());app.use((req,res,next)=>{req.tenantCode=req.get("x-test-tenant")||null;next();});app.use("/api/institution/support",require(routePath));const server=app.listen(0,"127.0.0.1");
 try{await new Promise(r=>server.once("listening",r));const endpoint="http://127.0.0.1:"+server.address().port+"/api/institution/support";
 const headers={Authorization:"Bearer teacher.a.session","x-test-tenant":"escola-a","Content-Type":"application/json"};let response;try{response=await fetch(endpoint);}catch(e){if(e.cause?.code==="EACCES"){t.skip("Loopback denied by sandbox.");return;}throw e;}
 assert.equal(response.status,401);assert.equal((await fetch(endpoint,{headers:{...headers,"x-test-tenant":"wrong"}})).status,401);assert.equal((await fetch(endpoint,{headers:{Authorization:headers.Authorization}})).status,403);
 const payload={title:"Redação e revisão",description:"Teste HTTP",clientRequestId:"test-request-1234567890"};response=await fetch(endpoint,{method:"POST",headers,body:JSON.stringify(payload)});assert.equal(response.status,201);assert.equal(response.headers.get("cache-control"),"no-store");const item=(await response.json()).item;
 const replay=await fetch(endpoint,{method:"POST",headers,body:JSON.stringify(payload)});assert.equal(replay.status,201);assert.equal((await replay.json()).item.id,item.id);
 assert.equal((await (await fetch(endpoint,{headers})).json()).total,1);
 assert.equal((await fetch(endpoint,{method:"POST",headers,body:JSON.stringify({...payload,description:"Outro conteúdo"})})).status,409);
 for(const kind of ["admin","manager"]){const roleHeaders={...headers,Authorization:"Bearer "+kind+".a.session"};const reply=await fetch(endpoint,{method:"POST",headers:roleHeaders,body:JSON.stringify({title:"Contrato e recursos institucionais",description:"Teste de papel",clientRequestId:payload.clientRequestId})});assert.equal(reply.status,201);assert.notEqual((await reply.json()).item.id,item.id);assert.equal((await (await fetch(endpoint,{headers:roleHeaders})).json()).total,1);}
 assert.equal((await fetch(endpoint,{method:"POST",headers:{...headers,Authorization:"Bearer disabled.a.session"},body:JSON.stringify(payload)})).status,401);
 const other={...headers,Authorization:"Bearer teacher.b.session"};assert.equal((await (await fetch(endpoint,{headers:other})).json()).total,0);assert.equal((await fetch(endpoint+"/"+item.id+"/messages",{headers:other})).status,404);
 response=await fetch(endpoint+"/"+item.id+"/messages",{method:"POST",headers,body:JSON.stringify({body:"Resposta de teste"})});assert.equal(response.status,201);assert.equal((await response.json()).item.authorType,"INSTITUTION");assert.equal((await (await fetch(endpoint+"/"+item.id+"/messages",{headers})).json()).messages.length,1);
 assert.equal((await fetch(endpoint+"/refund",{method:"POST",headers,body:"{}"})).status,404);
 }finally{await new Promise(r=>server.close(r));for(const [p,m] of old){if(m)require.cache[p]=m;else delete require.cache[p];}}
});


test("institution evidence read authorizes titular and claimed staff only; unlinked and cross-tenant hidden",async()=>{
 const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),{createMediaStore,parseReference}=require("../src/services/LocalMediaService"),{readMedia,canReadMedia}=require("../src/services/MediaAccessService");
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"institution-support-qa-")),store=createMediaStore({root:tmp});const {db,tickets}=fixture(),a=actor("teacher-a"),b=actor("teacher-b");
 const staff=(id,role)=>({scope:"staff",id,staff:{studentId:id,role,roles:[role],active:true}}),admin=staff("staff-admin","ADMIN"),sales=staff("staff-sales","SALES");
 try{
  const opening=await svc.createOwnTicket(db,a,{title:"Redação e revisão",description:"Teste da evidência",attachments:[image]},store),id=parseReference(opening.attachments[0].url),meta=await store.lookup(id);
  assert.equal(meta.kind,"support-evidence");assert.equal(meta.scope,"institution");assert.equal(meta.tenantId,"school-a");assert.equal(meta.ownerId,"teacher-a");assert.equal(meta.relatedId,opening.id);
  assert.equal(await canReadMedia(db,a,meta),true);assert.ok((await readMedia(db,a,id,null,store)).buffer.length>0);
  for(const wrong of [b,actor("teacher-a","other-school"),actor("admin"),sales]){assert.equal(await canReadMedia(db,wrong,meta),false);await assert.rejects(()=>readMedia(db,wrong,id,null,store),{status:404});}
  assert.ok(await readMedia(db,admin,id,null,store));tickets[0].status="IN_PROGRESS";tickets[0].assigneeId="staff-sales";assert.ok(await readMedia(db,sales,id,null,store));
  await assert.rejects(()=>readMedia(db,staff("other-sales","SALES"),id,null,store),{status:404});
  const message=await svc.createOwnMessage(db,a,opening.id,{body:"Imagem de teste",attachments:[image]},store),mid=parseReference(message.attachments[0].url);assert.ok(await readMedia(db,a,mid,null,store));await assert.rejects(()=>readMedia(db,b,mid,null,store),{status:404});
  const orphan=await store.write("data:image/png;base64,"+image.data,{scope:"institution",tenantId:"school-a",ownerId:"teacher-a",relatedId:opening.id,kind:"support-evidence"});
  await assert.rejects(()=>readMedia(db,a,parseReference(orphan.url),null,store),{status:404});await assert.rejects(()=>readMedia(db,admin,parseReference(orphan.url),null,store),{status:404});
  tickets[0].status="RESOLVED";await assert.rejects(()=>readMedia(db,sales,id,null,store),{status:404});assert.ok(await readMedia(db,a,id,null,store));assert.ok(await readMedia(db,admin,id,null,store));
 }finally{const root=path.resolve(os.tmpdir()),target=path.resolve(tmp),relative=path.relative(root,target);assert.ok(relative.startsWith("institution-support-qa-")&&!relative.includes(path.sep));await fs.rm(target,{recursive:true,force:true});}
});


test("institution retries reuse one protocol/audit/evidence, keys scoped by actor and changed content rejected",async()=>{
 const f=fixture(),a=actor("teacher-a"),b=actor("teacher-b"),body={title:"Redação",description:"Teste idempotente",attachments:[image],clientRequestId:"qa-request-1234567890"};
 const first=await svc.createOwnTicket(f.db,a,body,f.store),second=await svc.createOwnTicket(f.db,a,body,f.store);
 assert.equal(first.id,second.id);assert.equal(f.tickets.length,1);assert.equal(f.audits.length,1);assert.equal(f.writes.length,1);
 await assert.rejects(()=>svc.createOwnTicket(f.db,a,{...body,description:"Outro assunto"},f.store),{status:409});
 const other=await svc.createOwnTicket(f.db,b,body,f.store);assert.notEqual(other.id,first.id);assert.equal(f.tickets.length,2);
 await assert.rejects(()=>svc.createOwnTicket(f.db,a,{...body,clientRequestId:"short"},f.store),{status:400});
});
