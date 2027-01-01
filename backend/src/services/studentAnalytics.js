const { monthWindow } = require("./attemptQuota");

const labels = { GERAL:"Geral", MATEMATICA:"Matemática", PORTUGUES:"Português", FISICA:"Física", QUIMICA:"Química", BIOLOGIA:"Biologia", FILOSOFIA:"Filosofia", SOCIOLOGIA:"Sociologia", TECNOLOGIA:"Tecnologia", INGLES:"Inglês", ESPANHOL:"Espanhol", HISTORIA:"História", GEOGRAFIA:"Geografia" };
const percent = (correct, total) => total > 0 ? Math.round(correct / total * 1000) / 10 : null;
const duration = a => Math.max(0, Math.floor((new Date(a.finishedAt) - new Date(a.startedAt)) / 1000)) || 0;

const summarize = attempts => {
  const stats = { attempts:attempts.length, averageHitRate:null, totalQuestions:0, totalCorrect:0, totalAnswered:0, durationSeconds:0 };
  for (const a of attempts) {
    stats.durationSeconds += duration(a);
    for (const answer of a.answers) {
      stats.totalQuestions++;
      if (answer.alternative) stats.totalAnswered++;
      if (answer.alternative?.isCorrect) stats.totalCorrect++;
    }
  }
  stats.averageHitRate = percent(stats.totalCorrect, stats.totalQuestions);
  return stats;
};

function summarizeMonthly(attempts, now = new Date()) {
  const currentWindow = monthWindow(now);
  const previousWindow = monthWindow(new Date(+currentWindow.start - 1));
  const inWindow = ({ start, end }) => attempts.filter(a => {
    const date = new Date(a.registeredAt);
    return date >= start && date < end;
  });
  const current = summarize(inWindow(currentWindow));
  const previous = summarize(inWindow(previousWindow));
  return {
    current, previous,
    delta:{
      attempts:current.attempts - previous.attempts,
      averageHitRate:current.averageHitRate === null || previous.averageHitRate === null ? null : Math.round((current.averageHitRate - previous.averageHitRate) * 10) / 10,
      durationSeconds:current.durationSeconds - previous.durationSeconds,
    }
  };
}

function groupAnswers(attempts, byTopic=false) {
  const grouped = new Map();
  for (const attempt of attempts) {
    for (const a of attempt.answers) {
      // Use the recorded question classification. A subject-specific simulation is
      // an explicit fallback; general historical exams remain unclassified, not guessed.
      const recordedSubject=a.question?.subject;
      const examSubject=attempt.simulation?.subject;
      const subjectKey=recordedSubject && recordedSubject !== "GERAL"
        ? recordedSubject : examSubject && examSubject !== "GERAL" ? examSubject : "GERAL";
      const subject = labels[subjectKey] ?? subjectKey;
      const topic = byTopic ? (a.question?.topic?.trim() || "Sem tópico específico") : null;
      const key = JSON.stringify([subject, topic]);
      if (!grouped.has(key)) grouped.set(key, { subject, topic, correct:0, total:0, blank:0, attempted:new Set() });
      const g = grouped.get(key);
      g.total++;
      if (a.alternative?.isCorrect) g.correct++;
      if (!a.alternative) g.blank++;
      g.attempted.add(attempt.id);
    }
  }
  return [...grouped.values()];
}

function subjectsPerformance(attempts) {
  return groupAnswers(attempts).map(g => ({
    name:g.subject, percent:percent(g.correct,g.total), totalSimulations:g.attempted.size,
    totalQuestions:g.total, totalCorrect:g.correct, blankAnswers:g.blank, ...(g.subject === labels.GERAL ? {unclassified:true} : {}),
  })).sort((a,b) => a.name.localeCompare(b.name,"pt-BR"));
}

function recommendations(attempts) {
  // Prioritize the latest observation for each question: a retake can
  // demonstrate mastery instead of permanently counting the earlier mistake.
  const seen = new Set();
  const latest = [...attempts].sort((a,b) => new Date(b.registeredAt)-new Date(a.registeredAt))
    .map(a => ({...a, answers:a.answers.filter(q => {
      const id = q.question?.id;
      if (!id) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })}));
  return groupAnswers(latest,true)
    .filter(g => g.total > g.correct && (g.correct / g.total < 0.8 || g.blank > 0))
    .map(g => {
      const missed = g.total - g.correct;
      const wrong = missed - g.blank;
      const percentage = percent(g.correct,g.total);
      const limited = g.total < 3;
      const priority = !limited && percentage < 50 ? "high" : !limited && percentage < 70 ? "medium" : "low";
      const target = g.topic === "Sem tópico específico" ? g.subject : g.topic;
      const details = [wrong ? wrong + " incorreta(s)" : "", g.blank ? g.blank + " em branco" : ""].filter(Boolean).join(" e ");
      return {
        id: "topic:" + encodeURIComponent(g.subject + "|" + g.topic),
        title: (g.blank === missed ? "Pratique a resolução de " : "Reforce ") + target,
        description: g.correct + " de " + g.total + " questão(ões) correta(s), com " + details + "." + (limited ? " A amostra é pequena; confirme essa tendência praticando mais." : ""),
        action: g.blank === missed ? "Resolva 3 questões de " + target + " sem consulta e revise as que deixar em branco." : "Revise os erros de " + target + " e resolva 5 questões novas para confirmar a evolução.",
        subject:g.subject, topic:g.topic, percentage, priority, affectedQuestions:missed,
        sampleSize:limited ? "limited" : "adequate",
      };
    }).sort((a,b) => ({high:0,medium:1,low:2}[a.priority] - {high:0,medium:1,low:2}[b.priority]) ||
        b.affectedQuestions-a.affectedQuestions || a.percentage-b.percentage || a.id.localeCompare(b.id)).slice(0,8);
}

module.exports = { labels, percent, duration, summarize, summarizeMonthly, subjectsPerformance, recommendations };