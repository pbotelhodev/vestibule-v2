const { actualStudentWhere } = require("./StaffManagementService");
const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
const scope = {
  subject: { is: { OR: [actualStudentWhere, { role: "INSTITUTION" }] } },
};
function monthBoundaries(now = new Date(), howMany = 6) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year").value),
    month = Number(parts.find((p) => p.type === "month").value) - 1;
  return Array.from({ length: howMany }, (_, index) => {
    const m = month - howMany + 1 + index;
    const start = new Date(Date.UTC(year, m, 1, 3)),
      end = new Date(Date.UTC(year, m + 1, 1, 3));
    return { start, end, key: start.toISOString().slice(0, 7) };
  });
}
async function supportDashboard(db, role, actor, now = new Date()) {
  if (!["ADMIN", "SALES"].includes(role) || !actor)
    throw fail("Acesso não autorizado.", 403);
  const admin = role === "ADMIN",
    periods = monthBoundaries(now, admin ? 6 : 2),
    current = periods.at(-1),
    previous = periods.at(-2);
  const actorScope = admin ? {} : { assigneeId: actor };
  const count = (where) =>
    db.supportTicket.count({ where: { ...scope, ...where, ...actorScope } });
  const group = (where) =>
    db.supportTicket.groupBy({
      by: ["assigneeId", "assigneeNameSnapshot"],
      where: { ...scope, ...where, ...actorScope },
      _count: { _all: true },
    });
  const [months, team, closedThisMonth, closedLastMonth, pending] =
    await Promise.all([
      Promise.all(
        periods.map(async (period) => ({
          month: period.key,
          received: await count({
            [admin ? "createdAt" : "assignedAt"]: {
              gte: period.start,
              lt: period.end,
            },
          }),
          closed: await count({
            status: "RESOLVED",
            updatedAt: { gte: period.start, lt: period.end },
          }),
        })),
      ),
      db.staffAccess.findMany({
        where: {
          ...(!admin ? { studentId: actor } : {}),
          active: true,
          removedAt: null,
          student: { status: "ACTIVE" },
          OR: [
            { role: { in: ["ADMIN", "SALES"] } },
            { roles: { hasSome: ["ADMIN", "SALES"] } },
          ],
        },
        select: {
          studentId: true,
          displayName: true,
          username: true,
          student: { select: { name: true } },
        },
      }),
      group({
        status: "RESOLVED",
        updatedAt: { gte: current.start, lt: current.end },
      }),
      group({
        status: "RESOLVED",
        updatedAt: { gte: previous.start, lt: previous.end },
      }),
      group({ status: "IN_PROGRESS", assigneeId: { not: null } }),
    ]);
  const collaborators = new Map(
    team.map((row) => [
      row.studentId,
      {
        id: row.studentId,
        name:
          row.displayName || row.student?.name || row.username || "Colaborador",
        closed: 0,
        previousClosed: 0,
        pending: 0,
        active: true,
        isMine: row.studentId === actor,
      },
    ]),
  );
  function add(rows, metric) {
    for (const row of rows) {
      if (!row.assigneeId && !row.assigneeNameSnapshot) continue;
      const id = row.assigneeId || "historical:" + row.assigneeNameSnapshot;
      if (!collaborators.has(id))
        collaborators.set(id, {
          id,
          name: row.assigneeNameSnapshot || "Ex-colaborador",
          closed: 0,
          previousClosed: 0,
          pending: 0,
          active: false,
          isMine: id === actor,
        });
      collaborators.get(id)[metric] += row._count?._all || 0;
    }
  }
  add(closedThisMonth, "closed");
  add(closedLastMonth, "previousClosed");
  add(pending, "pending");
  return {
    asOf: now,
    isAdmin: admin,
    months,
    collaborators: [...collaborators.values()]
      .filter((row) => admin || row.id === actor)
      .sort(
        (a, b) =>
          b.closed - a.closed ||
          b.pending - a.pending ||
          a.name.localeCompare(b.name, "pt-BR"),
      ),
  };
}
module.exports = { monthBoundaries, supportDashboard };
