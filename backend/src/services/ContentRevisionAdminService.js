'use strict';
const {randomUUID}=require('node:crypto'),{snapshot,hash,assertPresentationOnly,applyProposals,getHead,getRevision,readRevision,allowed}=require('./ContentRevisionService');
const fail=m=>Object.assign(Error(m),{statusCode:409});
const ensure=(condition,m)=>{if(!condition)throw fail(m);};
const {hasStaffRole}=require("./staffRoles");
async function assertAdmin(tx,reviewedBy){const staff=await tx.staffAccess.findUnique({where:{studentId:reviewedBy}});ensure(staff?.active===true&&!staff.removedAt&&hasStaffRole(staff,"ADMIN"),"Revisor administrador obrigatório.");ensure(Buffer.byteLength(process.env.VESTIBULE_CONTENT_REVISION_SECRET||"")>=32,"Configure segredo de revisão antes do congelamento.");}
const audit=(tx,id,reviewedBy,action,details)=>tx.staffAudit.create({data:{targetType:"Simulation",targetId:id,actorStudentId:reviewedBy,action,details}});
const targets=new Set(['898e13cd-43d6-41f5-be47-ddec80f6c833','73f341fd-2962-4056-94c2-88915ad57f35']);
async function locked(db,id,work){
 return db.$transaction(async tx=>{
 await tx.$queryRaw`SELECT "id" FROM "Simulation" WHERE "id" = ${id} FOR UPDATE`;
 const sim=await tx.simulation.findUnique({where:{id},include:{questions:{include:{alternatives:true}},_count:{select:{attempts:true,institutions:true,scheduledRuns:true}}}});
 ensure(allowed(sim)&&sim.published&&sim.reviewStatus==='APPROVED'&&!sim.deletedAt,'Revisão restrita ao caderno público independente aprovado.');
 // Versioned publication of existing institutional scheduled exams is deliberately out of scope.
 ensure(!sim._count.institutions&&!sim._count.scheduledRuns,'Há vínculos ou avaliações agendadas; interrompa e revise autorização.');
 return work(tx,sim);
 },{isolationLevel:'Serializable',timeout:30000});
}
async function freezeBaseline(db,{simulationId,expectedBaselineHash,reviewedBy,evidence}){
 ensure(targets.has(simulationId),'Caderno não autorizado nesta implantação.');
 ensure(typeof reviewedBy==='string'&&reviewedBy.length>0&&evidence?.scope==='KNOWN_BASELINE_AT_FREEZE','Revisão/auditoria explícita obrigatória.');
 return locked(db,simulationId,async(tx,sim)=>{
 await assertAdmin(tx,reviewedBy);
 const payload=snapshot(sim),contentHash=hash(payload);ensure(contentHash===expectedBaselineHash,'Snapshot original divergiu.');
 let head=await getHead(tx,simulationId);
 if(head){const r=await getRevision(tx,head.baselineRevisionId,simulationId);ensure(r.contentHash===contentHash,'Baseline existente divergente.');return {head,baseline:r,alreadyFrozen:true};}
 const uncertain=await tx.attempt.count({where:{simulationId,contentRevisionId:{not:null}}});ensure(uncertain===0,'Tentativa já vinculada sem head.');
 const baseline=await tx.simulationContentRevision.create({data:{id:randomUUID(),simulationId,versionNumber:1,contentHash,payload,evidence,reviewedBy}});
 head=await tx.simulationContentHead.create({data:{simulationId,activeRevisionId:baseline.id,baselineRevisionId:baseline.id,requireToken:false}});
 const linked=await tx.attempt.updateMany({where:{simulationId,contentRevisionId:null},data:{contentRevisionId:baseline.id}});
 ensure(linked.count===sim._count.attempts,'Tentativas divergiram durante congelamento.');
 await audit(tx,simulationId,reviewedBy,"SIMULATION_CONTENT_BASELINE_FROZEN",{baselineId:baseline.id,contentHash,linked:linked.count,scope:evidence.scope});
 return {head,baseline,linked:linked.count};
 });
}
async function stageRevision(db,{simulationId,expectedBaseRevisionId,expectedBaseHash,proposals,evidence,reviewedBy}){
 ensure(targets.has(simulationId),'Caderno não autorizado nesta implantação.');
 ensure(typeof reviewedBy==='string'&&reviewedBy.length>0&&Array.isArray(proposals)&&proposals.length>0&&evidence?.sourceSha256&&evidence?.proposalSha256,'Evidência e revisor obrigatórios.');
 return locked(db,simulationId,async(tx,sim)=>{
 await assertAdmin(tx,reviewedBy);
 const head=await getHead(tx,simulationId);ensure(head&&head.activeRevisionId===expectedBaseRevisionId,'Ponteiro base mudou.');
 const baseline=await getRevision(tx,head.baselineRevisionId,simulationId);
 ensure(hash(snapshot(sim))===baseline.contentHash,'Conteúdo canônico divergiu do baseline.');
 const base=await getRevision(tx,expectedBaseRevisionId,simulationId);
 ensure(base.contentHash===expectedBaseHash,'Hash base mudou.');
 const payload=applyProposals(readRevision(base,simulationId),proposals);assertPresentationOnly(readRevision(baseline,simulationId),payload);
 const contentHash=hash(payload),existing=await tx.simulationContentRevision.findFirst({where:{simulationId,contentHash}});
 if(existing)return existing;
 const max=await tx.simulationContentRevision.aggregate({where:{simulationId},_max:{versionNumber:true}});
 const next=await tx.simulationContentRevision.create({data:{id:randomUUID(),simulationId,versionNumber:max._max.versionNumber+1,contentHash,payload,evidence,reviewedBy}});
 await audit(tx,simulationId,reviewedBy,"SIMULATION_CONTENT_REVISION_STAGED",{revisionId:next.id,contentHash,baseId:base.id,sourceSha256:evidence.sourceSha256,proposalSha256:evidence.proposalSha256});return next;
 });
}
async function activateRevision(db,{simulationId,expectedActiveRevisionId,targetRevisionId,expectedTargetHash,reviewedBy,confirm=false}){
 ensure(targets.has(simulationId)&&confirm===true&&typeof reviewedBy==='string'&&reviewedBy.length>0,'Ativação explicitamente autorizada exigida.');
 return locked(db,simulationId,async(tx,sim)=>{
 await assertAdmin(tx,reviewedBy);
 const head=await getHead(tx,simulationId);ensure(head,'Head inexistente.');
 ensure(await tx.attempt.count({where:{simulationId,contentRevisionId:null}})===0,"Existem tentativas legadas sem revisão. Interrompa e reconcilie o baseline.");
 const target=await getRevision(tx,targetRevisionId,simulationId);ensure(target.contentHash===expectedTargetHash,'Hash alvo divergiu.');
 const base=await getRevision(tx,head.baselineRevisionId,simulationId);
 ensure(hash(snapshot(sim))===base.contentHash,'Conteúdo canônico divergiu do baseline.');assertPresentationOnly(readRevision(base,simulationId),readRevision(target,simulationId));
 // Activation or rollback never disables tokens. Duplicate identical request is idempotent.
 if(head.activeRevisionId===targetRevisionId&&head.requireToken)return head;
 ensure(head.activeRevisionId===expectedActiveRevisionId,'Ponteiro foi alterado por outra revisão.');
 const result=await tx.simulationContentHead.updateMany({where:{simulationId,activeRevisionId:expectedActiveRevisionId},data:{activeRevisionId:targetRevisionId,requireToken:true}});
 ensure(result.count===1,'Ativação simultânea detectada.');
 await audit(tx,simulationId,reviewedBy,"SIMULATION_CONTENT_REVISION_ACTIVATED",{previousRevisionId:expectedActiveRevisionId,targetRevisionId,contentHash:target.contentHash,requireToken:true});
 return getHead(tx,simulationId);
 });
}
module.exports={freezeBaseline,stageRevision,activateRevision,targets};
