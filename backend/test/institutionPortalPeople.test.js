const {test}=require("node:test");
const assert=require("node:assert/strict");
const bcrypt=require("bcrypt");
const jwt=require("../src/services/institutionJwt");
const {issueSessionToken}=require("../src/services/sessionJwt");
const {issueStaffToken}=require("../src/services/staffJwt");
const auth=require("../src/services/InstitutionPortalAuthService");
const people=require("../src/services/InstitutionPeopleService");
const {requireInstitutionRole}=require("../src/middlewares/institutionIdentity");

process.env.JWT_SECRET="institution-portal-test-secret-with-more-than-32-bytes";
const matches=(field,value)=>typeof value==="object"&&value&&"equals"in value?String(field).toLowerCase()===String(value.equals).toLowerCase():typeof value==="object"&&value&&"not"in value?field!==value.not:field===value;
function fixture(){
 const schools=[{id:"school-a",name:"Alpha",email:"a@example.invalid",institutionCode:"alpha",role:"INSTITUTION",status:"ACTIVE",deletedAt:null},{id:"school-b",name:"Beta",email:"b@example.invalid",institutionCode:"beta",role:"INSTITUTION",status:"ACTIVE",deletedAt:null}];
 const passwordHash=bcrypt.hashSync("TestPassword123",4);
 const members=[{id:"admin-a",institutionId:"school-a",name:"Admin Alpha",role:"ADMIN",email:"admin@example.invalid",active:true,subjects:[],passwordHash},{id:"manager-a",institutionId:"school-a",name:"Manager Alpha",role:"MANAGER",email:"manager@example.invalid",active:true,subjects:[],passwordHash},{id:"teacher-a",institutionId:"school-a",name:"Teacher Alpha",role:"TEACHER",email:"teacher@example.invalid",active:true,subjects:["MATEMATICA"],passwordHash},{id:"teacher-b",institutionId:"school-b",name:"Teacher Beta",role:"TEACHER",email:"teacher@example.invalid",active:true,subjects:["FISICA"],passwordHash}];
 const profile={institutionId:"school-a",planStatus:"ACTIVE",seatLimit:4,planStartsAt:new Date(Date.now()-86400000),planEndsAt:new Date(Date.now()+86400000),pricePerStudentCents:1700,billingCycle:"monthly",moduleIds:["simulados","simulados_proprios","relatorios"],brandColor:"teal",logoUrl:"/school-logo"};
 const students=[{id:"student-a",role:"STUDENT",name:"Student Alpha",email:"student-a@example.invalid",phone:"31999999999",status:"ACTIVE",statusReason:null,deletedAt:null,studentType:"INSTITUTIONAL",accountScope:"SCHOOL:school-a",institutionCode:"alpha",planActive:"PREMIUM"},{id:"student-b",role:"STUDENT",name:"Student Beta",email:"student-b@example.invalid",status:"ACTIVE",deletedAt:null,studentType:"INSTITUTIONAL",accountScope:"SCHOOL:school-b",institutionCode:"beta"},{id:"applicant",role:"STUDENT",name:"Applicant",email:"applicant@example.invalid",status:"ACTIVE",deletedAt:null,studentType:"INDIVIDUAL",accountScope:"SCHOOL:school-a",institutionCode:null}];
 const memberships=[{id:"approved-a",institutionId:"school-a",studentId:"student-a",status:"APPROVED"},{id:"approved-b",institutionId:"school-b",studentId:"student-b",status:"APPROVED"},{id:"request-a",institutionId:"school-a",studentId:"applicant",status:"PENDING"},{id:"request-b",institutionId:"school-b",studentId:"applicant",status:"PENDING"}];
 let sessions=[],audits=[],calls=[],counter=0;
 const filterMembers=where=>members.filter(x=>Object.entries(where).every(([k,v])=>matches(x[k],v)));
 const filterStudents=where=>students.filter(x=>{
  for(const [k,v] of Object.entries(where)){
   if(k==="membershipApplications"){
    if(v.some&&!memberships.some(m=>m.studentId===x.id&&Object.entries(v.some).every(([mk,mv])=>matches(m[mk],mv))))return false;
    if(v.none&&memberships.some(m=>m.studentId===x.id&&Object.entries(v.none).every(([mk,mv])=>matches(m[mk],mv))))return false;
   }else if(k!=="OR"&&!matches(x[k],v))return false;
  }
  return true;
 });
 const filterMemberships=where=>memberships.filter(x=>Object.entries(where).every(([k,v])=>k==="student"||v?.in?v?.in?.includes(x[k])??true:matches(x[k],v)));
 const filterSchools=where=>schools.filter(x=>Object.entries(where).every(([k,v])=>matches(x[k],v)));
 const db={
  $transaction:async fn=>fn(db),
  student:{
    findMany:async({where})=>{calls.push(["students.findMany",where]);return where.role==="INSTITUTION"?filterSchools(where):filterStudents(where);},
    findFirst:async({where})=>where.role==="INSTITUTION"?filterSchools(where)[0]||null:filterStudents(where)[0]||null,
    count:async({where})=>{calls.push(["students.count",where]);return filterStudents(where).length;},
    create:async({data})=>{const row={id:"created-"+(++counter),deletedAt:null,...data};students.push(row);return Object.fromEntries(Object.entries(row).filter(([k])=>k!=="passwordHash"));},
    updateMany:async({where,data})=>{const rows=filterStudents(where);rows.forEach(row=>Object.assign(row,data));return {count:rows.length};}
  },
  studentSession:{deleteMany:async({where})=>{calls.push(["studentSession.deleteMany",where]);return {count:1};}},
  studentLoginGrant:{deleteMany:async({where})=>{calls.push(["studentLoginGrant.deleteMany",where]);return {count:1};}},
  institutionTeamMember:{
   findMany:async({where})=>filterMembers(where),findFirst:async({where})=>filterMembers(where)[0]||null,count:async({where})=>filterMembers(where).length,
   create:async({data})=>{const item={id:"member-"+(++counter),...data};members.push(item);return item;},
   update:async({where,data})=>{const x=filterMembers(where)[0];assert.ok(x);Object.assign(x,data);return x;},
   updateMany:async({where,data})=>{const rows=filterMembers(where);rows.forEach(x=>Object.assign(x,data));return {count:rows.length};}
  },
  institutionProfile:{findUnique:async({where})=>where.institutionId==="school-a"?profile:{...profile,institutionId:"school-b"}},
  institutionSession:{
   findUnique:async({where})=>sessions.find(x=>x.tokenHash===where.tokenHash)||null,
   create:async({data})=>{const x={id:"session-"+(++counter),...data};sessions.push(x);return x;},
   deleteMany:async({where})=>{calls.push(["session.delete",where]);const prior=sessions.length;sessions=sessions.filter(s=>!(where.memberId===s.memberId&&(!where.id||where.id===s.id)&&(!where.expiresAt||s.expiresAt<=where.expiresAt.lte)));return {count:prior-sessions.length};}
  },
  institutionMembershipRequest:{
   findFirst:async({where})=>filterMemberships(where)[0]||null,
   findMany:async({where})=>filterMemberships(where).map(x=>({...x,student:students.find(s=>s.id===x.studentId)})),
   count:async({where})=>filterMemberships(where).length,
   create:async({data})=>{const x={id:"membership-"+(++counter),...data};memberships.push(x);return x;},
   updateMany:async({where,data})=>{const rows=filterMemberships(where);rows.forEach(x=>Object.assign(x,data));return {count:rows.length};}
  },
  simulation:{count:async()=>0},
  attempt:{groupBy:async({where})=>{calls.push(["attempt.group",where]);return [];},count:async()=>0,findMany:async()=>[]},
  staffAudit:{create:async({data})=>{audits.push(data);return data;}},
  staffAccess:{findUnique:async()=>({studentId:"platform-admin",role:"ADMIN",roles:["ADMIN"],active:true,removedAt:null,student:{status:"ACTIVE"}})}
 };
 return {db,schools,members,students,memberships,profile,admin:members[0],manager:members[1],teacher:members[2],calls,audits,get sessions(){return sessions}};
}
test("institution JWT is audience-separated, sessions store hashes and use live tenant/role/active state",async()=>{
 const f=fixture();
 const result=await auth.institutionLogin(f.db,{code:"ALPHA",email:"TEACHER@EXAMPLE.INVALID",password:"TestPassword123"});
 assert.equal(result.member.id,"teacher-a");assert.equal(result.institution.id,"school-a");assert.equal(result.member.hasCredentials,true);
 assert.equal(result.member.passwordHash,undefined);assert.equal(result.contract.pricePerStudentCents,null);assert.equal(result.permissions.canManageTeam,false);
 assert.equal(f.sessions.length,1);assert.match(f.sessions[0].tokenHash,/^[a-f0-9]{64}$/);assert.notEqual(f.sessions[0].tokenHash,result.token);
 assert.equal(jwt.verifyInstitutionToken(issueStaffToken("teacher-a").token),null);
 assert.equal(jwt.verifyInstitutionToken(issueSessionToken("teacher-a").token),null);
 const session=await auth.getInstitutionSession(f.db,result.token);assert.equal(session.member.id,"teacher-a");
 f.teacher.subjects=["FISICA"];assert.deepEqual((await auth.getInstitutionSession(f.db,result.token)).member.subjects,["FISICA"]);
 f.schools[0].status="SUSPENDED";assert.equal(await auth.getInstitutionSession(f.db,result.token),null);
 f.schools[0].status="ACTIVE";f.teacher.active=false;assert.equal(await auth.getInstitutionSession(f.db,result.token),null);
});
test("same teacher email in another school is scoped by code; invalid code and revoked member rejected",async()=>{
 const f=fixture();
 const beta=await auth.institutionLogin(f.db,{code:"beta",email:"teacher@example.invalid",password:"TestPassword123"});
 assert.equal(beta.member.id,"teacher-b");assert.equal(beta.institution.id,"school-b");
 await assert.rejects(auth.institutionLogin(f.db,{code:"notexist",email:"teacher@example.invalid",password:"TestPassword123"}),{status:401});
 f.teacher.active=false;
 await assert.rejects(auth.institutionLogin(f.db,{code:"alpha",email:"teacher@example.invalid",password:"TestPassword123"}),{status:401});
});
test("role middleware denies teachers on management and cross-tenant mismatches",()=>{
 let called=false,out;
 const res={status(code){this.code=code;return this;},json(data){out=data;return this;}};
 requireInstitutionRole("ADMIN","MANAGER")({member:{role:"TEACHER",institutionId:"a",active:true},institution:{id:"a",status:"ACTIVE"}},res,()=>called=true);
 assert.equal(called,false);assert.equal(res.code,403);assert.ok(out.message);
 requireInstitutionRole("MANAGER")({member:{role:"MANAGER",institutionId:"a",active:true},institution:{id:"b",status:"ACTIVE"}},res,()=>called=true);
 assert.equal(called,false);
});
test("only master delegates roles and access edits revoke sessions",async()=>{
 const f=fixture();f.admin.isMaster=true;f.manager.isMaster=false;f.teacher.isMaster=false;
 const payload={name:"Nova professora",email:"new@example.invalid",phone:"31999999999",role:"TEACHER",subjects:["MATEMATICA"],password:"Password123"};
 await assert.rejects(people.createTeamMember(f.db,f.manager,{...payload,role:"MANAGER",subjects:[]}),{status:403});
 await assert.rejects(people.createTeamMember(f.db,f.manager,payload),{status:403});
 await assert.rejects(people.createTeamMember(f.db,f.admin,{...payload,subjects:[]}),{status:400});
 const {item}=await people.createTeamMember(f.db,f.admin,payload);assert.equal(item.institutionId,"school-a");assert.equal(item.passwordHash,undefined);assert.equal(item.hasCredentials,true);
 await assert.rejects(people.updateTeamMember(f.db,f.admin,"teacher-b",{active:false}),{status:404});
 await assert.rejects(people.updateTeamMember(f.db,f.manager,"teacher-a",{role:"MANAGER",subjects:[]}),{status:403});
 await assert.rejects(people.updateTeamMember(f.db,f.admin,"admin-a",{active:false}),{status:403});
 await assert.rejects(people.updateTeamMember(f.db,f.admin,"teacher-a",{email:"changed@example.invalid"}),{status:400});
 await people.updateTeamMember(f.db,f.admin,"teacher-a",{subjects:["FISICA"],active:false});
 assert.equal(f.teacher.active,false);assert.ok(f.calls.some(([k,w])=>k==="session.delete"&&w.memberId==="teacher-a"));
});
test("master avatar always follows institution logo, personal details are scoped to own account",async()=>{
 const f=fixture();f.admin.isMaster=true;f.manager.isMaster=false;f.teacher.isMaster=false;f.admin.avatarUrl="/old-avatar";f.manager.avatarUrl="/personal-avatar";
 const master=await auth.contextFor(f.db,f.admin.id,"school-a");assert.equal(master.member.avatarUrl,f.profile.logoUrl);assert.equal(master.permissions.canDelegateRoles,true);
 const team=await people.listTeam(f.db,f.admin);assert.equal(team.items.find(item=>item.id===f.admin.id).avatarUrl,f.profile.logoUrl);assert.equal(team.items.find(item=>item.id===f.manager.id).avatarUrl,"/personal-avatar");
 assert.equal((await auth.contextFor(f.db,f.manager.id,"school-a")).permissions.canDelegateRoles,false);
 await assert.rejects(people.updateOwnProfile(f.db,f.admin,{name:"Do not rename"}),{status:403});
 const oldMasterPhone=f.admin.phone;
 await assert.rejects(people.updateOwnProfile(f.db,f.admin,{phone:"(38) 99999-0000"}),{status:409});assert.equal(f.admin.phone,oldMasterPhone);
 const oldManagerPhone=f.manager.phone;
 await assert.rejects(people.updateOwnProfile(f.db,f.manager,{name:"Novo nome",phone:"(31) 98888-7777"}),{status:409});
 const edited=await people.updateOwnProfile(f.db,f.manager,{name:"Novo nome"});assert.equal(edited.item.name,"Novo nome");assert.equal(edited.item.phone,oldManagerPhone);assert.equal(edited.item.role,"MANAGER");
 await assert.rejects(people.updateOwnProfile(f.db,f.manager,{role:"ADMIN"}),{status:400});
});
test("new student enrollment only creates new identity, allows enrollment above forecast and enforces role, teacher sees no private contact fields",async()=>{
 const f=fixture();const data={name:"Nova estudante",email:"new-student@example.invalid",password:"Password123"};
 await assert.rejects(people.createStudent(f.db,f.teacher,data),{status:403});
 await assert.rejects(people.createStudent(f.db,f.manager,{...data,email:"student-a@example.invalid"}),{status:409});
 f.profile.seatLimit=1;const {item,membership}=await people.createStudent(f.db,f.manager,data);
 const overview=await people.overview(f.db,f.manager);assert.equal(overview.billing.billableStudents,2);assert.equal(overview.billing.forecastStudents,1);assert.equal(overview.billing.monthlyCents,3400);assert.equal((await people.overview(f.db,f.teacher)).billing,null);
 assert.equal(item.institutionCode,"alpha");assert.equal(item.planActive,"FREE");assert.equal(membership.status,"APPROVED");
 const listing=await people.listStudents(f.db,f.teacher);
 assert.equal(listing.items.some(s=>s.id==="student-b"),false);assert.equal(listing.items[0].email,undefined);assert.equal(listing.items[0].phone,undefined);
 assert.ok(f.calls.some(([kind,where])=>kind==="students.findMany"&&where.membershipApplications?.some?.institutionId==="school-a"));
});
test("only current school's pending applications may be reviewed, contract is checked but forecast is not a limit, unlink preserves account and personal plan",async()=>{
 const f=fixture();
 await assert.rejects(people.reviewMembership(f.db,f.manager,"request-b",{decision:"APPROVED"}),{status:404});
 f.profile.planStatus="SUSPENDED";await assert.rejects(people.reviewMembership(f.db,f.manager,"request-a",{decision:"APPROVED"}),{status:403});
 f.profile.planStatus="ACTIVE";f.profile.seatLimit=1;await people.reviewMembership(f.db,f.manager,"request-a",{decision:"APPROVED"});
 assert.equal((await people.overview(f.db,f.manager)).billing.billableStudents,2);assert.equal(f.students.find(s=>s.id==="applicant").institutionCode,"alpha");assert.equal(f.memberships.find(m=>m.id==="request-b").status,"PENDING");
 await assert.rejects(people.unlinkStudent(f.db,f.manager,"student-b",{confirmation:"DESVINCULAR"}),{status:404});
 await people.unlinkStudent(f.db,f.manager,"student-a",{confirmation:"DESVINCULAR"});
 assert.equal(f.students[0].institutionCode,null);assert.equal(f.students[0].planActive,"PREMIUM");assert.equal(f.students[0].status,"ACTIVE");assert.equal(f.memberships[1].status,"APPROVED");
});
test("platform credential setup only accepts live platform admin, returns no hash, resets sessions",async()=>{
 const f=fixture(),admin={studentId:"platform-admin",role:"ADMIN",roles:["ADMIN"],active:true};
 await assert.rejects(people.setPlatformMemberCredentials(f.db,{...admin,role:"SALES",roles:["SALES"]},"school-a","teacher-a",{password:"Password123"}),{status:403});
 await assert.rejects(people.setPlatformMemberCredentials(f.db,admin,"school-a","teacher-b",{password:"Password123"}),{status:404});
 const {item}=await people.setPlatformMemberCredentials(f.db,admin,"school-a","manager-a",{password:"NewPassword123"});
 assert.equal(item.hasCredentials,true);assert.equal(item.passwordHash,undefined);
 assert.ok(f.calls.some(([key,w])=>key==="session.delete"&&w.memberId==="manager-a"));
});

