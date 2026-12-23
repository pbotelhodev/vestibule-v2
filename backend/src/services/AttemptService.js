const db = require("../db/prisma");

// Cria erros com o status HTTP apropriado.
const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const createAttempt = async (publicId, data) => {
  // 1. Validar os dados básicos
  if (!publicId || !data || typeof data !== "object") {
    throw createError("Dados da tentativa não informados.");
  }

  const studentId = data.userData?.id;

  if (typeof studentId !== "string" || !studentId.trim()) {
    throw createError("Estudante não identificado.");
  }

  if (
    !data.answers ||
    typeof data.answers !== "object" ||
    Array.isArray(data.answers)
  ) {
    throw createError("Respostas inválidas.");
  }

  const review = data.review ?? {};

  if (typeof review !== "object" || Array.isArray(review)) {
    throw createError("Dados de revisão inválidos.");
  }

  // 2. Validar datas
  const startedAt = new Date(data.startedAt);
  const finishedAt = new Date(data.finishedAt);

  if (
    !data.startedAt ||
    !data.finishedAt ||
    Number.isNaN(startedAt.getTime()) ||
    Number.isNaN(finishedAt.getTime()) ||
    finishedAt < startedAt
  ) {
    throw createError("Datas da tentativa inválidas.");
  }

  // 3. Validar motivo da finalização
  const finishReason = data.finishReason?.toUpperCase();

  if (!["MANUAL", "TIMEOUT"].includes(finishReason)) {
    throw createError("Motivo da finalização inválido.");
  }

  // 4. Localizar o simulado e suas questões
  const simulation = await db.simulation.findUnique({
    where: {
      publicId,
    },
    include: {
      questions: {
        include: {
          alternatives: {
            select: {
              id: true,
            },
          },
        },
      },
    },
  });

  if (!simulation) {
    throw createError("Simulado não encontrado.", 404);
  }

  // 5. Organizar as questões por ID
  const questionsById = new Map(
    simulation.questions.map((question) => [question.id, question]),
  );

  // 6. Validar se as questões recebidas pertencem ao simulado
  for (const questionId of Object.keys(data.answers)) {
    if (!questionsById.has(questionId)) {
      throw createError("Uma das questões não pertence ao simulado.");
    }
  }

  for (const questionId of Object.keys(review)) {
    if (!questionsById.has(questionId)) {
      throw createError("Uma das questões marcadas para revisão é inválida.");
    }

    if (typeof review[questionId] !== "boolean") {
      throw createError("Valor de revisão inválido.");
    }
  }

  // 7. Preparar todas as respostas, inclusive as em branco
  const answers = simulation.questions.map((question) => {
    const alternativeId = data.answers[question.id] ?? null;

    // Verifica se a alternativa pertence à questão
    if (alternativeId !== null) {
      const isValidAlternative = question.alternatives.some(
        (alternative) => alternative.id === alternativeId,
      );

      if (!isValidAlternative) {
        throw createError(
          `Alternativa inválida para a questão ${question.order}.`,
        );
      } 
    }

    return {
      questionId: question.id,
      alternativeId,
      markedForReview: review[question.id] === true,
    };
  });

  // 8. Criar a tentativa e todas as respostas
  const attempt = await db.attempt.create({
    data: {
      studentId,
      simulationId: simulation.id,
      startedAt,
      finishedAt,
      finishedReason: finishReason,

      answers: {
        create: answers,
      },
    },
    select: {
      id: true,
      simulationId: true,
      finishedAt: true,
    },
  });

  // 9. Devolver os dados necessários ao frontend
  return {
    attemptId: attempt.id,
    simulationId: attempt.simulationId,
    finishedAt: attempt.finishedAt,
  };
};

module.exports = { createAttempt };
