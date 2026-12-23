const db = require("../db/prisma");
const { normalizePlan, getQuota } = require("./attemptQuota");

const labels = { GERAL:"Geral", MATEMATICA:"Matemática", PORTUGUES:"Português", FISICA:"Física", QUIMICA:"Química", BIOLOGIA:"Biologia", FILOSOFIA:"Filosofia", SOCIOLOGIA:"Sociologia", TECNOLOGIA:"Tecnologia", INGLES:"Inglês", ESPANHOL:"Espanhol", HISTORIA:"História", GEOGRAFIA:"Geografia" };
const percent = (correct, total) => total ? Math.round(correct / total * 100) : null;

const getStudentResults = async (student) => {
  const plan = normalizePlan(student.planActive);
  const quota = await getQuota(db, { studentId: student.id, plan });
  const attempts = await db.attempt.findMany({
    where: { studentId: student.id },
    orderBy: { registeredAt: "desc" },
    select: {
      id: true, startedAt: true, finishedAt: true,
      simulation: { select: { publicId: true, title: true } },
      answers: { select: { alternative: { select: { isCorrect: true } }, question: { select: { subject: true } } } },
    },
  });
  let correct = 0, total = 0, answered = 0, durationSeconds = 0;
  const subjects = new Map();
  const simulationsHistory = attempts.map(attempt => {
    let hit = 0;
    for (const answer of attempt.answers) {
      total++;
      if (answer.alternative) answered++;
      if (answer.alternative?.isCorrect) { correct++; hit++; }
      const key = answer.question.subject;
      if (!subjects.has(key)) subjects.set(key, { correct: 0, total: 0, attempted: new Set() });
      const subject = subjects.get(key);
      subject.total++;
      if (answer.alternative?.isCorrect) subject.correct++;
      subject.attempted.add(attempt.id);
    }
    durationSeconds += Math.max(0, Math.floor((attempt.finishedAt - attempt.startedAt) / 1000));
    const percentage = percent(hit, attempt.answers.length) ?? 0;
    return { id: attempt.id, publicId: attempt.simulation.publicId, title: attempt.simulation.title, finishedAt: attempt.finishedAt, percentage, score: percentage * 10 };
  });
  return {
    quota, completedAttempts: attempts.length, averageHitRate: percent(correct,total),
    totalQuestions: total, totalAnswered: answered, totalCorrect: correct, durationSeconds,
    simulationsHistory: simulationsHistory.slice(0,50),
    subjectsPerformance: plan === "free" ? [] : [...subjects].map(([key, v]) => ({ name: labels[key] ?? key, percent: percent(v.correct,v.total), totalSimulations:v.attempted.size })),
  };
};
module.exports = { getStudentResults };
