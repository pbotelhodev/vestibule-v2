const {contextFor,fail}=require("./InstitutionPortalAuthService");
const {monthKeys}=require("./InstitutionDashboardService");
const subjectsAll=["GERAL","MATEMATICA","PORTUGUES","FISICA","QUIMICA","BIOLOGIA","FILOSOFIA","SOCIOLOGIA","TECNOLOGIA","INGLES","ESPANHOL","HISTORIA","GEOGRAFIA"];
const periods={month:1,threeMonths:3,sixMonths:6,year:12};
const n=x=>Number(x??0),percent=(a,b)=>b?Math.round(a/b*1000)/10:null;
const graded=r=>({...r,questions:n(r.questions),correct:n(r.correct),accuracy:percent(n(r.correct),n(r.questions))});
function filters(query={},now=new Date()){
 const period=query.period??"month",subject=query.subject??"all",classId=query.classId??"all";
 if(typeof period!=="string"||!Object.hasOwn(periods,period)||typeof subject!=="string"||subject!=="all"&&!subjectsAll.includes(subject)||typeof classId!=="string"||classId.length>120||!classId)throw fail("Filtros inválidos.",400);
 const keys=monthKeys(now),current=keys.at(-1),first=period==="year"?current.slice(0,4)+"-01":keys.at(-periods[period]);
 const page=Number(query.page??1),pageSize=Number(query.pageSize??30);
 if(!Number.isSafeInteger(page)||page<1||page>100000||![30,50,100].includes(pageSize))throw fail("Paginação inválida.",400);
 return {period,subject,classId,start:first+"-01",page,pageSize,offset:(page-1)*pageSize};
}
function normalize(raw={},base={}){
 const summary=raw.summary??{};
 return {...base,available:true,summary:{...graded(summary),participants:n(summary.participants),attempts:n(summary.attempts),attention:n(summary.attention),contentToReview:n(summary.contentToReview),eligible:summary.eligible==null?null:n(summary.eligible)},classes:(raw.classes??[]).map(r=>({id:r.id,name:r.name})),comparison:(raw.comparison??[]).map(r=>({...graded(r),participants:n(r.participants),eligible:r.eligible==null?null:n(r.eligible)})),students:(raw.students??[]).map(r=>({...graded(r),attempts:n(r.attempts),classNames:r.classNames??[]})),topics:(raw.topics??[]).map(r=>({...graded(r),participants:n(r.participants)})),total:n(summary.attention)};
}
async function diagnostics(db,actor,query={},now=new Date()){
 if(!actor?.id||!actor.institutionId)throw fail("Acesso não autorizado.",403);
 const f=filters(query,now);
 return db.$transaction(async tx=>{
  const ctx=await contextFor(tx,actor.id,actor.institutionId,now);
  if(!ctx||!["ADMIN","MANAGER","TEACHER"].includes(ctx.member.role))throw fail("Acesso não autorizado.",403);
  const teacher=ctx.member.role==="TEACHER",id=ctx.institution.id,allowed=teacher?ctx.member.subjects??[]:subjectsAll;
  if(f.subject!=="all"&&!allowed.includes(f.subject))throw fail("Matéria não autorizada.",403);
  const base={filters:{period:f.period,subject:f.subject,classId:f.classId},page:f.page,pageSize:f.pageSize,subjects:allowed,teacher,thresholds:{student:60,topic:70}};
  if(!ctx.contract.active||!ctx.contract.moduleIds.includes("relatorios"))return {...base,available:false};
  const rows=await tx.$queryRaw`
   WITH eligible AS (
    SELECT s.id,s.name,s.nickname FROM "Student" s
    WHERE s.role='STUDENT' AND s.status='ACTIVE' AND s."deletedAt" IS NULL AND s."studentType"='INSTITUTIONAL'
      AND s."accountScope"=${"SCHOOL:"+id} AND lower(s."institutionCode")=lower(${ctx.institution.institutionCode})
      AND EXISTS (SELECT 1 FROM "InstitutionMembershipRequest" r WHERE r."studentId"=s.id AND r."institutionId"=${id} AND r.status='APPROVED')
   ), exams AS (
    SELECT sm.id,sm."audienceClassId" FROM "Simulation" sm
    WHERE sm."deletedAt" IS NULL AND (sm."ownerInstitutionId"=${id} OR sm."ownerInstitutionId" IS NULL)
      AND (NOT ${teacher} OR (sm."ownerInstitutionId"=${id} AND sm."createdByInstitutionMemberId"=${ctx.member.id}
       AND sm.subject::text=ANY(${allowed}::text[])
       AND NOT EXISTS(SELECT 1 FROM "Question" q WHERE q."simulationId"=sm.id AND NOT(q.subject::text=ANY(${allowed}::text[])))))
   ), answers AS (
    SELECT a.id AS attempt_id,a."studentId" AS student_id,q.subject::text AS subject,
     COALESCE(NULLIF(btrim(q.topic),''),'Sem assunto informado') AS topic,
     CASE WHEN alt."isCorrect"=true THEN 1 ELSE 0 END AS correct
    FROM "Attempt" a JOIN eligible e ON e.id=a."studentId" JOIN exams sm ON sm.id=a."simulationId"
    JOIN "AttemptAnswer" aa ON aa."attemptId"=a.id
    JOIN "Question" q ON q.id=aa."questionId" AND q."simulationId"=a."simulationId"
    LEFT JOIN "Alternative" alt ON alt.id=aa."alternativeId" AND alt."questionId"=q.id
    WHERE a."institutionId"=${id} AND a."deletedAt" IS NULL
      AND a."registeredAt">=(${f.start}::date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
      AND a."registeredAt"<${now} AND q.subject::text=ANY(${allowed}::text[])
      AND (${f.subject}='all' OR q.subject::text=${f.subject})
   ), enrollments AS (
    SELECT DISTINCT cl.id,cl.name,en."studentId" AS student_id
    FROM "InstitutionClass" cl JOIN "InstitutionClassEnrollment" en ON en."classId"=cl.id
    JOIN eligible e ON e.id=en."studentId"
    WHERE cl."institutionId"=${id} AND cl."archivedAt" IS NULL
   ), classes AS (
    SELECT cl.id,cl.name FROM "InstitutionClass" cl
    WHERE cl."institutionId"=${id} AND cl."archivedAt" IS NULL
      AND (NOT ${teacher} OR EXISTS(SELECT 1 FROM enrollments en JOIN "Attempt" a ON a."studentId"=en.student_id JOIN exams sm ON sm.id=a."simulationId" WHERE en.id=cl.id AND a."institutionId"=${id} AND a."deletedAt" IS NULL)
        OR EXISTS(SELECT 1 FROM exams sm WHERE sm."audienceClassId"=cl.id) OR EXISTS(SELECT 1 FROM "SimulationAudienceClass" ac JOIN exams sm ON sm.id=ac."simulationId" WHERE ac."classId"=cl.id))
   ), class_validation AS (
    SELECT (${f.classId} IN ('all','unassigned') OR EXISTS(SELECT 1 FROM classes c WHERE c.id=${f.classId})) AS allowed
   ), filtered AS (
    SELECT a.* FROM answers a
    WHERE ${f.classId}='all' OR (${f.classId}='unassigned' AND NOT EXISTS(SELECT 1 FROM enrollments en WHERE en.student_id=a.student_id))
       OR EXISTS(SELECT 1 FROM enrollments en JOIN classes cl ON cl.id=en.id WHERE en.id=${f.classId} AND en.student_id=a.student_id)
   ), student_stats AS (
    SELECT a.student_id AS id,e.name,e.nickname,COUNT(DISTINCT attempt_id) AS attempts,COUNT(*) AS questions,SUM(correct) AS correct
    FROM filtered a JOIN eligible e ON e.id=a.student_id GROUP BY a.student_id,e.name,e.nickname
   ), low_students AS (
    SELECT * FROM student_stats WHERE correct*100<60*questions ORDER BY correct::numeric/questions,questions DESC,name,id OFFSET ${f.offset} LIMIT ${f.pageSize}
   ), topic_stats AS (
    SELECT subject,topic,COUNT(*) AS questions,SUM(correct) AS correct,COUNT(DISTINCT student_id) AS participants
    FROM filtered GROUP BY subject,topic HAVING SUM(correct)*100<70*COUNT(*)
   ), class_stats AS (
    SELECT cl.id,cl.name,COUNT(a.student_id) AS questions,COALESCE(SUM(a.correct),0) AS correct,COUNT(DISTINCT a.student_id) AS participants,
      CASE WHEN ${teacher} THEN NULL ELSE COUNT(DISTINCT en.student_id) END AS eligible
    FROM classes cl LEFT JOIN enrollments en ON en.id=cl.id LEFT JOIN answers a ON a.student_id=en.student_id
    GROUP BY cl.id,cl.name
   ), summary AS (
    SELECT COUNT(*) AS questions,COALESCE(SUM(correct),0) AS correct,COUNT(DISTINCT student_id) AS participants,COUNT(DISTINCT attempt_id) AS attempts,
     (SELECT COUNT(*) FROM student_stats WHERE correct*100<60*questions) AS attention,
     (SELECT COUNT(*) FROM topic_stats) AS "contentToReview",
     CASE WHEN ${teacher} THEN NULL ELSE (SELECT COUNT(*) FROM eligible e WHERE ${f.classId}='all' OR (${f.classId}='unassigned' AND NOT EXISTS(SELECT 1 FROM enrollments en WHERE en.student_id=e.id))
       OR EXISTS(SELECT 1 FROM enrollments en WHERE en.id=${f.classId} AND en.student_id=e.id)) END AS eligible
    FROM filtered
   )
   SELECT jsonb_build_object(
    'validClass',(SELECT allowed FROM class_validation),
    'summary',(SELECT to_jsonb(summary) FROM summary),
    'students',COALESCE((SELECT jsonb_agg(to_jsonb(s)||jsonb_build_object('classNames',COALESCE((SELECT jsonb_agg(en.name ORDER BY en.name) FROM enrollments en JOIN classes cl ON cl.id=en.id WHERE en.student_id=s.id),'[]'::jsonb)) ORDER BY s.correct::numeric/s.questions,s.questions DESC,s.name,s.id) FROM low_students s),'[]'::jsonb),
    'topics',COALESCE((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.correct::numeric/t.questions,t.questions DESC,t.subject,t.topic) FROM (SELECT * FROM topic_stats ORDER BY correct::numeric/questions,questions DESC,subject,topic LIMIT 30) t),'[]'::jsonb),
    'classes',COALESCE((SELECT jsonb_agg(to_jsonb(classes) ORDER BY name,id) FROM classes),'[]'::jsonb),
    'comparison',COALESCE((SELECT jsonb_agg(to_jsonb(class_stats) ORDER BY name,id) FROM class_stats),'[]'::jsonb)
   ) AS report`;
  const raw=rows[0]?.report??{};
  if(raw.validClass===false)throw fail("Turma não encontrada ou não autorizada.",404);
  return normalize(raw,base);
 },{isolationLevel:"RepeatableRead",timeout:30000});
}
module.exports={diagnostics,filters,normalize};