test("master is activated by platform administrator and creates a separate manager credential",async()=>{
 const f=fixture(),platformAdmin={studentId:"platform-admin",role:"ADMIN",roles:["ADMIN"],active:true};
 f.admin.isMaster=true;f.admin.passwordHash=null;
 await assert.rejects(auth.institutionLogin(f.db,{code:"alpha",email:f.admin.email,password:"TestPassword123"}),{status:401});
 const {item}=await people.setPlatformMemberCredentials(f.db,platformAdmin,"school-a",f.admin.id,{password:"MasterPasswordUnique123"});
 assert.equal(item.isMaster,true);assert.equal(item.hasCredentials,true);assert.equal(item.passwordHash,undefined);
 const session=await auth.institutionLogin(f.db,{code:"alpha",email:f.admin.email,password:"MasterPasswordUnique123"});
 assert.equal(session.member.isMaster,true);assert.equal(session.permissions.canManageManagers,true);
 const created=await people.createTeamMember(f.db,session.member,{name:"Gestor novo",email:"new-manager@example.invalid",role:"MANAGER",subjects:[],password:"DifferentManagerPass123"});
 assert.equal(created.item.role,"MANAGER");assert.equal(created.item.hasCredentials,true);assert.equal(Boolean(created.item.isMaster),false);
 const gestorSession=await auth.institutionLogin(f.db,{code:"alpha",email:"new-manager@example.invalid",password:"DifferentManagerPass123"});
 assert.equal(gestorSession.permissions.canManageManagers,false);
 await assert.rejects(people.updateTeamMember(f.db,gestorSession.member,f.admin.id,{active:false}),{status:403});
});

