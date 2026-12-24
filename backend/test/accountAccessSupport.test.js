const {test}=require("node:test");
const assert=require("node:assert/strict");
const {blockedAccountError,verifySupportToken,openAccessTicket}=require("../src/services/AccountAccessSupportService");
const {issueSessionToken,verifySessionToken}=require("../src/services/sessionJwt");
const {verifyStaffToken}=require("../src/services/staffJwt");
process.env.JWT_SECRET="qa-test-key-with-32-bytes-not-used-for-production";
const student={id:"student-test",role:"STUDENT",status:"PENDING",statusReason:"PROFILE",updatedAt:new Date("2026-12-24T12:00:00Z")};
function mockDB(){
 const rows=[],audit=[];
 const db={row:{...student},student:{findUnique:async({where})=>where.id===db.row.id?db.row:null},supportTicket:{
 findFirst:async({where})=>rows.find(r=>r.subjectId===where.subjectId&&r.source===where.source&&where.status.in.includes(r.status))||null,
 create:async({data})=>{const row={...data,id:"ticket-1"};rows.push(row);return row;}
 },staffAudit:{create:async({data})=>audit.push(data)},$transaction:async fn=>fn(db),rows,audit};
 return db;
}
test("blocked account ticket token never grants student or staff session and carries only account status",()=>{
 const error=blockedAccountError(student);
 assert.equal(error.statusCode,403);assert.equal(error.accountAccess.status,"PENDING");assert.equal(error.accountAccess.reason,"Aguardando confirmação dos dados cadastrais.");
 const token=error.accountAccess.supportToken;
 assert.equal(verifySessionToken(token),null);
 assert.equal(verifyStaffToken(token),null);
 assert.equal(verifySupportToken(token).sub,student.id);
 assert.equal(verifySupportToken(issueSessionToken(student.id).token),null);
 assert.equal(blockedAccountError({...student,status:"SUSPENDED",statusReason:null}).accountAccess.status,"SUSPENDED");
 assert.equal(blockedAccountError({...student,status:"DELETED"}).accountAccess,undefined);
});
test("verified blocked student opens one own support ticket and retries return protocol, never arbitrary subject",async()=>{
 const db=mockDB(),supportToken=blockedAccountError(student).accountAccess.supportToken;
 const first=await openAccessTicket(db,{supportToken,description:"Gostaria de verificar a pendência."});
 assert.deepEqual(first,{ticketId:"ticket-1",status:"OPEN",existing:false});
 assert.equal(db.rows[0].subjectId,student.id);assert.equal(db.rows[0].source,"ACCOUNT_ACCESS");
 assert.equal(db.audit[0].action,"STUDENT_CREATE_ACCESS_TICKET");
 const again=await openAccessTicket(db,{supportToken,description:"Outra tentativa."});
 assert.equal(again.existing,true);assert.equal(db.rows.length,1);
 await assert.rejects(openAccessTicket(db,{supportToken,description:"teste",subjectId:"outra"}),{statusCode:400});
 await assert.rejects(openAccessTicket(db,{supportToken:"bad",description:"teste"}),{statusCode:401});
 db.row.status="ACTIVE";
 await assert.rejects(openAccessTicket(db,{supportToken,description:"teste"}),{statusCode:409});
 db.row.status="PENDING";db.row.updatedAt=new Date();
 await assert.rejects(openAccessTicket(db,{supportToken,description:"teste"}),{statusCode:409});
});
