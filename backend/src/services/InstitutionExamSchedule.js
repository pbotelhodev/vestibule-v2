const fail=(message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
const fields=["opensAt","closesAt","audienceClassId","audienceClassIds"];
const scheduleKeys=fields;
function normalizeSchedule(input){
 const result={};
 if(Object.hasOwn(input,"audienceClassIds")){
  const ids=input.audienceClassIds;
  if(!Array.isArray(ids)||ids.length>500||ids.some(id=>typeof id!=="string"||!id.trim()||id.length>120)||new Set(ids).size!==ids.length||Object.hasOwn(input,"audienceClassId")&&(input.audienceClassId??null)!==(ids[0]??null))throw fail("Selecione turmas válidas, sem duplicatas.");
  result.audienceClassIds=[...ids];result.audienceClassId=ids[0]??null;
 }
 for(const key of fields){
  if(key==="audienceClassIds"||key==="audienceClassId"&&Object.hasOwn(input,"audienceClassIds")||!Object.hasOwn(input,key))continue;
  const value=input[key];
  if(value===null||value===""){result[key]=null;continue;}
  if(key==="audienceClassId"){if(typeof value!=="string"||value.length>120)throw fail("Turma inválida.");result[key]=value;continue;}
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!Number.isFinite(Date.parse(value)))throw fail("Informe data e hora válidas.");
  result[key]=new Date(value);
 }
 return result;
}
const audienceIds=exam=>Object.hasOwn(exam,"audienceClassIds")?exam.audienceClassIds:[...new Set([...(exam.audienceClasses||[]).map(c=>c.classId),...(exam.audienceClassId?[exam.audienceClassId]:[])])];
const audienceSelect={audienceClassId:true,audienceClasses:{select:{classId:true}}};
const scheduled=exam=>Boolean(exam.opensAt&&exam.closesAt);
async function validateSchedule(db,institutionId,exam,{publish=false,now=new Date()}={}){
 if(Boolean(exam.opensAt)!==Boolean(exam.closesAt)||scheduled(exam)&&+new Date(exam.closesAt)<=+new Date(exam.opensAt))throw fail("Informe abertura e encerramento; o encerramento deve ser posterior à abertura.");
 if(publish&&scheduled(exam)&&+new Date(exam.closesAt)<=+now)throw fail("O encerramento precisa estar no futuro para publicar.");
 const ids=audienceIds(exam);
 if(ids.length){const matching=await db.institutionClass.findMany({where:{id:{in:ids},institutionId,archivedAt:null},select:{id:true}});if(matching.length!==ids.length)throw fail("Turmas inválidas ou indisponíveis nesta instituição.",403);}
}
const audienceWhere=(studentId,institutionId)=>({OR:[{ownerInstitutionId:null},{ownerInstitutionId:institutionId,audienceClassId:null,audienceClasses:{none:{}}},{ownerInstitutionId:institutionId,audienceClass:{institutionId,archivedAt:null,enrollments:{some:{studentId}}}},{ownerInstitutionId:institutionId,audienceClasses:{some:{institutionId,institutionClass:{institutionId,archivedAt:null,enrollments:{some:{studentId}}}}}},{ownerInstitutionId:institutionId,scheduledRuns:{some:{studentId,institutionId}}}]});
async function assertAudience(db,exam,studentId,institutionId){
 if(exam.ownerInstitutionId&&exam.ownerInstitutionId!==institutionId)throw fail("Avaliação indisponível.",404);
 const ids=audienceIds(exam);
 if(ids.length&&!await db.institutionClassEnrollment.findFirst({where:{classId:{in:ids},studentId,institutionClass:{institutionId,archivedAt:null}},select:{classId:true}}))throw fail("Avaliação não encontrada nesta turma.",404);
}
function scheduleStatus(exam,now=new Date(),run=null){
 if(run)return +now>=+new Date(run.deadlineAt)?"ENDED":"IN_PROGRESS";
 if(!scheduled(exam))return "AVAILABLE";
 if(+now<+new Date(exam.opensAt))return "UPCOMING";
 return +now>=+new Date(exam.closesAt)?"ENDED":"AVAILABLE";
}
function deadlineFor(exam,now=new Date()){
 const count=exam.questions?.length??exam._count?.questions??0;
 const duration=exam.totalTimeSeconds??(exam.timePerQuestionsSecond*count);
 if(!Number.isFinite(duration)||duration<=0)throw fail("Avaliação sem duração válida.",409);
 return new Date(Math.min(+new Date(exam.closesAt),+now+duration*1000));
}
async function runFor(db,exam,studentId,institutionId){
 if(!scheduled(exam))return null;
 const run=await db.institutionExamRun.findUnique({where:{simulationId_studentId:{simulationId:exam.id,studentId}}});
 if(run&&run.institutionId!==institutionId)throw fail("Avaliação indisponível.",404);
 return run;
}
async function startRun(db,exam,studentId,institutionId,now=new Date()){
 const previous=await runFor(db,exam,studentId,institutionId);
 if(previous){if(scheduleStatus(exam,now,previous)!=="IN_PROGRESS")throw fail("O tempo desta avaliação terminou.",409);return previous;}
 await assertAudience(db,exam,studentId,institutionId);
 if(!scheduled(exam))return null;
 if(scheduleStatus(exam,now)!=="AVAILABLE")throw fail("A avaliação está fora do período de realização.",409);
 return db.institutionExamRun.create({data:{simulationId:exam.id,studentId,institutionId,startedAt:now,deadlineAt:deadlineFor(exam,now)}});
}
async function submissionWindow(db,exam,studentId,institutionId,reason,now=new Date()){
 const run=await runFor(db,exam,studentId,institutionId);
 if(!scheduled(exam)){await assertAudience(db,exam,studentId,institutionId);return null;}
 if(!run)throw fail("Inicie a avaliação antes de enviar as respostas.",403);
 const deadline=+new Date(run.deadlineAt);
 // Brief allowance for transmission of the automatic timeout only, not a new attempt.
 if(+now>deadline+(reason==="TIMEOUT"?10000:0))throw fail("O prazo de entrega da avaliação terminou.",409);
 if(+now<+new Date(run.startedAt))throw fail("Horário da avaliação inválido.",409);
 return {startedAt:run.startedAt,finishedAt:new Date(Math.min(+now,deadline)),finishedReason:+now>=deadline?"TIMEOUT":reason};
}
module.exports={audienceIds,audienceSelect,scheduleKeys,normalizeSchedule,validateSchedule,scheduled,audienceWhere,assertAudience,scheduleStatus,deadlineFor,runFor,startRun,submissionWindow};
