const test=require("node:test"),assert=require("node:assert/strict"),bcrypt=require("bcrypt");
const unified=require("../src/services/InstitutionUnifiedAuthService");
async function fixture(){
 const school={id:"school-a",institutionCode:"school-a",role:"INSTITUTION",status:"ACTIVE",deletedAt:null};
 const student={id:"student",email:"both@gmail.com",role:"STUDENT",accountScope:"SCHOOL:school-a",status:"ACTIVE",deletedAt:null,institutionCode:school.institutionCode,studentType:"INSTITUTIONAL",passwordHash:await bcrypt.hash("student-pass",4)};
 const member={id:"member",email:student.email,institutionId:school.id,role:"MANAGER",active:true,passwordHash:await bcrypt.hash("staff-pass",4)};
 const calls=[];
 const db={student:{findMany:async({where})=>where.role==="INSTITUTION"?(where.institutionCode.equals===school.institutionCode?[school]:[]):where.accountScope===student.accountScope&&where.email.equals===student.email?[student]:[]},institutionTeamMember:{findMany:async({where})=>where.institutionId===member.institutionId&&where.email.equals===member.email?[member]:[]},institutionMembershipRequest:{findFirst:async()=>({id:"confirmed"})}};
 const handlers={student:async(body,code)=>{calls.push({kind:"student",code});if(student.status!=="ACTIVE")throw Object.assign(Error("Bloqueada"),{status:403,accountAccess:{status:student.status}});return {token:"student-token"};},staff:async({code})=>{calls.push({kind:"staff",code});return {token:"staff-token",member:{role:"MANAGER"}};}};
 return {db,school,student,member,calls,handlers};
}
test("tenant login detects the credentialed role, never simply matches email",async()=>{
 const f=await fixture(),login=(password,choice)=>unified.login(f.db,"school-a",{email:f.student.email,password,...(choice?{choice}:{})},f.handlers);
 assert.equal((await login("student-pass")).kind,"student");
 assert.equal((await login("staff-pass")).kind,"staff");
 await assert.rejects(login("staff-pass","student"),{status:401});
 await assert.rejects(login("student-pass","staff"),{status:401});
 await assert.rejects(login("wrong"),{status:401});
 assert.equal(f.calls.length,2);
 await assert.rejects(unified.login(f.db,"school-b",{email:f.student.email,password:"staff-pass"},f.handlers),{status:401});
 await assert.rejects(unified.login(f.db,null,{email:f.student.email,password:"staff-pass"},f.handlers),{status:401});
});
test("role chooser is returned only when both actual credentials are valid; no sessions issued yet",async()=>{
 const f=await fixture();f.member.passwordHash=await bcrypt.hash("student-pass",4);
 const login=(choice)=>unified.login(f.db,"school-a",{email:f.student.email,password:"student-pass",...(choice?{choice}:{})},f.handlers);
 assert.deepEqual(await login(),{choices:["student","staff"]});assert.equal(f.calls.length,0);
 assert.equal((await login("staff")).kind,"staff");
 f.member.active=false;assert.equal((await login()).kind,"student");
 f.student.status="SUSPENDED";await assert.rejects(login(),e=>e.status===403&&e.accountAccess.status==="SUSPENDED");
});
test("Google auto detection returns only tenant-local eligible existing identities",async()=>{
 const f=await fixture();const roles=()=>unified.googleRoles(f.db,"school-a",f.student.email);
 assert.deepEqual(await roles(),{student:true,staff:true,hasStudent:true,hasStaff:true});
 f.member.active=false;assert.deepEqual(await roles(),{student:true,staff:false,hasStudent:true,hasStaff:true});
 f.student.status="SUSPENDED";assert.deepEqual(await roles(),{student:false,staff:false,hasStudent:true,hasStaff:true});
});
