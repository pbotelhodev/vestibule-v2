const {submissionWindow}=require("./InstitutionExamSchedule");
const revision=require("./ContentRevisionService");
const { effectivePlan } = require("./subscriptionPeriod");
const {institutionSimulationPolicy,schoolOnlyPolicy,personalOnlyPolicy,simulationEntitlement}=require("./institutionContract");
const {scopeFor,linkageSelect}=require("./SimulationService");
const db = require("../db/prisma");
const { canAccessPlan, canRepeatSimulation, getQuota, consumePurchasedCredit, simulationAttemptAccess } = require("./attemptQuota");

/* ======================================================
   CONFIGURAÇÕES
====================================================== */

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/* ======================================================
   CONSULTAR ESTUDANTE E PLANO

   IMPORTANTE:
   studentId precisa vir da autenticação do backend.
====================================================== */

const getStudentAccess = async (authenticatedStudent, database = db) => {
  const studentId = authenticatedStudent?.id;
  if (!studentId) {
    throw createError("Usuário não autenticado.", 401);
  }

  const student = await database.student.findUnique({
    where: { id: studentId },
    select: { id: true, planActive: true, planExpiresAt: true, role: true, status: true, studentType:true, institutionCode:true },
  });

  if (!student) {
    throw createError("Estudante não encontrado.", 404);
  }

  if (student.status !== "ACTIVE" || student.role !== "STUDENT") throw createError("Acesso não permitido.", 403);
  const plan = effectivePlan(student);

  return {
    studentId: student.id,
    student,
    plan,
    canViewSubjects: plan === "pro" || plan === "premium",
    canViewRecommendations: plan === "premium",
  };
};

/* ======================================================
   REGISTRAR TENTATIVA
====================================================== */

