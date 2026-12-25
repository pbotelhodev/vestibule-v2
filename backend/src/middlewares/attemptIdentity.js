const { getSession } = require("../services/UserService");

// Every protected route resolves the real session and loads the current plan.
// Neither a browser-supplied student ID nor a debug plan header is authoritative.
module.exports = async function attemptIdentity(req, res, next) {
  try {
    const authorization = req.get("authorization") || "";
    const token = authorization.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i)?.[1];
    const session = await getSession(token);
    if (!session || req.tenantCode&&!await require("../services/institutionHost").studentAllowedOnTenant(require("../db/prisma"),session.student,req.tenantCode)) return res.status(401).json({ error: "Sessão inválida ou expirada.", message: "Sessão inválida ou expirada." });
    const schoolAccount=session.student.accountScope?session.student.accountScope.startsWith("SCHOOL:"):session.student.studentType==="INSTITUTIONAL"&&Boolean(session.student.institutionCode);
    if(session.student.accountScope&&schoolAccount&&!req.tenantCode)return res.status(401).json({message:"Acesse o portal da sua instituição."});
    const route=String(req.originalUrl||req.url||"").split("?")[0];
    if(req.tenantCode&&schoolAccount&&!require("../services/SchoolProfileRequestService").schoolProfileRouteAllowed(session.student,req.method,route))return res.status(403).json({message:session.student.institutionCode?"Conclua seu perfil escolar antes de continuar.":"Aguarde a aprovação do vínculo pela instituição."});
    const schoolRoute=/^\/api\/(?:student\/(?:school|address|media|email-change)|school-student|auth\/(?:me|logout|change-password|institution|school-profile|email-verification))(?:\/|$)/.test(route);
    const mainRead=/^\/api\/auth\/(?:me|logout)$/.test(route)&&((req.method==="GET"&&route.endsWith("/me"))||req.method==="POST"&&route.endsWith("/logout"));
    if((req.tenantCode&&!schoolRoute)||(schoolAccount&&!req.tenantCode&&!mainRead))return res.status(403).json({message:"Esta conta pertence ao ambiente escolar. Use o portal da sua instituição.",schoolCode:session.student.institutionCode||req.tenantCode});
    req.user = session.student;
    req.sessionId = session.id;
    return next();
  } catch (error) {
    return next(error);
  }
};
