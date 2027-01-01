const {test}=require('node:test'),assert=require('node:assert/strict');
const {verifyPrivateReviewManifest,assertPrivateReviewCanPublish,PRIVATE_IMPORT_ACTION,PRIVATE_RELEASE_ACTION,PRIVATE_RIGHTS_STATUS}=require('../src/services/privateReviewPolicy');
function fixture(){
 let key={},questions=[];
 for(let i=1;i<=10;i++){key[i]=i===10?'ANULADA':'A';if(i<10)questions.push({number:i,alternatives:[{letter:'A',isCorrect:true},{letter:'B',isCorrect:false}]});}
 return {privateReviewOnly:true,commercialRightsConfirmed:false,rightsStatus:PRIVATE_RIGHTS_STATUS,reviewApproved:true,thirdPartyReviewComplete:true,sourceAttributionComplete:true,protectedMusicReviewComplete:true,fullValidExam:true,answerKeyType:'OFFICIAL',sourceUrl:'https://example.com/prova.pdf',answerKeyUrl:'https://example.com/gabarito.pdf',sourceSha256:'a'.repeat(64),answerKeySha256:'b'.repeat(64),sourceFile:'a.pdf',answerKeyFile:'b.pdf',originalQuestionCount:10,officialKey:key,questions,excluded:[{number:10,reason:'Anulada pelo gabarito oficial.'}]};
}
test('private draft requires explicit status, attribution, music review and complete key',()=>{
 assert(verifyPrivateReviewManifest(fixture()));
 for(const field of ['sourceAttributionComplete','protectedMusicReviewComplete','thirdPartyReviewComplete','fullValidExam','privateReviewOnly']){const x=fixture();x[field]=false;assert.throws(()=>verifyPrivateReviewManifest(x))}
 const x=fixture();x.commercialRightsConfirmed=true;assert.throws(()=>verifyPrivateReviewManifest(x));
 const y=fixture();y.licenseUrl='https://example.com/nonexistent-license';assert.throws(()=>verifyPrivateReviewManifest(y));
 const z=fixture();z.published=true;assert.throws(()=>verifyPrivateReviewManifest(z));
});
test('private draft refuses missing position, duplicate, wrong answer and unverified annulment',()=>{
 const x=fixture();x.questions[0].number=2;assert.throws(()=>verifyPrivateReviewManifest(x));
 const y=fixture();y.officialKey[1]='B';assert.throws(()=>verifyPrivateReviewManifest(y));
 const z=fixture();z.excluded[0].reason='not sure';assert.throws(()=>verifyPrivateReviewManifest(z));
 const a=fixture();delete a.officialKey[10];assert.throws(()=>verifyPrivateReviewManifest(a));
});
test('private review cannot accidentally publish; ordinary simulation remains unaffected',async()=>{
 const at=new Date();const db=(imported,released)=>({staffAudit:{findFirst:async({where})=>where.action===PRIVATE_IMPORT_ACTION?(imported?{id:'a',createdAt:at}:null):where.action===PRIVATE_RELEASE_ACTION&&released?{id:'b'}:null}});
 await assertPrivateReviewCanPublish(db(false,false),'normal');
 await assert.rejects(()=>assertPrivateReviewCanPublish(db(true,false),'private'),/revisão privada/);
 await assertPrivateReviewCanPublish(db(true,true),'private-released');
});
test('ENEM second day may use original positions 91 through 180, no other arbitrary starts',()=>{
 const y=fixture(); y.institution='INEP';y.title='ENEM PPL 2024 — 2º dia';y.originalNumberStart=91;y.originalQuestionCount=90;y.officialKey={};y.questions=[];y.excluded=[];
 for(let i=91;i<=180;i++){y.officialKey[i]='B';y.questions.push({number:i,alternatives:[{letter:'A',isCorrect:false},{letter:'B',isCorrect:true}]});}
 assert(verifyPrivateReviewManifest(y));y.institution='ITA';assert.throws(()=>verifyPrivateReviewManifest(y));
});
