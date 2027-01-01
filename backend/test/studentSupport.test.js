const {test}=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/StudentSupportService");
const support=require("../src/services/StaffSupportService");
const now=new Date("2026-12-24T15:00:00Z");
const bill={id:"invoice",accountId:"student",status:"CONFIRMED",billing:"monthly",amountCents:2490,paidAt:new Date("2026-12-01T03:00:00Z"),refundedAt:null,refundRequest:null};
const sales={studentId:"sales",roles:["SALES"],active:true},admin={studentId:"admin",roles:["ADMIN"],active:true};
test("refund eligibility preserves monthly requests across the seven-day calendar rollover, confirmed payment only",()=>{
 assert.ok(svc.eligibleInvoice(bill,now));
 const january=new Date("2027-01-02T15:00:00Z");assert.ok(svc.eligibleInvoice({...bill,paidAt:new Date("2026-12-30T15:00:00Z")},january));assert.equal(svc.eligibleInvoice({...bill,paidAt:new Date("2026-12-20T15:00:00Z")},january),false);
 assert.equal(svc.eligibleInvoice({...bill,paidAt:new Date("2026-12-01T02:59:59Z")},now),false);
 assert.ok(svc.eligibleInvoice({...bill,billing:"annual",paidAt:new Date(+now-7*86400000)},now));
 assert.equal(svc.eligibleInvoice({...bill,billing:"annual",paidAt:new Date(+now-7*86400000-1)},now),false);
 for(const status of ["PENDING","REFUNDED","CANCELED"])assert.equal(svc.eligibleInvoice({...bill,status},now),false);
 assert.equal(svc.eligibleInvoice({...bill,paidAt:new Date(+now+1)},now),false);
 assert.equal(svc.eligibleInvoice({...bill,billing:"one_time"},now),false);
});
function fixture({invoice=bill,account={id:"student",role:"STUDENT",planActive:"PRO",planStartedAt:bill.paidAt,planExpiresAt:new Date("2030-01-01T00:00:00Z"),planPaidCents:bill.amountCents},newer=null}={}){
 const events=[],state={ticket:null,row:null,audit:events,messages:[],account:{...account}};
 const transaction={
  student:{findFirst:async({where})=>where.id==="student"?{id:"student"}:null,findUnique:async()=>({...state.account}),updateMany:async({data})=>{Object.assign(state.account,data);return {count:1}}},
  supportTicket:{count:async()=>0,create:async({data})=>{state.ticket={id:"ticket",status:"OPEN",assigneeId:null,...data};return state.ticket;},findMany:async({where})=>{assert.equal(where.subjectId,"student");assert.equal(where.createdBy,"student");return []},findUnique:async()=>({...state.ticket,refundRequest:state.row}),findFirst:async()=>({...state.ticket,refundRequest:state.row}),update:async({data})=>{Object.assign(state.ticket,data);return {...state.ticket,refundRequest:state.row}},updateMany:async({data})=>{Object.assign(state.ticket,data);return {count:1}}},
  supportMessage:{findMany:async()=>state.messages,create:async({data})=>{const item={id:"message-"+state.messages.length,...data};state.messages.push(item);return item;}},
  billingInvoice:{findMany:async({where})=>{assert.equal(where.accountId,"student");assert.deepEqual(where.refundRequest,{is:null});return [bill]},findFirst:async({where})=>where.id?.not?newer:where.accountId==="student"&&where.id==="invoice"?{...invoice,refundRequest:state.row}:null},
  refundRequest:{create:async({data})=>{state.row={id:"refund",status:"REQUESTED",invoice:bill,...data};return state.row;},findUnique:async({where})=>where.ticketId==="ticket"||where.id==="refund"?{...state.row,ticket:state.ticket}:null,updateMany:async({where,data})=>{assert.equal(where.status,state.row.status);Object.assign(state.row,data);return {count:1}}},
  staffAccess:{findUnique:async({where})=>({active:true,role:where.studentId==="admin"?"ADMIN":"SALES",roles:[where.studentId==="admin"?"ADMIN":"SALES"],student:{status:"ACTIVE",name:"Staff"}})},
  staffAudit:{create:async({data})=>events.push(data)}
 };
 return {db:{...transaction,$transaction:async fn=>fn(transaction)},state};
}
test("student may open own ticket, list own, submit only own confirmed eligible invoice once",async()=>{
 const {db,state}=fixture();
 assert.equal((await svc.listOwnSupport(db,"student",now)).eligibleInvoices.length,1);
 await assert.rejects(svc.createOwnTicket(db,"someone-else",{title:"Need help",description:"Question"}),{status:403});
 await svc.createOwnTicket(db,"student",{title:"Need help",description:"Question"});
 assert.equal(state.ticket.subjectId,"student");assert.equal(state.ticket.source,"STUDENT");
 await assert.rejects(svc.createOwnRefund(db,"student",{invoiceId:"wrong",reason:"Refund"},now),{status:404});
 await assert.rejects(svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund",amountCents:9000},now),{status:400});
 await svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund requested"},now);
 assert.equal(state.ticket.source,"REFUND");assert.equal(state.row.status,"REQUESTED");
 await assert.rejects(svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Second"},now),{status:409});
});
test("commercial must claim; required evidence or justification, only admin decides, invoice untouched",async()=>{
 const {db,state}=fixture();
 await svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund requested"},now);
 await assert.rejects(svc.decideRefund(db,admin,"ticket",{decision:"APPROVED",reason:"Approved"}),{status:409});
 const valid={commercialNote:"Conferi solicitação.",customerRequest:"Pediu estorno",evidence:[],noEvidenceReason:"Cliente não possui imagens."};
 await assert.rejects(svc.submitRefund(db,sales,"ticket",valid),{status:403});
 await assert.rejects(support.claimSupport(db,"other","ticket","CONTENT"),{status:403});
 await support.claimSupport(db,"sales","ticket","SALES");
 await assert.rejects(support.updateSupport(db,"sales","ticket",{status:"RESOLVED"},"SALES"),{status:409});
 await assert.rejects(svc.submitRefund(db,sales,"ticket",{...valid,noEvidenceReason:""}),{status:400});
 await assert.rejects(svc.submitRefund(db,sales,"ticket",{...valid,commercialNote:""}),{status:400});
 await assert.rejects(svc.submitRefund(db,sales,"ticket",{...valid,customerRequest:""}),{status:400});
 await assert.rejects(svc.refundDetail(db,{...sales,studentId:"other"},"ticket"),{status:403});
 await svc.submitRefund(db,sales,"ticket",valid);assert.equal(state.row.status,"PENDING_APPROVAL");
 await assert.rejects(svc.submitRefund(db,sales,"ticket",valid),{status:409});
 await assert.rejects(svc.decideRefund(db,sales,"ticket",{decision:"APPROVED",reason:"Approved"}),{status:403});
 assert.equal((await svc.refundDetail(db,admin,"ticket")).customerRequest,valid.customerRequest);
 await svc.decideRefund(db,admin,"ticket",{decision:"APPROVED",reason:"Pedido autorizado"});
 assert.equal(state.row.status,"APPROVED");assert.equal(state.ticket.status,"RESOLVED");assert.equal(bill.status,"CONFIRMED");assert.equal(state.account.planActive,"FREE");assert.equal(state.row.planCancellationStatus,"CANCELED");assert.equal(state.account.planExpiresAt,null);
 await assert.rejects(svc.decideRefund(db,admin,"ticket",{decision:"REJECTED",reason:"Again"}),{status:409});
 assert.ok(state.audit.some(x=>x.action==="SUBMIT_REFUND_APPROVAL"));assert.ok(state.audit.some(x=>x.action==="DECIDE_REFUND_APPROVAL"));
});
test("evidence rejects malformed, oversized, unsupported and spoofed images; valid PNG accepted",()=>{
 const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=";
 assert.equal(svc.normalizeEvidence([{mime:"image/png",name:"evidence.png",data:png}])[0].data,png);
 for(const evidence of [[{mime:"image/svg+xml",name:"x.svg",data:png}],[{mime:"image/jpeg",name:"x.jpg",data:png}],[{mime:"image/png",name:"x.png",data:"AAAA"}],[{mime:"image/png",name:"x.png",data:"A".repeat(1200000)}],Array(4).fill({mime:"image/png",name:"x.png",data:png})])assert.throws(()=>svc.normalizeEvidence(evidence),{status:400});
});

test("admin can claim, document and decide their own refund review without skipping approval or changing the invoice",async()=>{
 const {db,state}=fixture();
 await svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund requested"},now);
 const valid={commercialNote:"Conferi solicitação.",customerRequest:"Pediu estorno",evidence:[],noEvidenceReason:"Cliente não possui imagens."};
 await assert.rejects(svc.submitRefund(db,admin,"ticket",valid),{status:403});
 const claimed=await support.claimSupport(db,"admin","ticket","ADMIN");
 assert.equal(claimed.canSubmitRefund,true);
 await assert.rejects(support.claimSupport(db,"sales","ticket","SALES"),{status:409});
 await assert.rejects(svc.submitRefund(db,sales,"ticket",valid),{status:403});
 await assert.rejects(svc.submitRefund(db,admin,"ticket",{...valid,commercialNote:""}),{status:400});
 await svc.submitRefund(db,admin,"ticket",valid);
 assert.equal(state.row.status,"PENDING_APPROVAL");
 assert.equal(state.row.submittedBy,"admin");
 assert.equal(bill.status,"CONFIRMED");
 await svc.decideRefund(db,admin,"ticket",{decision:"REJECTED",reason:"Pedido não elegível"});
 assert.equal(state.row.status,"REJECTED");
 assert.equal(state.account.planActive,"PRO");
 assert.equal(state.row.reviewedBy,"admin");
 assert.equal(state.ticket.status,"RESOLVED");
 assert.equal(bill.status,"CONFIRMED");
});

test("a denied refund may be contested once, preserving history and requiring new administrative approval",async()=>{
 const {db,state}=fixture();
 await svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund requested"},now);
 await assert.rejects(svc.contestOwnRefund(db,"student","ticket",{reason:"I disagree with the decision."}),{status:409});
 const valid={commercialNote:"Conferi solicitação.",customerRequest:"Pediu estorno",evidence:[],noEvidenceReason:"Cliente não possui imagens."};
 await support.claimSupport(db,"admin","ticket","ADMIN");
 await svc.submitRefund(db,admin,"ticket",valid);
 await svc.decideRefund(db,admin,"ticket",{decision:"REJECTED",reason:"Motivo anterior"});
 await assert.rejects(svc.contestOwnRefund(db,"another","ticket",{reason:"I disagree with the decision."}),{status:403});
 await svc.contestOwnRefund(db,"student","ticket",{reason:"Tenho novos fatos para análise."});
 assert.equal(state.row.status,"REQUESTED");assert.equal(state.ticket.status,"OPEN");assert.equal(state.ticket.assigneeId,null);
 assert.equal(state.row.previousDecisionReason,"Motivo anterior");assert.equal(state.row.previousReview.commercialNote,valid.commercialNote);
 assert.equal(state.row.decisionReason,null);assert.equal(state.row.reviewedBy,null);assert.equal(state.row.submittedAt,null);assert.equal(bill.status,"CONFIRMED");
 await assert.rejects(svc.contestOwnRefund(db,"student","ticket",{reason:"Tenho novos fatos novamente."}),{status:409});
 await assert.rejects(svc.decideRefund(db,admin,"ticket",{decision:"APPROVED",reason:"Approved"}),{status:409});
 await support.claimSupport(db,"sales","ticket","SALES");await svc.submitRefund(db,sales,"ticket",valid);
 await svc.decideRefund(db,admin,"ticket",{decision:"APPROVED",reason:"Nova análise aprovada"});
 assert.equal(state.row.status,"APPROVED");assert.equal(state.row.previousDecisionReason,"Motivo anterior");assert.equal(bill.status,"CONFIRMED");
 assert.ok(state.audit.some(x=>x.action==="STUDENT_CONTEST_REFUND"));
});

test("approval only cancels the matching paid entitlement and preserves separately purchased plans",async()=>{
 const {db,state}=fixture({newer:{id:"later-invoice"}});
 await svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund requested"},now);
 await support.claimSupport(db,"admin","ticket","ADMIN");
 await svc.submitRefund(db,admin,"ticket",{commercialNote:"Conferi solicitação.",customerRequest:"Pediu estorno",evidence:[],noEvidenceReason:"Cliente não possui imagens."});
 await svc.decideRefund(db,admin,"ticket",{decision:"APPROVED",reason:"Pedido aprovado"});
 assert.equal(state.account.planActive,"PRO");assert.equal(state.row.planCancellationStatus,"DIFFERENT_TERM");assert.equal(bill.status,"CONFIRMED");
 const newer=fixture({account:{id:"student",role:"STUDENT",planActive:"PREMIUM",planStartedAt:new Date("2026-12-20T00:00:00Z"),planExpiresAt:new Date("2030-01-01T00:00:00Z"),planPaidCents:4490}});
 assert.equal((await svc.cancelPlanForRefund(newer.db,bill,now)).status,"DIFFERENT_TERM");
 const unknown=fixture({account:{id:"student",role:"STUDENT",planActive:"PRO",planExpiresAt:new Date("2030-01-01T00:00:00Z")}});
 assert.equal((await svc.cancelPlanForRefund(unknown.db,bill,now)).status,"NEEDS_REVIEW");
 assert.equal(unknown.state.account.planActive,"PRO");
});

test("new refund evidence goes to authenticated local media references only after assignment; legacy normalization unchanged",async()=>{
 const {db,state}=fixture();
 await svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund requested"},now);
 const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=";
 const input={commercialNote:"Conferi solicitação.",customerRequest:"Pediu estorno",evidence:[{name:"comprovante.png",mime:"image/png",data:png}]};
 let calls=0;
 const store={write:async(source,context)=>{calls++;assert.equal(source,"data:image/png;base64,"+png);assert.deepEqual(context,{kind:"evidence",scope:"staff",ownerId:"sales",relatedId:"ticket"});return {url:"/api/media/12345678-abcd-4abc-8abc-123456789abc",meta:{mime:"image/png"}};}};
 await assert.rejects(svc.submitRefund(db,sales,"ticket",input,store),{status:403});assert.equal(calls,0);
 await support.claimSupport(db,"sales","ticket","SALES");
 await svc.submitRefund(db,sales,"ticket",input,store);
 assert.equal(calls,1);
 assert.deepEqual(state.row.evidence,[{name:"Imagem adicional 1",mime:"image/png",url:"/api/media/12345678-abcd-4abc-8abc-123456789abc"}]);
});

test("credit refund within seven days is eligible but never changes a subscription",async()=>{const invoice={...bill,billing:"one_time",description:"Vestibule - tentativa avulsa (SANDBOX)",amountCents:500,paidAt:new Date(+now-6*86400000)};assert(svc.eligibleInvoice(invoice,now));assert.equal(svc.eligibleInvoice({...invoice,paidAt:new Date(+now-8*86400000)},now),false);assert.equal((await svc.cancelPlanForRefund({},invoice,now)).status,"NOT_APPLICABLE");});


test("essay support is a normal owned ticket with canonical title and no text in the audit",async()=>{
 const {db,state}=fixture();
 await svc.createOwnTicket(db,"student",{title:"REDACAO",description:"Dúvida sobre correção do tema de hoje."});
 assert.equal(state.ticket.title,"Redação e revisão");
 assert.equal(state.ticket.subjectId,"student");
 assert.equal(state.ticket.source,"STUDENT");
 assert.equal(state.audit[0].details.description,undefined);
 await assert.rejects(svc.createOwnTicket(db,"someone-else",{title:"Redação",description:"Dúvida"}),{status:403});
 await assert.rejects(svc.createOwnTicket(db,"student",{title:"Redação",description:"Dúvida",essayId:"other-student-essay"}),{status:400});
});


test("student can attach private images to refund request and commercial can explicitly reuse without copying bytes",async()=>{
 const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),{createMediaStore}=require("../src/services/LocalMediaService");
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"refund-evidence-qa-")),store=createMediaStore({root});
 const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=";
 try{
  const {db,state}=fixture();
  await svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund requested",attachments:[{name:"private_name.png",mime:"image/png",data:png}]},now,store);
  assert.equal(state.ticket.attachments.length,1);const img=state.ticket.attachments[0];assert.equal(img.name,"Imagem 1");assert.ok(!JSON.stringify(state.ticket).includes(png));assert.ok(!JSON.stringify(state.audit).includes(png));
  await support.claimSupport(db,"sales","ticket","SALES");
  assert.equal((await svc.refundDetail(db,sales,"ticket")).customerEvidence[0].url,img.url);
  await svc.submitRefund(db,sales,"ticket",{commercialNote:"Conferi solicitação.",customerRequest:"Pediu estorno",evidence:[],useTicketEvidence:true,noEvidenceReason:""},store);
  assert.equal(state.row.evidence[0].url,img.url);assert.equal(state.row.status,"PENDING_APPROVAL");
  await assert.rejects(svc.decideRefund(db,sales,"ticket",{decision:"APPROVED",reason:"No authority"}),{status:403});
  await svc.decideRefund(db,admin,"ticket",{decision:"REJECTED",reason:"Pedido não aprovado"});
  await svc.contestOwnRefund(db,"student","ticket",{reason:"Solicito revisão baseada em nova evidência",attachments:[{name:"another.png",mime:"image/png",data:png}]},store);
  assert.equal(state.messages.length,1);assert.equal(state.messages[0].attachments[0].stage,"APPEAL");assert.equal(state.row.status,"REQUESTED");
 }finally{assert.ok(root.startsWith(os.tmpdir()));await fs.rm(root,{recursive:true,force:true});}
});

