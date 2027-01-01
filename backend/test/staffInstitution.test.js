const test=require("node:test");
const assert=require("node:assert/strict");
const svc=require("../src/services/StaffInstitutionService");
const admin={active:true,studentId:"admin",role:"ADMIN"},sales={active:true,studentId:"seller",role:"SALES"};
const institution={id:"school",name:"School",email:"school@example.invalid",institutionCode:"SCHOOL-123",status:"ACTIVE"};
const tenantAttemptScope={simulation:{OR:[{ownerInstitutionId:null},{ownerInstitutionId:"school"}]}};
const scope={role:"STUDENT",status:{not:"DELETED"},studentType:"INSTITUTIONAL",institutionCode:"SCHOOL-123",accountScope:"SCHOOL:school",deletedAt:null};
const empty={institutionId:"school",cnpj:null,city:null,phone:null,responsibleName:null,seatLimit:null,moduleIds:[],billingCycle:null,pricePerStudentCents:null,planStatus:"NOT_CONFIGURED",planStartsAt:null,planEndsAt:null};
const proposal={seatLimit:100,moduleIds:["relatorios","simulados"],billingCycle:"monthly",pricePerStudentCents:500,planStatus:"PROPOSED",planStartsAt:"2027-01-01",planEndsAt:"2027-12-31"};
function dbFor(read={}){
 const tx={
  student:{findFirst:async q=>{assert.deepEqual(q.where,{id:"school",role:"INSTITUTION",status:{not:"DELETED"},deletedAt:null});assert.equal(q.select.passwordHash,undefined);return institution;},
   findMany:async q=>{if(q.where.role==="INSTITUTION"){assert.deepEqual(q.where.institutionCode,{equals:"SCHOOL-123",mode:"insensitive"});return [{id:"school"}];}
    assert.equal(q.where.role,"STUDENT");assert.equal(q.where.studentType,scope.studentType);assert.equal(q.where.institutionCode,scope.institutionCode);assert.equal(q.where.accountScope,scope.accountScope);return [{id:"s1"},{id:"s2"}];},
   count:async q=>{if(q.where.membershipApplications){assert.deepEqual(q.where,require("../src/services/institutionBilling").billableStudentWhere(institution));return 1;}assert.deepEqual(q.where,{...scope,status:"ACTIVE"});return 1;}},
  simulation:{findMany:async q=>{assert.deepEqual(q.where,{ownerInstitutionId:"school",deletedAt:null});return [];}},
  institutionProfile:{findUnique:async q=>{assert.deepEqual(q.where,{institutionId:"school"});return null;}},
  institutionSimulation:{findMany:async q=>{assert.deepEqual(q.where,{institutionId:"school"});return [{simulationId:"assigned",createdAt:"2027-01-01"},{simulationId:"both",createdAt:"2027-01-01"}];}},
  institutionTeamMember:{count:async q=>{assert.equal(q.where.institutionId,"school");return q.where.active?2:3;}},
  attempt:{groupBy:async q=>{assert.deepEqual(q.where,{studentId:{in:["s1","s2"]},deletedAt:null,...tenantAttemptScope});return [{studentId:"s1",simulationId:"attempted",_count:{_all:2}},{studentId:"s1",simulationId:"both",_count:{_all:1}}];}},
  ...read,
 };
 return {...tx,$transaction:async(fn,opts)=>{assert.ok(["RepeatableRead","Serializable"].includes(opts.isolationLevel));return fn(tx);}};
}
test("dossier counts only actual linked students, union of assigned and attempted simulations",async()=>{
 const result=await svc.getDetail(dbFor(),admin,"school");
 assert.deepEqual(result.profile,{...empty,pricingMode:"PER_STUDENT",fixedAnnualCents:null,discountBasisPoints:null,discountCents:null,trial:{status:"NONE",startsAt:null,endsAt:null,remainingDays:0,selectedModuleIds:[],requestedAt:null}});
 assert.deepEqual(result.stats,{totalStudents:2,activeStudents:1,billableStudents:1,participatingStudents:1,totalAttempts:3,totalSimulations:3,assignedSimulations:2,totalTeamMembers:3,activeTeamMembers:2});
 assert.equal(result.institution.id,"school");
});
test("institution role validated, ambiguous code and content/affiliate denied",async()=>{
 for(const role of ["CONTENT","AFFILIATE"])await assert.rejects(svc.getDetail({}, {...sales,role},"school"),{status:403});
 await assert.rejects(svc.getDetail(dbFor({student:{findFirst:async()=>null}}),admin,"school"),{status:404});
 await assert.rejects(svc.getDetail(dbFor({student:{findFirst:async()=>institution,findMany:async()=>[{id:"school"},{id:"other"}]}}),admin,"school"),{status:409});
});
test("student list includes real scoped attempts and masks email for sales",async()=>{
 const learner={id:"s1",name:"Test Student",email:"test@example.invalid",status:"ACTIVE",planActive:"PREMIUM",planExpiresAt:"2000-01-01"};
 const db=dbFor({student:{findFirst:async()=>institution,findMany:async q=>{
   if(q.where.role==="INSTITUTION")return [{id:"school"}];
   assert.deepEqual(q.where,{...scope,OR:[{name:{contains:"Test",mode:"insensitive"}},{nickname:{contains:"Test",mode:"insensitive"}}]});
   assert.equal(q.select.passwordHash,undefined);return [learner];
 },count:async q=>{assert.equal(q.where.institutionCode,"SCHOOL-123");return 1;}},
 attempt:{groupBy:async q=>{assert.deepEqual(q.where,{studentId:{in:["s1"]},deletedAt:null,...tenantAttemptScope});return [{studentId:"s1",_count:{_all:3}}];}}});
 const result=await svc.listStudents(db,sales,"school",{search:"Test"});
 assert.equal(result.total,1);assert.equal(result.items[0].attemptCount,3);assert.notEqual(result.items[0].email,learner.email);assert.equal(result.items[0].planActive,"FREE");
});
test("simulation report queries solely assigned or attempted IDs from the institution",async()=>{
 const db=dbFor({attempt:{groupBy:async q=>{assert.deepEqual(q.where,{studentId:{in:["s1","s2"]},deletedAt:null,...tenantAttemptScope});return [{simulationId:"attempted",_count:{_all:2}},{simulationId:"both",_count:{_all:1}}];}},
 simulation:{findMany:async q=>{assert.equal(q.where.OR[0].ownerInstitutionId,"school");assert.equal(q.where.OR[1].ownerInstitutionId,null);assert.deepEqual(new Set(q.where.OR[1].id.in),new Set(["assigned","both","attempted"]));assert.equal(q.where.deletedAt,null);return [{id:"both",title:"Both"},{id:"attempted",title:"Attempted"},{id:"assigned",title:"Assigned"}];},
 count:async q=>{assert.equal(q.where.OR[0].ownerInstitutionId,"school");assert.equal(q.where.OR[1].ownerInstitutionId,null);assert.deepEqual(new Set(q.where.OR[1].id.in),new Set(["assigned","both","attempted"]));assert.equal(q.where.deletedAt,null);return 3;}}});
 const {items,total}=await svc.listSimulations(db,admin,"school");
 assert.equal(total,3);
 assert.deepEqual(items.map(s=>[s.id,s.assigned,s.attemptCount]),[["both",true,1],["attempted",false,2],["assigned",true,0]]);
});
test("sales edits contacts/proposals only, admin ACTIVE requires complete valid details",()=>{
 const normalized=svc.profilePatch(sales,empty,{...proposal,cnpj:"11.222.333/0001-99",phone:"(38) 99999-0000"});
 assert.equal(normalized.cnpj,"11222333000199");assert.equal(normalized.phone,"38999990000");
 assert.deepEqual(normalized.moduleIds,["simulados","relatorios"]);
 assert.throws(()=>svc.profilePatch(sales,empty,{planStatus:"ACTIVE"}),{status:403});
 const active={...empty,...normalized,planStatus:"ACTIVE"};
 assert.deepEqual(svc.profilePatch(sales,active,{city:"Montes Claros"}),{city:"Montes Claros"});
 assert.throws(()=>svc.profilePatch(sales,active,{seatLimit:200}),{status:403});
 assert.throws(()=>svc.profilePatch(admin,empty,{planStatus:"ACTIVE"}),{status:400});
 assert.equal(svc.profilePatch(admin,empty,{...proposal,planStatus:"ACTIVE"}).planStatus,"ACTIVE");
 for(const patch of [{studentType:"INSTITUTIONAL"},{seatLimit:100001},{pricePerStudentCents:1.1},{moduleIds:["unauthorized"]},{moduleIds:["simulados","simulados"]},{billingCycle:"daily"},{planStartsAt:"2027-02-31"},{planEndsAt:"2026-01-01"}])assert.throws(()=>svc.profilePatch(admin,empty,{...proposal,...patch}),{status:400});
});
test("profile writes audit, never mutate student entitlement",async()=>{
 let saved,audit;
 const db=dbFor({institutionProfile:{findUnique:async()=>null,upsert:async q=>{assert.deepEqual(q.where,{institutionId:"school"});saved=q.create;return {...empty,...q.create};}},
 staffAudit:{create:async q=>{audit=q.data;}}});
 const result=await svc.updateProfile(db,sales,"school",proposal);
 assert.equal(saved.planStatus,"PROPOSED");assert.equal(result.profile.seatLimit,100);
 assert.equal(audit.actorStudentId,"seller");assert.equal(audit.action,"UPDATE_INSTITUTION_PROFILE");
});
test("team contact mutations require exact institution and cannot create login privileges",async()=>{
 const db=dbFor({institutionTeamMember:{findFirst:async q=>{assert.equal(q.where.institutionId,"school");return null;}}});
 await assert.rejects(svc.updateTeamMember(db,admin,"school","foreign-contact",{name:"Test contact"}),{status:404});
 await assert.rejects(svc.createTeamMember(db,admin,"school",{name:"Test contact",role:"ADMIN",password:"not-allowed"}),{status:400});
 let audit,created;
 const create=dbFor({institutionTeamMember:{findFirst:async()=>null,create:async q=>{created=q.data;return {id:"t",...q.data};}},staffAudit:{create:async q=>{audit=q.data;}}});
 await assert.rejects(svc.createTeamMember(create,sales,"school",{name:"Second master",email:"M@test.invalid",role:"ADMIN"}),{status:400});
 const result=await svc.createTeamMember(create,sales,"school",{name:"Manager Test",email:"M@test.invalid",role:"MANAGER"});
 assert.equal(result.item.email,"m@test.invalid");assert.equal(created.institutionId,"school");
 assert.equal(created.password,undefined);assert.equal(audit.action,"CREATE_INSTITUTION_TEAM_MEMBER");
});
test("assignment requires published catalog entry and unassignment never deletes shared simulations",async()=>{
 const writes=[];
 const db=dbFor({simulation:{findFirst:async q=>{assert.deepEqual(q.where,{id:"published",ownerInstitutionId:null,published:true,reviewStatus:"APPROVED",deletedAt:null});return {id:"published",published:true,title:"Example"};}},
 institutionSimulation:{findUnique:async q=>{assert.deepEqual(q.where,{institutionId_simulationId:{institutionId:"school",simulationId:"published"}});return null;},
 create:async q=>{writes.push(q.data);return {createdAt:"today"};},deleteMany:async q=>{writes.push(q.where);return {count:1};}},staffAudit:{create:async q=>{writes.push(q.data.action);}}});
 const assigned=await svc.assignSimulation(db,sales,"school",{simulationId:"published"});
 assert.equal(assigned.item.assigned,true);
 await svc.unassignSimulation(db,admin,"school","published");
 assert.deepEqual(writes,[{institutionId:"school",simulationId:"published"},"ASSIGN_INSTITUTION_SIMULATION",{institutionId:"school",simulationId:"published"},"UNASSIGN_INSTITUTION_SIMULATION"]);
 const unpublished=dbFor({simulation:{findFirst:async()=>null}});
 await assert.rejects(svc.assignSimulation(unpublished,sales,"school",{simulationId:"unpublished"}),{status:404});
});
test("all dossier routes enforce staff role guard and reject other roles",async()=>{
 const router=require("../src/routes/StaffInstitutionRoute");
 assert.equal(router.stack.filter(l=>l.route).length,16);
 for(const layer of router.stack.filter(l=>l.route)){
   const gate=layer.route.stack[0].handle;
   for(const role of ["ADMIN","SALES","AFFILIATE","CONTENT",null]){
     for(const active of [true,false]){
       let passed=false,status;
       await gate({staff:role?{role,active}:null},{status(n){status=n;return this;},json(){return this;}},()=>{passed=true;});
       const allowed=(layer.route.path.endsWith("/membership-requests/:requestId")||layer.route.path.endsWith("/unlink-institution")||layer.route.path.endsWith("/students/:studentId/status")||layer.route.path.endsWith("/trial"))?["ADMIN"]:["ADMIN","SALES"];
       assert.equal(passed,active&&allowed.includes(role),layer.route.path);
       if(!passed)assert.equal(status,403);
     }
   }
 }
});