test("teachers receive capabilities without access to institutional contract terms",()=>{const contract={planStartsAt:"2026-01-01",planEndsAt:"2027-01-01",moduleIds:["simulados"],pricePerStudentCents:1500};const permissions={canManageSimulations:true};let data=auth.clientInstitutionContext({member:{role:"TEACHER"},contract,permissions});assert.equal(data.contract,null);assert.deepEqual(data.permissions,permissions);assert.deepEqual(auth.clientInstitutionContext({member:{role:"ADMIN"},contract,permissions}).contract,contract);});
test("master assigns all institutional job titles without creating new privilege levels or permitting self-escalation",async()=>{
 const f=fixture();f.admin.isMaster=true;f.manager.isMaster=false;f.teacher.isMaster=false;
 const base={name:"Integrante",password:"Password123",subjects:[]};
 for(const [index,title] of ["DIRECTOR","COORDINATOR","SUPERVISOR"].entries()){
  const {item}=await people.createTeamMember(f.db,f.admin,{...base,email:"title-"+index+"@example.invalid",jobTitle:title});
  assert.equal(item.role,"MANAGER");assert.equal(item.jobTitle,title);assert.equal(item.passwordHash,undefined);
  const ctx=await auth.contextFor(f.db,item.id,"school-a");assert.equal(ctx.member.jobTitle,title);assert.equal(ctx.permissions.canDelegateRoles,false);
 }
 await assert.rejects(people.createTeamMember(f.db,f.admin,{...base,email:"mismatch@example.invalid",jobTitle:"DIRECTOR",role:"TEACHER"}),{status:400});
 await assert.rejects(people.createTeamMember(f.db,f.manager,{...base,email:"unauthorized@example.invalid",jobTitle:"SUPERVISOR"}),{status:403});
 await assert.rejects(people.updateTeamMember(f.db,f.manager,f.teacher.id,{jobTitle:"DIRECTOR"}),{status:403});
 await assert.rejects(people.updateOwnProfile(f.db,f.teacher,{jobTitle:"DIRECTOR"}),{status:400});
 await assert.rejects(people.updateTeamMember(f.db,f.admin,f.admin.id,{jobTitle:"DIRECTOR"}),{status:403});
 const changed=await people.updateTeamMember(f.db,f.admin,f.teacher.id,{jobTitle:"COORDINATOR"});
 assert.equal(changed.item.role,"MANAGER");assert.equal(changed.item.jobTitle,"COORDINATOR");assert.deepEqual(changed.item.subjects,[]);
 assert.ok(f.calls.some(([key,w])=>key==="session.delete"&&w.memberId===f.teacher.id));
 await assert.rejects(people.updateTeamMember(f.db,f.admin,f.teacher.id,{jobTitle:"TEACHER"}),{status:400});
 const returned=await people.updateTeamMember(f.db,f.admin,f.teacher.id,{jobTitle:"TEACHER",subjects:["MATEMATICA"]});
 assert.equal(returned.item.role,"TEACHER");assert.equal(returned.item.jobTitle,"TEACHER");
});

