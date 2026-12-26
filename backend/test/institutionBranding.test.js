const {test}=require("node:test"),assert=require("node:assert/strict");
const {updateBranding,getBranding,studentBranding,COLORS}=require("../src/services/InstitutionBrandingService");
const school={id:"school",name:"School",status:"ACTIVE",institutionCode:"school-code"};
const manager={id:"manager",institutionId:"school",role:"MANAGER"};
const now=new Date("2026-12-24T20:00:00Z");
function fixture(){
 let profile={institutionId:"school",brandColor:"teal",logoUrl:null,planStatus:"ACTIVE",planStartsAt:new Date("2026-01-01"),planEndsAt:new Date("2027-01-01")};const audit=[];
 const tx={
 student:{findFirst:async({where})=>where.id===school.id?school:null},
 institutionTeamMember:{findFirst:async({where})=>where.id===manager.id&&where.institutionId===school.id?{id:manager.id}:null},
 institutionMembershipRequest:{findFirst:async({where})=>where.studentId==="s1"&&where.institutionId===school.id?{id:"membership"}:null},
 institutionProfile:{findUnique:async({where})=>where.institutionId===school.id?profile:null,upsert:async({where,update})=>{assert.equal(where.institutionId,"school");profile={...profile,...update};return profile;}},
 staffAudit:{create:async({data})=>{audit.push(data);return data;}},
 };
 return {...tx,$transaction:async fn=>fn(tx),audit,getProfile:()=>profile};
}
test("school branding validates palette and tenant-owned logo and preserves contract",async()=>{
 const db=fixture();assert.ok(COLORS.includes("yellow"));
 assert.deepEqual(await getBranding(db,school.id),{color:"teal",logoUrl:null});
 const url="/api/media/123e4567-e89b-42d3-a456-426614174000";
 let checked=false;const verifier=async (ref,scope)=>{assert.equal(ref,url);assert.deepEqual(scope,{kind:"logo",tenantId:"school"});checked=true;return true;};
 assert.deepEqual(await updateBranding(db,school,manager,{color:"navy",logoUrl:url},verifier),{color:"navy",logoUrl:url});assert.ok(checked);
 assert.equal(db.getProfile().planStatus,"ACTIVE");assert.equal(db.audit[0].details.memberId,"manager");
 assert.deepEqual(await updateBranding(db,school,manager,{logoUrl:null}),{color:"navy",logoUrl:null});
 for(const invalid of [{color:"url(https://evil)"},{ownerId:"other"},{logoUrl:123}])await assert.rejects(updateBranding(db,school,manager,invalid),{status:400});
 await assert.rejects(updateBranding(db,school,{...manager,role:"TEACHER"},{color:"rose"}),{status:403});
 await assert.rejects(updateBranding(db,school,{...manager,institutionId:"other"},{color:"rose"}),{status:403});
 await assert.rejects(updateBranding(db,school,manager,{logoUrl:url},async()=>false),{status:403});
});
test("branding only reaches approved students of the active institution and expires with contract",async()=>{
 const db=fixture(),student={id:"s1",role:"STUDENT",status:"ACTIVE",studentType:"INSTITUTIONAL",institutionCode:school.institutionCode},membership={status:"APPROVED",institution:school,institutionAvailable:true};
 assert.deepEqual(await studentBranding(db,student,membership,now),{id:"school",name:"School",color:"teal",logoUrl:null});
 assert.equal(await studentBranding(db,{...student,id:"other"},membership,now),null);
 assert.equal(await studentBranding(db,student,{...membership,status:"PENDING"},now),null);
 assert.equal(await studentBranding(db,student,membership,new Date("2027-01-02")),null);
});

test("every public preview color is accepted and preserved by institutional branding",async()=>{
 const {palettes}=await import("../../frontend/src/services/institutionBrandPalette.js");
 assert.deepEqual(COLORS,Object.keys(palettes));
 const db=fixture();
 function luminance(hex){const p=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*p[0]+.7152*p[1]+.0722*p[2]}
 for(const color of COLORS){
  assert((1.05/(luminance(palettes[color].primary)+.05))>=4.5,color+" contrast on white");
  if(palettes[color].accent){const a=luminance(palettes[color].accent),b=luminance(palettes[color].accentFg);assert((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,color+" accent foreground contrast");}
  assert.equal((await updateBranding(db,school,manager,{color})).color,color);
  assert.equal((await getBranding(db,school.id)).color,color);
 }
});
