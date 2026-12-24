const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");

const ISSUER = "vestibule";
const AUDIENCE = "vestibule-staff";

function secret() {
  const value = process.env.JWT_SECRET;
  if (typeof value !== "string" || Buffer.byteLength(value, "utf8") < 32 || /^(change-me|replace-with|troque)/i.test(value)) {
    throw new Error("Configure JWT_SECRET com pelo menos 32 bytes aleatórios.");
  }
  return value;
}
function issueStaffToken(studentId) {
  const token = jwt.sign({}, secret(), {
    algorithm: "HS256", issuer: ISSUER, audience: AUDIENCE, subject: studentId,
    jwtid: randomUUID(), expiresIn: "12h"
  });
  return { token, expiresAt: new Date(jwt.decode(token).exp * 1000) };
}
function verifyStaffToken(token) {
  if (typeof token !== "string" || token.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
  const key = secret();
  try {
    const claims = jwt.verify(token, key, { algorithms: ["HS256"], issuer: ISSUER, audience: AUDIENCE });
    return typeof claims?.sub === "string" && typeof claims.jti === "string" && Number.isFinite(claims.exp) ? claims : null;
  } catch { return null; }
}
module.exports = { issueStaffToken, verifyStaffToken };