const test=require("node:test"),assert=require("node:assert/strict");
const {normalizeContractModules,simulationSource,institutionSimulationPolicy,simulationScopeWhere,canUseInstitutionSimulation,simulationEntitlement}=require("../src/services/institutionContract");
const {profilePatch}=require("../src/services/StaffInstitutionService");
const {findSimulationCatalog,findSimulationExam}=require("../src/services/SimulationService");
const admin={studentId:"admin",active:true,role:"ADMIN",roles:["ADMIN"]};
const now=new Date("2027-06-15T12:00:00Z");
const student={id:"student-1",role:"STUDENT",status:"ACTIVE",studentType:"INSTITUTIONAL",institutionCode:"school",planActive:"FREE"};
const active={moduleIds:["simulados","simulados_proprios"],planStatus:"ACTIVE",planStartsAt:new Date("2027-01-01"),planEndsAt:new Date("2028-01-01")};
function fake({memberships=[{institutionId:"institution-1"}],profile=active,assigned=["exam-1"]}={}){
 const calls=[];
 const db={
  institutionMembershipRequest:{findMany:async q=>{calls.push(["membership",q]);return memberships;}},
  institutionProfile:{findUnique:async q=>{calls.push(["profile",q]);return profile;}},
  institutionSimulation:{findUnique:async q=>{calls.push(["association",q]);return assigned.includes(q.where.institutionId_simulationId.simulationId)?{simulationId:q.where.institutionId_simulationId.simulationId}:null;}},
 };
 return {db,calls};
}
test("institution contract modules validate options, reject orphan sources and preserve legacy contracts",()=>{
 assert.deepEqual(normalizeContractModules(["simulados_proprios","redacao","simulados"]),["simulados","redacao","simulados_proprios"]);
 assert.throws(()=>normalizeContractModules(["simulados_vestibule"]),{status:400});
 assert.throws(()=>normalizeContractModules(["simulados","simulados"]),{status:400});
 assert.throws(()=>normalizeContractModules(["simulados","unknown"]),{status:400});
 assert.equal(simulationSource([]),"NONE");
 assert.equal(simulationSource(["simulados"]),"BOTH");
 assert.equal(simulationSource(["simulados","simulados_vestibule"]),"PLATFORM");
 assert.equal(simulationSource(["simulados","simulados_proprios"]),"OWN");
 assert.equal(simulationSource(["simulados","simulados_vestibule","simulados_proprios"]),"BOTH");
 assert.deepEqual(profilePatch(admin,{planStatus:"PROPOSED",moduleIds:[]},{moduleIds:["simulados_proprios","simulados"]}),{moduleIds:["simulados","simulados_proprios"]});
});
test("institution policy requires approved membership for exact active school and contract in force",async()=>{
 const {db,calls}=fake();
 const policy=await institutionSimulationPolicy(db,student,now);
 assert.deepEqual(policy,{mode:"OWN",institutionId:"institution-1",personalPlan:"free"});
 assert.deepEqual(calls[0][1].where,{studentId:"student-1",status:"APPROVED",institution:{role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:{equals:"school",mode:"insensitive"}}});
 assert.deepEqual(calls[1][1].where,{institutionId:"institution-1"});
 assert.deepEqual(simulationScopeWhere(policy),{OR:[{ownerInstitutionId:"institution-1"},{ownerInstitutionId:null,institutions:{some:{institutionId:"institution-1"}}}]});
 assert.equal(await canUseInstitutionSimulation(db,policy,{id:"exam-1",requiredPlan:"PREMIUM",ownerInstitutionId:null}),true);
 assert.equal(await canUseInstitutionSimulation(db,policy,{id:"exam-2",requiredPlan:"FREE",ownerInstitutionId:null}),false);
 assert.deepEqual(await simulationEntitlement(db,policy,{id:"private",ownerInstitutionId:"institution-1"}),{allowed:true,institutionId:"institution-1"});
 assert.equal((await simulationEntitlement(db,policy,{id:"private",ownerInstitutionId:"other"})).allowed,false);
 assert.equal((await institutionSimulationPolicy(fake({memberships:[]}).db,student,now)).mode,"PERSONAL");
 assert.equal((await institutionSimulationPolicy(fake({memberships:[{institutionId:"a"},{institutionId:"b"}]}).db,student,now)).mode,"PERSONAL");
 for(const profile of [null,{...active,planStatus:"PROPOSED"},{...active,planStatus:"SUSPENDED"},{...active,planStartsAt:new Date("2027-07-01")},{...active,planEndsAt:new Date("2027-06-01")}])assert.equal((await institutionSimulationPolicy(fake({profile}).db,student,now)).mode,"PERSONAL");
});
test("personal subscription and independent students retain personal catalog; none denies institutional simulations",async()=>{
 const {db,calls}=fake();
 const paid=await institutionSimulationPolicy(db,{...student,planActive:"PRO",planExpiresAt:new Date("2028-01-01")},now);
 assert.equal(paid.mode,"OWN"); assert.equal(paid.personalPlan,"pro");
 assert.deepEqual(simulationScopeWhere(paid),{OR:[{ownerInstitutionId:"institution-1"},{ownerInstitutionId:null}]});
 assert.deepEqual(await simulationEntitlement(db,paid,{id:"exam-1",requiredPlan:"PRO"}),{allowed:true,institutionId:null});
 assert.deepEqual(await simulationEntitlement(db,paid,{id:"exam-1",requiredPlan:"PREMIUM"}),{allowed:true,institutionId:"institution-1"});
 assert.equal((await simulationEntitlement(db,paid,{id:"private",ownerInstitutionId:"other"})).allowed,false);
 for(const who of [{...student,studentType:"INDIVIDUAL"},{...student,institutionCode:null}])assert.equal((await institutionSimulationPolicy(db,who,now)).mode,"PERSONAL");
 assert.equal(calls.filter(([type])=>type==="membership").length,1);
 const none=await institutionSimulationPolicy(fake({profile:{...active,moduleIds:["redacao"]}}).db,student,now);
 assert.equal(none.mode,"NONE");assert.deepEqual(simulationScopeWhere(none),{id:{in:[]}});
 assert.equal(await canUseInstitutionSimulation(db,none,{id:"exam-1",requiredPlan:"FREE"}),false);
 assert.equal(await canUseInstitutionSimulation(db,{mode:"PLATFORM",institutionId:"institution-1",personalPlan:"free"},{id:"exam-2",requiredPlan:"PREMIUM"}),true);
});
test("catalog and direct question endpoint use the same institution scope",async()=>{
 const {db,calls}=fake({profile:{...active,planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01")}});
 db.simulation={
  findMany:async q=>{calls.push(["catalog",q]);return [];},
  findFirst:async q=>{calls.push(["metadata",q]);return q.where.publicId==="assigned"?{id:"exam-1",requiredPlan:"FREE"}:null;},
  findUnique:async q=>{calls.push(["exam",q]);return {questions:[]};},
 };
 db.attempt={count:async()=>0};
 db.asaasPayment={count:async()=>0};
 await findSimulationCatalog(db,student);
 assert.deepEqual(calls.find(x=>x[0]==="catalog")[1].where.OR,[{ownerInstitutionId:"institution-1"},{ownerInstitutionId:null,institutions:{some:{institutionId:"institution-1"}}}]);
 assert.equal(await findSimulationExam("unassigned",student,db),null);
 await findSimulationExam("assigned",student,db);
 assert.ok(calls.filter(x=>["metadata","exam"].includes(x[0])).every(x=>x[1].where.OR[0].ownerInstitutionId==="institution-1" && x[1].where.OR[1].ownerInstitutionId===null));
});
