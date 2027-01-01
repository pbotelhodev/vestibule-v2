const {test}=require("node:test");
const assert=require("node:assert/strict");
const {normalizePricingPatch,validatePricing,computePricing}=require("../src/services/institutionPricing");
const {billingProjection}=require("../src/services/institutionBilling");
const {profilePatch}=require("../src/services/StaffInstitutionService");
const now=new Date("2027-01-15T00:00:00Z"),profile={planStatus:"ACTIVE",planStartsAt:new Date("2027-01-01"),planEndsAt:new Date("2028-01-01"),seatLimit:100,billingCycle:"annual",pricePerStudentCents:1700};
const admin={studentId:"admin",role:"ADMIN",roles:["ADMIN"],active:true};
const fixed={...profile,pricingMode:"FIXED_ANNUAL",pricePerStudentCents:null,fixedAnnualCents:1200001};
test("legacy annual rate retains gross/net exactly including zero students",()=>{
 for(const count of [0,1,100,120]){
  const p=billingProjection(profile,count,now);
  assert.equal(p.pricingMode,"PER_STUDENT");assert.equal(p.grossCycleCents,count*1700*12);assert.equal(p.cycleDiscountCents,0);assert.equal(p.netCycleCents,p.grossCycleCents);assert.equal(p.cycleProjectionCents,p.netCycleCents);
 }
});
test("fixed annual cost does not depend on actual enrollment; monthly equivalent rounded only for presentation",()=>{
 for(const count of [0,100,500]){
  const q=billingProjection(fixed,count,now);
  assert.equal(q.grossCycleCents,1200001);assert.equal(q.cycleDiscountCents,0);assert.equal(q.netCycleCents,1200001);assert.equal(q.annualProjectionCents,1200001);assert.equal(q.monthlyCents,100000);assert.equal(q.pricePerStudentCents,null);
 }
 const proposed=billingProjection({...fixed,planStatus:"PROPOSED"},0,now);
 assert.equal(proposed.netCycleCents,1200001);assert.equal(proposed.cycleProjectionCents,null);assert.equal(proposed.monthlyCents,null);
});
test("monthly percentage rounds half up and fixed discount capped dynamically at actual gross",()=>{
 assert.equal(computePricing({...profile,billingCycle:"monthly",pricePerStudentCents:1,discountBasisPoints:5000},1).cycleDiscountCents,1);
 const q=computePricing({...profile,billingCycle:"monthly",discountCents:5000},2);
 assert.equal(q.grossCycleCents,3400);assert.equal(q.cycleDiscountCents,3400);assert.equal(q.netCycleCents,0);
 const big=computePricing({...profile,pricePerStudentCents:100000000,discountBasisPoints:1234},100000);
 assert.equal(big.grossCycleCents,120000000000000);assert.equal(big.cycleDiscountCents,14808000000000);assert.equal(big.netCycleCents,105192000000000);
});
test("pricing validates mode, cycle, mutually exclusive discount, forecast, dry or stale fields",()=>{
 assert.doesNotThrow(()=>validatePricing(profile,{requirePrice:true}));
 assert.doesNotThrow(()=>validatePricing(fixed,{requirePrice:true}));
 for(const p of [{...fixed,billingCycle:"monthly"},{...fixed,pricePerStudentCents:10},{...fixed,fixedAnnualCents:null},{...fixed,discountCents:1200002},{...fixed,discountCents:0},{...fixed,discountBasisPoints:0},{...fixed,discountBasisPoints:1000},{...profile,fixedAnnualCents:10},{...profile,discountBasisPoints:10001},{...profile,discountCents:1,discountBasisPoints:1},{...profile,seatLimit:null,discountCents:100},{...profile,billingCycle:null,discountBasisPoints:100},{...profile,discountCents:profile.seatLimit*profile.pricePerStudentCents*12+1}])assert.throws(()=>validatePricing(p),{status:400});
 for(const v of [1.1,-1,"10",2147483648])assert.throws(()=>normalizePricingPatch({fixedAnnualCents:v}),{status:400});
});
test("staff profile patch accepts explicit switch and rejects sales change on active contracts",()=>{
 const next=profilePatch(admin,profile,{pricingMode:"FIXED_ANNUAL",fixedAnnualCents:1200001,pricePerStudentCents:null,discountCents:null});
 assert.deepEqual(next,{pricePerStudentCents:null,pricingMode:"FIXED_ANNUAL",fixedAnnualCents:1200001,discountCents:null});
 assert.throws(()=>profilePatch({...admin,role:"SALES",roles:["SALES"]},profile,{discountBasisPoints:200}),{status:403});
 assert.throws(()=>profilePatch(admin,profile,{pricingMode:"FIXED_ANNUAL",fixedAnnualCents:1200001}),{status:400});
});
test("actual HTTP staff pricing route accepts fixed annual and rejects invalid combination",async()=>{
 const express=require("express"),{once}=require("node:events");
 let schoolProfile={institutionId:"school",...profile};
 const audits=[];
 const db={$transaction:fn=>fn(db),student:{findFirst:async()=>({id:"school",role:"INSTITUTION",status:"ACTIVE",institutionCode:"school"})},
 institutionProfile:{findUnique:async()=>schoolProfile,upsert:async({update})=>{schoolProfile={...schoolProfile,...update};return schoolProfile;}},staffAudit:{create:async({data})=>audits.push(data)}};
 const prismaPath=require.resolve("../src/db/prisma"),previous=require.cache[prismaPath];
 require.cache[prismaPath]={id:prismaPath,filename:prismaPath,loaded:true,exports:db};
 const app=express();app.use(express.json());app.use((req,_res,next)=>{req.staff=admin;req.user={id:admin.studentId};next();});app.use("/api/staff",require("../src/routes/StaffInstitutionRoute"));
 const server=app.listen(0,"127.0.0.1");await once(server,"listening");
 try{
  const url="http://127.0.0.1:"+server.address().port+"/api/staff/institutions/school/profile";
  const patch=body=>fetch(url,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
  const result=await patch({pricingMode:"FIXED_ANNUAL",fixedAnnualCents:2000000,pricePerStudentCents:null,discountBasisPoints:null});assert.equal(result.status,200);assert.equal((await result.json()).profile.fixedAnnualCents,2000000);
  assert.equal(billingProjection(schoolProfile,0,now).cycleProjectionCents,2000000);
  const bad=await patch({discountCents:1000});assert.equal(bad.status,400);
  assert.equal(audits.length,1);
 }finally{server.closeAllConnections();server.close();if(previous)require.cache[prismaPath]=previous;else delete require.cache[prismaPath];}
});
test("fixed conversion from annual lead ignores inherited monthly equivalent only when mode is fixed",async()=>{
 const svc=require("../src/services/StaffManagementService");
 const lead={id:"lead-one",institutionName:"School",institutionEmail:"school@example.invalid",email:"school@example.invalid",representativeName:"Master",role:"Diretor",status:"CONTACTED",studentCount:100,billingCycle:"annual",pricePerStudentCents:1000,totalCents:1080000,moduleIds:["simulados"],archivedAt:null,convertedInstitutionId:null};
 const steps=[];const db={$transaction:fn=>fn(db),enterpriseLead:{findUnique:async()=>({...lead}),updateMany:async()=>({count:1})},student:{findFirst:async()=>null,create:async({data})=>({id:"school",name:data.name,email:data.email,institutionCode:data.institutionCode,role:data.role})},institutionProfile:{create:async({data})=>{steps.push(data);return data;}},staffAudit:{create:async()=>({})}};
 await svc.convertLead(db,"admin",lead.id,{pricingMode:"FIXED_ANNUAL",fixedAnnualCents:1200000});
 assert.equal(steps[0].pricePerStudentCents,undefined);assert.equal(steps[0].fixedAnnualCents,1200000);
 await svc.convertLead(db,"admin",lead.id,{});assert.equal(steps[1].pricePerStudentCents,900);assert.equal(steps[1].discountBasisPoints,undefined);
});