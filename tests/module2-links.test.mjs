// Phase 7A: the link map, the link rules M2-15 to M2-18, and Module 2 in the consistency matrix.
import assert from 'node:assert/strict';
import { seedMission } from '../src/engine/missions.js';
import { getDoc, placeSummary, sources, fieldToken, FIELD } from '../src/engine/module2.js';
import { linkMap, destinationsOf, linkFindings } from '../src/engine/links.js';
import { m2Matrix } from '../src/engine/m2matrix.js';
import { validate } from '../src/engine/validate.js';
import { placeDoc } from '../src/engine/ops.js';
import { lifecycleState } from '../src/engine/model.js';
import rules from '../src/data/rules.json' with { type: 'json' };
import ost from '../src/data/m2-ostrevia.json' with { type: 'json' };
import cl from '../src/data/m2-clinical.json' with { type: 'json' };
import nc from '../src/data/m2-nonclinical.json' with { type: 'json' };

const user = { userId: 'u-m2k', classId: null };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const fill = (p, code, src) => { const d = getDoc(p, code); for (const [k, v] of Object.entries(src)) if (d.sections[k]) d.sections[k].text = v; return d; };
const ids = (p, s) => validate(p, s).findings.map((f) => f.ruleId);

await t('the link map lists linked fields and cross-references with their targets', async () => {
  const p = await seedMission(28, 'standard', user);
  const d = fill(p, '2.5', cl.overview); d.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r }));
  const links = linkMap(p, d, '0000');
  const iga = links.find((l) => l.id === 'HRP-301.T3.1.2.1');
  assert.equal(iga.leaf, '5.3.5.1'); assert.equal(iga.dest, 'Table 14.2.1'); assert.equal(iga.status, 'ok');
  assert.match(iga.target.title, /HRP-301/);
  assert.ok(links.some((l) => l.kind === 'xref' && l.leaf === '2.7.3'));
  assert.ok(destinationsOf(p, p.documents['d-5351b']).includes('Table 14.2.1'));
});

await t('M2-15: a destination missing from the target document', async () => {
  const p = await seedMission(28, 'standard', user);
  const d = fill(p, '2.5', cl.overview); d.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r }));
  placeSummary(p, '0000', '2.5');
  assert.ok(!ids(p, '0000').includes('M2-15'));
  p.documents['d-5351b'].destinations = ['Table 14.1.1', 'Table 14.3.1'];
  assert.ok(linkMap(p, d, '0000').some((l) => l.status === 'no-destination' && l.dest === 'Table 14.2.1'));
  assert.ok(ids(p, '0000').includes('M2-15'));
});

await t('M2-16: a target replaced after the summary was placed (the value moved, the field is stale)', async () => {
  const p = await seedMission(32, 'standard', user);
  const o = [...lifecycleState(p, '0001').entries.values()].find((e) => e.status === 'current' && e.leaf.nodeCode === '3.2.P.3.1');
  placeDoc(p, '0001', 'd-p31-v2', '3.2.P.3.1', 'replace', { seq: o.seq, leafId: o.leaf.id });
  const l = linkMap(p, p.module2.docs['2.3'], '0001', '0000').find((x) => x.id === 'p-mfr');
  assert.equal(l.status, 'replaced');
  assert.ok(ids(p, '0001').includes('M2-16'));
});

await t('M2-17: a 2.7.3 efficacy claim linking outside Module 5; M2-18: 2.5 not linking to 2.7', async () => {
  const p = await seedMission(30, 'standard', user);
  const d = getDoc(p, '2.7.3');
  d.sections['2.7.3.4'].text += ` The tablet strength is ${fieldToken(sources(p).find((s) => s.id === 'prod-strengths'))}.`;
  placeSummary(p, '0000', '2.7.3');
  assert.ok(ids(p, '0000').includes('M2-17'));
  const q = await seedMission(28, 'standard', user);
  const c = fill(q, '2.5', Object.fromEntries(Object.entries(cl.overview).map(([k, v]) => [k, v.replace(/\(?2\.7\.\d\)?/g, '')])));
  c.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r }));
  placeSummary(q, '0000', '2.5');
  assert.ok(ids(q, '0000').includes('M2-18'));
  for (const r of ['M2-15', 'M2-16', 'M2-17', 'M2-18']) assert.ok(rules.rules.some((x) => x.id === r), r);
});

await t('Module 2 in the consistency matrix: linked, typed and differing values beside their sources', async () => {
  const p = await seedMission(36, 'standard', user);
  fill(p, '2.4', nc.overview); placeSummary(p, '0000', '2.4'); placeSummary(p, '0000', '2.6.6');
  const q = fill(p, '2.3', ost.qosModel); Object.assign(q.sections['2.3.A'], { na: true, reason: 'Not applicable: a chemically synthesised small molecule.' });
  q.sections['2.3.P.8'].text += ' The shelf life is 48 months.';
  placeSummary(p, '0000', '2.3');
  const m = m2Matrix(p, '0000');
  assert.deepEqual(m.docs, ['2.3', '2.4', '2.6.6']);
  const noael = m.rows.find((r) => r.id === 'HRN-0326.noael');
  assert.equal(noael.module, '4'); assert.equal(noael.cells['2.4'].status, 'ok'); assert.equal(noael.cells['2.6.6'].status, 'differs');
  assert.equal(m.rows.find((r) => r.id === 'p-shelf').cells['2.3'].status, 'differs');
  assert.ok(m.issues.length >= 3);
});

console.log(`Module 2 links and matrix: ${n} tests passed`);
