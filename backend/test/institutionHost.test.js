const test=require("node:test"),assert=require("node:assert/strict");
const {tenantFromOrigin,publicTenant,publicTenantLogo,studentAllowedOnTenant,tenantMismatch}=require("../src/services/institutionHost");
const school={id:"s1",name:"Colégio Teste",institutionCode:"colegioteste",status:"ACTIVE",deletedAt:null};
const mock=(rows=[school],link=true)=>({student:{findMany:async()=>rows},institutionProfile:{findUnique:async()=>({brandColor:"violet",logoUrl:"private",secret:"private"})},institutionMembershipRequest:{findFirst:async({where})=>link&&where.institutionId==="s1"&&where.studentId==="a"?{id:"link"}:null}});
test("only canonical one-label institutional origins accepted",()=>{
 assert.equal(tenantFromOrigin("https://colegioteste.vestibule.com.br"),"colegioteste");
 assert.equal(tenantFromOrigin("http://colegioteste.localhost:5173"),"colegioteste");
 for(const origin of ["https://vestibule.com.br","https://www.vestibule.com.br","https://sub.colegioteste.vestibule.com.br","https://colegioteste.vestibule.com.br.evil.test","http://colegioteste.vestibule.com.br","https://colegioteste.vestibule.com.br:444","https://api.vestibule.com.br","https://a_b.vestibule.com.br","https://example.test"])assert.equal(tenantFromOrigin(origin),null,origin);
 assert.equal(tenantMismatch("colegioteste","outraescola"),true);assert.equal(tenantMismatch("colegioteste","ColegioTeste"),false);
});
test("public descriptor is minimal, active and unambiguous",async()=>{
 assert.deepEqual(await publicTenant(mock(),"colegioteste"),{name:"Colégio Teste",code:"colegioteste",color:"violet",hasLogo:false});
 assert.equal(await publicTenant(mock([]),"colegioteste"),null);
 assert.equal(await publicTenant(mock([school,school]),"colegioteste"),null);
 assert.equal(await publicTenant(mock([{...school,status:"SUSPENDED"}]),"colegioteste"),null);
});
test("tenant student access requires current approved or requested membership and rejects other schools",async()=>{
 const a={id:"a",status:"ACTIVE",role:"STUDENT",studentType:"INSTITUTIONAL",institutionCode:"colegioteste"};
 assert.equal(await studentAllowedOnTenant(mock(),a,"colegioteste"),true);
 assert.equal(await studentAllowedOnTenant(mock(),{...a,institutionCode:"outrocolegio"},"colegioteste"),false);
 assert.equal(await studentAllowedOnTenant(mock([school],false),a,"colegioteste"),false);
 assert.equal(await studentAllowedOnTenant(mock(),{...a,status:"SUSPENDED"},"colegioteste"),false);
 assert.equal(await studentAllowedOnTenant(mock(),{...a,studentType:"INDIVIDUAL",institutionCode:null},"colegioteste"),true);
 assert.equal(await studentAllowedOnTenant(mock(),a,null),true);
});

test("public logo exposes only the current institutional brand asset, not avatars or another tenant",async()=>{
 const id="00000000-0000-4000-8000-000000000001";
 const db=mock();db.institutionProfile.findUnique=async()=>({logoUrl:"/api/media/"+id});
 let metadata={kind:"logo",scope:"institution",tenantId:"s1",ownerId:"member",mime:"image/png"};
 const store={lookup:async key=>{assert.equal(key,id);return metadata;},read:async()=>Buffer.from("test")};
 assert.equal((await publicTenantLogo(db,"colegioteste",store)).buffer.toString(),"test");
 metadata={...metadata,kind:"avatar"};assert.equal(await publicTenantLogo(db,"colegioteste",store),null);
 metadata={...metadata,kind:"logo",tenantId:"s2"};assert.equal(await publicTenantLogo(db,"colegioteste",store),null);
});
