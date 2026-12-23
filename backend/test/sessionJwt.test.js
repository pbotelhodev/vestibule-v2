const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { issueSessionToken, verifySessionToken } = require("../src/services/sessionJwt");

test("signed JWT identifies student, expires and rejects tampering and old legacy tokens", () => {
  process.env.JWT_SECRET = "test-only-session-signing-key-at-least-32-bytes";
  process.env.JWT_EXPIRES_IN = "3600";
  const { token, expiresAt } = issueSessionToken("student-1");
  const claims = verifySessionToken(token);
  assert.equal(claims.sub, "student-1");
  assert.equal(expiresAt.getTime(), claims.exp * 1000);
  assert.equal(claims.exp - claims.iat, 3600);
  const [h,p,signature] = token.split(".");
  assert.equal(verifySessionToken(h+"."+p+"."+(signature[0]==="A"?"B":"A")+signature.slice(1)),null);
  assert.equal(verifySessionToken("a".repeat(64)),null);
  const expired = jwt.sign({},process.env.JWT_SECRET,{algorithm:"HS256",issuer:"vestibule",audience:"vestibule-student",subject:"student-1",jwtid:"expired",expiresIn:-1});
  assert.equal(verifySessionToken(expired),null);
  const wrongAudience = jwt.sign({},process.env.JWT_SECRET,{algorithm:"HS256",issuer:"vestibule",audience:"other",subject:"student-1",jwtid:"wrong",expiresIn:60});
  assert.equal(verifySessionToken(wrongAudience),null);
});
