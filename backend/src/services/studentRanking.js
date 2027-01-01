const { effectivePlan } = require("./subscriptionPeriod");
const { monthWindow } = require("./attemptQuota");
const { parseReference } = require("./LocalMediaService");

const displayName = (name, nickname) => {
  const chosen = typeof nickname === "string" ? nickname.trim() : "";
  if (chosen && !chosen.includes("@"))
    return Array.from(chosen).slice(0, 40).join("");
  const pieces = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter((p) => p && !p.includes("@"));
  if (!pieces.length) return "Estudante";
  if (pieces.length === 1)
    return Array.from(pieces[0])[0].toLocaleUpperCase("pt-BR") + ".";
  return (
    pieces[0] +
    " " +
    Array.from(pieces.at(-1))[0].toLocaleUpperCase("pt-BR") +
    "."
  );
};
const accuracy = (entry) =>
  entry.totalQuestions ? entry.totalCorrect / entry.totalQuestions : 0;
const compare = (a, b) => b.meanAccuracy - a.meanAccuracy; // same displayed average shares rank

function calculateRanking(students, attempts, studentId, avatarOwnerId) {
  const entries = new Map(
    students.map((student) => [
      student.id,
      { student, bySimulation: new Map() },
    ]),
  );
  // A new attempt may improve the result, but cannot increase the number of
  // counted questions by repeating the same simulation.
  for (const a of attempts) {
    const entry = entries.get(a.studentId);
    if (!entry || !a.answers.length) continue;
    const totalQuestions = a.answers.length;
    const totalCorrect = a.answers.filter(
      (answer) => answer.alternative?.isCorrect,
    ).length;
    const current = { totalQuestions, totalCorrect, attempts: 1 };
    const prior = entry.bySimulation.get(a.simulationId);
    if (!prior || accuracy(current) > accuracy(prior))
      entry.bySimulation.set(a.simulationId, current);
  }

  const ordered = [...entries.values()]
    .filter((e) => e.bySimulation.size)
    .map((e) => {
      const totals = [...e.bySimulation.values()].reduce(
        (sum, a) => ({
          totalCorrect: sum.totalCorrect + a.totalCorrect,
          totalQuestions: sum.totalQuestions + a.totalQuestions,
          attempts: sum.attempts + 1,
          summedAccuracy: sum.summedAccuracy + accuracy(a),
        }),
        { totalCorrect: 0, totalQuestions: 0, attempts: 0, summedAccuracy: 0 },
      );
      return {
        ...totals,
        meanAccuracy:
          Math.round((totals.summedAccuracy / totals.attempts) * 1000) / 10,
        student: e.student,
      };
    })
    .sort((a, b) => compare(a, b) || a.student.id.localeCompare(b.student.id));

  let rank = 0;
  const ranking = ordered.map((entry, i) => {
    if (i === 0 || compare(entry, ordered[i - 1]) !== 0) rank = i + 1;
    return {
      rank,
      displayName: displayName(entry.student.name, entry.student.nickname),
      totalCorrect: entry.totalCorrect,
      accuracy: entry.meanAccuracy,
      attempts: entry.attempts,
      isCurrentStudent: entry.student.id === studentId,
      avatarUrl:
        (!avatarOwnerId || entry.student.id === avatarOwnerId) &&
        parseReference(entry.student.avatarUrl)
          ? entry.student.avatarUrl
          : null,
    };
  });
  const mine = ranking.find((r) => r.isCurrentStudent);
  const top = ranking.slice(0, 100);
  if (mine && !top.includes(mine)) top.push(mine);
  return { ranking: top, myRank: mine?.rank ?? null, participantCount:ranking.length };
}

// Staff-audited QA identities and synthetic attempts remain available in their
// private history, but never contribute to the real public ranking or prize.
async function rankingExclusions(db) {
  const rows = await db.staffAudit.findMany({
    where: { OR: [
      { targetType: "Student", action: "TEST_ACCOUNT_CREATE" },
      { targetType: "Attempt", action: "TEST_ATTEMPT_CREATE" },
    ] },
    select: { targetType: true, targetId: true },
  });
  return {
    students: [...new Set(rows.filter(row => row.targetType === "Student").map(row => row.targetId))],
    attempts: [...new Set(rows.filter(row => row.targetType === "Attempt").map(row => row.targetId))],
  };
}

