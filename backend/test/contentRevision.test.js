'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const r=require('../src/services/ContentRevisionService'),admin=require('../src/services/ContentRevisionAdminService');
const env={VESTIBULE_CONTENT_REVISION_SECRET:'fixture-only-secret-not-production-123456789'};
const sid='898e13cd-43d6-41f5-be47-ddec80f6c833';
const media='/api/media/fixture-image';
const q={id:'q1',order:1,statement:'Question fixture only',statementAfterImage:null,subject:'GERAL',topic:'Fixture',enemItemRef:null,imageUrl:null,imageCaption:null,imageAlt:null,alternatives:'ABCDE'.split('').map((letter,i)=>({id:'choice'+letter,letter,text:'Fixture '+letter,imageUrl:i===0?media:null,imageCaption:null,isCorrect:i===1}))};
const sim={id:sid,publicId:'fixture-public',title:'Fixture',description:'Fixture',subject:'GERAL',enemYear:2005,timePerQuestionsSecond:100,totalTimeSeconds:null,references:[],ownerInstitutionId:null,createdByInstitutionMemberId:null,audienceClassId:null,published:true,reviewStatus:'APPROVED',deletedAt:null,questions:[q],_count:{attempts:1,institutions:0,scheduledRuns:0}};
const scope={userId:'student-fixture',simulationId:sid,institutionId:null};
function fixture(){let head=null,attempt={id:'legacy',contentRevisionId:null},rows=[],audit=[];const db={
 $transaction:async fn=>fn(db),$queryRaw:async()=>[],staffAccess:{findUnique:async ({where})=>where.studentId==='admin-fixture'?{active:true,removedAt:null,roles:['ADMIN']}:null},
 staffAudit:{create:async ({data})=>{audit.push(data);return data}},
 simulation:{findUnique:async()=>structuredClone(sim)},
 attempt:{count:async({where})=>where.contentRevisionId===null?(attempt.contentRevisionId?0:1):(attempt.contentRevisionId?1:0),updateMany:async({data})=>{if(attempt.contentRevisionId)return {count:0};Object.assign(attempt,data);return {count:1};}},
 simulationContentHead:{findUnique:async()=>head?{...head}:null,create:async({data})=>head={...data},updateMany:async({where,data})=>{if(!head||head.activeRevisionId!==where.activeRevisionId)return {count:0};Object.assign(head,data);return {count:1};}},
 simulationContentRevision:{create:async({data})=>{rows.push(structuredClone(data));return structuredClone(data);},findUnique:async({where})=>rows.find(r=>r.id===where.id)||null,findFirst:async({where})=>rows.find(r=>r.simulationId===where.simulationId&&r.contentHash===where.contentHash)||null,aggregate:async()=>({_max:{versionNumber:Math.max(...rows.map(r=>r.versionNumber))}})}
};return {db,get head(){return head},attempt,rows,audit};}
function proposal(){const before=r.snapshot(sim).questions[0];const after=structuredClone(before);after.statement='';after.statementAfterImage=before.statement;after.imageUrl=media;after.alternatives[0].imageUrl=null;
 for(const o of [before,after])for(const k of ['id','order','subject','topic','enemItemRef'])delete o[k];
 return {questionId:'q1',before,after};}
