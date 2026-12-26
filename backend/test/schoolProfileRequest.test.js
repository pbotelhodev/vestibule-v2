const {test}=require("node:test");
const assert=require("node:assert/strict");
const {requestSchoolProfile,completeSchoolProfile,schoolProfileRouteAllowed}=require("../src/services/SchoolProfileRequestService");
const personal={id:"personal-id",role:"STUDENT",status:"ACTIVE",deletedAt:null,accountScope:"PERSONAL",name:"Aluno Exemplo",email:"aluno@invalid.test",passwordHash:"hash-not-plaintext",planActive:"PREMIUM",nickname:"Pessoal",phone:"31999999999",avatarUrl:"private-photo",address:{street:"private"}};
const school={id:"school-id",role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:"colegio",name:"Colégio Teste"};
function fixture(existing){
 const students=[{...personal},...(existing?[{...existing}]:[])],memberships=[],created=[];
 const schoolMatches=where=>where.role==="INSTITUTION"&&where.institutionCode?.equals===school.institutionCode;
 let n=0;
 const db={
  $transaction:async(fn,opts)=>{assert.equal(opts.isolationLevel,"Serializable");return fn(db)},
  student:{
   findUnique:async({where})=>students.find(s=>s.id===where.id)||null,
   findMany:async({where})=>schoolMatches(where)?[school]:[],
   findFirst:async({where})=>students.find(s=>s.email.toLowerCase()===where.email?.equals&&s.accountScope===where.accountScope&&s.role===where.role)||null,
   create:async({data})=>{created.push(data);const row={id:"new-"+(++n),deletedAt:null,institutionCode:null,...data};students.push(row);return {id:row.id}},
   updateMany:async({where,data})=>{const row=students.find(s=>Object.entries(where).every(([k,v])=>s[k]===v));if(!row)return {count:0};Object.assign(row,data);return {count:1}}
  },
  institutionMembershipRequest:{
   findFirst:async({where})=>{const row=memberships.find(r=>r.studentId===where.studentId&&(!where.institutionId||r.institutionId===where.institutionId)&&(!where.status||r.status===where.status));return row?{...row,institution:school}:null},
   create:async({data})=>{const row={id:"membership-"+(++n),...data};memberships.push(row);return {...row,institution:school}}
  }
 };
 return {db,students,memberships,created};
}
test("personal session creates a separate student and pending request without copying personal entitlements or contact data",async()=>{
 const f=fixture();
 const result=await requestSchoolProfile(f.db,personal,{code:" COLEGIO "});
 assert.deepEqual(result,{created:true,item:{name:school.name,code:"colegio",status:"PENDING"}});
 const data=f.created[0];
 assert.deepEqual(Object.keys(data).sort(),["accountScope","authProvider","email","name","passwordHash","planActive","role","schoolProfilePending","status","studentType"].sort());
 assert.equal(data.accountScope,"SCHOOL:school-id");assert.equal(data.schoolProfilePending,true);assert.equal(data.passwordHash,personal.passwordHash);assert.equal(data.planActive,"FREE");
 assert.equal(f.students[0].planActive,"PREMIUM");assert.equal(f.memberships[0].studentId,f.students[1].id);
 const again=await requestSchoolProfile(f.db,personal,{code:"colegio"});
 assert.equal(again.created,false);assert.equal(again.item.status,"PENDING");assert.equal(f.created.length,1);assert.equal(f.memberships.length,1);
});
test("existing school profile is preserved, regardless of its distinct password, and unknown code fails",async()=>{
 const existing={...personal,id:"school-account",accountScope:"SCHOOL:school-id",institutionCode:"colegio",studentType:"INSTITUTIONAL",passwordHash:"different-hash"};
 const f=fixture(existing);
 f.memberships.push({id:"membership",studentId:existing.id,institutionId:"school-id",status:"APPROVED"});
 const r=await requestSchoolProfile(f.db,personal,{code:"colegio"});
 assert.equal(r.created,false);assert.equal(r.item.status,"APPROVED");
 assert.equal(f.students[1].passwordHash,"different-hash");assert.equal(f.created.length,0);
 await assert.rejects(requestSchoolProfile(f.db,personal,{code:"unknown"}),{statusCode:404});
 await assert.rejects(requestSchoolProfile(f.db,existing,{code:"colegio"}),{statusCode:403});
 await assert.rejects(requestSchoolProfile(f.db,personal,{code:"colegio",studentId:"other"}),{statusCode:400});
});
test("profile completion belongs to approved matching school account only; manual enrollments are not forced into the gate",async()=>{
 const f=fixture();await requestSchoolProfile(f.db,personal,{code:"colegio"});
 const learner=f.students[1],payload={name:"Aluno Escolar",nickname:""};
 await assert.rejects(completeSchoolProfile(f.db,learner,"colegio",payload),{statusCode:403});
 await assert.rejects(completeSchoolProfile(f.db,personal,"colegio",payload),{statusCode:403});
 learner.institutionCode="colegio";learner.studentType="INSTITUTIONAL";f.memberships[0].status="APPROVED";
 await assert.rejects(completeSchoolProfile(f.db,learner,"wrong",payload),{statusCode:403});
 await assert.rejects(completeSchoolProfile(f.db,learner,"colegio",{...payload,planActive:"PREMIUM"}),{statusCode:400});
 await assert.rejects(completeSchoolProfile(f.db,learner,"colegio",{...payload,phone:"(31) 99999-9999"}),{statusCode:409});
 assert.equal(learner.schoolProfilePending,true);assert.equal(learner.phone,undefined);
 assert.deepEqual(await completeSchoolProfile(f.db,learner,"colegio",payload),{completed:true});
 assert.equal(learner.schoolProfilePending,false);assert.equal(learner.phone,undefined);assert.equal(learner.name,"Aluno Escolar");assert.equal(f.students[0].name,personal.name);
 assert.equal(schoolProfileRouteAllowed({institutionCode:"colegio",schoolProfilePending:false},"GET","/api/student/school/catalog"),true);
});
test("pending learners have status-only routes and approved incomplete learners must complete their school profile",()=>{
 const pending={institutionCode:null,schoolProfilePending:true};
 for(const route of ["/api/student/school/catalog","/api/student/school/history","/api/student/school/ranking","/api/student/address","/api/student/media/avatar","/api/student/school/simulations/x"])assert.equal(schoolProfileRouteAllowed(pending,"GET",route),false,route);
 assert.equal(schoolProfileRouteAllowed(pending,"GET","/api/student/school"),true);
 assert.equal(schoolProfileRouteAllowed(pending,"GET","/api/auth/me"),true);
 assert.equal(schoolProfileRouteAllowed(pending,"PATCH","/api/auth/school-profile"),false);
 assert.equal(schoolProfileRouteAllowed(pending,"PATCH","/api/auth/me"),false);
 const approved={institutionCode:"colegio",schoolProfilePending:true};
 assert.equal(schoolProfileRouteAllowed(approved,"PATCH","/api/auth/school-profile"),true);
 assert.equal(schoolProfileRouteAllowed(approved,"GET","/api/student/school/catalog"),false);
});
test("concurrent duplicate requests recover from scoped unique conflict without creating a second profile",async()=>{
 const f=fixture(),create=f.db.student.create;
 f.db.student.create=async args=>{if(f.created.length)throw Object.assign(new Error("duplicate"),{code:"P2002"});return create(args)};
 const results=await Promise.all([requestSchoolProfile(f.db,personal,{code:"colegio"}),requestSchoolProfile(f.db,personal,{code:"colegio"})]);
 assert.equal(results.filter(r=>r.created).length,1);
 assert.equal(f.created.length,1);assert.equal(f.memberships.length,1);
});
test("pending authenticated school account remains status-only and sees approval with the same school identity",async()=>{
 const f=fixture();await requestSchoolProfile(f.db,personal,{code:"colegio"});
 const learner=f.students[1];
 const {studentAllowedOnTenant}=require("../src/services/institutionHost");
 assert.equal(await studentAllowedOnTenant(f.db,learner,"colegio"),true);
 assert.equal(await studentAllowedOnTenant(f.db,personal,"colegio"),false);
 assert.equal(schoolProfileRouteAllowed(learner,"GET","/api/student/school"),true);
 assert.equal(schoolProfileRouteAllowed(learner,"GET","/api/student/school/catalog"),false);
 learner.institutionCode="colegio";learner.studentType="INSTITUTIONAL";f.memberships[0].status="APPROVED";
 assert.equal(await studentAllowedOnTenant(f.db,learner,"colegio"),true);
 assert.equal(schoolProfileRouteAllowed(learner,"PATCH","/api/auth/school-profile"),true);
 assert.equal(schoolProfileRouteAllowed(learner,"GET","/api/student/school/catalog"),false);
});
test("lost response after commit can be retried; a pre-transaction network failure does not create a profile",async()=>{
 const f=fixture();const transaction=f.db.$transaction;
 f.db.$transaction=async()=>{throw new Error("network unavailable");};
 await assert.rejects(requestSchoolProfile(f.db,personal,{code:"colegio"}),/network unavailable/);
 assert.equal(f.created.length,0);
 f.db.$transaction=async(fn,opts)=>{await transaction(fn,opts);throw new Error("connection dropped after commit");};
 await assert.rejects(requestSchoolProfile(f.db,personal,{code:"colegio"}),/connection dropped/);
 f.db.$transaction=transaction;
 const retried=await requestSchoolProfile(f.db,personal,{code:"colegio"});
 assert.equal(retried.created,false);assert.equal(retried.item.status,"PENDING");assert.equal(f.created.length,1);assert.equal(f.memberships.length,1);
});
