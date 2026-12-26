const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/SharedStudentProfileService");
function fixture(){
 const base={email:"one@example.invalid",role:"STUDENT",status:"ACTIVE",deletedAt:null,emailVerifiedAt:new Date(),passwordHash:"shared",googleId:null,createdAt:new Date("2026-01-01"),name:"Personal Name",nickname:"Personal"};
 const personal={...base,id:"personal",accountScope:"PERSONAL",studentType:"INDIVIDUAL",googleId:"google"};
 const school={...base,id:"school-profile",name:"Old School Name",nickname:null,accountScope:"SCHOOL:a",studentType:"INSTITUTIONAL",institutionCode:"alpha",passwordHash:"school-hash"};
 const unverified={...school,id:"unverified",accountScope:"SCHOOL:b",institutionCode:"beta",emailVerifiedAt:null,passwordHash:"different-unverified"};
 const pending={...school,id:"pending",accountScope:"SCHOOL:c",studentType:"INDIVIDUAL",institutionCode:null};
 const disabled={...school,id:"inactive",accountScope:"SCHOOL:d",institutionCode:"delta",status:"SUSPENDED"};
 const other={...school,id:"unrelated",email:"other@example.invalid"};
 const students=[personal,school,unverified,pending,disabled,other];
 const institutions=[{id:"a",institutionCode:"alpha",name:"Alpha",role:"INSTITUTION",status:"ACTIVE",deletedAt:null},{id:"b",institutionCode:"beta",name:"Beta",role:"INSTITUTION",status:"ACTIVE",deletedAt:null}];
 const addresses=new Map([["personal",{city:"Example",state:"MG"}],["unverified",{city:"Private"}],["inactive",{city:"Old"}]]);
 const whereEmail=(row,where)=>row.email.toLowerCase()===where.email.equals.toLowerCase();
 const db={
  student:{
   findUnique:async({where})=>students.find(row=>row.id===where.id)||null,
   findMany:async({where})=>where.role==="INSTITUTION"?institutions.filter(row=>row.institutionCode===where.institutionCode.equals):students.filter(row=>whereEmail(row,where)&&row.status===where.status&&!row.deletedAt),
   findFirst:async({where})=>institutions.find(row=>row.id===where.id)||null,
   updateMany:async({where,data})=>{const row=students.find(row=>row.id===where.id&&row.accountScope===where.accountScope&&row.email===where.email&&row.status==="ACTIVE"&&!row.deletedAt);if(!row)return {count:0};Object.assign(row,data);return {count:1};}
  },
  studentAddress:{findMany:async({where})=>where.ownerId.in.filter(id=>addresses.has(id)).map(ownerId=>({ownerId,data:addresses.get(ownerId)})),upsert:async({where,create,update})=>{const data=addresses.has(where.ownerId)?update.data:create.data;addresses.set(where.ownerId,data);return {data};}},
  institutionMembershipRequest:{findFirst:async({where})=>where.status==="APPROVED"&&where.studentId==="school-profile"&&where.institutionId==="a"?{id:"approved"}:where.status==="APPROVED"&&where.studentId==="unverified"&&where.institutionId==="b"?{id:"unverified-approved"}:null}
 };
 return {db,students,personal,school,unverified,pending,disabled,other,addresses};
}
test("existing verified school profile receives personal name, nickname and address only",async()=>{
 const f=fixture();
 const result=await svc.reconcileProfile(f.db,f.school.id);
 assert.equal(result.profiles,2);assert.equal(f.school.name,f.personal.name);assert.equal(f.school.nickname,f.personal.nickname);
 assert.deepEqual(f.addresses.get(f.school.id),{city:"Example",state:"MG"});
 for(const profile of [f.unverified,f.pending,f.disabled,f.other])assert.equal(profile.name,"Old School Name");
 assert.equal(f.addresses.get("unverified").city,"Private");assert.equal(f.addresses.has("pending"),false);
});
test("updates from either confirmed profile synchronize only allowed personal fields",async()=>{
 const f=fixture();f.school.name="Updated Name";f.school.nickname="New";
 await svc.syncName(f.db,f.school.id,{name:f.school.name,nickname:f.school.nickname,planActive:"PREMIUM",phone:"private"});
 assert.equal(f.personal.name,"Updated Name");assert.equal(f.personal.nickname,"New");assert.equal(f.personal.planActive,undefined);assert.equal(f.personal.phone,undefined);
 await svc.syncAddress(f.db,f.school.id,{city:"New city"});
 assert.deepEqual(f.addresses.get("personal"),{city:"New city"});
 await svc.syncAddress(f.db,f.personal.id,null);
 assert.deepEqual(f.addresses.get("personal"),{});assert.deepEqual(f.addresses.get("school-profile"),{});
 await svc.reconcileProfile(f.db,f.school.id);
 assert.deepEqual(f.addresses.get("school-profile"),{});assert.equal(f.addresses.get("inactive").city,"Old");
});
test("when the personal address has never been set, preserve the verified school address",async()=>{
 const f=fixture();f.addresses.delete("personal");f.addresses.set("school-profile",{city:"School Town"});
 await svc.reconcileProfile(f.db,f.personal.id);
 assert.deepEqual(f.addresses.get("personal"),{city:"School Town"});
});
