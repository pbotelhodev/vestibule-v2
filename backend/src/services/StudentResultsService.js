const { effectivePlan } = require("./subscriptionPeriod");
const db = require("../db/prisma");
const { getQuota } = require("./attemptQuota");
const { percent, duration, summarize, summarizeMonthly, subjectsPerformance, recommendations } = require("./studentAnalytics");
const {summarizeTri}=require("./enemTri");

const personalAttempts = studentId => ({studentId,deletedAt:null,institutionId:null,simulation:{ownerInstitutionId:null}});
const historyItem = attempt => {
  const totalQuestions=attempt.answers.length;
  const totalCorrect=attempt.answers.filter(a=>a.alternative?.isCorrect===true).length;
  const totalAnswered=attempt.answers.filter(a=>a.alternative!=null).length;
  const percentage=percent(totalCorrect,totalQuestions);
  return {id:attempt.id,publicId:attempt.simulation.publicId,title:attempt.simulation.title,
    finishedAt:attempt.finishedAt,percentage,totalQuestions,totalCorrect,totalAnswered,durationSeconds:duration(attempt)};
};
const getStudentResults = async (student, database=db, now=new Date()) => {
  const plan = effectivePlan(student,now);
  const [quota, attempts] = await Promise.all([
    getQuota(database, { studentId: student.id, plan }, now),
    database.attempt.findMany({
      where: personalAttempts(student.id),
      orderBy: [{registeredAt:"desc"},{id:"desc"}],
      select: {
        id: true, startedAt: true, finishedAt: true, registeredAt: true,
        simulation: { select: { publicId: true, title: true, subject:true, enemYear:true, requiredPlan:true, questions:{select:{enemItemRef:true,_count:{select:{alternatives:true}}}} } },
        answers: { select: { alternative: { select: { isCorrect: true } }, question: { select: { id:true, subject:true, topic:true, enemItemRef:true } } } },
      },
    }),
  ]);
  const summary = summarize(attempts);
  const simulationsHistory = attempts.slice(0,30).map(historyItem);
  return {
    plan, quota, completedAttempts: summary.attempts, averageHitRate: summary.averageHitRate,
    totalQuestions: summary.totalQuestions, totalAnswered:summary.totalAnswered, totalCorrect:summary.totalCorrect, durationSeconds:summary.durationSeconds,
    simulationsHistory,
    triByArea:plan==="free"?[]:summarizeTri(attempts,true),
    monthly: plan === "free" ? null : summarizeMonthly(attempts,now),
    subjectsPerformance: plan === "free" ? [] : subjectsPerformance(attempts),
    recommendations: plan === "premium" ? recommendations(attempts) : [],
  };
};

async function getStudentHistoryPage(student,query={},database=db){
 const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
 const where=personalAttempts(student.id);
 const [attempts,total]=await Promise.all([database.attempt.findMany({where,skip:(page-1)*pageSize,take:pageSize,orderBy:[{registeredAt:"desc"},{id:"desc"}],select:{id:true,startedAt:true,finishedAt:true,simulation:{select:{publicId:true,title:true}},answers:{select:{alternative:{select:{isCorrect:true}}}}}}),database.attempt.count({where})]);
 const items=attempts.map(historyItem);
 return {items,total,page,pageSize};
}
module.exports = { getStudentResults, getStudentHistoryPage };