const db = require(`../db/prisma`);

const findSimulationCatalog = async () => {
  const foundSimulationCatalog = await db.simulation.findMany({
    where: {
      published: true,
    },
    include: {
      questions: true,
    },
  });

  return foundSimulationCatalog;
};

const findSimulationExam = async (publicId) => {
  const foundSimulationExam = await db.simulation.findUnique({
    where: {
      publicId,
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
