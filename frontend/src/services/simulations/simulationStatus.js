const planRank = { free: 1, pro: 2, premium: 3 };

export const getSimulationStatus = (simulation, studentPlan) => {
  const user = planRank[String(studentPlan ?? "free").toLowerCase()] ?? 1;
  const required = planRank[String(simulation.requiredPlan ?? "free").toLowerCase()] ?? 1;
  if (simulation.alreadyDone === true) return "done"; // Previous results remain available.
  if ((simulation.institutional !== true && user < required) || simulation.canStart === false) return "locked";
  return "available";
};

// A pesquisa aceita acentos, maiúsculas, espaços e códigos de matéria.
export const normalizeSimulationSearch = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const matchesSimulationSearch = (simulation, query) => {
  const searchable = normalizeSimulationSearch([
    simulation.title,
    simulation.subject,
    simulation.description,
    simulation.originCode,
    simulation.publicId,
  ].filter(Boolean).join(" "));
  return normalizeSimulationSearch(query).split(" ").every(term => searchable.includes(term));
};

export const isFreeQuotaBlocked = (simulation, studentPlan, preview = false) =>
  !preview &&
  simulation.institutional !== true &&
  String(studentPlan ?? "free").toLowerCase() === "free" &&
  String(simulation.requiredPlan ?? "free").toLowerCase() === "free" &&
  simulation.monthlyBlocked === true &&
  getSimulationStatus(simulation, studentPlan) === "locked";