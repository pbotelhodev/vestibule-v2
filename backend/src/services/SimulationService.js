const { effectivePlan } = require("./subscriptionPeriod");
const {institutionSimulationPolicy,simulationScopeWhere}=require("./institutionContract");
const db = require(`../db/prisma`);

const findSimulationCatalog = async (database = db, student) => {
  const policy=await institutionSimulationPolicy(database,student);
  const foundSimulationCatalog = await database.simulation.findMany({
    where: { published: true, reviewStatus: "APPROVED", ...simulationScopeWhere(policy) },
    // New approvals first; legacy published records preserve their creation order.
    orderBy: [{ reviewedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true, publicId: true, title: true, description: true, published: true,
      createdAt: true, updatedAt: true, timePerQuestionsSecond: true, requiredPlan: true, subject: true,
      questions: { select: { id: true } },
    },
  });

  return foundSimulationCatalog;
};

const findSimulationExam = async (publicId, student, database = db) => {
  const { canAccessPlan, canRepeatSimulation, normalizePlan, getQuota } = require("./attemptQuota");
  const policy=await institutionSimulationPolicy(database,student);
  if(policy.mode==="NONE")return null;
  const scope=simulationScopeWhere(policy);
  const metadata = await database.simulation.findFirst({
    where: { publicId, published: true, reviewStatus: "APPROVED", ...scope },
    select: { id: true, publicId: true, title: true, description: true, subject: true, timePerQuestionsSecond: true, requiredPlan: true },
  });
  if (!metadata) return null;
  const plan = effectivePlan(student);
  const quota = await getQuota(database, { studentId: student.id, plan });
  const alreadyDone = !canRepeatSimulation(plan) && await database.attempt.count({ where: { studentId: student.id, simulationId: metadata.id, deletedAt:null } }) > 0;
  if (!canAccessPlan(plan, metadata.requiredPlan) || (!quota.unlimited && quota.remaining === 0) || alreadyDone) {
    return { ...metadata, questions: [] };
  }
  const foundSimulationExam = await database.simulation.findUnique({
    where: {
      publicId,
      published: true,
      reviewStatus: "APPROVED",
      ...scope,
    },
    select: {
      id: true,
      publicId: true,
      title: true,
      description: true,
      subject: true,
      timePerQuestionsSecond: true,
      requiredPlan: true,
      references: true,
      questions: {
        orderBy: {
          order: "asc",
        },
        select: {
          id: true,
          subject: true,
          topic: true,
          imageUrl: true,
          imageCaption: true,
          imageAlt: true,
          order: true,
          statement: true,
          statementAfterImage: true,

          alternatives: {
            select: {
              id: true,
              text: true,
              imageUrl: true,
              imageCaption: true,
            },
          },
        },
      },
    },
  });

  return foundSimulationExam;
};

module.exports = { findSimulationCatalog, findSimulationExam };
