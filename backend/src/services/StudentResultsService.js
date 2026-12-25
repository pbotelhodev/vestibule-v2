const { effectivePlan } = require("./subscriptionPeriod");
const db = require("../db/prisma");
const { normalizePlan, getQuota } = require("./attemptQuota");
const { percent, summarize, summarizeMonthly, subjectsPerformance, recommendations } = require("./studentAnalytics");

const getStudentResults = async (student) => {
  const plan = effectivePlan(student);
  const now = new Date();
  const [quota, attempts] = await Promise.all([
    getQuota(db, { studentId: student.id, plan }, now),
    db.attempt.findMany({
      where: { studentId: student.id, deletedAt:null, institutionId:null },
      orderBy: { registeredAt: "desc" },
      select: {
        id: true, startedAt: true, finishedAt: true, registeredAt: true,
        simulation: { select: { publicId: true, title: true } },
        answers: { select: { alternative: { select: { isCorrect: true } }, question: { select: { id:true, subject:true, topic:true } } } },
      },
    }),
  ]);
  const summary = summarize(attempts);
  const simulationsHistory = attempts.slice(0,50).map(attempt => {
    const hit = attempt.answers.filter(a => a.alternative?.isCorrect).length;
    const percentage = percent(hit,attempt.answers.length) ?? 0;
    return { id:attempt.id, publicId:attempt.simulation.publicId, title:attempt.simulation.title, finishedAt:attempt.finishedAt, percentage, score:percentage * 10 };
  });
  return {
    quota, completedAttempts: summary.attempts, averageHitRate: summary.averageHitRate,
    totalQuestions: summary.totalQuestions, totalAnswered:summary.totalAnswered, totalCorrect:summary.totalCorrect, durationSeconds:summary.durationSeconds,
    simulationsHistory,
    monthly: plan === "free" ? null : summarizeMonthly(attempts,now),
    subjectsPerformance: plan === "free" ? [] : subjectsPerformance(attempts),
    recommendations: plan === "premium" ? recommendations(attempts) : [],
  };
};

module.exports = { getStudentResults };