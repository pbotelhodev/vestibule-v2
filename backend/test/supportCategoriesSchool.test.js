const test=require("node:test"),assert=require("node:assert/strict");
const taxonomy=require("../src/services/supportCategories"),student=require("../src/services/StudentSupportService"),staff=require("../src/services/StaffSupportService");
const {pathToFileURL}=require("node:url"),path=require("node:path");
test("support taxonomy is identical in browser and server and keeps all original subjects",async()=>{
 const frontend=await import(pathToFileURL(path.resolve(__dirname,"../../frontend/src/services/supportCategories.js")));
 assert.deepEqual(frontend.supportCategories,taxonomy.entries);
 assert.equal(taxonomy.entries.length,25);
 assert.equal(new Set(taxonomy.entries.map(c=>c.id)).size,25);
 for(const title of ["Acesso à conta","Dados do perfil","Assinatura e cobrança","Análise de estorno","Simulados e resultados","Redação e revisão","Ranking e benefícios","Vínculo institucional","Problema técnico","Dúvidas e orientações","Sugestão","Outros"])assert.ok(frontend.supportSubjects.includes(title));
 for(const category of taxonomy.entries){assert.equal(taxonomy.canonicalSupportTitle(category.label.toUpperCase()),category.label);assert.ok(taxonomy.supportCategoryFilter(category.id).title.in.includes(category.label));}
 assert.equal(taxonomy.canonicalSupportTitle("REDACAO"),"Redação e revisão");
 assert.equal(taxonomy.canonicalSupportTitle("Assunto legado livre"),"Assunto legado livre");
 assert.equal(frontend.supportCategoryTitle("REDACAO","ESCOLA"),"Redação e revisão");
 assert.equal(frontend.supportCategoryTitle("ESTORNO","ESCOLA"),"");
});
test("school support lists only the account's ordinary tickets, with no invoices or refund data",async()=>{
 let where,select;const db={student:{findFirst:async()=>({id:"school-student"})},supportTicket:{findMany:async q=>{where=q.where;select=q.select;assert.equal(q.skip,30);return [{id:"t1"}];},count:async q=>{assert.deepEqual(q.where,where);return 1;}}};
 const r=await student.listOwnSchoolSupport(db,"school-student",{page:2});
 assert.deepEqual(where,{subjectId:"school-student",createdBy:"school-student",source:"STUDENT"});assert.equal(select.refundRequest,false);assert.equal(r.eligibleInvoices,undefined);assert.equal(r.page,2);
});
test("school support creation accepts only school categories and retains ordinary ticket ownership",async()=>{
 let data;const tx={student:{findFirst:async()=>({id:"school-student"})},supportTicket:{count:async()=>0,create:async q=>{data=q.data;return {id:"school-ticket",...data};}},staffAudit:{create:async()=>{}}};
 const db={$transaction:async fn=>fn(tx)};
 await student.createOwnSchoolTicket(db,"school-student",{title:"REDACAO",description:"Dúvida sobre a avaliação"});assert.equal(data.title,"Redação e revisão");assert.equal(data.createdBy,"school-student");assert.equal(data.subjectId,"school-student");
 for(const title of ["Assinatura e cobrança","Análise de estorno","Tentativas e exclusões","Equipe e permissões institucionais","Assunto arbitrário"])await assert.rejects(student.createOwnSchoolTicket(db,"school-student",{title,description:"Teste"}),{status:400});
});
test("school ticket message gate prevents other owner or non-student ticket",async()=>{
 let lookup;const db={student:{findFirst:async()=>({id:"school-student"})},supportTicket:{findFirst:async q=>{lookup=q.where;return q.where.id==="own"?{id:"own"}:null;}}};
 await student.assertOwnSchoolSupportTicket(db,"school-student","own");assert.deepEqual(lookup,{id:"own",subjectId:"school-student",createdBy:"school-student",source:"STUDENT"});
 await assert.rejects(student.assertOwnSchoolSupportTicket(db,"school-student","other"),{status:404});
});
test("school route excludes refund operations and requires matching approved school identity",()=>{
 const router=require("../src/routes/SchoolStudentSupportRoute"),gate=router.stack.find(r=>r.handle.name==="schoolOnly").handle;
 const approve={institutionCode:"escola-a",studentType:"INSTITUTIONAL",schoolProfilePending:false};
 for(const [tenant,user,accepted] of [["escola-a",approve,true],["escola-b",approve,false],[null,approve,false],["escola-a",{...approve,schoolProfilePending:true},false],["escola-a",{...approve,studentType:"PERSONAL"},false]]){
  let next=false,status;gate({tenantCode:tenant,user},{status(v){status=v;return this;},json(){}},()=>next=true);assert.equal(next,accepted);if(!accepted)assert.equal(status,403);
 }
 assert.deepEqual(router.stack.filter(x=>x.route).map(x=>x.route.path),["/","/","/:id/messages","/:id/messages"]);
});
test("staff filtering supports all canonical categories without bypassing assignment or roles",async()=>{
 let where;const db={supportTicket:{findMany:async q=>{where=q.where;return [];},count:async()=>0}};
 await staff.listSupport(db,{category:"PEDAGOGICO",assignment:"mine"},"SALES","agent");assert.equal(where.assigneeId,"agent");assert.ok(where.title.in.includes("Diagnósticos e relatórios pedagógicos"));assert.ok(where.AND[0].OR.some(o=>o.assigneeId==="agent"));
 await assert.rejects(staff.listSupport(db,{category:"PRIVATE"},"SALES","agent"),{status:400});await assert.rejects(staff.listSupport(db,{category:"REDACAO"},"CONTENT","agent"),{status:403});
});
