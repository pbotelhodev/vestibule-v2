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

const listReviewQueue = async (db, user) => {
  assertPremium(user);
  const answers = await db.attemptAnswer.findMany({
    where: pendingWhere(user),
    orderBy: [{ attempt: { finishedAt: "desc" } }, { question: { order: "asc" } }, { id: "asc" }],
    select: {
      id: true,
      attempt: { select: { id: true, finishedAt: true, simulation: { select: { publicId: true, title: true } } } },
      question: { select: { id: true, order: true, subject: true, topic: true, statement: true } },
    },
  });
  return answers.map(({id, attempt, question}) => ({
    id, attemptId: attempt.id, finishedAt: attempt.finishedAt,
    simulationId: attempt.simulation.publicId, simulationTitle: attempt.simulation.title,
    questionId: question.id, order: question.order, subject: question.subject, topic: question.topic,
    excerpt: question.statement.slice(0, 480),
  }));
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
module.exports = { listReviewQueue, markReviewed };