test('presentation-only proposal: image-first, IDs, answer and media preserved; reject injected media/key/tenant',()=>{
 const base=r.snapshot(sim),after=r.applyProposals(base,[proposal()]);assert.equal(after.questions[0].statement,'');assert.equal(after.questions[0].imageUrl,media);assert.equal(after.questions[0].alternatives[1].isCorrect,true);
 const wrong=structuredClone(after);wrong.questions[0].alternatives[0].imageUrl='/foreign';assert.throws(()=>r.assertPresentationOnly(base,wrong));
 const key=structuredClone(after);key.questions[0].alternatives[0].isCorrect=true;key.questions[0].alternatives[1].isCorrect=false;assert.throws(()=>r.assertPresentationOnly(base,key));
 const bad=structuredClone(after);bad.questions[0].statementAfterImage='';assert.throws(()=>r.validatePayload(bad));
 assert.throws(()=>r.snapshot({...sim,ownerInstitutionId:'another-tenant'}));
 const stale=proposal();stale.before.statement='wrong before';assert.throws(()=>r.applyProposals(base,[stale]));
});
test('actual admin and projection lifecycle: baseline compatibility, immutable revisions, signed draft, rollback and tenant scope',async()=>{
 process.env.VESTIBULE_CONTENT_REVISION_SECRET=env.VESTIBULE_CONTENT_REVISION_SECRET;
 const f=fixture();const base=r.snapshot(sim),expectedBaselineHash=r.hash(base);
 const args={simulationId:sid,expectedBaselineHash,reviewedBy:'admin-fixture',evidence:{scope:'KNOWN_BASELINE_AT_FREEZE'}};
 await assert.rejects(admin.freezeBaseline(f.db,{...args,reviewedBy:'not-admin'}));
 const frozen=await admin.freezeBaseline(f.db,args);assert.equal(f.attempt.contentRevisionId,frozen.baseline.id);assert.equal(frozen.linked,1);assert.equal((await admin.freezeBaseline(f.db,args)).alreadyFrozen,true);
 const initial=await r.examFor(f.db,sim,scope,{env,now:1000});assert.equal(initial.contentRevisionId,frozen.baseline.id);assert.equal(initial.questions[0].alternatives[1].isCorrect,undefined);
 assert.equal((await r.resolveSubmission(f.db,sim,scope,null,{env,now:1000})).id,frozen.baseline.id);
 const stageArgs={simulationId:sid,expectedBaseRevisionId:frozen.baseline.id,expectedBaseHash:expectedBaselineHash,reviewedBy:'admin-fixture',proposals:[proposal()],evidence:{sourceSha256:'a'.repeat(64),proposalSha256:'b'.repeat(64)}};
 const next=await admin.stageRevision(f.db,stageArgs);assert.equal((await admin.stageRevision(f.db,stageArgs)).id,next.id);assert.equal(f.rows.length,2);
 await assert.rejects(admin.activateRevision(f.db,{simulationId:sid,expectedActiveRevisionId:frozen.baseline.id,targetRevisionId:next.id,expectedTargetHash:next.contentHash,reviewedBy:'admin-fixture',confirm:false}));
 await admin.activateRevision(f.db,{simulationId:sid,expectedActiveRevisionId:frozen.baseline.id,targetRevisionId:next.id,expectedTargetHash:next.contentHash,reviewedBy:'admin-fixture',confirm:true});
 assert.equal(f.head.requireToken,true);
 await assert.rejects(r.resolveSubmission(f.db,sim,scope,null,{env,now:2000}));
 const fresh=await r.examFor(f.db,sim,scope,{env,now:2000});assert.equal(fresh.contentRevisionId,next.id);assert.equal(fresh.questions[0].imageUrl,media);assert.equal(fresh.questions[0].statement,'');assert.ok(!JSON.stringify(fresh).includes('isCorrect'));
 const resume=await r.examFor(f.db,sim,scope,{token:initial.contentRevisionToken,env,now:2001});assert.equal(resume.contentRevisionId,frozen.baseline.id);assert.equal(resume.questions[0].alternatives[0].imageUrl,media);
 assert.equal((await r.resolveSubmission(f.db,sim,scope,initial.contentRevisionToken,{env,now:2001})).id,frozen.baseline.id);
 assert.equal((await r.resolveSubmission(f.db,sim,scope,fresh.contentRevisionToken,{env,now:2001})).id,next.id);
 for(const other of [{...scope,userId:'other'},{...scope,institutionId:'tenant-x'},{...scope,simulationId:'other'}])await assert.rejects(r.resolveSubmission(f.db,sim,other,fresh.contentRevisionToken,{env,now:2001}));
 await assert.rejects(r.resolveSubmission(f.db,sim,scope,fresh.contentRevisionToken+'.extra',{env,now:2001}));
 await assert.rejects(r.resolveSubmission(f.db,sim,scope,fresh.contentRevisionToken,{env,now:26*3600000+2001}));
 assert.equal(r.bindResult({simulation:sim,simulationId:sid,contentRevisionId:frozen.baseline.id,contentRevision:frozen.baseline}).simulation.questions[0].alternatives[0].imageUrl,media);
 assert.equal(r.bindResult({simulation:sim,simulationId:sid,contentRevisionId:next.id,contentRevision:next}).simulation.questions[0].imageUrl,media);
 assert.throws(()=>r.readRevision({...next,payload:{...next.payload,title:'tampered'}},sid));
 await admin.activateRevision(f.db,{simulationId:sid,expectedActiveRevisionId:next.id,targetRevisionId:frozen.baseline.id,expectedTargetHash:frozen.baseline.contentHash,reviewedBy:'admin-fixture',confirm:true});
 assert.equal(f.head.requireToken,true);assert.equal(f.head.activeRevisionId,frozen.baseline.id);assert.equal((await r.resolveSubmission(f.db,sim,scope,fresh.contentRevisionToken,{env,now:3000})).id,next.id);
 assert.ok(f.audit.some(a=>a.action==='SIMULATION_CONTENT_REVISION_ACTIVATED'));assert.equal(f.attempt.contentRevisionId,frozen.baseline.id);assert.equal(f.rows.length,2);
});
test('student media ACL unchanged for moved figure, no cross-tenant, unrelated or unauthenticated authorization',async()=>{
 const {canReadMedia}=require('../src/services/MediaAccessService');const fake={simulation:{findFirst:async()=>sim},attempt:{findFirst:async({where})=>where.studentId===scope.userId?{id:'old'}:null}};
 const actor={scope:'student',id:scope.userId,student:{id:scope.userId,role:'STUDENT',status:'ACTIVE'}},meta={kind:'exam',id:'fixture-image',scope:'staff',ownerId:'admin',tenantId:null};
 assert.equal(await canReadMedia(fake,actor,meta,sim.publicId),true);
 assert.equal(await canReadMedia(fake,actor,{...meta,tenantId:'school-x'},sim.publicId),false);
 assert.equal(await canReadMedia(fake,actor,{...meta,id:'unrelated'},sim.publicId),false);
 assert.equal(await canReadMedia(fake,actor,meta,''),false);
 assert.equal(await canReadMedia(fake,{scope:'institution',id:'tenant-admin',tenantId:'school-x',member:{role:'ADMIN'}},meta,sim.publicId),false);
});

