const { monthWindow } = require("./attemptQuota");
const { percent } = require("./studentAnalytics");

const displayName = name => {
  const pieces = String(name ?? "").trim().split(/\s+/).filter(p => p && !p.includes("@"));
  if (!pieces.length) return "Estudante";
  if (pieces.length === 1) return Array.from(pieces[0])[0].toLocaleUpperCase("pt-BR") + ".";
  return pieces[0] + " " + Array.from(pieces.at(-1))[0].toLocaleUpperCase("pt-BR") + ".";
};
const accuracy = entry => entry.totalQuestions ? entry.totalCorrect / entry.totalQuestions : 0;
const compare = (a,b) => b.totalCorrect-a.totalCorrect || accuracy(b)-accuracy(a) || b.attempts-a.attempts;

function calculateRanking(students, attempts, studentId) {
  const entries = new Map(students.map(student => [student.id, { student, bySimulation:new Map() }]));
  // A new attempt may improve the result, but cannot increase the number of
  // counted questions by repeating the same simulation.
  for (const a of attempts) {
    const entry = entries.get(a.studentId);
    if (!entry || !a.answers.length) continue;
    const totalQuestions = a.answers.length;
    const totalCorrect = a.answers.filter(answer => answer.alternative?.isCorrect).length;
    const current = { totalQuestions, totalCorrect, attempts:1 };
    const prior = entry.bySimulation.get(a.simulationId);
    if (!prior || compare(current,prior) < 0) entry.bySimulation.set(a.simulationId,current);
  }

  const ordered = [...entries.values()].filter(e => e.bySimulation.size).map(e => {
    const totals = [...e.bySimulation.values()].reduce((sum,a) => ({
      totalCorrect:sum.totalCorrect+a.totalCorrect,
      totalQuestions:sum.totalQuestions+a.totalQuestions,
      attempts:sum.attempts+1,
    }), { totalCorrect:0,totalQuestions:0,attempts:0 });
    return { ...totals, student:e.student };
  }).sort((a,b) => compare(a,b) || a.student.id.localeCompare(b.student.id));

  let rank = 0;
  const ranking = ordered.map((entry,i) => {
    if (i === 0 || compare(entry,ordered[i-1]) !== 0) rank = i+1;
    return {
      rank, displayName:displayName(entry.student.name), totalCorrect:entry.totalCorrect,
      accuracy:percent(entry.totalCorrect,entry.totalQuestions), attempts:entry.attempts,
      isCurrentStudent:entry.student.id === studentId,
    };
  });
  const mine = ranking.find(r => r.isCurrentStudent);
  const top = ranking.slice(0,100);
  if (mine && !top.includes(mine)) top.push(mine);
  return { ranking:top, myRank:mine?.rank ?? null };
}

const getStudentRanking = async (db, student, now=new Date()) => {
  const { start, end } = monthWindow(now);
  // Attempt has no Student relation in the existing schema; ignore orphan
  // attempts and accounts other than active students without selecting emails.
  const attempts = await db.attempt.findMany({
    where:{registeredAt:{gte:start, lt:end}},
    select:{studentId:true, simulationId:true, answers:{select:{alternative:{select:{isCorrect:true}}}}},
  });
  const ids = [...new Set(attempts.map(a=>a.studentId))];
  const students = ids.length ? await db.student.findMany({
    where:{id:{in:ids},role:"STUDENT",status:"ACTIVE"},
    select:{id:true,name:true},
  }) : [];
  return {
    ...calculateRanking(students,attempts,student.id),
    period:{start,end,label:new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"America/Sao_Paulo"}).format(start)},
    methodology:"Classificação mensal pelo total de acertos da melhor tentativa de cada simulado. Desempate pelo percentual de acertos e pela quantidade de simulados distintos. Tentativas repetidas não acumulam pontos. Exibimos os 100 melhores e sua posição, quando disponível.",
  };
};

module.exports = { calculateRanking, getStudentRanking, displayName };