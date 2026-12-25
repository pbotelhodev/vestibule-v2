const test=require("node:test"),assert=require("node:assert/strict"),service=require("../src/services/InstitutionPasswordResetService");
test("password recovery refuses malformed payloads and requests outside the institutional domain",async()=>{
 const token="a".repeat(64);
 for(const [tenant,body] of [[null,{token,newPassword:"ValidPass123",confirmPassword:"ValidPass123"}],["school",{token:"bad",newPassword:"ValidPass123",confirmPassword:"ValidPass123"}],["school",{token,newPassword:"ValidPass123",confirmPassword:"different"}],["school",{token,newPassword:"short",confirmPassword:"short"}],["school",{token,newPassword:"a".repeat(73),confirmPassword:"a".repeat(73)}],["school",{token,newPassword:"ValidPass123",confirmPassword:"ValidPass123",studentId:"someone"}]])await assert.rejects(()=>service.confirm({},tenant,body),{status:400});
 await assert.rejects(()=>service.start({},null,"student",async()=>{}),{status:403});
});
test("password recovery rejects expired and consumed tokens before retrieving any student",async()=>{
 const token="a".repeat(64);
 for(const row of [null,{expiresAt:new Date(0)},{usedAt:new Date(),expiresAt:new Date(Date.now()+60000)}]){
  const db={$transaction:fn=>fn({institutionPasswordReset:{findUnique:async()=>row}})};
  await assert.rejects(()=>service.confirm(db,"school",{token,newPassword:"ValidPass123",confirmPassword:"ValidPass123"}),{status:400});
 }
});
