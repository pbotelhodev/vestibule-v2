const test=require("node:test");
const assert=require("node:assert/strict");
const svc=require("../src/services/InstitutionRenewalService");
const admin={studentId:"admin",active:true,role:"ADMIN",roles:["ADMIN"]},sales={studentId:"sales",active:true,role:"SALES",roles:["SALES"]};
const member={id:"member",institutionId:"school",role:"ADMIN",active:true},other={...member,institutionId:"other"};
const now=new Date("2027-01-15T12:00:00Z"),date=value=>new Date(value),pdf="data:application/pdf;base64,"+Buffer.from("%PDF-1.4\nfixture\n%%EOF\n").toString("base64");
const proposal={moduleIds:["simulados"],billingCycle:"annual",seatLimit:10,pricingMode:"FIXED_ANNUAL",pricePerStudentCents:null,fixedAnnualCents:10000,discountBasisPoints:null,discountCents:null};
function fixture(type="TRIAL"){
 let profile={institutionId:"school",institution:{id:"school",name:"School",role:"INSTITUTION",status:"ACTIVE",deletedAt:null},trialStartsAt:type==="TRIAL"?date("2027-01-01"):null,trialEndsAt:type==="TRIAL"?date("2027-01-10"):null,trialSelectedModuleIds:[],trialRequestedAt:null,planStatus:type==="TRIAL"?"NOT_CONFIGURED":"ACTIVE",planStartsAt:type==="TRIAL"?null:date("2026-01-25"),planEndsAt:type==="TRIAL"?null:date("2027-01-25"),billingCycle:type==="TRIAL"?null:"annual",seatLimit:10,moduleIds:[],pricePerStudentCents:type==="TRIAL"?null:1000};
 let rows=[],docs=[],audits=[],n=0;const clone=x=>structuredClone(x);
 const equal=(a,b)=>a instanceof Date||b instanceof Date?+new Date(a)===+new Date(b):a===b;
 function matches(row,where={}){return Object.entries(where).every(([key,v])=>v&&typeof v==="object"&&!(v instanceof Date)?v.in?v.in.includes(row[key]):v.lte?row[key]&&+row[key]<=+v.lte:true:equal(row[key],v));}
 const result=row=>row?clone({...row,profile:{institution:{name:profile.institution.name}},documents:docs.filter(x=>x.renewalId===row.id).map(({kind,size,createdAt})=>({kind,size,createdAt}))}):null;
 const tx={
  institutionProfile:{findUnique:async({where})=>where.institutionId==="school"?clone(profile):null,findMany:async()=>[clone(profile)],updateMany:async({where,data})=>{if(!matches(profile,where))return {count:0};Object.assign(profile,clone(data));return {count:1};}},
  institutionRenewal:{findFirst:async({where})=>result(rows.find(r=>matches(r,where))),findMany:async({where,select})=>rows.filter(r=>where?.OR?where.OR.some(w=>matches(r,w)):matches(r,where||{})).map(r=>select?clone(r):result(r)),count:async()=>rows.length,
   create:async({data})=>{const r={id:"ren-"+(++n),status:"DRAFT",createdAt:now,updatedAt:new Date(+now+n),...clone(data)};rows.push(r);return result(r);},
   updateMany:async({where,data})=>{const r=rows.find(x=>matches(x,where));if(!r)return {count:0};Object.assign(r,clone(data),{updatedAt:new Date(+now+(++n))});return {count:1};}},
  institutionRenewalDocument:{upsert:async({where,create,update})=>{const k=where.renewalId_kind,d=docs.find(x=>matches(x,k));if(d)Object.assign(d,clone(update));else docs.push(clone(create));return {};},findUnique:async({where})=>clone(docs.find(x=>matches(x,where.renewalId_kind))||null)},
  staffAudit:{create:async({data})=>audits.push(clone(data))}
 };
 const db={...tx,$transaction:async work=>{const snapshot=clone([profile,rows,docs,audits,n]);try{return await work(tx);}catch(e){[profile,rows,docs,audits,n]=snapshot;throw e;}}};
 return {db,get profile(){return profile},get rows(){return rows},get audits(){return audits},docs:()=>docs};
}
async function draft(f,type="TRIAL"){
 const {item}=await svc.createRenewal(f.db,sales,{institutionId:"school",sourceType:type},now);
 await svc.setProposal(f.db,sales,item.id,proposal,now);
 for(const k of ["CONTRACT","PAYMENT_INSTRUCTIONS"])await svc.uploadDocument(f.db,sales,item.id,k,{dataUrl:pdf},{now});
 return item.id;
}
async function accepted(f,type="TRIAL"){
 const id=await draft(f,type);await svc.release(f.db,sales,id,{confirmed:true},true,now);await svc.release(f.db,admin,id,{confirmed:true},false,now);await svc.accept(f.db,member,id,{confirmed:true},now);return id;
}
test("expired trial requires proposal, ADMIN release, tenant acceptance, proof and exact admin reconciliation",async()=>{
 const f=fixture();
 assert.equal((await svc.listStaff(f.db,sales,{},now)).candidates.length,1);
 const id=await draft(f); f.profile.trialSelectedModuleIds=["simulados","redacao"];f.profile.trialRequestedAt=now;
 assert.equal((await svc.listStaff(f.db,sales,{},now)).candidates.length,0);
 await assert.rejects(()=>svc.createRenewal(f.db,sales,{institutionId:"school",sourceType:"TRIAL"},now),{status:409});
 assert.equal((await svc.listTenant(f.db,member)).items.length,0);
 await assert.rejects(()=>svc.release(f.db,sales,id,{confirmed:true},false,now),{status:403});
 await svc.release(f.db,sales,id,{confirmed:true},true,now);
 await assert.rejects(()=>svc.setProposal(f.db,sales,id,proposal,now),{status:409});
 await svc.release(f.db,admin,id,{confirmed:true},false,now);
 assert.equal((await svc.listTenant(f.db,member)).items[0].status,"PROPOSED");
 await assert.rejects(()=>svc.readDocument(f.db,member,id,"PAYMENT_INSTRUCTIONS",{tenant:true}),{status:404});
 assert.equal((await svc.readDocument(f.db,member,id,"CONTRACT",{tenant:true})).toString().startsWith("%PDF"),true);
 await assert.rejects(()=>svc.accept(f.db,other,id,{confirmed:true},now),{status:404});
 await svc.accept(f.db,member,id,{confirmed:true},now);
 assert.equal((await svc.listTenant(f.db,member)).items[0].status,"AWAITING_PAYMENT");
 await assert.rejects(()=>svc.confirmPayment(f.db,admin,id,{confirmed:true,amountCents:10000,reference:"verified-fixture"},now),{status:409});
 await svc.uploadDocument(f.db,member,id,"PAYMENT_PROOF",{dataUrl:pdf},{tenant:true,now});
 assert.equal(f.profile.planStatus,"NOT_CONFIGURED");
 await assert.rejects(()=>svc.readDocument(f.db,member,id,"PAYMENT_PROOF",{tenant:true}),{status:404});
 await assert.rejects(()=>svc.confirmPayment(f.db,sales,id,{confirmed:true,amountCents:10000,reference:"verified-fixture"},now),{status:403});
 await assert.rejects(()=>svc.confirmPayment(f.db,admin,id,{confirmed:true,amountCents:9999,reference:"verified-fixture"},now),{status:409});
 const {item}=await svc.confirmPayment(f.db,admin,id,{confirmed:true,amountCents:10000,reference:"verified-fixture"},now);
 assert.equal(item.status,"ACTIVE");assert.equal(item.paidAmountCents,10000);assert.equal(f.profile.planStatus,"ACTIVE");assert.equal(f.profile.fixedAnnualCents,10000);assert.equal(+f.profile.planEndsAt,+date("2028-01-15T12:00:00Z"));
 assert.equal(JSON.stringify(f.audits).includes("data:application/pdf"),false);
 await assert.rejects(()=>svc.confirmPayment(f.db,admin,id,{confirmed:true,amountCents:10000,reference:"verified-fixture"},now),{status:409});
 assert.equal(await svc.activateDueRenewal(f.db,"school",now),false);
});
test("annual prepayment schedules without shortening current term then activates once at exact boundary",async()=>{
 const f=fixture("ANNUAL"),id=await accepted(f,"ANNUAL");
 await svc.uploadDocument(f.db,sales,id,"PAYMENT_PROOF",{dataUrl:pdf},{now});
 const {item}=await svc.confirmPayment(f.db,admin,id,{confirmed:true,amountCents:10000,reference:"verified"},now);
 assert.equal(item.status,"PAID_SCHEDULED");assert.equal(+f.profile.planEndsAt,+date("2027-01-25"));assert.equal(f.profile.pricePerStudentCents,1000);
 assert.equal(await svc.activateDueRenewal(f.db,"school",date("2027-01-24")),false);
 const active=await require("../src/services/institutionContract").institutionProfileWithRenewal(f.db,"school",{planStatus:true,planStartsAt:true,planEndsAt:true},date("2027-01-25")); assert.equal(active.planStatus,"ACTIVE"); assert.equal(+active.planEndsAt,+date("2028-01-25"));
 assert.equal(+f.profile.planEndsAt,+date("2028-01-25"));assert.equal(f.profile.fixedAnnualCents,10000);
 assert.equal(await svc.activateDueRenewal(f.db,"school",date("2027-01-25")),false);
});
test("changed annual term or pricing blocks paid scheduled activation",async()=>{
 const f=fixture("ANNUAL"),id=await accepted(f,"ANNUAL");await svc.uploadDocument(f.db,sales,id,"PAYMENT_PROOF",{dataUrl:pdf},{now});
 await svc.confirmPayment(f.db,admin,id,{confirmed:true,amountCents:10000,reference:"verified"},now);
 f.profile.pricePerStudentCents=2000;
 assert.equal(await svc.activateDueRenewal(f.db,"school",date("2027-01-25")),false);
 assert.equal(f.profile.pricePerStudentCents,2000);assert.equal((await svc.listStaff(f.db,admin,{},date("2027-01-25"))).items[0].activationBlocked,true);
});
test("strict PDF, source eligibility windows and annual dates",()=>{
 assert.throws(()=>svc.decodePDF("data:text/html;base64,AAAA"),{status:400});assert.throws(()=>svc.decodePDF("data:application/pdf;base64,AAAA"),{status:400});
 assert.equal(svc.decodePDF(pdf).size>0,true);
 const f=fixture("ANNUAL");assert.equal(svc.source(f.profile,"ANNUAL",date("2026-12-01")),null);
 assert.equal(+svc.termDates(date("2028-02-29"),"annual",date("2028-01-01")).endsAt,+date("2029-02-28"));
 assert.equal(+svc.termDates(date("2027-01-31"),"monthly",date("2027-01-01")).endsAt,+date("2027-02-28"));
 assert.throws(()=>svc.normalizeProposal({...proposal,billingCycle:"monthly"},"ANNUAL"),{status:400});
 assert.throws(()=>svc.normalizeProposal({...proposal,discountBasisPoints:0},"TRIAL"),{status:400});
 assert.throws(()=>svc.normalizeProposal({...proposal,fixedAnnualCents:0},"TRIAL"),{status:400});
});
test("actual HTTP staff and tenant renewal routes with private PDF and wrong-tenant denial",async()=>{
 const f=fixture(),id=await accepted(f);
 const express=require("express"),{once}=require("node:events"),app=express();app.use(express.json({limit:"5mb"}));app.use((req,_res,next)=>{req.staff=req.get("x-fixture-role")==="sales"?sales:admin;req.user={id:req.staff.studentId};req.member=req.get("x-fixture-tenant")==="other"?other:member;req.institution={id:req.member.institutionId,status:"ACTIVE"};next();});
 const {staffRouter,tenantRouter}=require("../src/routes/InstitutionRenewalRoute").createRenewalRouters({db:()=>f.db,clock:()=>now});app.use("/api/staff",staffRouter);app.use("/api/institution",tenantRouter);
 const server=app.listen(0,"127.0.0.1");await once(server,"listening");
 try{
  const base="http://127.0.0.1:"+server.address().port;
  const wrong=await fetch(base+"/api/institution/renewals/"+id+"/documents/CONTRACT",{headers:{"x-fixture-tenant":"other"}});assert.equal(wrong.status,404);
  const download=await fetch(base+"/api/institution/renewals/"+id+"/documents/CONTRACT");assert.equal(download.status,200);assert.equal(download.headers.get("content-disposition"),'attachment; filename="contract.pdf"');assert.equal(download.headers.get("cache-control"),"no-store");assert.equal(download.headers.get("x-content-type-options"),"nosniff");assert.equal(Buffer.from(await download.arrayBuffer()).toString().startsWith("%PDF"),true);
  const upload=await fetch(base+"/api/institution/renewals/"+id+"/documents/PAYMENT_PROOF",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({dataUrl:pdf})});assert.equal(upload.status,200);
  const confirm=await fetch(base+"/api/staff/renewals/"+id+"/confirm-payment",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({confirmed:true,amountCents:10000,reference:"fixture-admin"})});assert.equal(confirm.status,200);assert.equal((await confirm.json()).item.status,"ACTIVE");
 }finally{server.closeAllConnections();server.close();}
});