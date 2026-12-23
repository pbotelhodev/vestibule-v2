const { monthWindow, normalizePlan } = require("./attemptQuota");
const { percent } = require("./studentAnalytics");

const displayName = (name, nickname) => {
  const chosen = typeof nickname === "string" ? nickname.trim() : "";
  if (chosen && !chosen.includes("@")) return Array.from(chosen).slice(0,40).join("");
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
      rank, displayName:displayName(entry.student.name,entry.student.nickname), totalCorrect:entry.totalCorrect,
      accuracy:percent(entry.totalCorrect,entry.totalQuestions), attempts:entry.attempts,
      isCurrentStudent:entry.student.id === studentId,
    };
  });
  const mine = ranking.find(r => r.isCurrentStudent);
  const top = ranking.slice(0,100);
  if (mine && !top.includes(mine)) top.push(mine);
  return { ranking:top, myRank:mine?.rank ?? null };
}

const getMonthRanking = async (db, studentId, {start,end}) => {
  // Attempt has no Student relation in the existing schema; ignore orphan
  // attempts and accounts other than active students without selecting emails.
  const attempts = await db.attempt.findMany({
    where:{registeredAt:{gte:start, lt:end}},
    select:{studentId:true, simulationId:true, answers:{select:{alternative:{select:{isCorrect:true}}}}},
  });
  const ids = [...new Set(attempts.map(a=>a.studentId))];
  const students = ids.length ? await db.student.findMany({
    where:{id:{in:ids},role:"STUDENT",status:"ACTIVE"},
    select:{id:true,name:true,nickname:true},
  }) : [];
  return calculateRanking(students,attempts,studentId);
};

async function bestHistoricalRank(db, studentId, now, currentRank) {
  // Only months with recorded attempts from this student are candidates.
  // Reconstruct the past ranking with the same scoring rules and the currently
  // active student population; no stored historical snapshots exist.
  let best = currentRank;
  if (best === 1) return best;
  const currentStart = monthWindow(now).start;
  const historical = await db.attempt.findMany({
    where:{studentId,registeredAt:{lt:currentStart}},
    select:{registeredAt:true},
  });
  const candidates = new Map();
  for (const attempt of historical) {
    const date = new Date(attempt.registeredAt);
    if (!Number.isFinite(+date) || date >= currentStart) continue;
    const window = monthWindow(date);
    candidates.set(+window.start,window);
  }
  // A single month's data is processed at a time to cap memory usage.
  for (const window of [...candidates.values()].sort((a,b)=>b.start-a.start)) {
    const { myRank } = await getMonthRanking(db,studentId,window);
    if (myRank !== null) best = best === null ? myRank : Math.min(best,myRank);
    if (best === 1) break;
  }
  return best;
}

const getStudentRanking = async (db, student, now=new Date()) => {
  const { start, end } = monthWindow(now);
  const current = await getMonthRanking(db, student.id, {start,end});
  return {
    ...current,
    bestRank:normalizePlan(student.planActive) === "premium" ? await bestHistoricalRank(db,student.id,now,current.myRank) : null,
    period:{start,end,label:new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"America/Sao_Paulo"}).format(start)},
    methodology:"Classificação mensal pelo total de acertos da melhor tentativa de cada simulado. Desempate pelo percentual de acertos e pela quantidade de simulados distintos. Tentativas repetidas não acumulam pontos. Exibimos os 100 melhores e sua posição, quando disponível. A melhor posição histórica é recalculada nos meses registrados, usando os mesmos critérios e os estudantes atualmente ativos.",
  };
};

module.exports = { calculateRanking, getStudentRanking, displayName, bestHistoricalRank };