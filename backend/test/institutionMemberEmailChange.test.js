const test=require("node:test"),assert=require("node:assert/strict"),svc=require("../src/services/InstitutionMemberEmailChangeService");
test("email change validates input and never accepts role escalation or missing tenant",async()=>{
 await assert.rejects(()=>svc.start({},null,{newEmail:"valid@example.invalid",password:"test"},async()=>{}),{status:403});
 await assert.rejects(()=>svc.start({}, {id:"x",institutionId:"s"},{newEmail:"bad",password:"test"},async()=>{}),{status:400});
 await assert.rejects(()=>svc.start({}, {id:"x",institutionId:"s"},{newEmail:"valid@example.invalid",password:"test",role:"ADMIN"},async()=>{}),{status:400});
 for(const input of [null,{token:"wrong"},{token:"a".repeat(64),newEmail:"attacker@example.invalid"}])await assert.rejects(()=>svc.confirm({},"school",input),{status:400});
 await assert.rejects(()=>svc.confirm({},null,{token:"a".repeat(64)}),{status:400});
});
test("expired and consumed institutional email confirmation links are rejected",async()=>{
 for(const row of [null,{expiresAt:new Date(0)},{expiresAt:new Date(Date.now()+60000),completedAt:new Date()}])await assert.rejects(()=>svc.confirm({$transaction:fn=>fn({institutionMemberEmailChange:{findUnique:async()=>row}})},"school",{token:"a".repeat(64)}),{status:400});
});
