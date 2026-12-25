const test=require("node:test");
const assert=require("node:assert/strict");
const {roleFields,visibleJobTitle,jobLabel}=require("../src/services/institutionJobTitle");
const {permissionsFor,publicMember}=require("../src/services/InstitutionPortalAuthService");
const contract={active:true,moduleIds:["simulados","simulados_proprios","relatorios","questoes","redacao"],planStatus:"ACTIVE"};
test("director, coordinator and supervisor are equivalent management titles, never master/access roles",()=>{
 for(const title of ["DIRECTOR","COORDINATOR","SUPERVISOR"]){
  const fields=roleFields({jobTitle:title},{create:true});
  assert.deepEqual(fields,{role:"MANAGER",jobTitle:title});
  const member=publicMember({...fields,id:"member",isMaster:false,subjects:[],passwordHash:"secret"});
  assert.equal(member.jobTitle,title);assert.equal(member.passwordHash,undefined);
  assert.equal(permissionsFor(member,contract).canManageStudents,true);
  assert.equal(permissionsFor(member,contract).canDelegateRoles,false);
  assert.equal(permissionsFor(member,contract).canManageManagers,false);
 }
 const teacher=roleFields({jobTitle:"TEACHER"},{create:true});
 assert.deepEqual(teacher,{role:"TEACHER",jobTitle:"TEACHER"});
 assert.equal(permissionsFor({...teacher,subjects:["MATEMATICA"]},contract).canManageTeam,false);
 for(const body of [{jobTitle:"ADMIN"},{jobTitle:"MASTER"},{jobTitle:null},{role:"ADMIN",jobTitle:"DIRECTOR"},{role:"MANAGER",jobTitle:"TEACHER"},{role:"TEACHER",jobTitle:"COORDINATOR"},{jobTitle:"constructor"}])
  assert.throws(()=>roleFields(body,{create:true}),{status:400});
});
test("legacy role payloads preserve the title when permissions unchanged and clear stale titles on a transition",()=>{
 assert.deepEqual(roleFields({role:"TEACHER"},{create:true}),{role:"TEACHER",jobTitle:"TEACHER"});
 assert.deepEqual(roleFields({role:"MANAGER"},{create:true}),{role:"MANAGER",jobTitle:null});
 assert.deepEqual(roleFields({role:"MANAGER"},{oldRole:"MANAGER",oldTitle:"DIRECTOR"}),{});
 assert.deepEqual(roleFields({role:"TEACHER"},{oldRole:"MANAGER",oldTitle:"DIRECTOR"}),{role:"TEACHER",jobTitle:"TEACHER"});
 assert.deepEqual(roleFields({role:"MANAGER"},{oldRole:"TEACHER",oldTitle:"TEACHER"}),{role:"MANAGER",jobTitle:null});
 assert.deepEqual(roleFields({name:"unchanged"},{oldRole:"MANAGER",oldTitle:"COORDINATOR"}),{});
});
test("master label stays fixed; legacy managers without a title are not incorrectly named director",()=>{
 assert.equal(visibleJobTitle({isMaster:true,role:"ADMIN",jobTitle:"DIRECTOR"}),null);
 assert.equal(jobLabel({isMaster:true,role:"ADMIN",jobTitle:"DIRECTOR"}),"Conta master");
 assert.equal(jobLabel({role:"MANAGER",jobTitle:null}),"Gestor");
 assert.equal(jobLabel({role:"TEACHER",jobTitle:null}),"Professor");
 assert.equal(jobLabel({role:"MANAGER",jobTitle:"SUPERVISOR"}),"Supervisor");
});
