const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {createMediaStore,parseReference}=require("../src/services/LocalMediaService");
const evidence=require("../src/services/SupportEvidenceService"),student=require("../src/services/StudentSupportService"),messages=require("../src/services/SupportMessageService"),{readMedia}=require("../src/services/MediaAccessService");
const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=";
const input={name:"CPF_12345678900.png",mime:"image/png",data:png};
function fixture(){
 const tickets=[],rows=[],audits=[];
 const rowMatch=(row,where)=>Object.entries(where).every(([k,v])=>k==="subject"||k==="NOT"?true:v&&typeof v==="object"&&"in" in v?v.in.includes(row[k]):row[k]===v);
 const db={
  student:{findFirst:async({where})=>["student","other"].includes(where.id)?{id:where.id}:null},
  staffAccess:{findUnique:async({where})=>({active:true,role:where.studentId==="admin"?"ADMIN":"SALES",roles:[where.studentId==="admin"?"ADMIN":"SALES"],student:{status:"ACTIVE"}})},
  supportTicket:{
   count:async()=>0,create:async({data})=>{const row={id:"ticket-"+tickets.length,status:"OPEN",assigneeId:null,...data};tickets.push(row);return {...row};},
   findUnique:async({where})=>tickets.find(t=>t.id===where.id)||null,
   findFirst:async({where})=>tickets.find(t=>rowMatch(t,where))||null,
   findMany:async({where})=>tickets.filter(t=>rowMatch(t,where)),
   update:async({where,data})=>{const t=tickets.find(x=>x.id===where.id);Object.assign(t,data);return {...t};},
   updateMany:async({where,data})=>{const t=tickets.find(x=>rowMatch(x,where));if(!t)return {count:0};Object.assign(t,data);return {count:1};}
  },
  supportMessage:{findMany:async({where})=>rows.filter(x=>rowMatch(x,where)),create:async({data})=>{const r={id:"message-"+rows.length,createdAt:new Date(),...data};rows.push(r);return {...r};}},
  staffAudit:{create:async({data})=>{audits.push(data);return data;}}
 };
 db.$transaction=async fn=>fn(db);return {db,tickets,rows,audits};
}
const actor=(id,role)=>role?{scope:"staff",id,staff:{studentId:id,role,roles:[role],active:true}}:{scope:"student",id,student:{role:"STUDENT",status:"ACTIVE"}};
test("support images validate MIME, actual raster, canonical base64, size and limits; references cannot be supplied",()=>{
 assert.equal(evidence.normalizeAttachments([input])[0].name,"Imagem 1");
 for(const bad of [[{...input,mime:"image/svg+xml"}],[{...input,mime:"image/jpeg"}],[{...input,data:"AAAA"}],[{...input,data:"A".repeat(1200000)}],Array(4).fill(input),[{url:"/api/media/forged"}]])assert.throws(()=>evidence.normalizeAttachments(bad));
});
test("private ticket and reply images are readable only via owner/authorized staff, no bytes or filenames in DB/audit",async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"support-evidence-qa-")),store=createMediaStore({root}),{db,tickets,rows,audits}=fixture();
 try{
  const opened=await student.createOwnTicket(db,"student",{title:"Redação e revisão",description:"Preciso de ajuda",attachments:[input]},store);
  const image=opened.attachments[0],id=parseReference(image.url);
  assert.equal(image.name,"Imagem 1");assert.doesNotMatch(JSON.stringify(tickets),/CPF_12345678900|iVBORw0/);assert.doesNotMatch(JSON.stringify(audits),/iVBORw0/);
  assert.equal((await readMedia(db,actor("student"),id,null,store)).meta.kind,"support-evidence");
  await assert.rejects(()=>readMedia(db,actor("other"),id,null,store),{status:404});
  await assert.rejects(()=>readMedia(db,actor("sales","SALES"),id,null,store),{status:404});
 assert.deepEqual((await messages.listStaffMessages(db,"sales","SALES",opened.id)).messages,[]);
  tickets[0].assigneeId="sales";tickets[0].status="IN_PROGRESS";assert.ok(await readMedia(db,actor("sales","SALES"),id,null,store));
  await assert.rejects(()=>readMedia(db,actor("other-sales","SALES"),id,null,store),{status:404});
  assert.ok(await readMedia(db,actor("admin","ADMIN"),id,null,store));
  const reply=await messages.createOwnMessage(db,"student",opened.id,{body:"",attachments:[input]},store);
  assert.equal(reply.body,"");assert.equal(reply.attachments.length,1);
  await assert.rejects(()=>messages.createStaffMessage(db,"other-sales","SALES",opened.id,{body:"x",attachments:[input]},store),{status:404});
  const staff=await messages.createStaffMessage(db,"sales","SALES",opened.id,{body:"Imagem do atendimento",attachments:[input]},store);
  assert.ok(await readMedia(db,actor("student"),parseReference(staff.attachments[0].url),null,store));
  assert.equal((await messages.listOwnMessages(db,"student",opened.id)).messages.length,2);
  // Unlinked files are never accessible, even to an administrator.
  const orphan=await store.write("data:image/png;base64,"+png,{kind:"support-evidence",scope:"student",ownerId:"student",relatedId:opened.id});
  await assert.rejects(()=>readMedia(db,actor("admin","ADMIN"),parseReference(orphan.url),null,store),{status:404});
  rows.push({id:"limit",ticketId:opened.id,attachments:Array(21).fill(image)});
  await assert.rejects(()=>messages.createOwnMessage(db,"student",opened.id,{body:"excesso",attachments:[input]},store),{status:409});
  tickets[0].status="RESOLVED";
  await assert.rejects(()=>readMedia(db,actor("sales","SALES"),id,null,store),{status:404});assert.ok(await readMedia(db,actor("admin","ADMIN"),id,null,store));assert.ok((await messages.listStaffMessages(db,"sales","SALES",opened.id)).messages.every(m=>!m.attachments.length));
  await assert.rejects(()=>messages.createOwnMessage(db,"student",opened.id,{body:"fechado",attachments:[input]},store),{status:409});
 }finally{assert.ok(root.startsWith(os.tmpdir()));await fs.rm(root,{recursive:true,force:true});}
});
