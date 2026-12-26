const test=require("node:test");
const assert=require("node:assert/strict");
const bcrypt=require("bcrypt");
const svc=require("../src/services/AffiliateApplicationService");
const {requireStaffRole}=require("../src/middlewares/staffIdentity");

const valid={name:"Pessoa Criadora",email:"creator@example.invalid",username:"criadora",password:"password2026",channels:"@canal",description:"Conteúdo de estudos",adult:true,termsAccepted:true};
function mock(){
 let application,student,staff;const audits=[];
 const db={
   $transaction:fn=>fn(db),
   affiliateApplication:{
     create:async({data})=>(application={id:"app-1",status:"PENDING",...data}),
     findUnique:async({where,select})=>{
       if(where.id!==undefined&&where.id!==application?.id)return null;
       if(where.receiptHash!==undefined&&where.receiptHash!==application?.receiptHash)return null;
       return application&&(select?Object.fromEntries(Object.keys(select).map(k=>[k,application[k]])):application);
     },
     updateMany:async({where,data})=>{if(application?.id!==where.id||application.status!==where.status)return {count:0};Object.assign(application,data);return {count:1};},
     findMany:async({select})=>[Object.fromEntries(Object.keys(select).map(k=>[k,application[k]]))],
     count:async()=>1
   },
   staffAccess:{
     findUnique:async({where})=>staff&&(staff.username===where.username||staff.promoCode===where.promoCode)?staff:null,
     create:async({data,select})=>{staff=data;return Object.fromEntries(Object.keys(select).map(k=>[k,data[k]]));},
     findFirst:async()=>staff&&{studentId:staff.studentId,linkedStudentId:null}
   },
   student:{create:async({data})=>{student=data;return {id:"staff-identity"};}},
   staffAudit:{create:async({data})=>{audits.push(data);}},
   couponRedemption:{findFirst:async()=>null}
 };
 return {db,get application(){return application;},get student(){return student;},get staff(){return staff;},audits};
}
test("self registration rejects minors, missing terms and permissions injected by public callers",()=>{
 assert.throws(()=>svc.validate({...valid,adult:false}),/maiores de 18/);
 assert.throws(()=>svc.validate({...valid,username:"admin"}),/reservado/);
 assert.throws(()=>svc.validate({...valid,termsAccepted:false}),/maiores de 18/);
 assert.throws(()=>svc.validate({...valid,roles:["ADMIN"]}),/inválidos/);
 assert.throws(()=>svc.validate({...valid,email:"any@staff.vestibule.invalid"}),/e-mail/);
});
test("application is pending and hashed; approval creates only isolated affiliate account and coupon",async()=>{
 const m=mock();const result=await svc.apply(m.db,valid);
 assert.equal(result.status,"PENDING");assert.match(result.receipt,/^[A-Za-z0-9_-]{43}$/);
 assert.equal(m.staff,undefined);assert.equal(m.application.receiptHash.length,64);
 assert.notEqual(m.application.receiptHash,result.receipt);
 assert.equal(await bcrypt.compare(valid.password,m.application.passwordHash),true);
 assert.equal((await svc.applicationStatus(m.db,result.receipt)).status,"PENDING");
 const listed=(await svc.listApplications(m.db)).items[0];assert.equal(listed.passwordHash,undefined);assert.equal(listed.receiptHash,undefined);
 await assert.rejects(svc.applicationStatus(m.db,"invalid"),/inválido/);
 await assert.rejects(svc.applicationStatus(m.db,"A".repeat(43)),/inválido/);
 await assert.rejects(svc.approveApplication(m.db,"admin","app-1",{commissionBps:11000}),/comissão/);
 const approved=await svc.approveApplication(m.db,"admin","app-1",{commissionBps:975});
 assert.deepEqual(m.staff.roles,["AFFILIATE"]);assert.equal(m.staff.role,"AFFILIATE");assert.equal(m.staff.commissionBps,975);assert.equal(approved.promoCode,"CRIADORA9P75");
 assert.equal(m.student.accountScope,"NON_STUDENT");assert.match(m.student.email,/@staff\.vestibule\.invalid$/);assert.equal(m.student.passwordHash,null);assert.equal(m.staff.contactEmail,valid.email);
 assert.equal(await bcrypt.compare(valid.password,m.staff.passwordHash),true);assert.equal(m.application.passwordHash,null);
 assert.deepEqual(m.audits[0].details,{staffId:"staff-identity",promoCode:"CRIADORA9P75",commissionBps:975});
 assert.equal((await svc.applicationStatus(m.db,result.receipt)).status,"APPROVED");
 await assert.rejects(svc.approveApplication(m.db,"admin","app-1",{commissionBps:975}),/indisponível/);
});
test("rejection wipes credentials and never grants privileges",async()=>{
 const m=mock();const result=await svc.apply(m.db,valid);
 await svc.rejectApplication(m.db,"admin","app-1",{reason:"Canal não verificável"});
 assert.equal(m.staff,undefined);assert.equal(m.application.passwordHash,null);assert.equal((await svc.applicationStatus(m.db,result.receipt)).status,"REJECTED");
 await assert.rejects(svc.approveApplication(m.db,"admin","app-1",{commissionBps:1000}),/indisponível/);
});
test("approval can only be accessed by an active admin",()=>{
 const authorize=requireStaffRole("ADMIN");
 for(const role of ["SALES","AFFILIATE","CONTENT"]){
  let passed=false;let status;
  authorize({staff:{role,roles:[role],active:true}},{status:(code)=>{status=code;return {json(){}};}},()=>{passed=true;});
  assert.equal(passed,false);assert.equal(status,403);
 }
 let passed=false;authorize({staff:{role:"ADMIN",roles:["ADMIN"],active:true}},{},()=>{passed=true;});assert.equal(passed,true);
});
