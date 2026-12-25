const test = require("node:test");
const assert = require("node:assert/strict");
const { legalAcceptance, LEGAL_VERSION } = require("../src/services/legalAcceptance");

test("signup legal acceptance rejects unchecked, missing and outdated consent", () => {
  for(const input of [undefined, {}, {acceptedTerms:false,termsVersion:LEGAL_VERSION}, {acceptedTerms:"true",termsVersion:LEGAL_VERSION}, {acceptedTerms:true}, {acceptedTerms:true,termsVersion:"old"}]) {
    assert.throws(()=>legalAcceptance(input), {statusCode:400});
  }
});
test("signup legal acceptance uses server timestamp and current document version", () => {
  const now = new Date("2026-12-25T20:00:00Z");
  assert.deepEqual(legalAcceptance({acceptedTerms:true,termsVersion:LEGAL_VERSION,termsAcceptedAt:"wrong"},now),{termsAcceptedAt:now,termsVersion:LEGAL_VERSION});
});
