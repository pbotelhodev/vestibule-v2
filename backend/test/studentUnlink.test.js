const test=require("node:test"),assert=require("node:assert/strict"),{unlinkStudent}=require("../src/services/InstitutionMembershipService");
const admin={studentId:"admin",active:true,roles:["ADMIN"]};
const input={expectedInstitutionCode:"colegio",confirmation:"DESVINCULAR"};
function fixture({member,requests}={}){
 let row=member===null?null:{id:"student",role:"STUDENT",status:"ACTIVE",institutionCode:"colegio",studentType:"INSTITUTIONAL",planActive:"PREMIUM",...member};
 let history=requests??[{id:"approved",studentId:"student",institutionId:"school",status:"APPROVED",reviewedAt:new Date("2026-01-01T00:00:00Z"),reviewedBy:"old-admin"},{id:"pending",studentId:"student",institutionId:"other",status:"PENDING",reviewedAt:null,reviewedBy:null},{id:"rejected",studentId:"student",institutionId:"third",status:"REJECTED",reviewedAt:null,reviewedBy:null}];
 const records=[];
 const tx={
  student:{findFirst:async({where})=>{assert.equal(where.role,"STUDENT");assert.equal(where.status.not,"DELETED");assert.equal(where.AND[0].NOT.email.endsWith,"@staff.vestibule.invalid");assert.ok(where.AND[1].OR.some(x=>x.staffAccess?.is===null));return row?.id===where.id?{...row}:null;},updateMany:async({where,data})=>{assert.deepEqual(data,{institutionCode:null,studentType:"INDIVIDUAL"});assert.equal(where.id,row.id);assert.equal(where.institutionCode,row.institutionCode);row={...row,...data};return {count:1};}},
  institutionMembershipRequest:{findMany:async({where})=>history.filter(r=>r.studentId===where.studentId&&where.status.in.includes(r.status)).map(r=>({...r})),updateMany:async({where,data})=>{let count=0;history=history.map(r=>{if(r.studentId===where.studentId&&where.status.in.includes(r.status)){count++;return {...r,...data};}return r;});return {count};}},
  staffAudit:{create:async({data})=>{records.push(data);}}
 };
 return {db:{$transaction:async(fn,opts)=>{assert.equal(opts.isolationLevel,"Serializable");return fn(tx);}},student:()=>row,history:()=>history,audit:()=>records};
}
test("unlink requires an active administrator and explicit confirmation",async()=>{
 const {db}=fixture();
 for(const staff of [{...admin,roles:["SALES"]},{...admin,active:false},{...admin,removedAt:new Date()}])await assert.rejects(unlinkStudent(db,staff,"student",input),{status:403});
 await assert.rejects(unlinkStudent(db,admin,"student",{...input,confirmation:"yes"}),{status:400});
 await assert.rejects(unlinkStudent(db,admin,"student",{...input,planActive:"FREE"}),{status:400});
});
test("unlink clears institution and cancels active membership requests, preserves plan and historical approval audit",async()=>{
 const f=fixture();const result=await unlinkStudent(f.db,admin,"student",input);
 assert.deepEqual(result,{unlinked:true,studentId:"student",institutionCode:null,studentType:"INDIVIDUAL"});
 assert.equal(f.student().status,"ACTIVE");assert.equal(f.student().planActive,"PREMIUM");
 assert.deepEqual(f.history().map(r=>r.status),["CANCELED","CANCELED","REJECTED"]);
 assert.equal(f.audit()[0].action,"UNLINK_STUDENT_INSTITUTION");assert.equal(f.audit()[0].targetId,"student");assert.equal(f.audit()[0].details.previousInstitutionCode,"colegio");
 assert.equal(f.audit()[0].details.previousMembershipRequests[0].reviewedBy,"old-admin");assert.equal(f.audit()[0].details.previousMembershipRequests[0].reviewedAt,"2026-01-01T00:00:00.000Z");
 assert.equal(f.audit()[0].details.canceledCount,2);
});
test("stale or unavailable target cannot be unlinked",async()=>{
 const stale=fixture({member:{institutionCode:"outro"}});
 await assert.rejects(unlinkStudent(stale.db,admin,"student",input),{status:409});assert.equal(stale.student().institutionCode,"outro");assert.equal(stale.audit().length,0);
 const unlinked=fixture({member:{institutionCode:null}});await assert.rejects(unlinkStudent(unlinked.db,admin,"student",input),{status:409});
 const missing=fixture({member:null});await assert.rejects(unlinkStudent(missing.db,admin,"student",input),{status:404});
});
test("unlink legacy direct membership without approval history succeeds without modifying a suspended account",async()=>{
 const f=fixture({member:{status:"SUSPENDED"},requests:[]});await unlinkStudent(f.db,admin,"student",input);assert.equal(f.student().status,"SUSPENDED");assert.equal(f.student().institutionCode,null);assert.equal(f.audit()[0].details.canceledCount,0);
});
test("unlink route is protected by administrator-only middleware",async()=>{
 const router=require("../src/routes/StaffInstitutionRoute");const layer=router.stack.find(x=>x.route?.path==="/students/:studentId/unlink-institution");assert.ok(layer?.route.methods.post);const gate=layer.route.stack[0].handle;
 for(const role of ["ADMIN","SALES","CONTENT","AFFILIATE"]){let passed=false,status;gate({staff:{...admin,roles:[role]}},{status:n=>{status=n;return {json(){}}}},()=>{passed=true;});assert.equal(passed,role==="ADMIN");if(!passed)assert.equal(status,403);}
});
