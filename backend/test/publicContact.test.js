const test=require("node:test"),assert=require("node:assert/strict");
const crypto=require("node:crypto");
const svc=require("../src/services/PublicContactService");
const good={name:"Visitante teste",email:"VISITANTE@example.test",category:"Outros",message:"Mensagem de teste válida.",website:""};
test("normaliza dados mínimos e rejeita spam/inputs desconhecidos",()=>{
 assert.equal(svc.normalize(good).email,"visitante@example.test");
 for(const input of [{...good,website:"spam"},{...good,email:"inválido"},{...good,category:"inventado"},{...good,token:"fake"},{...good,message:"x"}])assert.throws(()=>svc.normalize(input),e=>e.status===400);
});
test("cria protocolo com segredo aleatório e grava somente hash",async()=>{
 let saved;
 const db={$transaction:async f=>f({publicContact:{count:async()=>0,create:async({data})=>{saved=data;return {id:"00000000-0000-0000-0000-000000000000",status:"OPEN"}}}})};
 const item=await svc.create(db,good);
 assert.match(item.secret,/^[A-Za-z0-9_-]{32}$/);
 assert.equal(saved.lookupHash,crypto.createHash("sha256").update(item.secret).digest("hex"));assert.equal(saved.secret,undefined);
 await assert.rejects(()=>svc.create({$transaction:async f=>f({publicContact:{count:async()=>3}})},good),e=>e.status===429);
});
test("consulta exige código privado e seleciona apenas resposta e status",async()=>{
 const id="00000000-0000-0000-0000-000000000000",secret=crypto.randomBytes(24).toString("base64url"),hash=crypto.createHash("sha256").update(secret).digest("hex");
 const db={publicContact:{findFirst:async({where,select})=>{assert.equal(select.email,undefined);assert.equal(select.message,undefined);return where.lookupHash===hash?{id,status:"OPEN"}:null;}}};
 assert.equal((await svc.lookup(db,{id,secret})).status,"OPEN");
 await assert.rejects(()=>svc.lookup(db,{id,secret:crypto.randomBytes(24).toString("base64url")}),e=>e.status===404);
});
test("comercial não vê contatos de outros atendentes; admin pode consultar todos",async()=>{
 const queries=[],db={publicContact:{findMany:async({where})=>{queries.push(where);return[];},count:async()=>0}};
 const staff={active:true,roles:["SALES"],studentId:"sales"};
 await svc.list(db,staff,{status:"IN_PROGRESS"});assert.deepEqual(queries.pop(),{status:"IN_PROGRESS",assigneeId:"sales"});
 await svc.list(db,{...staff,roles:["ADMIN"]},{status:"RESOLVED"});assert.deepEqual(queries.pop(),{status:"RESOLVED"});
 await assert.rejects(()=>svc.list(db,{...staff,roles:["CONTENT"]},{}),e=>e.status===403);
});
test("resposta de comercial exige posse e atendimento ativo; registra auditoria",async()=>{
 const id="00000000-0000-0000-0000-000000000000";let where,audit;
 const db={$transaction:async fn=>fn({staffAccess:{findUnique:async()=>({active:true,roles:["SALES"],studentId:"sales",student:{status:"ACTIVE"}})},publicContact:{updateMany:async params=>{where=params.where;return {count:1};},findUnique:async()=>({id,status:"RESOLVED"})},staffAudit:{create:async({data})=>{audit=data;}}})};
 await svc.update(db,{active:true,roles:["SALES"],studentId:"sales"},id,{response:"Resposta de teste",resolve:true});
 assert.deepEqual(where,{id,status:"IN_PROGRESS",assigneeId:"sales"});assert.equal(audit.action,"RESOLVE_PUBLIC_CONTACT");
});
