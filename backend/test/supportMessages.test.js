const test=require("node:test");
const assert=require("node:assert/strict");
const messages=require("../src/services/SupportMessageService");
const tickets=require("../src/services/StaffSupportService");

function fixture({source="STUDENT",status="IN_PROGRESS",assigneeId="agent",studentResponse=null}={}){
 const ticket={id:"ticket",source,status,assigneeId,subjectId:"student",createdBy:"student",studentResponse,priority:"NORMAL"};
 const state={ticket,rows:[],audits:[],failTouch:false,studentActive:true,staffActive:true};
 const subset=(row,select)=>Object.fromEntries(Object.keys(select).map(key=>[key,row[key]]));
 const matches=(where)=>where.id===ticket.id&&(!where.subjectId||where.subjectId===ticket.subjectId)&&(!where.createdBy||where.createdBy===ticket.createdBy)&&(!where.source||where.source.in.includes(ticket.source));
 const db={
  student:{findFirst:async({where})=>where.id==="student"||where.id==="stranger"?(state.studentActive?{id:where.id}:null):null},
  staffAccess:{findUnique:async({where})=>({active:state.staffActive,removedAt:null,roles:[where.studentId==="admin"?"ADMIN":"SALES"],student:{status:"ACTIVE",name:"Staff"}})},
  supportTicket:{
   findFirst:async({where})=>matches(where)?{...ticket}:null,
   updateMany:async({where,data})=>{
    if(state.failTouch||!matches(where)||ticket.status!==where.status||("assigneeId" in where&&ticket.assigneeId!==where.assigneeId))return {count:0};
    Object.assign(ticket,data);return {count:1};
   },
   update:async({where,data})=>{assert.ok(matches(where));Object.assign(ticket,data);return {...ticket}}
  },
  supportMessage:{
   findMany:async({where,select,orderBy})=>{assert.equal(where.ticketId,ticket.id);assert.deepEqual(orderBy,[{createdAt:"asc"},{id:"asc"}]);return state.rows.map(row=>subset(row,select))},
   findFirst:async({where,select})=>{const row=state.rows.find(r=>r.ticketId===where.ticketId&&r.authorType===where.authorType);return row?subset(row,select):null},
   create:async({data,select})=>{const row={id:"message-"+(state.rows.length+1),createdAt:new Date(),...data};state.rows.push(row);return subset(row,select)}
  },
  staffAudit:{create:async({data})=>state.audits.push(data)},
  $transaction:async(fn,options)=>{assert.equal(options.isolationLevel,"Serializable");return fn(db)}
 };
 return {db,state};
}

test("open/pending ticket appends student and assigned staff replies without overwriting any prior reply",async()=>{
 const {db,state}=fixture({status:"OPEN",assigneeId:null,studentResponse:"Resposta antiga"});
 assert.equal((await messages.listOwnMessages(db,"student","ticket")).canReply,true);
 assert.equal((await messages.listStaffMessages(db,"agent","SALES","ticket")).canReply,false);
 const first=await messages.createOwnMessage(db,"student","ticket",{body:" Mais informações. "});
 assert.equal(first.authorType,"STUDENT");
 assert.equal(first.body,"Mais informações.");
 assert.equal(first.authorId,undefined);
 await assert.rejects(messages.createStaffMessage(db,"agent","SALES","ticket",{body:"Antes de assumir"}),{status:403});
 state.ticket.status="IN_PROGRESS";state.ticket.assigneeId="agent";
 const second=await messages.createStaffMessage(db,"agent","SALES","ticket",{body:"Analisando."});
 await messages.createOwnMessage(db,"student","ticket",{body:"Segue outra informação."});
 await messages.createStaffMessage(db,"agent","SALES","ticket",{body:"Obrigado pela informação."});
 const {messages:history,canReply,status}=await messages.listOwnMessages(db,"student","ticket");
 assert.deepEqual(history.map(m=>m.body),["Mais informações.","Analisando.","Segue outra informação.","Obrigado pela informação."]);
 assert.deepEqual(history.map(m=>m.authorType),["STUDENT","STAFF","STUDENT","STAFF"]);
 assert.ok(history.every(m=>m.authorId===undefined));
 assert.equal(canReply,true);assert.equal(status,"IN_PROGRESS");assert.equal(state.ticket.studentResponse,"Resposta antiga");
 assert.equal(second.authorType,"STAFF");assert.equal(state.audits.length,4);
 assert.ok(state.audits.every(a=>a.details.messageId&&a.targetId==="ticket"&&a.details.body===undefined));
});

test("ownership and live permission are enforced; other collaborators cannot read or append",async()=>{
 const {db,state}=fixture();
 await assert.rejects(messages.listOwnMessages(db,"stranger","ticket"),{status:404});
 await assert.rejects(messages.createOwnMessage(db,"stranger","ticket",{body:"Spoof"}),{status:404});
 await assert.rejects(messages.listOwnMessages(db,"student","another-ticket"),{status:404});
 await assert.rejects(messages.listStaffMessages(db,"other","SALES","ticket"),{status:404});
 assert.equal((await messages.listStaffMessages(db,"admin","ADMIN","ticket")).canReply,false);
 await assert.rejects(messages.createStaffMessage(db,"other","SALES","ticket",{body:"Unauthorized"}),{status:404});
 await assert.rejects(messages.createStaffMessage(db,"admin","ADMIN","ticket",{body:"Admin bypass"}),{status:403});
 await assert.rejects(messages.listStaffMessages(db,"agent","CONTENT","ticket"),{status:403});
 state.staffActive=false;
 await assert.rejects(messages.createStaffMessage(db,"agent","SALES","ticket",{body:"Disabled staff"}),{status:403});
 state.studentActive=false;
 await assert.rejects(messages.listOwnMessages(db,"student","ticket"),{status:403});
 assert.equal(state.rows.length,0);
});

