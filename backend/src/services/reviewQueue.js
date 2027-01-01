const {readRevision}=require("./ContentRevisionService");
const { effectivePlan } = require("./subscriptionPeriod");
const { normalizePlan } = require("./attemptQuota");

const err = (message, status) => Object.assign(new Error(message), { status });
const assertPremium = user => {
  if (!user?.id) throw err("Sessão inválida.", 401);
  if (effectivePlan(user) !== "premium") throw err("Revisão exclusiva do plano Premium.", 403);
};
const pendingWhere = user => ({
  markedForReview: true,
  reviewedAt: null,
  attempt: { studentId: user.id, deletedAt:null, institutionId:null, finishedAt: { lte: new Date() } }
});

const listReviewQueue = async (db, user, query = {}) => {
  assertPremium(user);
  const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
  const answers = await db.attemptAnswer.findMany({
    where: pendingWhere(user),
    ...(query.pageSize!=null?{skip:(page-1)*pageSize,take:pageSize}:{}),
    orderBy: [{ attempt: { finishedAt: "desc" } }, { question: { order: "asc" } }, { id: "asc" }],
    select: {
      id: true,
      attempt: { select: { id: true, finishedAt: true, simulationId:true,contentRevisionId:true,contentRevision:true,simulation: { select: { publicId: true, title: true } } } },
      question: { select: { id: true, order: true, subject: true, topic: true, statement: true } },
    },
  });
  const questions=answers.map(({id, attempt, question}) => {
    if(attempt.contentRevisionId){const q=readRevision(attempt.contentRevision,attempt.simulationId).questions.find(q=>q.id===question.id);if(!q)throw err("Revisão indisponível.",409);question=q;}
    return {
    id, attemptId: attempt.id, finishedAt: attempt.finishedAt,
    simulationId: attempt.simulation.publicId, simulationTitle: attempt.simulation.title,
    questionId: question.id, order: question.order, subject: question.subject, topic: question.topic,
    excerpt: (question.statement||question.statementAfterImage||"").slice(0, 480),
  };});
  return query.pageSize!=null?{questions,total:await db.attemptAnswer.count({where:pendingWhere(user)}),page,pageSize}:questions;
};

const markReviewed = async (db, user, id) => {
  assertPremium(user);
  const result = await db.attemptAnswer.updateMany({
    where: { id, ...pendingWhere(user) },
    data: { reviewedAt: new Date() },
  });
  if (!result.count) {
    // Repeated submission is idempotent, but another student's answer is not discoverable.
    const existing = await db.attemptAnswer.findFirst({
      where: { id, markedForReview: true, attempt: { studentId: user.id, deletedAt:null, institutionId:null, finishedAt: { lte: new Date() } } },
      select: { reviewedAt: true },
    });
    if (!existing?.reviewedAt) throw err("Questão não encontrada na sua fila.", 404);
  }
};
const listReviewQueuePage=(db,user,query)=>listReviewQueue(db,user,{...query,pageSize:query.pageSize||30});
module.exports = { listReviewQueue, listReviewQueuePage, markReviewed };
