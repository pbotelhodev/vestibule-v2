const svc=require("./EssayService"),cloud=require("./EssayCloudflareProvider");
const maxAttempts=6;
async function tick(db,now=new Date(),service=svc){
 const cutoff=new Date(now.getTime()-120000);
 if(!service.aiReady()&&process.env.ESSAY_AI_PILOT_ENABLED!=="true")return false;
 const row=await db.essaySubmission.findFirst({where:{archivedAt:null,aiConsentAt:{not:null},aiNextAttemptAt:{lte:now},OR:[{status:"PENDING"},{status:"REVIEWING",updatedAt:{lt:cutoff}}]},orderBy:[{aiNextAttemptAt:"asc"},{submittedAt:"asc"}],select:{id:true,studentId:true,institutionId:true,aiConsentProvider:true,aiNextAttemptAt:true,aiAttemptCount:true,status:true,updatedAt:true}});
 if(!row)return false;
 const where={id:row.id,archivedAt:null,aiNextAttemptAt:row.aiNextAttemptAt,status:row.status,updatedAt:row.updatedAt};
 const student=await db.student.findUnique({where:{id:row.studentId},select:{id:true,institutionCode:true}});
 const school=!!row.institutionId,tenant=school?String(student?.institutionCode||"").toLowerCase():null;
 try{const scope=await service.studentScope(db,{id:row.studentId},tenant,school,school);if(scope.institutionId!==row.institutionId)throw Object.assign(Error(),{status:403});}
 catch(e){if(e.status===403){await db.essaySubmission.updateMany({where,data:{aiNextAttemptAt:null,status:"PENDING"}});return false;}throw e;}
 const pilot=service.pilotCloud({id:row.studentId},tenant,school,row.id);
 const provider=pilot?"cloudflare":service.providerDisclosure().aiProvider;
 if(!provider)return false;
 if(provider!==row.aiConsentProvider){await db.essaySubmission.updateMany({where,data:{aiNextAttemptAt:null,status:"PENDING"}});return false;}
 const available=pilot?cloud.quotaAvailable(pilot):await service.providerAvailable();
 if(!available)return false;
 const count=row.aiAttemptCount+1;
 if(count>maxAttempts){await db.essaySubmission.updateMany({where,data:{aiNextAttemptAt:null,status:"PENDING"}});return false;}
 const next=new Date(now.getTime()+Math.max(180000,Math.min(3600000,30000*2**count)));
 const claim=await db.essaySubmission.updateMany({where,data:{aiAttemptCount:count,aiNextAttemptAt:next,status:"PENDING"}});
 if(!claim.count)return false;
 try{
  await service.correctAI(db,{id:row.studentId},tenant,school,row.id,{consent:true,cloudConsent:provider==="cloudflare",adultConfirmed:provider==="cloudflare"});
 }catch(e){
  if(e.status===400||e.status===403||e.status===404||count>=maxAttempts)await db.essaySubmission.updateMany({where:{id:row.id,archivedAt:null,status:"PENDING",aiNextAttemptAt:next},data:{aiNextAttemptAt:null}});
 }
 return true;
}
function start(db){
 let running=false;
 async function run(){if(running)return;running=true;try{await tick(db);}catch{console.warn("[essay-auto] queue check failed");}finally{running=false;}}
 const timer=setInterval(run,5000);timer.unref();void run();return ()=>clearInterval(timer);
}
module.exports={tick,start};
