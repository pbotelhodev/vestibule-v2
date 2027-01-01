const test=require("node:test");
const assert=require("node:assert/strict");
const service=require("../src/services/InstitutionAccountService");
const profile={seatLimit:20,moduleIds:["simulados","simulados_proprios"],planStatus:"ACTIVE",planStartsAt:new Date(Date.now()-86400000),planEndsAt:new Date(Date.now()+86400000),billingCycle:"monthly",pricePerStudentCents:1800};
const proposal={seatLimit:25,moduleIds:["simulados","simulados_proprios","simulados_vestibule"],requestReason:"Nova turma"};
test("contract addendum adds modules without changing the enrollment forecast",()=>{
 assert.deepEqual(service.validateRequest(proposal,profile),{...proposal,seatLimit:20,moduleIds:["simulados","simulados_vestibule","simulados_proprios"]});
 for(const bad of [{...proposal,seatLimit:25,moduleIds:profile.moduleIds},{...proposal,moduleIds:["simulados","simulados_vestibule"]},{...proposal,seatLimit:20,moduleIds:profile.moduleIds},{...proposal,pricePerStudentCents:0},{...proposal,requestReason:" "},{...proposal,moduleIds:["redacao"]}])assert.throws(()=>service.validateRequest(bad,profile),{status:400});
 assert.throws(()=>service.validateRequest(proposal,{...profile,planStatus:"ENDED"}),{status:409});
});
test("legacy simulados implicit BOTH is preserved and cannot be reduced",()=>{
 const legacy={...profile,moduleIds:["simulados"]};
 assert.deepEqual(service.effectiveModules(legacy.moduleIds),["simulados","simulados_vestibule","simulados_proprios"]);
 assert.throws(()=>service.validateRequest({...proposal,moduleIds:["simulados","simulados_proprios"]},legacy),{status:400});
});
test("institution contact payload permits only validated contact fields, requiring optimistic version",()=>{
 assert.deepEqual(service.normalizeContact({version:null,phone:"(38) 99999-0000",city:" Montes Claros / MG ",responsibleName:" Maria Silva "}),{version:null,values:{city:"Montes Claros / MG",phone:"38999990000",responsibleName:"Maria Silva"}});
 for(const input of [{phone:"38998887777"},{version:null,cnpj:"00112233000155"},{version:null,institutionCode:"otherschool"},{version:null,pricePerStudentCents:0},{version:null,phone:"abc"},{version:"nope",city:"Cidade"},{version:null}])assert.throws(()=>service.normalizeContact(input),{status:400});
});
test("contract approval requires global admin and explicit negotiated terms before DB access",async()=>{
 const admin={studentId:"admin",active:true,role:"ADMIN",roles:["ADMIN"]};
 await assert.rejects(()=>service.applyAddendum({},null,{...admin,role:"SALES",roles:["SALES"]},{confirmContract:true,pricePerStudentCents:1800}),{status:403});
 for(const input of [{},{confirmContract:false,pricePerStudentCents:1800},{confirmContract:true},{confirmContract:true,pricePerStudentCents:-100},{confirmContract:true,pricePerStudentCents:"1800"}])await assert.rejects(()=>service.applyAddendum({},null,admin,input),{status:400});
});
test("institution account routes reject teachers and unrelated roles",()=>{
 const router=require("../src/routes/InstitutionAccountRoute");
 for(const layer of router.stack.filter(l=>l.route)){
  for(const role of ["ADMIN","MANAGER","TEACHER","STUDENT"]){
   let passed=false,status=200;
   layer.route.stack[0].handle({member:{id:"m",institutionId:"i",active:true,role},institution:{id:"i",status:"ACTIVE"}},{status(code){status=code;return this;},json(){}},()=>{passed=true;});
   assert.equal(passed,(["/account/code","/trial/selection"].includes(layer.route.path)?["ADMIN"]:["ADMIN","MANAGER"]).includes(role));assert.equal(status,passed?200:403);
  }
 }
});

test("only the active school master can rename the school, preserving exact school ID",async()=>{
 const school={id:"school",name:"School",institutionCode:"old-school",status:"ACTIVE",role:"INSTITUTION",deletedAt:null};
 const candidate={id:"master",institutionId:"school",role:"ADMIN",isMaster:true,active:true,email:"master@example.invalid",passwordHash:"test"};
 let member=candidate,changed=null,studentChange=null,audits=[];
 const tx={institutionTeamMember:{findFirst:async()=>member},student:{findFirst:async q=>q.where.id==="school"?school:null,findMany:async()=>[{id:"school"}],findUnique:async()=>school,count:async()=>1,updateMany:async q=>{studentChange=q;return {count:2};},update:async q=>{changed=q;return {...school,...q.data};}},institutionProfile:{findUnique:async()=>null},institutionSession:{deleteMany:async()=>{}},staffAudit:{create:async q=>audits.push(q.data)}};
 const db={$transaction:async fn=>fn(tx)};
 const actor={id:"master",institutionId:"school"};
 member={...candidate,isMaster:false};await assert.rejects(()=>service.changeCode(db,actor,{institutionCode:"new-school",currentCode:"old-school"}),{status:403});assert.equal(changed,null);
 member=candidate;await assert.rejects(()=>service.changeCode(db,actor,{institutionCode:"new-school",currentCode:"wrong-school"}),{status:409});
 const result=await service.changeCode(db,actor,{institutionCode:"new-school",currentCode:"old-school"});
 assert.deepEqual(result,{institutionCode:"new-school",changed:true});assert.equal(changed.where.id,"school");assert.equal(studentChange.data.institutionCode,"new-school");assert.equal(audits.at(-1).details.actorInstitutionMemberId,"master");
});

test("aditivo registra somente os contatos da escola e do solicitante",()=>{const data=service.addendumContact({institution:{name:"Escola",institutionCode:"escola",email:"escola@example.invalid"},member:{name:"Gestor",role:"MANAGER",email:"gestor@example.invalid",phone:"38999990000",passwordHash:"must-not-leak"}},{cnpj:"12345678000100",city:"MOC / MG",responsibleName:"Responsável",phone:"3833334444",pricePerStudentCents:123}); assert.equal(data.school.phone,"3833334444");assert.equal(data.school.email,"escola@example.invalid");assert.equal(data.requester.email,"gestor@example.invalid");assert.equal(data.requester.phone,"38999990000");assert.equal(data.requester.passwordHash,undefined);assert.equal(data.school.pricePerStudentCents,undefined);});
