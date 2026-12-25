const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/ProfileAddressService");
test("addresses are optional and strictly validated",()=>{
 assert.equal(svc.normalizeAddress({}),null);
 assert.deepEqual(svc.normalizeAddress({zipCode:"39400-123",street:" Rua Exemplo ",state:"mg",number:"S/N"}),{zipCode:"39400123",street:"Rua Exemplo",number:"S/N",state:"MG"});
 for(const invalid of [{zipCode:"123"},{state:"XX"},{street:"<script>"},{ownerId:"other"},{city:42}])assert.throws(()=>svc.normalizeAddress(invalid),{status:400});
});
test("only owner can read/write their address; independent identity scopes",async()=>{
 const calls=[];
 const table={findUnique:async({where})=>{calls.push(where.ownerId);return {data:{city:"Example"}}},upsert:async({where,create})=>{assert.equal(where.ownerId,create.ownerId);calls.push(where.ownerId);return {data:create.data}},deleteMany:async({where})=>{calls.push(where.ownerId)}};
 const db={studentAddress:table,staffAddress:table,institutionMemberAddress:table};
 const student={id:"s1",role:"STUDENT",status:"ACTIVE"},staff={studentId:"admin-1",active:true},member={id:"teacher-1",institutionId:"school-1",role:"TEACHER",active:true};
 await svc.getOwn(db,"student",student);await svc.saveOwn(db,"staff",staff,{city:"Example"});await svc.saveOwn(db,"institution",member,{});
 assert.deepEqual(calls,["s1","admin-1","teacher-1"]);
 await assert.rejects(svc.getOwn(db,"student",{id:"x",role:"INSTITUTION",status:"ACTIVE"}),{status:403});
 await assert.rejects(svc.saveOwn(db,"staff",{studentId:"x",active:false},{city:"Example"}),{status:403});
});
