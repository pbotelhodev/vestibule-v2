const LEGAL_VERSION = "2026-12-25.2";

// Explicit, version-specific acceptance (including Free contextual ad model and minimum age declaration).
// This record is not verification of age or permission for personalized advertising.
function legalAcceptance(input, now = new Date()) {
  if (input?.acceptedTerms !== true || input.termsVersion !== LEGAL_VERSION) {
    throw Object.assign(new Error("Leia e aceite os Termos de uso e confirme a leitura da Política de privacidade na versão atual."), { statusCode: 400 });
  }
  return { termsVersion: LEGAL_VERSION, termsAcceptedAt: now };
}
module.exports = { LEGAL_VERSION, legalAcceptance };