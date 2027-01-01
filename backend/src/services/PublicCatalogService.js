'use strict';

// Same scope as the personal student catalog. No drafts, archives, institutions,
// student data, individual titles, or answer keys are returned to the visitor.
const PUBLIC_SCOPE = Object.freeze({ published: true, reviewStatus: 'APPROVED', deletedAt: null, ownerInstitutionId: null });
const keyForTitle = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const BRAND_PATTERNS = {
  fuvest: /\bfuvest\b/, ita: /\bita\b/, uerj: /\buerj\b/,
  pucminas: /\bpuc[\s-]*minas\b/, unimontes: /\bunimontes\b/, ufmg: /\bufmg\b/,
  ufu: /\bufu\b/, ufpr: /\bufpr\b/, ufrgs: /\bufrgs\b/, unb: /\bunb\b/,
  bb: /\bbanco do brasil\b/, caixa: /\bcaixa economica federal\b|^caixa\s+\d{4}\b/,
  cebraspe: /\bcebraspe\b|\bcespe\b/, cesgranrio: /\bcesgranrio\b/, fgv: /\bfgv\b/,
  fcc: /\bfcc\b|\bfundacao carlos chagas\b/, senado: /\bsenado federal\b/,
  camara: /\bcamara dos deputados\b|^camara\s+\d{4}\b/, encceja: /\bencceja\b/,
};
function summarizePublicCatalog(rows, now = new Date()) {
  let simulations = 0, questions = 0, enemSimulations = 0;
  const brands = new Set();
  for (const row of rows) {
    const count = row?._count?.questions;
    if (!Number.isSafeInteger(count) || count < 1) continue;
    simulations++; questions += count;
    const title = keyForTitle(row.title);
    if (Number.isInteger(row.enemYear) || /^enem\b/.test(title)) {
      enemSimulations++; brands.add('enem');
    }
    for (const [brand, pattern] of Object.entries(BRAND_PATTERNS)) if (pattern.test(title)) brands.add(brand);
  }
  return { simulations, questions, enemSimulations, availableBrands: [...brands].sort(), updatedAt: now.toISOString() };
}
async function readPublicCatalogSummary(database) {
  const rows = await database.simulation.findMany({ where: PUBLIC_SCOPE, select: { title: true, enemYear: true, _count: { select: { questions: true } } } });
  return summarizePublicCatalog(rows);
}
let cached = null, inFlight = null;
function getPublicCatalogSummary() {
  if (cached && Date.now() - cached.at < 5000) return Promise.resolve(cached.data);
  if (!inFlight) inFlight = readPublicCatalogSummary(require('../db/prisma')).then(data => {
    cached = { at: Date.now(), data }; return data;
  }).finally(() => { inFlight = null; });
  return inFlight;
}
module.exports = { PUBLIC_SCOPE, summarizePublicCatalog, readPublicCatalogSummary, getPublicCatalogSummary };
