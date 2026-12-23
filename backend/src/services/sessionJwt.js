const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");
const ISSUER = "vestibule";
const AUDIENCE = "vestibule-student";
function signingSecret() {
  const value = process.env.JWT_SECRET;
  if (typeof value !== "string" || Buffer.byteLength(value, "utf8") < 32 || /^(change-me|replace-with|troque)/i.test(value)) {
    throw new Error("Configure JWT_SECRET com pelo menos 32 bytes aleatórios.");
  }
  return value;
}
function sessionLifetime() {
  const configured = String(process.env.JWT_EXPIRES_IN ?? "7d").trim();
  if (/^\d+$/.test(configured) && Number(configured) > 0) return Number(configured);
  if (/^[1-9]\d*(s|m|h|d)$/.test(configured)) return configured;
  throw new Error("JWT_EXPIRES_IN inválido. Use, por exemplo, 7d ou 3600.");
}
function issueSessionToken(studentId) {
  const token = jwt.sign({}, signingSecret(), {
    algorithm: "HS256", issuer: ISSUER, audience: AUDIENCE,
    subject: studentId, jwtid: randomUUID(), expiresIn: sessionLifetime(),
  });
  const claims = jwt.decode(token);
  return { token, expiresAt: new Date(claims.exp * 1000) };
}
function verifySessionToken(token) {
  if (typeof token !== "string" || token.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
  const secret = signingSecret(); // Missing configuration fails closed.
  try {
    const claims = jwt.verify(token, secret, {
      algorithms: ["HS256"], issuer: ISSUER, audience: AUDIENCE,
    });
    return typeof claims?.sub === "string" && typeof claims?.jti === "string" && Number.isFinite(claims.exp) ? claims : null;
  } catch { return null; }
}
module.exports = { issueSessionToken, verifySessionToken };
