const { getStaffSession } = require("../services/StaffAuthService");
const { hasStaffRole } = require("../services/staffRoles");

function createStaffIdentity(db) {
  return async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    try {
      const authorization = typeof req.get === "function" ? req.get("authorization") : req.headers?.authorization;
      const token = (authorization || "").match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i)?.[1];
      const session = await getStaffSession(db, token);
      if (!session) return res.status(401).json({ message: "Sessão administrativa inválida ou expirada." });
      req.staff = session.staff;
      req.user = session.staff.student;
      req.staffSessionId = session.id;
      return next();
    } catch (error) { return next(error); }
  };
}

const staffIdentity = (req, res, next) => createStaffIdentity(require("../db/prisma"))(req, res, next);
function requireStaffRole(...roles) {
  return (req, res, next) => req.staff?.active === true && !req.staff.removedAt && hasStaffRole(req.staff,...roles)
    ? next()
    : res.status(403).json({ message: "Você não tem permissão para esta operação." });
}
module.exports = { createStaffIdentity, staffIdentity, requireStaffRole };
