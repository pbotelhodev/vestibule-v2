const {contextFor,fail}=require("./InstitutionPortalAuthService");
const {institutionStudentWhere}=require("./InstitutionPeopleService");
const n=value=>Number(value??0);
function monthKeys(now=new Date()){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit"}).formatToParts(now);
 const y=Number(parts.find(p=>p.type==="year").value),m=Number(parts.find(p=>p.type==="month").value);
 return Array.from({length:6},(_,i)=>{const d=new Date(Date.UTC(y,m-6+i,1));return d.toISOString().slice(0,7);});
}
const rate=(correct,questions)=>questions?Math.round(correct/questions*1000)/10:null;
function buildMonthly(keys,rows){
 const map=new Map(rows.map(row=>[row.month,row]));
 return keys.map(month=>{const r=map.get(month)||{},questions=n(r.questions),correct=n(r.correct);return {month,attempts:n(r.attempts),participants:n(r.participants),questions,correct,accuracy:rate(correct,questions)};});
}
async function dashboard(db,actor,now=new Date()){
 if(!actor?.id||!actor?.institutionId)throw fail("Acesso não autorizado.",403);
 return db.$transaction(async tx=>{
  const ctx=await contextFor(tx,actor.id,actor.institutionId);
  if(!ctx||!["ADMIN","MANAGER"].includes(ctx.member.role))throw fail("Acesso exclusivo da gestão.",403);
  const id=ctx.institution.id,keys=monthKeys(now),current=keys.at(-1),start=current+"-01",sixStart=keys[0]+"-01";
  const studentWhere=institutionStudentWhere(ctx),simulationWhere={ownerInstitutionId:id,deletedAt:null};
  const [students,team,simulations,requests,pendingUnlinks,newLinks,recent]=await Promise.all([
   tx.student.groupBy({by:["status"],where:studentWhere,_count:{_all:true}}),
   tx.institutionTeamMember.groupBy({by:["role","active","isMaster"],where:{institutionId:id},_count:{_all:true}}),
   tx.simulation.groupBy({by:["reviewStatus","published"],where:simulationWhere,_count:{_all:true}}),
   tx.institutionMembershipRequest.groupBy({by:["status"],where:{institutionId:id},_count:{_all:true}}),
   tx.institutionUnlinkRequest.count({where:{status:"PENDING",membership:{institutionId:id,status:"APPROVED"}}}),
   tx.institutionMembershipRequest.count({where:{institutionId:id,status:"APPROVED",reviewedAt:{gte:new Date(start+"T00:00:00-03:00")}}}),
   tx.simulation.findMany({where:simulationWhere,orderBy:[{updatedAt:"desc"},{id:"desc"}],take:6,select:{id:true,title:true,subject:true,published:true,reviewStatus:true,updatedAt:true}}),
  ]);
  const sum=(rows,predicate)=>rows.filter(predicate).reduce((total,row)=>total+n(row._count._all),0);
  const enrollment={total:sum(students,()=>true),active:sum(students,r=>r.status==="ACTIVE"),pending:sum(requests,r=>r.status==="PENDING"),approved:sum(requests,r=>r.status==="APPROVED"),rejected:sum(requests,r=>r.status==="REJECTED"),newLinks,pendingUnlinks};
  const staff={masters:sum(team,r=>r.active&&r.isMaster),managers:sum(team,r=>r.active&&!r.isMaster&&["MANAGER","ADMIN"].includes(r.role)),teachers:sum(team,r=>r.active&&r.role==="TEACHER"),inactive:sum(team,r=>!r.active)};
  const exams={total:sum(simulations,()=>true),published:sum(simulations,r=>r.published&&r.reviewStatus==="APPROVED"),draft:sum(simulations,r=>r.reviewStatus==="DRAFT"),pending:sum(simulations,r=>r.reviewStatus==="PENDING"),rejected:sum(simulations,r=>r.reviewStatus==="REJECTED"),recent};
  const reports=ctx.contract.active&&ctx.contract.moduleIds.includes("relatorios");
  if(!reports)return {enrollment,staff,exams,reportsAvailable:false,performance:null};
  const monthly=await tx.$queryRaw`SELECT to_char(a."registeredAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo','YYYY-MM') AS month,
    COUNT(DISTINCT a."id") AS attempts, COUNT(DISTINCT a."studentId") AS participants,
    COUNT(aa."id") AS questions, COUNT(aa."id") FILTER (WHERE alt."isCorrect" = true) AS correct
    FROM "Attempt" a LEFT JOIN "AttemptAnswer" aa ON aa."attemptId"=a."id" LEFT JOIN "Alternative" alt ON alt."id"=aa."alternativeId"
    WHERE a."institutionId"=${id} AND a."deletedAt" IS NULL
      AND a."registeredAt">=(${sixStart}::date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
      AND a."registeredAt"<${now}
    GROUP BY 1 ORDER BY 1`;
  const subjects=await tx.$queryRaw`SELECT q."subject"::text AS subject,COUNT(aa."id") AS questions,
    COUNT(aa."id") FILTER (WHERE alt."isCorrect"=true) AS correct
    FROM "Attempt" a JOIN "AttemptAnswer" aa ON aa."attemptId"=a."id" JOIN "Question" q ON q."id"=aa."questionId"
    LEFT JOIN "Alternative" alt ON alt."id"=aa."alternativeId"
    WHERE a."institutionId"=${id} AND a."deletedAt" IS NULL
      AND a."registeredAt">=(${start}::date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC') AND a."registeredAt"<${now}
    GROUP BY 1 ORDER BY 1`;
  const activeParticipation=await tx.$queryRaw`SELECT COUNT(DISTINCT a."studentId") AS count FROM "Attempt" a JOIN "Student" s ON s."id"=a."studentId"
    WHERE a."institutionId"=${id} AND a."deletedAt" IS NULL AND a."registeredAt">=(${start}::date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC') AND a."registeredAt"<${now}
    AND s."status"='ACTIVE' AND s."role"='STUDENT' AND s."studentType"='INSTITUTIONAL' AND s."deletedAt" IS NULL AND lower(s."institutionCode")=lower(${ctx.institution.institutionCode})
    AND EXISTS (SELECT 1 FROM "InstitutionMembershipRequest" r WHERE r."studentId"=s."id" AND r."institutionId"=${id} AND r."status"='APPROVED')`;
  return {enrollment,staff,exams,reportsAvailable:true,performance:{months:buildMonthly(keys,monthly),subjects:subjects.map(row=>({subject:row.subject,questions:n(row.questions),correct:n(row.correct),accuracy:rate(n(row.correct),n(row.questions))})).sort((a,b)=>b.questions-a.questions||a.subject.localeCompare(b.subject)),activeParticipants:n(activeParticipation[0]?.count)}};
 },{isolationLevel:"RepeatableRead",timeout:30000});
}
module.exports={dashboard,monthKeys,buildMonthly};
