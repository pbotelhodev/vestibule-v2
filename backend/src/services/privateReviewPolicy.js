'use strict';
const PRIVATE_IMPORT_ACTION='SIMULATION_IMPORT_PRIVATE_REVIEW';
const PRIVATE_RELEASE_ACTION='SIMULATION_PRIVATE_REVIEW_RELEASE';
const PRIVATE_RIGHTS_STATUS='UNVERIFIED_OWNER_ACCEPTED_PRIVATE_REVIEW';
const hashOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/i.test(x);
const https=x=>typeof x==='string'&&x.startsWith('https://');
const fail=message=>{throw Object.assign(new Error(message),{statusCode:409})};
function verifyPrivateReviewManifest(e){
 if(!e||e.privateReviewOnly!==true||e.commercialRightsConfirmed!==false||e.rightsStatus!==PRIVATE_RIGHTS_STATUS||
    e.reviewApproved!==true||e.thirdPartyReviewComplete!==true||e.sourceAttributionComplete!==true||
    e.protectedMusicReviewComplete!==true||e.fullValidExam!==true||e.answerKeyType!=='OFFICIAL'||
    !https(e.sourceUrl)||!https(e.answerKeyUrl)||!hashOk(e.sourceSha256)||!hashOk(e.answerKeySha256)||
    typeof e.sourceFile!=='string'||!e.sourceFile||typeof e.answerKeyFile!=='string'||!e.answerKeyFile)
   fail('Manifesto de revisão privada incompleto; não declare licença comercial inexistente.');
 if(e.licenseUrl||e.commercialRightsConfirmed===true||e.published===true)
   fail('Rascunho privado não pode afirmar licença ou publicação.');
 const n=e.originalQuestionCount,k=e.officialKey,start=e.originalNumberStart??1;
 if(start!==1&&!(start===91&&n===90&&e.institution==='INEP'&&/^ENEM\b/i.test(e.title)))fail('Intervalo original incompatível com o caderno.');
 if(!Number.isInteger(n)||n<10||n>300||!k||typeof k!=='object'||Array.isArray(k)||
    !Array.isArray(e.questions)||!Array.isArray(e.excluded)||e.questions.length+e.excluded.length!==n||
    Object.keys(k).length!==n)
   fail('Gabarito definitivo ou posições originais incompletos.');
 const qs=new Map(e.questions.map(q=>[q.number,q])),ex=new Map(e.excluded.map(q=>[q.number,q]));
 if(qs.size!==e.questions.length||ex.size!==e.excluded.length)
   fail('Posições duplicadas no caderno.');
 for(let i=start;i<start+n;i++){
   const key=String(k[i]||'').trim().toUpperCase(),q=qs.get(i),x=ex.get(i),annulled=/^ANULAD[AO]$/.test(key);
   if((q&&x)||(!q&&!x))fail('Posição original não contabilizada: '+i);
   if(annulled){if(!x||!(/anulad/i.test(x.reason||'')&&/oficial/i.test(x.reason||'')))fail('Anulação não confirmada: '+i);}
   else if(!q||!/^[A-H]$/.test(key)||q.alternatives?.filter(a=>a.isCorrect).length!==1||q.alternatives.find(a=>a.isCorrect)?.letter!==key)
      fail('Resposta não confere com gabarito definitivo: '+i);
 }
 return true;
}
async function assertPrivateReviewCanPublish(db,id){
 const importAudit=await db.staffAudit.findFirst({where:{targetType:'Simulation',targetId:id,action:PRIVATE_IMPORT_ACTION},select:{id:true,createdAt:true}});
 if(!importAudit)return;
 const release=await db.staffAudit.findFirst({where:{targetType:'Simulation',targetId:id,action:PRIVATE_RELEASE_ACTION,createdAt:{gte:importAudit.createdAt}},select:{id:true}});
 if(!release)fail('Este simulado está em revisão privada de direitos. A liberação para publicação precisa ser registrada separadamente.');
}
module.exports={PRIVATE_IMPORT_ACTION,PRIVATE_RELEASE_ACTION,PRIVATE_RIGHTS_STATUS,verifyPrivateReviewManifest,assertPrivateReviewCanPublish};