const test=require("node:test"),assert=require("node:assert/strict");
const {schoolOnlyPolicy,personalOnlyPolicy,simulationScopeWhere,simulationEntitlement}=require("../src/services/institutionContract");
const student={id:"s",role:"STUDENT",status:"ACTIVE",studentType:"INSTITUTIONAL",institutionCode:"school",planActive:"PREMIUM",planExpiresAt:new Date("2200-01-01")};
const profile={moduleIds:["simulados","simulados_proprios"],planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01")};
function dbFor(p=profile){return {institutionMembershipRequest:{findMany:async()=>[{institutionId:"school-id"}]},institutionProfile:{findUnique:async()=>p},institutionSimulation:{findUnique:async()=>null}};}
const own={id:"own",ownerInstitutionId:"school-id",requiredPlan:"PREMIUM"};
const other={id:"other",ownerInstitutionId:"other-school",requiredPlan:"FREE"};
const globalExam={id:"global",ownerInstitutionId:null,requiredPlan:"PREMIUM"};
test("school-only contract never borrows the student's paid personal plan",async()=>{
 const db=dbFor(),policy=await schoolOnlyPolicy(db,student);
 assert.equal(policy.mode,"OWN");assert.equal(policy.personalPlan,"free");
 assert.deepEqual(simulationScopeWhere(policy),{OR:[{ownerInstitutionId:"school-id"},{ownerInstitutionId:null,institutions:{some:{institutionId:"school-id"}}}]});
 assert.deepEqual(await simulationEntitlement(db,policy,own),{allowed:true,institutionId:"school-id"});
 for(const exam of [other,globalExam])assert.equal((await simulationEntitlement(db,policy,exam)).allowed,false);
 const individual=personalOnlyPolicy(db,student);
 assert.equal(individual.personalPlan,"premium");assert.deepEqual(simulationScopeWhere(individual),{ownerInstitutionId:null});
 assert.equal((await simulationEntitlement(db,individual,own)).allowed,false);
 assert.deepEqual(await simulationEntitlement(db,individual,globalExam),{allowed:true,institutionId:null});
});
test("school-funded platform content always records school scope, not personal plan",async()=>{
 const db=dbFor({...profile,moduleIds:["simulados","simulados_vestibule","simulados_proprios"]});
 const policy=await schoolOnlyPolicy(db,student);
 assert.equal(policy.mode,"BOTH");
 assert.deepEqual(await simulationEntitlement(db,policy,globalExam),{allowed:true,institutionId:"school-id"});
 assert.equal((await simulationEntitlement(db,policy,other)).allowed,false);
});
test("proposal or expired contract gives no school access while personal plan stays intact",async()=>{
 for(const status of ["PROPOSED","SUSPENDED"]){
  const db=dbFor({...profile,planStatus:status});const policy=await schoolOnlyPolicy(db,student);
  assert.deepEqual(simulationScopeWhere(policy),{id:{in:[]}});
  assert.equal((await simulationEntitlement(db,policy,own)).allowed,false);
  assert.equal((await simulationEntitlement(db,policy,globalExam)).allowed,false);
  assert.equal((await simulationEntitlement(db,personalOnlyPolicy(db,student),globalExam)).allowed,true);
 }
});

test("student overview exposes availability rather than commercial contract information",async()=>{
 const {overview}=require("../src/services/SchoolStudentService");
 const db={student:{findMany:async()=>[{id:"school-id",name:"Test school",institutionCode:"school",status:"ACTIVE",deletedAt:null}]},institutionMembershipRequest:{findFirst:async()=>({id:"link"})},institutionProfile:{findUnique:async()=>({...profile,planStatus:"PROPOSED",monthlyPriceCents:1590,brandColor:"teal"})},attempt:{findMany:async()=>[]}};
 const result=await overview(db,student,"school");
 assert.equal(result.status,"APPROVED");assert.equal(result.learningAvailable,false);assert.equal(result.reportsAvailable,false);
 for(const field of ["contractActive","moduleIds","modules","source","planStatus","planStartsAt","planEndsAt","monthlyPriceCents"])assert.equal(Object.hasOwn(result,field),false,field);
 assert.deepEqual(result.catalog,[]);
});

test("school catalog identifies source and teacher without leaking identities from other schools",async()=>{
 const {presentSchoolCatalog}=require("../src/services/SchoolStudentService");
 const db={simulation:{findMany:async({where})=>{assert.equal(where.ownerInstitutionId,"school-id");return [{id:"own",createdByInstitutionMemberId:"teacher"}]}},institutionTeamMember:{findMany:async({where})=>{assert.equal(where.institutionId,"school-id");return [{id:"teacher",name:"Professor Teste",role:"TEACHER",isMaster:false}]}}};
 const rows=[{id:"own",publicId:"own-p",title:"Matemática",privateSchoolExam:true,questions:[{}]},{id:"global",publicId:"global-p",title:"ENEM",privateSchoolExam:false,questions:[]}];
 const items=await presentSchoolCatalog(db,{id:"school-id",name:"Escola Teste"},rows,new Set(["own"]));
 assert.equal(items[0].origin,"Simulado · Escola Teste");assert.equal(items[0].authorName,"Professor Teste");assert.equal(items[0].authorRole,"Professor(a)");assert.equal(items[0].completed,true);assert.equal(items[1].origin,"Simulado Vestibule");assert.equal(items[1].authorName,"Equipe Vestibule");assert.equal(Object.hasOwn(items[0],"createdByInstitutionMemberId"),false);
});