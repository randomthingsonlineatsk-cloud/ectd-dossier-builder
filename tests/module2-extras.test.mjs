// Phase 7B: benefit-risk extras (absolute difference, frequency band, value tree), the smaller
// checks (5.4 copies, exposure totals, the rounding rule) and the label follow-through after a data cut.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seedMission } from '../src/engine/missions.js';
import { getDoc, checkDoc, placeSummary, sources, fieldToken, roundValue } from '../src/engine/module2.js';
import { absoluteDifference, bandFindings, bandOf, valueTree } from '../src/engine/benefitrisk.js';
import { applyDataCut, cutRiskChanges, labellingSignal } from '../src/engine/lifecycle2.js';
import { validate } from '../src/engine/validate.js';
import { createProject } from '../src/engine/model.js';
import rules from '../src/data/rules.json' with { type: 'json' };
import cl from '../src/data/m2-clinical.json' with { type: 'json' };

const user = { userId: 'u-m2x', classId: null };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const ost = () => createProject({ name: 'x', productId: 'nce-tablet', region: 'US', appType: 'nda', user: { id: 'u' } });

await t('the absolute difference of each 2.5.6 row, dose by dose', async () => {
  assert.deepEqual(absoluteDifference(cl.brRows[0]).map((x) => x.text), ['+11.3 points (25 mg)', '+1.4 points (10 mg)']);
  assert.equal(absoluteDifference({ product: '12', comparator: '' }), null);
});

await t('each key risk in the label\'s frequency band', async () => {
  const p = ost();
  assert.equal(bandOf(12.5), 'very common'); assert.equal(bandOf(7.1), 'common'); assert.equal(bandOf(0.5), 'uncommon');
  assert.deepEqual(bandFindings(p, cl.brRows), []);
  const f = bandFindings(p, [{ type: 'risk', name: 'Nausea', product: '8.0% (25 mg)' }]);
  assert.equal(f.length, 1); assert.match(f[0].message, /common, but the label gives 13% \(very common\)/);
  const d = getDoc(p, '2.5'); for (const [k, v] of Object.entries(cl.overview)) d.sections[k].text = v;
  d.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r, ...(r.name === 'Nausea' ? { product: '8.0% (25 mg); 7.1% (10 mg)' } : {}) }));
  assert.ok(checkDoc(p, d).findings.some((x) => x.code === 'C9' && /frequency band/.test(x.message)));
});

await t('the value tree has the decision, benefits, risks and each row with its difference', async () => {
  const v = valueTree(ost(), cl.brRows, 'Ostrevia');
  assert.equal(v.root, 'Benefit-risk of Ostrevia'); assert.equal(v.benefits.length, 2); assert.equal(v.risks.length, 4);
  assert.match(v.benefits[1].diff, /\+23\.3 points \(25 mg\)/);
});

await t('M2-19: a 2.5.7 reference with no copy in 5.4', async () => {
  const p = await seedMission(28, 'standard', user);
  const d = getDoc(p, '2.5'); for (const [k, v] of Object.entries(cl.overview)) d.sections[k].text = v;
  d.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r }));
  placeSummary(p, '0000', '2.5');
  const ids = () => validate(p, '0000').findings.map((f) => f.ruleId);
  assert.ok(!ids().includes('M2-19'));
  p.sequences[0].leaves = p.sequences[0].leaves.filter((l) => !l.nodeCode.startsWith('5.4'));
  assert.ok(ids().includes('M2-19'));
  assert.ok(rules.rules.some((r) => r.id === 'M2-19'));
});

await t('2.7.4 exposure totals must equal the sum of the studies', async () => {
  const p = ost(); const d = getDoc(p, '2.7.4');
  const one = (txt) => { d.sections['2.7.4.1'].text = txt; return checkDoc(p, d).findings.filter((f) => f.heading === '2.7.4.1').map((f) => f.message); };
  assert.deepEqual(one('Across VERDANT-1 and VERDANT-2, 93 participants took study treatment in total.'), []);
  assert.match(one('Across VERDANT-1 and VERDANT-2, 96 participants took study treatment in total.')[0], /HRP-301 45 \+ HRP-302 48 = 93/);
});

await t('the rounding rule: values inserted rounded stay current, and typed rounded results pass', async () => {
  const p = ost();
  assert.equal(roundValue('31.25', '1'), '31.3'); assert.equal(roundValue('31.3', '0'), '31'); assert.equal(roundValue('NMT 0.5%', 'source'), 'NMT 0.5%');
  const d = getDoc(p, '2.5'); for (const [k, v] of Object.entries(cl.overview)) d.sections[k].text = v;
  d.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r }));
  const s = sources(p).find((x) => x.id === 'HRP-301.T3.1.2.1');
  d.rounding = '0';
  d.sections['2.5.4'].text = `In VERDANT-1, IGA-CHE treatment success was ${fieldToken(s, '0')}% with 25 mg. In VERDANT-1, it was 21% with 10 mg.`;
  assert.match(d.sections['2.5.4'].text, /⟦HRP-301\.T3\.1\.2\.1=31⟧/);
  const f = checkDoc(p, d).findings.filter((x) => x.heading === '2.5.4');
  assert.ok(!f.some((x) => x.stale || x.code === 'C6'), JSON.stringify(f));
  d.rounding = 'source';
  assert.ok(checkDoc(p, d).findings.some((x) => x.heading === '2.5.4' && x.stale));
});

await t('label follow-through: the 52-week cut gives labelling signals the Workbench reads', async () => {
  const p = ost();
  applyDataCut(p, 'HRP-303', 'wk26'); assert.deepEqual(cutRiskChanges(p), []);
  applyDataCut(p, 'HRP-303', 'wk52');
  const c = cutRiskChanges(p);
  const dvt = c.find((x) => x.term === 'Deep vein thrombosis');
  assert.ok(dvt.isNew && dvt.kind === 'warning' && dvt.warning === 'Thrombosis');
  assert.ok(c.some((x) => x.term === 'Nausea' && x.inLabel && x.band === 'very common'));
  const sig = labellingSignal(p, dvt);
  assert.equal(sig.kind, 'pv-app/labelling-signal'); assert.equal(sig.product.inn, 'lumiravostat'); assert.ok(sig.signal.proposedWording.length > 20);
  // the Labelling Workbench's own parser, when that repo is next to this one
  try {
    readFileSync(new URL('../../labelling-workbench/src/engine/changes.js', import.meta.url));
    const { parseSignalFile } = await import('../../labelling-workbench/src/engine/changes.js');
    const r = parseSignalFile(JSON.stringify(sig), { inn: 'lumiravostat' });
    assert.equal(r.fields.kind, 'warning'); assert.deepEqual(r.warnings, []);
  } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
});

console.log(`Module 2 extras: ${n} tests passed`);