test("director is protected from supervisors and coordinators but master can manage the account",async()=>{
 const f=fixture();f.admin.isMaster=true;f.manager.isMaster=false;f.manager.jobTitle="DIRECTOR";
 for(const title of ["COORDINATOR","SUPERVISOR"]){
  const actor={...f.manager,id:"staff-"+title,jobTitle:title};
  await assert.rejects(people.updateTeamMember(f.db,actor,f.manager.id,{active:false}),{status:403});
  await assert.rejects(people.updateTeamMember(f.db,actor,f.manager.id,{jobTitle:"TEACHER",subjects:["MATEMATICA"]}),{status:403});
 }
 const result=await people.updateTeamMember(f.db,f.admin,f.manager.id,{active:false});
 assert.equal(result.item.active,false);assert.equal(result.item.jobTitle,"DIRECTOR");
});

test("manager can deactivate and reactivate an approved school student without losing enrollment or personal data",async()=>{
 const f=fixture(),school=f.students.find(s=>s.id==="student-a"),membership=f.memberships.find(m=>m.id==="approved-a");
 const personal={...school,id:"personal-a",accountScope:"PERSONAL",studentType:"INDIVIDUAL",institutionCode:null,planActive:"PREMIUM"};
 f.students.push(personal);
 await assert.rejects(people.changeStudentStatus(f.db,f.teacher,school.id,{status:"SUSPENDED",expectedStatus:"ACTIVE"}),{status:403});
 await assert.rejects(people.changeStudentStatus(f.db,f.manager,"student-b",{status:"SUSPENDED",expectedStatus:"ACTIVE"}),{status:404});
 await assert.rejects(people.changeStudentStatus(f.db,f.manager,personal.id,{status:"SUSPENDED",expectedStatus:"ACTIVE"}),{status:404});
 assert.equal((await people.overview(f.db,f.manager)).billing.billableStudents,1);
 const result=await people.changeStudentStatus(f.db,f.manager,school.id,{status:"SUSPENDED",expectedStatus:"ACTIVE"});
 assert.equal(result.status,"SUSPENDED");assert.equal(school.statusReason,"INSTITUTION");assert.equal(school.institutionCode,"alpha");assert.equal(membership.status,"APPROVED");
 assert.equal(personal.status,"ACTIVE");assert.equal(personal.planActive,"PREMIUM");
 assert.equal((await people.overview(f.db,f.manager)).billing.billableStudents,0);
 assert.ok(f.calls.some(([method,where])=>method==="studentSession.deleteMany"&&where.studentId===school.id));
 assert.ok(f.calls.some(([method,where])=>method==="studentLoginGrant.deleteMany"&&where.studentId===school.id));
 assert.equal(f.audits.at(-1).action,"DEACTIVATE_PORTAL_STUDENT");
 await assert.rejects(people.changeStudentStatus(f.db,f.manager,school.id,{status:"SUSPENDED",expectedStatus:"ACTIVE"}),{status:409});
 const activated=await people.changeStudentStatus(f.db,f.manager,school.id,{status:"ACTIVE",expectedStatus:"SUSPENDED"});
 assert.equal(activated.status,"ACTIVE");assert.equal(school.statusReason,null);assert.equal((await people.overview(f.db,f.manager)).billing.billableStudents,1);
 school.status="SUSPENDED";school.statusReason="SECURITY";
 await assert.rejects(people.changeStudentStatus(f.db,f.manager,school.id,{status:"ACTIVE",expectedStatus:"SUSPENDED"}),{status:403});
 school.status="DELETED";school.deletedAt=new Date();
 await assert.rejects(people.changeStudentStatus(f.db,f.manager,school.id,{status:"ACTIVE",expectedStatus:"SUSPENDED"}),{status:404});
});