test('actual exam GET and submission/result entry points pin old and new revision without changing score or exposing key',async()=>{
 process.env.VESTIBULE_CONTENT_REVISION_SECRET=env.VESTIBULE_CONTENT_REVISION_SECRET;
 const {findSimulationExam}=require('../src/services/SimulationService');
 const {createAttempt}=require('../src/services/AttemptService');
 const canonical={...structuredClone(sim),updatedAt:new Date(),requiredPlan:'FREE'};
 const p1=r.snapshot(canonical),p2=r.applyProposals(p1,[proposal()]);
 const revisions=[{id:'actual-v1',simulationId:sid,contentHash:r.hash(p1),payload:p1},{id:'actual-v2',simulationId:sid,contentHash:r.hash(p2),payload:p2}];
 let head={simulationId:sid,baselineRevisionId:revisions[0].id,activeRevisionId:revisions[0].id,requireToken:false};const rows=[];
 const users=['u1','u2','u3'].map(id=>({id,status:'ACTIVE',role:'STUDENT',studentType:'PERSONAL',planActive:'FREE'}));
 const db={student:{findUnique:async({where})=>users.find(x=>x.id===where.id)},simulation:{findFirst:async()=>canonical,findUnique:async({select})=>select?.questions?{...canonical,questions:canonical.questions.map(q=>({...q,alternatives:q.alternatives.map(({isCorrect,...a})=>a)}))}:canonical},simulationContentHead:{findUnique:async()=>({...head})},simulationContentRevision:{findUnique:async({where})=>revisions.find(r=>r.id===where.id)},asaasPayment:{count:async()=>0},attempt:{count:async()=>0,findFirst:async({where})=>rows.find(x=>x.studentId===where.studentId&&(!where.id||x.id===where.id)),create:async({data})=>{const a={...data,id:'attempt-'+data.studentId,simulation:canonical,contentRevision:revisions.find(x=>x.id===data.contentRevisionId),answers:data.answers.create};rows.push(a);return a}},$queryRaw:async()=>{},$transaction:async(fn)=>fn(db)};
 const old=await findSimulationExam(canonical.publicId,users[0],db,{personalOnly:true});assert.equal(old.contentRevisionId,'actual-v1');assert.equal(old.questions[0].alternatives[1].isCorrect,undefined);
 head={...head,activeRevisionId:'actual-v2',requireToken:true};
 const fresh=await findSimulationExam(canonical.publicId,users[1],db,{personalOnly:true});assert.equal(fresh.contentRevisionId,'actual-v2');assert.equal(fresh.questions[0].imageUrl,media);
 const payload={startedAt:new Date(Date.now()-1000),finishedAt:new Date(),finishReason:'MANUAL',answers:{q1:'choiceB'}};
 await assert.rejects(createAttempt(canonical.publicId,payload,users[2],db,{personalOnly:true}),{statusCode:409});assert.equal(rows.length,0);
 await assert.rejects(createAttempt(canonical.publicId,{...payload,contentRevisionToken:fresh.contentRevisionToken},users[2],db,{personalOnly:true}),{statusCode:409});
 await createAttempt(canonical.publicId,{...payload,contentRevisionToken:old.contentRevisionToken},users[0],db,{personalOnly:true});
 await createAttempt(canonical.publicId,{...payload,contentRevisionToken:fresh.contentRevisionToken},users[1],db,{personalOnly:true});
 assert.deepEqual(rows.map(x=>x.contentRevisionId),['actual-v1','actual-v2']);
 const servicePath=require.resolve('../src/services/AttemptService'),prismaPath=require.resolve('../src/db/prisma'),oldPrisma=require.cache[prismaPath].exports,oldService=require.cache[servicePath];
 require.cache[prismaPath].exports=db;delete require.cache[servicePath];
 try{
 const res=require(servicePath).getAttemptResult;
 const a=await res(canonical.publicId,rows[0].id,users[0],{personalOnly:true}),b=await res(canonical.publicId,rows[1].id,users[1],{personalOnly:true});
 assert.equal(a.correction[0].statement,p1.questions[0].statement);assert.equal(b.correction[0].statement,'');assert.equal(b.correction[0].imageUrl,media);assert.equal(a.summary.correctAnswers,b.summary.correctAnswers);
 await assert.rejects(res(canonical.publicId,rows[0].id,users[1],{personalOnly:true}),{statusCode:404});
 }finally{require.cache[prismaPath].exports=oldPrisma;require.cache[servicePath]=oldService;}
});
