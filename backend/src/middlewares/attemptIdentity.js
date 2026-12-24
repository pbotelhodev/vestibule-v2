const { getSession } = require("../services/UserService");

// Every protected route resolves the real session and loads the current plan.
// Neither a browser-supplied student ID nor a debug plan header is authoritative.
module.exports = async function attemptIdentity(req, res, next) {
  try {
    const authorization = req.get("authorization") || "";
    const token = authorization.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i)?.[1];
    const session = await getSession(token);
    if (!session || req.tenantCode&&!await require("../services/institutionHost").studentAllowedOnTenant(require("../db/prisma"),session.student,req.tenantCode)) return res.status(401).json({ error: "Sessão inválida ou expirada.", message: "Sessão inválida ou expirada." });
    req.user = session.student;
    req.sessionId = session.id;
    return next();
  } catch (error) {
    return next(error);
  }
};