const createAttempt = async (publicId, data, authenticatedStudent, database=db, options={}) => {
  if (!publicId || !data || typeof data !== "object") {
    throw createError("Dados da tentativa não informados.");
  }

  const access = await getStudentAccess(authenticatedStudent,database);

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

  const finishReason =
    typeof data.finishReason === "string"
      ? data.finishReason.toUpperCase()
      : null;

  if (!["MANUAL", "TIMEOUT"].includes(finishReason)) {
    throw createError("Motivo da finalização inválido.");
  }

  const simulation = await database.simulation.findUnique({
    where: { publicId },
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

  if (!simulation || !simulation.published || simulation.reviewStatus!=="APPROVED" || simulation.deletedAt) {
    throw createError("Simulado não encontrado.", 404);
  }

  const resolvePolicy=options.schoolOnly?schoolOnlyPolicy:options.personalOnly?personalOnlyPolicy:institutionSimulationPolicy;
  const institutionPolicy=await resolvePolicy(database,access.student);
  const entitlement=await simulationEntitlement(database,institutionPolicy,simulation);
  if(!entitlement.allowed)throw createError("Simulado não encontrado.",404);
  if (!entitlement.institutionId&&!canAccessPlan(access.plan, simulation.requiredPlan)) {
    throw createError("Seu plano não permite realizar este simulado.", 403);
  }

  const revisionScope={userId:access.studentId,simulationId:simulation.id,institutionId:entitlement.institutionId??null};
  const selectedRevision=await revision.resolveSubmission(database,simulation,revisionScope,data.contentRevisionToken);
  const versionedQuestions=selectedRevision?revision.readRevision(selectedRevision,simulation.id).questions:simulation.questions;
  const questionsById = new Map(
    versionedQuestions.map((question) => [question.id, question]),
  );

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

  const answers = versionedQuestions.map((question) => {
    const alternativeId = data.answers[question.id] ?? null;

    if (alternativeId !== null) {
      const validAlternative = question.alternatives.some(
        (alternative) => alternative.id === alternativeId,
      );

      if (!validAlternative) {
        throw createError(`Alternativa inválida na questão ${question.order}.`);
      }
    }

    return {
      questionId: question.id,
      alternativeId,
      markedForReview: !options.schoolOnly && access.plan === "premium" && review[question.id] === true,
    };
  });

  /* ====================================================
     CONTROLE DE LIMITE COM TRANSAÇÃO

     Serializable evita que duas requisições simultâneas
     ultrapassem o limite de tentativas.
  ==================================================== */

  const MAX_RETRIES = 3;

  for (let retry = 0; retry < MAX_RETRIES; retry++) {
    try {
      return await database.$transaction(
        async (tx) => {
          const registeredAt = new Date();
          // Serialize with exam editing, archiving and approval before recording answers.
          await tx.$queryRaw`SELECT "id" FROM "Simulation" WHERE "id" = ${simulation.id} FOR UPDATE`;
          const current=await tx.simulation.findUnique({where:{id:simulation.id},select:{id:true,requiredPlan:true,ownerInstitutionId:true,published:true,reviewStatus:true,deletedAt:true,updatedAt:true,opensAt:true,closesAt:true,audienceClassId:true}});
          if(!current||!current.published||current.reviewStatus!=="APPROVED"||current.deletedAt||+new Date(current.updatedAt)!==+new Date(simulation.updatedAt))throw createError("O simulado foi alterado. Atualize a página e tente novamente.",409);
          const currentAccess=await getStudentAccess(authenticatedStudent,tx);
          const currentPolicy=await resolvePolicy(tx,currentAccess.student,registeredAt);
          const currentEntitlement=await simulationEntitlement(tx,currentPolicy,current);
          if(!currentEntitlement.allowed)throw createError("Este simulado não está mais disponível.",403);
          if(currentAccess.plan!==access.plan||currentEntitlement.institutionId!==entitlement.institutionId)throw createError("Seu acesso foi alterado. Atualize a página antes de continuar.",409);
          // Re-resolve under the same Simulation lock. A token-bearing draft may pin an older immutable revision.
          const lockedRevision=await revision.resolveSubmission(tx,{...simulation,...current},revisionScope,data.contentRevisionToken);
          if((lockedRevision?.id??null)!==(selectedRevision?.id??null))throw createError("A edição da prova mudou. Atualize antes de enviar.",409);
          const schoolAttempt=Boolean(currentEntitlement.institutionId);
          const verifiedWindow=schoolAttempt?await submissionWindow(tx,current,access.studentId,currentEntitlement.institutionId,finishReason,registeredAt):null;
          if(!schoolAttempt&&!canAccessPlan(currentAccess.plan,current.requiredPlan))throw createError("Seu plano não permite realizar este simulado.",403);
          const quota = await getQuota(tx, currentAccess, registeredAt);
          if ((schoolAttempt||!canRepeatSimulation(access.plan)) && await tx.attempt.findFirst({
            where: { studentId: access.studentId, simulationId: simulation.id, deletedAt:null, ...(options.schoolOnly?{institutionId:currentEntitlement.institutionId}:options.personalOnly?{institutionId:null}:{}) },
            select: { id: true },
          })) {
            throw createError(schoolAttempt?"A avaliação institucional permite uma única tentativa.":"Somente o plano Premium permite refazer um simulado já concluído.", 403);
          }
          if (!schoolAttempt&&!quota.unlimited && quota.remaining === 0) {
            throw createError("Você já utilizou as 2 tentativas Free deste mês. Novos simulados serão liberados no próximo mês.", 403);
          }

          const usesPurchasedCredit=!schoolAttempt&&!quota.unlimited&&quota.monthlyRemaining===0;
          const attempt = await tx.attempt.create({
            data: {
              studentId: access.studentId,
              simulationId: simulation.id,
              ...(lockedRevision?{contentRevisionId:lockedRevision.id}:{}),
              startedAt:verifiedWindow?.startedAt??startedAt,
              finishedAt:verifiedWindow?.finishedAt??finishedAt,
              finishedReason:verifiedWindow?.finishedReason??finishReason,
              registeredAt,
              planAtAttempt: access.plan.toUpperCase(),
              purchasedCredit:usesPurchasedCredit,
              institutionId:currentEntitlement.institutionId,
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

          if(usesPurchasedCredit&&!(await consumePurchasedCredit(tx,access.studentId,attempt.id)))throw createError("Crédito indisponível. Atualize e tente novamente.",409);
          return {
            attemptId: attempt.id,
            simulationId: attempt.simulationId,
            finishedAt: attempt.finishedAt,
            institutional:schoolAttempt,
            consumesPersonalCredit:!schoolAttempt&&!quota.unlimited,
            attemptsUsed: quota.unlimited ? null : quota.used + (schoolAttempt||usesPurchasedCredit?0:1),
            purchasedCreditUsed:usesPurchasedCredit,
            purchasedCredits:quota.unlimited?null:quota.purchasedCredits-(usesPurchasedCredit?1:0),
            monthlyRemaining:quota.unlimited?null:quota.monthlyRemaining-(schoolAttempt||usesPurchasedCredit?0:1),
            attemptsLimit: quota.limit,
            unlimited: quota.unlimited,
            remaining: quota.unlimited ? null : quota.remaining - (schoolAttempt?0:1),
            resetsAt: quota.resetsAt,
          };
        },
        {
          isolationLevel: "Serializable",
          maxWait: 5000,
          timeout: 10000,
        },
      );
    } catch (error) {
      // Conflitos de serialização podem ser repetidos.
      if (error.code === "P2034") {
        if (retry < MAX_RETRIES - 1) {
          continue;
        }

        throw createError(
          "Não foi possível registrar a tentativa devido a operações simultâneas. Tente novamente.",
          409,
        );
      }

      throw error;
    }
  }
};

/* ======================================================
   ANÁLISE DE DESEMPENHO
====================================================== */

const analyzePerformance = (correction) => {
  const topicsMap = new Map();

  for (const question of correction) {
    const subject = question.subject ?? "GERAL";

    const topic =
      typeof question.topic === "string" && question.topic.trim()
        ? question.topic.trim()
        : "Não classificado";

    const key = JSON.stringify([subject, topic]);

    if (!topicsMap.has(key)) {
      topicsMap.set(key, {
        id: key,
        subject,
        topic,
        totalQuestions: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        blankAnswers: 0,
        markedForReview: 0,
      });
    }

    const group = topicsMap.get(key);

    group.totalQuestions++;

    if (question.status === "correct") {
      group.correctAnswers++;
    } else if (question.status === "incorrect") {
      group.incorrectAnswers++;
    } else {
      group.blankAnswers++;
    }

    if (question.markedForReview) {
      group.markedForReview++;
    }
  }

  const subjectPerformance = Array.from(topicsMap.values())
    .map((group) => {
      const percentage = Number(
        ((group.correctAnswers / group.totalQuestions) * 100).toFixed(2),
      );

      const priority =
        percentage < 50 ? "high" : percentage < 80 ? "medium" : "low";

      return {
        ...group,
        percentage,
        priority,
        sampleSize: group.totalQuestions < 3 ? "limited" : "adequate",
      };
    })
    .sort(
      (a, b) =>
        a.percentage - b.percentage || b.totalQuestions - a.totalQuestions,
    );

  /* Recomendações individuais por assunto */

  const recommendations = subjectPerformance
    .filter((group) => group.percentage < 80)
    .map((group) => {
      let title;
      let description;
      let action;

      if (group.blankAnswers > 0) {
        title = `Revise ${group.topic}`;

        description =
          `Você deixou ${group.blankAnswers} de ` +
          `${group.totalQuestions} questões em branco neste conteúdo.`;

        action =
          "Revise os conceitos fundamentais e pratique questões introdutórias.";
      } else if (group.percentage < 50) {
        title = `Reforce ${group.topic}`;

        description =
          `Seu aproveitamento foi de ${group.percentage}%, ` +
          `com ${group.correctAnswers} acertos em ` +
          `${group.totalQuestions} questões.`;

        action =
          "Reestude a teoria, examine seus erros e resolva exercícios semelhantes.";
      } else {
        title = `Aprimore ${group.topic}`;

        description =
          `Você acertou ${group.correctAnswers} de ` +
          `${group.totalQuestions} questões deste assunto.`;

        action =
          "Revise os pontos em que errou e avance para exercícios de maior dificuldade.";
      }

      return {
        id: group.id,
        subject: group.subject,
        topic: group.topic,
        title,
        description,
        action,
        priority: group.priority,
        percentage: group.percentage,
        affectedQuestions: group.incorrectAnswers + group.blankAnswers,
        sampleSize: group.sampleSize,
      };
    });

  return {
    subjectPerformance,
    recommendations,
  };
};

/* ======================================================
   CONSULTAR E CORRIGIR TENTATIVA
====================================================== */

const {estimateTri,canUseTriForSimulation}=require("./enemTri");
const getAttemptResult = async (
  publicId,
  attemptId,
  authenticatedStudent,
  options={},
) => {
  if (!publicId || !attemptId) {
    throw createError("Identificação da tentativa incompleta.");
  }

  const access = await getStudentAccess(authenticatedStudent);

  let attempt = await db.attempt.findFirst({
    where: {
      id: attemptId,
      deletedAt:null,
      studentId: access.studentId,
      ...(options.schoolOnly?{institutionId:options.institutionId}:options.personalOnly?{institutionId:null}:{}),
      simulation: {
        publicId,
      },
    },
    include: {
      contentRevision:true,
      simulation: {
        select: {
          id: true,
          publicId: true,
          title: true,
          description: true,
          subject: true,
          requiredPlan: true,
          ownerInstitutionId:true,
          published: true,
          deletedAt:true,
          reviewStatus:true,
          references: true,
          enemYear:true,
          questions: {
            orderBy: {
              order: "asc",
            },
            select: {
              id: true,
              order: true,
              statement: true,
              imageUrl:true,imageAlt:true,imageCaption:true,statementAfterImage:true,
              subject: true,
              topic: true,
              enemItemRef:true,
              alternatives: {
                select: {
                  id: true,
                  letter: true,
                  text: true,
                  imageUrl:true,imageCaption:true,
                  isCorrect: true,
                },
              },
            },
          },
        },
      },
      answers: {
        select: {
          questionId: true,
          alternativeId: true,
          markedForReview: true,
        },
      },
    },
  });

  if (!attempt) {
    throw createError("Tentativa não encontrada.", 404);
  }

  const quota = await getQuota(db, access);
  const resultPolicy=await (options.schoolOnly?schoolOnlyPolicy:options.personalOnly?personalOnlyPolicy:institutionSimulationPolicy)(db,access.student);
  const currentEntitlement=await simulationEntitlement(db,resultPolicy,attempt.simulation);
  const retryAccess=simulationAttemptAccess({plan:access.plan,quota,count:1,simulation:attempt.simulation,entitlement:currentEntitlement});
  attempt=revision.bindResult(attempt);
  const answersByQuestion = new Map(
    attempt.answers.map((answer) => [answer.questionId, answer]),
  );

  const correction = attempt.simulation.questions.map((question) => {
    const answer = answersByQuestion.get(question.id);

    const selectedAnswer =
      question.alternatives.find(
        (alternative) => alternative.id === answer?.alternativeId,
      ) ?? null;

    const correctAnswer =
      question.alternatives.find((alternative) => alternative.isCorrect) ??
      null;

    const status = !selectedAnswer
      ? "blank"
      : selectedAnswer.isCorrect
        ? "correct"
        : "incorrect";

    return {
      id: question.id,
      order: question.order,
      statement: question.statement,
      imageUrl:question.imageUrl,imageAlt:question.imageAlt,imageCaption:question.imageCaption,statementAfterImage:question.statementAfterImage,
      subject: question.subject,
      topic: question.topic,
      status,
      markedForReview: answer?.markedForReview ?? false,
      selectedAnswer: selectedAnswer
        ? {
            id: selectedAnswer.id,
            letter: selectedAnswer.letter,
            text: selectedAnswer.text,
            imageUrl:selectedAnswer.imageUrl,imageCaption:selectedAnswer.imageCaption,
          }
        : null,
      correctAnswer: correctAnswer
        ? {
            id: correctAnswer.id,
            letter: correctAnswer.letter,
            text: correctAnswer.text,
            imageUrl:correctAnswer.imageUrl,imageCaption:correctAnswer.imageCaption,
          }
        : null,
    };
  });

  /* Indicadores gerais */

  const totalQuestions = correction.length;

  const correctAnswers = correction.filter(
    (question) => question.status === "correct",
  ).length;

  const incorrectAnswers = correction.filter(
    (question) => question.status === "incorrect",
  ).length;

  const blankAnswers = correction.filter(
    (question) => question.status === "blank",
  ).length;

  const percentage =
    totalQuestions > 0
      ? Number(((correctAnswers / totalQuestions) * 100).toFixed(2))
      : 0;

  const durationSeconds = Math.max(
    0,
    Math.floor(
      (attempt.finishedAt.getTime() - attempt.startedAt.getTime()) / 1000,
    ),
  );

  const durationFormatted = [
    Math.floor(durationSeconds / 3600),
    Math.floor((durationSeconds % 3600) / 60),
    durationSeconds % 60,
  ]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");

  /* Análise por plano */

  const analysis = analyzePerformance(correction);

  const filteredAnalysis = {
    subjectPerformance: (options.schoolOnly?options.schoolReports:access.canViewSubjects)
      ? analysis.subjectPerformance
      : [],

    recommendations: !options.schoolOnly&&access.canViewRecommendations
      ? analysis.recommendations
      : [],
  };

  return {
    attemptId: attempt.id,
    studentId: attempt.studentId,
    startedAt: attempt.startedAt,
    finishedAt: attempt.finishedAt,
    finishedReason: attempt.finishedReason,

    simulation: {
      id: attempt.simulation.id,
      publicId: attempt.simulation.publicId,
      title: attempt.simulation.title,
      description: attempt.simulation.description,
      subject: attempt.simulation.subject,
      institutional:Boolean(attempt.institutionId),
      privateSchoolExam:Boolean(attempt.simulation.ownerInstitutionId),
      references: attempt.simulation.references??[],
    },

    plan: options.schoolOnly?"institutional":access.plan,

    attemptAccess: options.schoolOnly?{canRetry:false,canViewSubjects:!!options.schoolReports,canViewRecommendations:false}:{
      ...quota,
      canRetry: attempt.simulation.published === true && attempt.simulation.reviewStatus==="APPROVED" && !attempt.simulation.deletedAt && retryAccess.canRetry,
      canViewSubjects: access.canViewSubjects,
      canViewRecommendations: access.canViewRecommendations,
    },

    summary: {
      totalQuestions,
      correctAnswers,
      incorrectAnswers,
      blankAnswers,
      percentage,
      durationSeconds,
      durationFormatted,
    },

    tri: !options.schoolOnly&&!attempt.institutionId&&["pro","premium"].includes(access.plan)&&canUseTriForSimulation(attempt.simulation)?estimateTri(attempt.simulation.enemYear,attempt.simulation.questions.map((q,i)=>({ref:q.enemItemRef,correct:correction[i].status==="correct",correctLetter:correction[i].correctAnswer?.letter})),true):null,
    correction,
    analysis: filteredAnalysis,
  };
};

/* ======================================================
   LISTAR TENTATIVAS DO ESTUDANTE
====================================================== */

const getSimulationAttempts = async (publicId, authenticatedStudent, database = db, options={}) => {
  if (!publicId) {
    throw createError("Simulado não informado.");
  }

  const access = await getStudentAccess(authenticatedStudent,database);

  const simulation = await database.simulation.findUnique({
    where: { publicId },
    select: { id: true, ownerInstitutionId:true,requiredPlan:true,published:true,reviewStatus:true,deletedAt:true, _count: { select: { questions:true } } },
  });

  if (!simulation||options.personalOnly&&simulation.ownerInstitutionId) {
    throw createError("Simulado não encontrado.", 404);
  }

  const where={simulationId:simulation.id,studentId:access.studentId,deletedAt:null,...(options.personalOnly?{institutionId:null}:{})};
  const query=options.query,paged=query?.pageSize!=null,page=Math.max(1,Math.min(100000,Number.parseInt(query?.page,10)||1)),pageSize=[30,50,100].includes(Number(query?.pageSize))?Number(query.pageSize):30;
  const attempts=await database.attempt.findMany({
    where,
    ...(paged?{skip:(page-1)*pageSize,take:pageSize}:{}),
    orderBy:[{finishedAt:"desc"},{id:"desc"}],
    select: {
      id: true,
      startedAt: true,
      finishedAt: true,
      finishedReason: true,
      answers: { select: { alternative: { select: { isCorrect:true } } } },
    },
  });
  if(!attempts.length&&simulation.ownerInstitutionId){
    const historicalPolicy=await institutionSimulationPolicy(database,access.student);
    if(!(await simulationEntitlement(database,historicalPolicy,simulation)).allowed)throw createError("Simulado não encontrado.",404);
  }
  const items=attempts.map(({answers,...attempt})=>{
    const totalQuestions=simulation._count.questions;
    const correctAnswers=answers.filter(answer=>answer.alternative?.isCorrect===true).length;
    const percentage=totalQuestions>0?Number((correctAnswers/totalQuestions*100).toFixed(2)):0;
    return {...attempt,totalQuestions,correctAnswers,percentage};
  });
  if(!paged)return items;
  const total=await database.attempt.count({where});
  const quota=await getQuota(database,access);
  const entitlement=simulation.published&&simulation.reviewStatus==="APPROVED"&&!simulation.deletedAt?await simulationEntitlement(database,await personalOnlyPolicy(database,access.student),simulation):{allowed:false,institutionId:null};
  const attemptAccess=simulationAttemptAccess({plan:access.plan,quota,count:total,simulation,entitlement});
  return {items,total,page,pageSize,attemptAccess:{...attemptAccess,plan:access.plan}};
};

/* ======================================================
   EXPORTAÇÕES
====================================================== */

const getAttemptOverview = async (authenticatedStudent,database=db,options={}) => {
  const access=await getStudentAccess(authenticatedStudent,database);
  const policy=await (options.personalOnly?personalOnlyPolicy:institutionSimulationPolicy)(database,access.student);
  const simulations=await database.simulation.findMany({
    where:scopeFor(policy),
    select:{
      id:true,publicId:true,ownerInstitutionId:true,requiredPlan:true,...linkageSelect(policy),
      _count:{select:{attempts:{where:{studentId:access.studentId,deletedAt:null,...(options.personalOnly?{institutionId:null}:{})}}}}
    }
  });
  const quota=await getQuota(database,access);
  const entries=await Promise.all(simulations.map(async simulation=>[
    simulation.publicId,
    simulationAttemptAccess({plan:access.plan,quota,count:simulation._count.attempts,simulation,entitlement:await simulationEntitlement(database,policy,simulation)})
  ]));
  const perSimulation=Object.fromEntries(entries);
  return {
    ...quota,plan:access.plan,
    institutionSimulationSource:policy.mode==="PERSONAL"?null:policy.mode,
    counts:Object.fromEntries(simulations.map(s=>[s.publicId,s._count.attempts])),
    canStart:Object.fromEntries(entries.map(([id,entry])=>[id,entry.canStart])),
    perSimulation
  };
};

module.exports = {
  getAttemptOverview,
  createAttempt,
  getAttemptResult,
  getSimulationAttempts,
};