const getMonthRanking = async (
  db,
  studentId,
  { start, end },
  avatarOwnerId,
  excluded,
) => {
  const qa = excluded || await rankingExclusions(db);
  // Attempt has no Student relation in the existing schema; ignore orphan
  // attempts and accounts other than active students without selecting emails.
  const attempts = await db.attempt.findMany({
    where: {
      deletedAt: null,
      institutionId: null,
      simulation: { ownerInstitutionId: null },
      registeredAt: { gte: start, lt: end },
      ...(qa.students.length ? { studentId: { notIn: qa.students } } : {}),
      ...(qa.attempts.length ? { id: { notIn: qa.attempts } } : {}),
    },
    select: {
      id: true,
      studentId: true,
      simulationId: true,
      answers: { select: { alternative: { select: { isCorrect: true } } } },
    },
  });
  const publicAttempts = attempts.filter(a => !qa.students.includes(a.studentId) && !qa.attempts.includes(a.id));
  const ids = [...new Set(publicAttempts.map((a) => a.studentId))];
  const students = ids.length
    ? await db.student.findMany({
        where: { id: { in: ids }, role: "STUDENT", status: "ACTIVE" },
        select: { id: true, name: true, nickname: true, avatarUrl: true },
      })
    : [];
  return calculateRanking(students, publicAttempts, studentId, avatarOwnerId);
};

async function bestHistoricalRank(db, studentId, now, currentRank, excluded) {
  const qa = excluded || await rankingExclusions(db);
  if (qa.students.includes(studentId)) return null;
  // Only months with recorded attempts from this student are candidates.
  // Reconstruct the past ranking with the same scoring rules and the currently
  // active student population; no stored historical snapshots exist.
  let best = currentRank;
  if (best === 1) return best;
  const currentStart = monthWindow(now).start;
  const historical = await db.attempt.findMany({
    where: {
      studentId,
      deletedAt: null,
      institutionId: null,
      simulation: { ownerInstitutionId: null },
      registeredAt: { lt: currentStart },
      ...(qa.attempts.length ? { id: { notIn: qa.attempts } } : {}),
    },
    select: { registeredAt: true },
  });
  const candidates = new Map();
  for (const attempt of historical) {
    const date = new Date(attempt.registeredAt);
    if (!Number.isFinite(+date) || date >= currentStart) continue;
    const window = monthWindow(date);
    candidates.set(+window.start, window);
  }
  // A single month's data is processed at a time to cap memory usage.
  for (const window of [...candidates.values()].sort(
    (a, b) => b.start - a.start,
  )) {
    const { myRank } = await getMonthRanking(db, studentId, window, undefined, qa);
    if (myRank !== null) best = best === null ? myRank : Math.min(best, myRank);
    if (best === 1) break;
  }
  return best;
}

const getStudentRanking = async (db, student, now = new Date(), query = {}) => {
  const { start, end } = monthWindow(now);
  const qa = await rankingExclusions(db);
  const current = await getMonthRanking(db, student.id, { start, end }, undefined, qa);
  const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
  const paged=query.pageSize!=null;
  return {
    ...current,
    eligibility:qa.students.includes(student.id)?"test_account":"eligible",
    ...(paged?{ranking:current.ranking.slice((page-1)*pageSize,page*pageSize),total:current.ranking.length,page,pageSize,myEntry:current.ranking.find(row=>row.isCurrentStudent)||null}:{}),
    bestRank:
      effectivePlan(student,now) === "premium"
        ? await bestHistoricalRank(db, student.id, now, current.myRank, qa)
        : null,
    period: {
      start,
      end,
      label: new Intl.DateTimeFormat("pt-BR", {
        month: "long",
        year: "numeric",
        timeZone: "America/Sao_Paulo",
      }).format(start),
    },
    methodology:
      "Classificação pela média percentual de acertos das melhores tentativas dos simulados pessoais distintos no mês, todos com o mesmo peso. Avaliações institucionais e testes internos não concorrem ao ranking público. A média é arredondada para uma casa decimal. Médias iguais compartilham a posição; quantidade de tentativas ou acertos não desempata. Exibimos os 100 melhores e sua posição, quando disponível. A melhor posição histórica é recalculada nos meses registrados, usando os mesmos critérios e os estudantes atualmente ativos.",
  };
};

async function isRankingAvatarVisible(
  db,
  viewerId,
  ownerId,
  url,
  now = new Date(),
) {
  if (!parseReference(url)) return false;
  const { ranking } = await getMonthRanking(
    db,
    viewerId,
    monthWindow(now),
    ownerId,
  );
  return ranking.some((entry) => entry.avatarUrl === url);
}

module.exports = {
  calculateRanking,
  getStudentRanking,
  displayName,
  bestHistoricalRank,
  isRankingAvatarVisible,
};
