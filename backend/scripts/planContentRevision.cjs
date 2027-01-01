'use strict';
// Read-only, no database or administrator session. Output only hashes and counts.
const fs=require('node:fs'),crypto=require('node:crypto');
const r=require('../src/services/ContentRevisionService');
const {targets}=require('../src/services/ContentRevisionAdminService');
const [snapshotPath,proposalPath]=process.argv.slice(2);
if(!snapshotPath||!proposalPath)throw Error('usage: node planContentRevision.cjs <snapshot.json> <proposal.json>');
const raw=fs.readFileSync(proposalPath),proposal=JSON.parse(raw),rows=JSON.parse(fs.readFileSync(snapshotPath));
const manifest=[];
for(const {sim} of rows){
 if(!targets.has(sim.id))throw Error('Unexpected simulation');
 const src=proposal.sources.find(x=>x.simulationId===sim.id);
 const selected=proposal.results.filter(x=>x.simulationId===sim.id&&x.status==='VISUAL_CONFIRMED_PROPOSED_HOLD_VERSION');
 if(!src||!selected.length||new Set(selected.map(x=>x.questionId)).size!==selected.length)throw Error('Missing/duplicate proposal');
 const base=r.snapshot(sim),next=r.applyProposals(base,selected);
 manifest.push({simulationId:sim.id,year:sim.enemYear,questions:base.questions.length,proposals:selected.length,baselineHash:r.hash(base),candidateHash:r.hash(next),sourceSha256:src.sha256,proposalSha256:crypto.createHash('sha256').update(raw).digest('hex')});
}
if(manifest.length!==targets.size||new Set(manifest.map(x=>x.simulationId)).size!==targets.size)throw Error('Missing or duplicate simulation');
console.log(JSON.stringify({mode:'READ_ONLY_PLAN_NO_ACTIVATION',manifest},null,2));
