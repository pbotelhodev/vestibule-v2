const STAFF_ROLES = new Set(["ADMIN", "SALES", "CONTENT"]);

function createStaffIdentity(db) {
  return async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!req.user?.id || req.user.role !== "STUDENT" || req.user.status !== "ACTIVE") {
      return res.status(401).json({ message: "Sessão inválida ou expirada." });
    }
    try {
      const staff = await db.staffAccess.findUnique({
        where: { studentId: req.user.id },
        select: { studentId: true, role: true, active: true, promoCode: true, createdAt: true, updatedAt: true, student: {select:{id:true,name:true,email:true,status:true,role:true}} },
      });
      if (!staff?.active || !STAFF_ROLES.has(staff.role) || staff.student?.status !== "ACTIVE" || staff.student?.role !== "STUDENT") {
        return res.status(403).json({ message: "Você não tem acesso ao painel de gestão." });
      }
      req.staff = staff;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

const staffIdentity = (req, res, next) => createStaffIdentity(require("../db/prisma"))(req, res, next);

function requireStaffRole(...roles) {
  const allowed = new Set(roles);
  return (req, res, next) => req.staff?.active && allowed.has(req.staff.role)
    ? next()
    : res.status(403).json({message:"Você não tem permissão para esta operação."});
}

module.exports = { createStaffIdentity, staffIdentity, requireStaffRole };