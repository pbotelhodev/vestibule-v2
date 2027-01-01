const bcrypt=require("bcrypt");
const {schoolForCode,studentAllowedOnTenant}=require("./institutionHost");
const scopes=require("./StudentAccountScopes");
const auth=require("./InstitutionPortalAuthService");
const invalid=()=>auth.fail("E-mail ou senha inválidos.",401);
const dummyHash="$2b$12$C6UzMDM.H6dfI/f/IKcEe.9DwkQxM15W7sk28eZmcE2ozs1uyRQ6W";
const activeMember=row=>Boolean(row?.active===true&&row.passwordHash&&require("./InstitutionTemporaryPassword").temporaryAllowed(row)&&auth.ROLES.includes(row.role));
async function candidates(db,code,email){
 const school=await schoolForCode(db,code);if(!school)throw invalid();
 const [students,members]=await Promise.all([
  db.student.findMany({where:{role:"STUDENT",accountScope:scopes.schoolScope(school.id),...scopes.emailWhere(email)}}),
  db.institutionTeamMember.findMany({where:{institutionId:school.id,email:{equals:email,mode:"insensitive"}},take:2})
 ]);
 return {school,students,member:members.length===1?members[0]:null};
}
async function login(db,code,input,handlers={}){
 if(!code)throw invalid();
 let email,password,choice;
 try{const body=auth.pick(input,["email","password","choice"]);email=auth.normalizeEmail(body.email);password=body.password;choice=body.choice;if(typeof password!=="string"||!password||Buffer.byteLength(password)>72||choice!==undefined&&!["student","staff"].includes(choice))throw invalid();}catch{throw invalid();}
 const {school,students,member}=await candidates(db,code,email);
 const [matches,memberPassword]=await Promise.all([scopes.matchingCredentials(students,password),bcrypt.compare(password,member?.passwordHash||dummyHash)]);
 const validStaff=memberPassword&&activeMember(member);
 const validStudent=matches.find(r=>r.status==="ACTIVE"&&!r.deletedAt&&r.role==="STUDENT");
 const allowedStudent=validStudent&&await studentAllowedOnTenant(db,validStudent,code);
 const studentLogin=handlers.student||((body,tenant)=>require("./UserService").loginStudent(body,tenant));
 const staffLogin=handlers.staff||((body)=>auth.institutionLogin(db,body));
 const asStudent=async()=>({kind:"student",...await studentLogin({email,password},code)});
 const asStaff=async()=>({kind:"staff",...auth.clientInstitutionContext(await staffLogin({code:school.institutionCode,email,password}))});
 if(choice==="student"){if(!matches.length)throw invalid();return asStudent();}
 if(choice==="staff"){if(!validStaff)throw invalid();return asStaff();}
 if(validStaff&&allowedStudent)return {choices:["student","staff"]};
 if(validStaff)return asStaff();
 if(matches.length)return asStudent();
 throw invalid();
}
async function googleRoles(db,code,email){
 const {students,member}=await candidates(db,code,email);
 const learner=students.length===1?students[0]:null;
 const student=Boolean(learner&&learner.status==="ACTIVE"&&!learner.deletedAt&&await studentAllowedOnTenant(db,learner,code));
 const staff=activeMember(member)&&member.mustChangePassword!==true;
 return {student,staff,hasStudent:Boolean(learner),hasStaff:Boolean(member)};
}
module.exports={login,googleRoles};
