const test=require("node:test");
const assert=require("node:assert/strict");
const management=require("../src/services/StaffManagementService");
const institution=require("../src/services/StaffInstitutionService");
const managementRoute=require("../src/routes/StaffManagementRoute");
const institutionRoute=require("../src/routes/StaffInstitutionRoute");
const body={name:"Example",simulationId:"sim"};
const params={id:"school",memberId:"member",simulationId:"sim"};
const fixtures=[
 [managementRoute,"post","/institutions",management,"createInstitution","CREATE_INSTITUTION",null,null,body,201],
 [managementRoute,"patch","/institutions/:id",management,"updateInstitution","UPDATE_INSTITUTION","school",null,body,200],
 [managementRoute,"patch","/leads/:id",management,"updateLead","UPDATE_LEAD",null,"school",body,200],
 [managementRoute,"post","/leads/:id/convert",management,"convertLead","CONVERT_LEAD",null,"school",body,201],
 [managementRoute,"post","/leads/:id/archive",management,"archiveLead","ARCHIVE_LEAD",null,"school",{},200],
 [institutionRoute,"patch","/institutions/:id/profile",institution,"updateProfile","UPDATE_PROFILE","school",null,body,200],
 [institutionRoute,"post","/institutions/:id/team",institution,"createTeamMember","CREATE_TEAM","school",null,body,201],
 [institutionRoute,"patch","/institutions/:id/team/:memberId",institution,"updateTeamMember","UPDATE_TEAM","school","member",body,200],
 [institutionRoute,"post","/institutions/:id/simulations",institution,"assignSimulation","ASSIGN_SIMULATION","school",null,body,201],
 [institutionRoute,"delete","/institutions/:id/simulations/:simulationId",institution,"unassignSimulation","UNASSIGN_SIMULATION","school","sim",{},200],
];
const roles=[["ADMIN"],["SALES"],["SALES","CONTENT","AFFILIATE"],["CONTENT"],["AFFILIATE"],["ADMIN","SALES"]];
function response(){
 return {statusCode:200,body:undefined,set(){return this;},status(code){this.statusCode=code;return this;},json(data){this.body=data;return this;}};
}
test("every institution mutation queues only non-admin commercial changes",async t=>{
 const Module=require("node:module");
 const originalLoad=Module._load;
 const dbId=require.resolve("../src/db/prisma");
 const originalDb=require.cache[dbId];
 const fakeDb={sentinel:true};
 let queued,called;
 const stubQueue={queueInstitutionChange:async(...args)=>{queued=args;return {queued:true,request:{id:"approval",status:"PENDING"}};}};
 Module._load=function(request,parent,isMain){if(request==="../services/StaffInstitutionApprovalService"&&[managementRoute,institutionRoute].includes(require.cache[parent.filename]?.exports))return stubQueue;return originalLoad.call(this,request,parent,isMain);};
 require.cache[dbId]={id:dbId,filename:dbId,loaded:true,exports:fakeDb};
 try{
  for(const [router,method,path,svc,fn,action,institutionId,resourceId,payload,status] of fixtures){
   await t.test(method+" "+path,async()=>{
    const route=router.stack.find(layer=>layer.route?.path===path && layer.route.methods[method]).route;
    const original=svc[fn];
    svc[fn]=async(...args)=>{called=args;return {id:"saved"};};
    try{
     for(const roleSet of roles){
      queued=called=undefined;
      const staff={active:true,studentId:"operator",role:roleSet[0],roles:roleSet};
      const req={staff,user:{id:"operator"},body,params};
      const res=response();let allowed=false;
      await route.stack[0].handle(req,res,()=>{allowed=true;});
      if(allowed)await route.stack[1].handle(req,res,err=>{throw err;});
      if(roleSet.length===1 && roleSet[0]==="ADMIN"){
       assert.equal(res.statusCode,status);
       assert.equal(called[0],fakeDb);
       assert.equal(queued,undefined);
      }else if(roleSet.includes("SALES")&&!roleSet.includes("ADMIN")){
       assert.equal(res.statusCode,202);
       assert.deepEqual(res.body,{queued:true,request:{id:"approval",status:"PENDING"}});
       assert.deepEqual(queued,[fakeDb,staff,action,{institutionId,resourceId,payload}]);
       assert.equal(called,undefined);
      }else{
       assert.equal(res.statusCode,403);
       assert.equal(queued,undefined);
       assert.equal(called,undefined);
      }
     }
    }finally{svc[fn]=original;}
   });
  }
 }finally{
  Module._load=originalLoad;
  if(originalDb)require.cache[dbId]=originalDb;else delete require.cache[dbId];
 }
});
