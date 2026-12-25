const {contextFor,fail}=require("./InstitutionPortalAuthService");
const {institutionStudentWhere}=require("./InstitutionPeopleService");
const {monthKeys,buildMonthly}=require("./InstitutionDashboardService");
const n=v=>Number(v??0);
const rate=(correct,questions)=>questions?Math.round(correct/questions*1000)/10:null;
const periods=new Set(["month","sixMonths"]);
const summarize=row=>({questions:n(row?.questions),correct:n(row?.correct),accuracy:rate(n(row?.correct),n(row?.questions))});
const graded=row=>({...row,...summarize(row)});
async function teacherDashboard(db,actor,query={},now=new Date()){
 if(!actor?.id||!actor?.institutionId)throw fail("Acesso não autorizado.",403);
 const period=query.period??"month";
 if(!periods.has(period))throw fail("Período inválido.");
 return db.$transaction(async tx=>{
  const ctx=await contextFor(tx,actor.id,actor.institutionId,now);
  if(!ctx||ctx.member.role!=="TEACHER")throw fail("Acesso exclusivo do professor.",403);
  const id=ctx.institution.id,memberId=ctx.member.id,subjects=ctx.member.subjects||[],keys=monthKeys(now),sixStart=keys[0]+"-01",selectedStart=(period==="month"?keys.at(-1):keys[0])+"-01";
  const reportsAvailable=ctx.contract.active&&ctx.contract.moduleIds.includes("relatorios");
  const scopedExams={ownerInstitutionId:id,createdByInstitutionMemberId:memberId,subject:{in:subjects},questions:{every:{subject:{in:subjects}}},deletedAt:null};
  const [activeStudents,examGroups]=await Promise.all([
   ctx.permissions.canViewStudents?tx.student.count({where:{...institutionStudentWhere(ctx),status:"ACTIVE",accountScope:"SCHOOL:"+id}}):null,
   ctx.permissions.canManageSimulations?tx.simulation.groupBy({by:["reviewStatus","published"],where:scopedExams,_count:{_all:true}}):[],
  ]);
  const exams={total:0,published:0,pending:0,draft:0,rejected:0};
  for(const row of examGroups){const count=n(row._count._all);exams.total+=count;if(row.published&&row.reviewStatus==="APPROVED")exams.published+=count;else if(row.reviewStatus==="PENDING")exams.pending+=count;else if(row.reviewStatus==="DRAFT")exams.draft+=count;else if(row.reviewStatus==="REJECTED")exams.rejected+=count;}
  const base={period,assignedSubjects:subjects,activeStudents,exams,reportsAvailable,performance:null};
  if(!reportsAvailable)return base;
  const blankPerformance={months:buildMonthly(keys,[]),summary:{attempts:0,participants:0,evaluations:0,...summarize()},subjects:[],topics:[],leaders:[],attention:[],attentionCount:0,recent:[]};
  if(!subjects.length)return {...base,performance:blankPerformance};
  // Every answer and named student is drawn from current approved, active school
  // accounts and the authenticated teacher's own non-archived exams. No personal
  // attempts, other professors' exams or unassigned-subject results are included.
  const rows=await tx.$queryRaw`
   WITH eligible AS (
    SELECT s.id,s.name,s.nickname
    FROM "Student" s
    WHERE s.role='STUDENT' AND s.status='ACTIVE' AND s."deletedAt" IS NULL
     AND s."studentType"='INSTITUTIONAL' AND s."accountScope"=${"SCHOOL:"+id}
     AND lower(s."institutionCode")=lower(${ctx.institution.institutionCode})
     AND EXISTS (SELECT 1 FROM "InstitutionMembershipRequest" r WHERE r."studentId"=s.id AND r."institutionId"=${id} AND r.status='APPROVED')
   ), own_exams AS (
    SELECT sm.id,sm.title,sm."publicId",sm.subject::text AS subject
    FROM "Simulation" sm
    WHERE sm."ownerInstitutionId"=${id} AND sm."createdByInstitutionMemberId"=${memberId} AND sm."deletedAt" IS NULL
     AND sm.subject::text=ANY(${subjects}::text[])
     AND NOT EXISTS (SELECT 1 FROM "Question" q WHERE q."simulationId"=sm.id AND NOT(q.subject::text=ANY(${subjects}::text[])))
   ), deliveries AS (
    SELECT a.id,a."studentId",a."simulationId",a."finishedAt",a."registeredAt",e.name,e.nickname,x.title,x."publicId",x.subject,
     to_char(a."registeredAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo','YYYY-MM') AS month
    FROM "Attempt" a JOIN eligible e ON e.id=a."studentId" JOIN own_exams x ON x.id=a."simulationId"
    WHERE a."institutionId"=${id} AND a."deletedAt" IS NULL
     AND a."registeredAt">=(${sixStart}::date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC') AND a."registeredAt"<${now}
   ), answers AS (
    SELECT d.id AS attempt_id,d."studentId",q.subject::text AS subject,
     COALESCE(NULLIF(btrim(q.topic),''),'Sem assunto informado') AS topic,
     CASE WHEN alt."isCorrect"=true THEN 1 ELSE 0 END AS correct
    FROM deliveries d JOIN "AttemptAnswer" aa ON aa."attemptId"=d.id
    JOIN "Question" q ON q.id=aa."questionId" AND q."simulationId"=d."simulationId"
    LEFT JOIN "Alternative" alt ON alt.id=aa."alternativeId" AND alt."questionId"=q.id
    WHERE q.subject::text=ANY(${subjects}::text[])
   ), attempt_stats AS (
    SELECT d.id,d."studentId",d."simulationId",d."finishedAt",d."registeredAt",d.month,d.name,d.nickname,d.title,d."publicId",d.subject,
     COUNT(ans.attempt_id) AS questions,COALESCE(SUM(ans.correct),0) AS correct
    FROM deliveries d LEFT JOIN answers ans ON ans.attempt_id=d.id
    GROUP BY d.id,d."studentId",d."simulationId",d."finishedAt",d."registeredAt",d.month,d.name,d.nickname,d.title,d."publicId",d.subject
   ), selected AS (
    SELECT * FROM attempt_stats WHERE "registeredAt">=(${selectedStart}::date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
   ), selected_answers AS (
    SELECT ans.* FROM answers ans JOIN selected d ON d.id=ans.attempt_id
   ), monthly AS (
    SELECT month,COUNT(*) AS attempts,COUNT(DISTINCT "studentId") AS participants,SUM(questions) AS questions,SUM(correct) AS correct
    FROM attempt_stats GROUP BY month
   ), summary AS (
    SELECT COUNT(*) AS attempts,COUNT(DISTINCT "studentId") AS participants,COUNT(DISTINCT "simulationId") AS evaluations,
     COALESCE(SUM(questions),0) AS questions,COALESCE(SUM(correct),0) AS correct FROM selected
   ), subject_stats AS (
    SELECT subject,COUNT(*) AS questions,SUM(correct) AS correct FROM selected_answers GROUP BY subject
   ), topic_stats AS (
    SELECT subject,topic,COUNT(*) AS questions,SUM(correct) AS correct FROM selected_answers GROUP BY subject,topic
   ), topic_ranked AS (
    SELECT *,ROW_NUMBER() OVER(PARTITION BY CASE WHEN ROUND(100.0*correct/questions,1)>=70 THEN 1 ELSE 0 END
      ORDER BY CASE WHEN ROUND(100.0*correct/questions,1)>=70 THEN -correct::numeric/questions ELSE correct::numeric/questions END, questions DESC,subject,topic) AS position
    FROM topic_stats
   ), student_stats AS (
    SELECT "studentId" AS id,name,nickname,COUNT(*) AS attempts,SUM(questions) AS questions,SUM(correct) AS correct,MAX("finishedAt") AS "lastFinishedAt"
    FROM selected GROUP BY "studentId",name,nickname HAVING SUM(questions)>0
   ), leaders AS (
    SELECT * FROM student_stats ORDER BY correct::numeric/questions DESC,questions DESC,name,id LIMIT 8
   ), attention AS (
    SELECT * FROM student_stats WHERE ROUND(100.0*correct/questions,1)<60 ORDER BY correct::numeric/questions,questions DESC,name,id LIMIT 8
   ), recent AS (
    SELECT id,name,nickname,title,"publicId",subject,"finishedAt",questions,correct
    FROM selected ORDER BY "registeredAt" DESC,id DESC LIMIT 6
   )
   SELECT jsonb_build_object(
    'monthly',COALESCE((SELECT jsonb_agg(to_jsonb(monthly) ORDER BY month) FROM monthly),'[]'::jsonb),
    'summary',(SELECT to_jsonb(summary) FROM summary),
    'subjects',COALESCE((SELECT jsonb_agg(to_jsonb(subject_stats) ORDER BY questions DESC,subject) FROM subject_stats),'[]'::jsonb),
    'topics',COALESCE((SELECT jsonb_agg(jsonb_build_object('subject',subject,'topic',topic,'questions',questions,'correct',correct) ORDER BY position,subject,topic) FROM topic_ranked WHERE position<=8),'[]'::jsonb),
    'leaders',COALESCE((SELECT jsonb_agg(to_jsonb(leaders) ORDER BY correct::numeric/questions DESC,questions DESC,name,id) FROM leaders),'[]'::jsonb),
    'attention',COALESCE((SELECT jsonb_agg(to_jsonb(attention) ORDER BY correct::numeric/questions,questions DESC,name,id) FROM attention),'[]'::jsonb),
    'attentionCount',(SELECT COUNT(*) FROM student_stats WHERE ROUND(100.0*correct/questions,1)<60),
    'recent',COALESCE((SELECT jsonb_agg(to_jsonb(recent) ORDER BY "finishedAt" DESC,id DESC) FROM recent),'[]'::jsonb)
   ) AS report`;
  const raw=rows[0]?.report??{};
  const stats=raw.summary??{};
  const students=list=>(list??[]).map(row=>({...graded(row),attempts:n(row.attempts)}));
  return {...base,performance:{months:buildMonthly(keys,raw.monthly??[]),
   summary:{attempts:n(stats.attempts),participants:n(stats.participants),evaluations:n(stats.evaluations),...summarize(stats)},
   subjects:(raw.subjects??[]).map(graded),topics:(raw.topics??[]).map(graded),leaders:students(raw.leaders),
   attention:students(raw.attention),attentionCount:n(raw.attentionCount),recent:(raw.recent??[]).map(graded)}};
 },{isolationLevel:"RepeatableRead",timeout:30000});
}
module.exports={teacherDashboard};
