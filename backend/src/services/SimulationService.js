const { effectivePlan } = require("./subscriptionPeriod");
const db = require(`../db/prisma`);

const findSimulationCatalog = async () => {
  const foundSimulationCatalog = await db.simulation.findMany({
    where: {
      published: true,
    },
    include: {
      questions: { select: { id: true } },
    },
  });

  return foundSimulationCatalog;
};

const findSimulationExam = async (publicId, student) => {
  const { canAccessPlan, canRepeatSimulation, normalizePlan, getQuota } = require("./attemptQuota");
  const metadata = await db.simulation.findFirst({
    where: { publicId, published: true },
    select: { id: true, publicId: true, title: true, description: true, subject: true, timePerQuestionsSecond: true, requiredPlan: true },
  });
  if (!metadata) return null;
  const plan = effectivePlan(student);
  const quota = await getQuota(db, { studentId: student.id, plan });
  const alreadyDone = !canRepeatSimulation(plan) && await db.attempt.count({ where: { studentId: student.id, simulationId: metadata.id } }) > 0;
  if (!canAccessPlan(plan, metadata.requiredPlan) || (!quota.unlimited && quota.remaining === 0) || alreadyDone) {
    return { ...metadata, questions: [] };
  }
  const foundSimulationExam = await db.simulation.findUnique({
    where: {
      publicId,
      published: true,
    },
    select: {
      id: true,
      publicId: true,
      title: true,
      description: true,
      subject: true,
      timePerQuestionsSecond: true,
      requiredPlan: true,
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