test("combined roles retain commercial institution scope, not administrator authority",()=>{
 const multi={active:true,studentId:"staff",role:"CONTENT",roles:["CONTENT","SALES","AFFILIATE"]};
 const proposed={planStatus:"PROPOSED"};
 assert.deepEqual(svc.profilePatch(multi,proposed,{city:"Montes Claros"}),{city:"Montes Claros"});
 assert.throws(()=>svc.profilePatch(multi,proposed,{planStatus:"ACTIVE"}),{status:403});
 assert.throws(()=>svc.profilePatch({...multi,role:"ADMIN",roles:["AFFILIATE","CONTENT"]},proposed,{city:"Montes Claros"}),{status:403});
 assert.throws(()=>svc.profilePatch({...multi,role:"ADMIN",roles:["ADMIN","SALES"]},proposed,{city:"Montes Claros"}),{status:403});
 assert.throws(()=>svc.profilePatch({...multi,roles:[]},proposed,{city:"Montes Claros"}),{status:403});
});

test("master is protected from demotion, deactivation and commercial edits",async()=>{
 const master={id:"master",role:"ADMIN",isMaster:true,email:null,active:true};
 let updates=0,revokes=0;
 const db=dbFor({institutionTeamMember:{findFirst:async q=>q.where.email?null:master,update:async q=>{updates++;Object.assign(master,q.data);return master;}},institutionSession:{deleteMany:async()=>{revokes++;}},staffAudit:{create:async()=>{}}});
 await assert.rejects(svc.updateTeamMember(db,sales,"school","master",{email:"master@school.invalid"}),{status:403});
 await assert.rejects(svc.updateTeamMember(db,admin,"school","master",{role:"MANAGER"}),{status:403});
 await assert.rejects(svc.updateTeamMember(db,admin,"school","master",{active:false}),{status:403});
 assert.equal(updates,0);
 await svc.updateTeamMember(db,admin,"school","master",{email:"master@school.invalid",role:"ADMIN",active:true});
 assert.equal(master.email,"master@school.invalid");assert.equal(master.passwordHash,null);assert.equal(revokes,1);
 const other={...master,id:"manager",isMaster:false,role:"MANAGER"};
 const db2=dbFor({institutionTeamMember:{findFirst:async()=>other,update:async()=>{throw Error("promotion bypass");}}});
 await assert.rejects(svc.updateTeamMember(db2,admin,"school","manager",{role:"ADMIN"}),{status:403});
});