test("resolved tickets retain read-only history and a simultaneous close prevents a late write",async()=>{
 const {db,state}=fixture();
 await messages.createOwnMessage(db,"student","ticket",{body:"Open question."});
 state.failTouch=true;
 await assert.rejects(messages.createStaffMessage(db,"agent","SALES","ticket",{body:"Race"}),{status:409});
 assert.equal(state.rows.length,1);
 state.failTouch=false;
 state.ticket.status="RESOLVED";
 assert.equal((await messages.listOwnMessages(db,"student","ticket")).canReply,false);
 assert.equal((await messages.listStaffMessages(db,"agent","SALES","ticket")).canReply,false);
 await assert.rejects(messages.createOwnMessage(db,"student","ticket",{body:"Late question"}),{status:409});
 await assert.rejects(messages.createStaffMessage(db,"agent","SALES","ticket",{body:"Late response"}),{status:409});
 assert.equal((await messages.listOwnMessages(db,"student","ticket")).messages.length,1);
});

test("message content is validated and caller cannot set author, ticket, status or timestamp",async()=>{
 const {db,state}=fixture();
 for(const payload of [{body:" "},{body:7},{body:"x".repeat(4001)},{body:"x\u0000"},{body:"test",authorType:"STAFF"},{body:"x",createdAt:new Date()},{body:"x",ticketId:"other"},null,[]]){
   await assert.rejects(messages.createOwnMessage(db,"student","ticket",payload),{status:400});
 }
 assert.equal(state.rows.length,0);
});

test("staff-created internal tickets remain invisible to student and refund messages use existing approval workflow",async()=>{
 const internal=fixture({source:"STAFF"});
 await assert.rejects(messages.listOwnMessages(internal.db,"student","ticket"),{status:404});
 await messages.createStaffMessage(internal.db,"agent","SALES","ticket",{body:"Anotação de atendimento"});
 assert.equal((await messages.listStaffMessages(internal.db,"agent","SALES","ticket")).messages.length,1);
 const refund=fixture({source:"REFUND"});refund.state.ticket.refundRequest={status:"REQUESTED"};
 await messages.createOwnMessage(refund.db,"student","ticket",{body:"Mais informações de estorno"});
 await messages.createStaffMessage(refund.db,"agent","SALES","ticket",{body:"Recebido"});
 await assert.rejects(tickets.updateSupport(refund.db,"agent","ticket",{status:"RESOLVED"},"SALES"),{status:409});
 assert.equal(refund.state.ticket.refundRequest.status,"REQUESTED");
});

test("ordinary close requires staff response, and legacy PATCH replies are appended rather than overwritten",async()=>{
 const {db,state}=fixture();
 await messages.createOwnMessage(db,"student","ticket",{body:"Ainda aguardo."});
 await assert.rejects(tickets.updateSupport(db,"agent","ticket",{status:"RESOLVED"},"SALES"),{status:409});
 await messages.createStaffMessage(db,"agent","SALES","ticket",{body:"Problema resolvido."});
 const item=await tickets.updateSupport(db,"agent","ticket",{status:"RESOLVED"},"SALES");
 assert.equal(item.status,"RESOLVED");assert.equal(item.canEdit,false);
 const history=await messages.listOwnMessages(db,"student","ticket");
 assert.equal(history.messages.length,2);assert.equal(history.canReply,false);
 const legacy=fixture({studentResponse:"Primeira resposta"});
 await tickets.updateSupport(legacy.db,"agent","ticket",{studentResponse:"Novo retorno."},"SALES");
 assert.equal(legacy.state.ticket.studentResponse,"Primeira resposta");
 assert.equal(legacy.state.rows[0].body,"Novo retorno.");
 assert.equal((await tickets.updateSupport(legacy.db,"agent","ticket",{status:"RESOLVED"},"SALES")).status,"RESOLVED");
});


test("institution portal ticket original is protected and staff must reply before closing",async()=>{
 const {db,state}=fixture({source:"INSTITUTION_PORTAL"});
 await assert.rejects(messages.listOwnMessages(db,"student","ticket"),{status:404});
 await assert.rejects(tickets.updateSupport(db,"agent","ticket",{title:"Changed"},"SALES"),{status:409});
 await assert.rejects(tickets.updateSupport(db,"agent","ticket",{status:"RESOLVED"},"SALES"),{status:409});
 await messages.createStaffMessage(db,"agent","SALES","ticket",{body:"Retorno à instituição."});
 assert.equal((await tickets.updateSupport(db,"agent","ticket",{status:"RESOLVED"},"SALES")).status,"RESOLVED");
 assert.equal(state.rows[0].authorType,"STAFF");
});
