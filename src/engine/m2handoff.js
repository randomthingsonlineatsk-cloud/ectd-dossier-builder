// The Module 2 hand-off for the pharmolecule hub's Ostrevia journey (step 9, "Write the Module 2
// summaries"). It reports what the hub checks: the summaries placed in the current view, their claim
// checker state, the benefit-risk table against the label, the ISS and ISE, and where the VERDANT-1
// results came from. Keep in step with pharmolecule/journey.js (step module2).
import { placedSummaries, checkPlaced } from './module2.js';
import { latestSeq } from './lifecycle2.js';
import { studyData, randomised } from './clinical.js';
import { validate } from './validate.js';
import { lifecycleState, docForLeaf } from './model.js';

export const M2_HANDOFF = 'ectd-dossier-builder/module2-handoff';
export const JOURNEY_DOCS = ['2.2', '2.3', '2.5', '2.7.1', '2.7.2', '2.7.3', '2.7.4', '2.7.5', '2.7.6'];
const OPTIONAL = ['2.4', '2.6.1', '2.6.2', '2.6.3', '2.6.4', '2.6.5', '2.6.6', '2.6.7'];

export function module2Handoff(project) {
  const n = latestSeq(project);
  const byCode = Object.fromEntries((n ? placedSummaries(project, n) : []).map((x) => [x.doc.m2.code, x]));
  const docs = {};
  for (const code of [...JOURNEY_DOCS, ...OPTIONAL]) {
    const x = byCode[code];
    if (!x) { docs[code] = { placed: false }; continue; }
    const c = checkPlaced(project, x.doc);
    docs[code] = { placed: true, version: x.doc.m2.version, seq: x.entry.seq, words: x.doc.m2.words, errors: c.errors.length, warnings: c.warnings.length, unlinked: c.findings.filter((f) => f.unlinked).length, stale: c.findings.filter((f) => f.stale).length, codes: [...new Set(c.findings.map((f) => f.code))] };
  }
  const cover = byCode['2.5'] ? checkPlaced(project, byCode['2.5'].doc) : null;
  const rows = byCode['2.5']?.doc.m2.br?.rows ?? [];
  const cur = n ? [...lifecycleState(project, n).entries.values()].filter((e) => e.status === 'current' && e.leaf.nodeCode === '5.3.5.3').map((e) => docForLeaf(project, e.leaf)) : [];
  const v = n ? validate(project, n) : null;
  const d301 = studyData(project, 'HRP-301');
  return {
    format: M2_HANDOFF, schema: 1, app: 'ectd-dossier-builder', exportedUtc: new Date().toISOString(),
    project: { name: project.name, productId: project.productId, region: project.region, appType: project.appType, mission: !!project.mission, userId: project.userId ?? null, classId: project.classId ?? null },
    sequence: n, docs,
    benefitRisk: { benefits: rows.filter((r) => r.type === 'benefit').length, risks: rows.filter((r) => r.type === 'risk').length, label: cover ? cover.findings.filter((f) => f.code === 'C9').map((f) => f.message) : [] },
    integrated: { iss: cur.some((d) => /safety/i.test(d?.title ?? '')), ise: cur.some((d) => /efficacy/i.test(d?.title ?? '')), findings: v ? v.findings.filter((f) => ['M2-08', 'M2-10', 'M2-11'].includes(f.ruleId)).map((f) => `${f.ruleId}: ${f.message}`) : [] },
    verdant1: { randomised: randomised(project, 'HRP-301'), planned: d301?.protocol?.facts?.participants ?? null, source: d301?.source ?? null, own: !!project.clinical?.studies?.['HRP-301']?.outputs },
  };
}