test("administrator changes only approved school's student ACTIVE/SUSPENDED state and revokes scoped sessions",async()=>{
 let current="ACTIVE",saved,audited,sessionIds=[],grantIds=[],seen;
 const tx={student:{findFirst:async({where})=>{if(where.role==="INSTITUTION")return institution;seen=where;return where.id==="learner"&&where.status===current?{id:"learner",status:current}:null;},findMany:async()=>[{id:"school"}],updateMany:async({where,data})=>{assert.deepEqual(where,seen);saved=data;current=data.status;return {count:1};}},studentSession:{deleteMany:async q=>sessionIds.push(q.where.studentId)},studentLoginGrant:{deleteMany:async q=>grantIds.push(q.where.studentId)},staffAudit:{create:async q=>{audited=q.data;}}};
 const db={$transaction:async(fn,q)=>{assert.equal(q.isolationLevel,"Serializable");return fn(tx);}};
 await assert.rejects(svc.setStudentStatus(db,sales,"school","learner",{status:"SUSPENDED"}),{status:403});
 for(const status of ["DELETED","PENDING"])await assert.rejects(svc.setStudentStatus(db,admin,"school","learner",{status}),{status:400});
 await assert.rejects(svc.setStudentStatus(db,admin,"school","unrelated",{status:"SUSPENDED"}),{status:404});
 current="PENDING";await assert.rejects(svc.setStudentStatus(db,admin,"school","learner",{status:"ACTIVE"}),{status:404});
 current="ACTIVE";assert.deepEqual(await svc.setStudentStatus(db,admin,"school","learner",{status:"SUSPENDED",reason:"REVIEW"}),{id:"learner",status:"SUSPENDED",statusReason:"REVIEW"});
 assert.equal(seen.accountScope,"SCHOOL:school");assert.equal(seen.deletedAt,null);assert.deepEqual(seen.membershipApplications,{some:{institutionId:"school",status:"APPROVED"}});
 assert.deepEqual(saved,{status:"SUSPENDED",statusReason:"REVIEW"});assert.equal(audited.details.institutionId,"school");
 await svc.setStudentStatus(db,admin,"school","learner",{status:"ACTIVE"});assert.deepEqual(saved,{status:"ACTIVE",statusReason:null});
 assert.deepEqual(sessionIds,["learner","learner"]);assert.deepEqual(grantIds,sessionIds);
});
test("trial activation and annual term extension cannot bypass reconciled renewal",async()=>{
 const expired={...empty,trialStartsAt:new Date("2026-11-01"),trialEndsAt:new Date("2026-12-01"),moduleIds:[]};
 const fixture=previous=>dbFor({institutionProfile:{findUnique:async()=>previous,upsert:async q=>({...previous,...q.update})},staffAudit:{create:async()=>{}}});
 const active={seatLimit:20,moduleIds:["simulados"],billingCycle:"annual",pricePerStudentCents:1000,planStatus:"ACTIVE",planStartsAt:"2027-01-01",planEndsAt:"2028-01-01"};
 await assert.rejects(()=>svc.updateProfile(fixture(expired),admin,"school",active),{status:409});
 await assert.rejects(()=>svc.updateProfile(fixture(empty),admin,"school",active),{status:409});
 await assert.rejects(()=>svc.updateProfile(fixture(empty),admin,"school",{planStatus:"ENDED"}),{status:409});
 const old={...active,planStartsAt:new Date("2027-01-01T13:30:00Z"),planEndsAt:new Date("2028-01-01T13:30:00Z")};
 await assert.rejects(()=>svc.updateProfile(fixture(old),admin,"school",{planEndsAt:"2029-01-01"}),{status:409});
 await assert.rejects(()=>svc.updateProfile(fixture(old),admin,"school",{planStatus:"PROPOSED"}),{status:409});
 await assert.rejects(()=>svc.updateProfile(fixture(old),admin,"school",{billingCycle:"monthly"}),{status:409});
 const result=await svc.updateProfile(fixture(old),admin,"school",{pricePerStudentCents:1100,planStartsAt:"2027-01-01",planEndsAt:"2028-01-01"});
 assert.equal(+result.profile.planStartsAt,+old.planStartsAt);assert.equal(+result.profile.planEndsAt,+old.planEndsAt);assert.equal(result.profile.pricePerStudentCents,1100);
});