test("one-step approval dispatches once after commit, requires confirmation, and preserves failure visibility",async()=>{
 const run=async(failure=false)=>{
  const {db,state}=fixture();
  await svc.createOwnRefund(db,"student",{invoiceId:"invoice",reason:"Refund requested"},now);
  await support.claimSupport(db,"sales","ticket","SALES");
  await svc.submitRefund(db,sales,"ticket",{commercialNote:"Conferi solicitação.",customerRequest:"Pediu estorno",evidence:[],noEvidenceReason:"Cliente não possui imagens."});
  state.row.invoice={...state.row.invoice,updatedAt:now};
  const input={decision:"APPROVED",reason:"Pedido autorizado",confirmed:true,amountCents:2490,expectedUpdatedAt:now.toISOString()};
  let sent=0;
  const options={requestGateway:async(_db,actor,invoice,payload)=>{
   sent++;
   assert.equal(actor.studentId,"admin");assert.equal(invoice,"invoice");assert.equal(payload.amountCents,2490);assert.equal(payload.expectedUpdatedAt,now.toISOString());
   assert.equal(state.row.status,"APPROVED");assert.equal(state.account.planActive,"FREE");
   if(failure)throw Error("simulated provider timeout");
   return {status:"PROCESSING",message:"Aguardando confirmação"};
  }};
  await assert.rejects(svc.decideAndDispatchRefund(db,sales,"ticket",input,options),{status:403});
  await assert.rejects(svc.decideAndDispatchRefund(db,admin,"ticket",{...input,confirmed:false},options),{status:400});
  await assert.rejects(svc.decideAndDispatchRefund(db,admin,"ticket",{...input,amountCents:1},options),{status:409});
  await assert.rejects(svc.decideAndDispatchRefund(db,admin,"ticket",{...input,expectedUpdatedAt:new Date(+now-1).toISOString()},options),{status:409});
  assert.equal(sent,0);assert.equal(state.row.status,"PENDING_APPROVAL");
  const result=await svc.decideAndDispatchRefund(db,admin,"ticket",input,options);
  assert.equal(result.financial.status,failure?"UNCONFIRMED":"PROCESSING");assert.equal(sent,1);assert.equal(state.row.invoice.status,"CONFIRMED");
  assert.equal(state.audit.at(-1).action,"SUPPORT_REFUND_DISPATCH_RESULT");
  await assert.rejects(svc.decideAndDispatchRefund(db,admin,"ticket",input,options),{status:409});assert.equal(sent,1);
 };
 await run();await run(true);
});
