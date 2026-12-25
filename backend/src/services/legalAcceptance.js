const LEGAL_VERSION = "2026-12-25.1";

// Explicit, version-specific acceptance. Never trust a client timestamp.
function legalAcceptance(input, now = new Date()) {
  if (input?.acceptedTerms !== true || input.termsVersion !== LEGAL_VERSION) {
    throw Object.assign(new Error("Leia e aceite os Termos de uso e confirme a leitura da Política de privacidade na versão atual."), { statusCode: 400 });
  }
  return { termsVersion: LEGAL_VERSION, termsAcceptedAt: now };
}
module.exports = { LEGAL_VERSION, legalAcceptance };
