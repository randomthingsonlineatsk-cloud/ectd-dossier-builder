// Phase 6C: VERDANT-2's first cohort, the pooling workspace and its checks, ISS/ISE placement by
// region and the validator, structured Module 4 facts, 2.4 and 2.6 with the study-order check, and
// missions 30 and 36.
import assert from 'node:assert/strict';
import { seedMission, evaluateMission, missionById, ncFixes } from '../src/engine/missions.js';
import { checkDoc, placeSummary, getDoc, sources, available, linksOf } from '../src/engine/module2.js';
import { newPool, poolResults, poolFindings, poolSources, placementVerdict, fillPooled, designOf } from '../src/engine/pooling.js';
import { module4Studies, tabulated, studyOrder } from '../src/engine/nonclinical.js';
import { studyData, randomised } from '../src/engine/clinical.js';
import { validate } from '../src/engine/validate.js';
import { publishWithFiles } from '../src/engine/ops.js';
import { createProject } from '../src/engine/model.js';
import { MISSIONS as CERT } from '../src/engine/progress.js';
import rules from '../src/data/rules.json' with { type: 'json' };
import ex from '../src/data/m2-nonclinical.json' with { type: 'json' };

const user = { userId: 'u-m2i', classId: 'c-2' };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const ost = (region = 'US', appType = 'nda') => createProject({ name: 'o', productId: 'nce-tablet', region, appType, user: { id: 'u' } });
const fill = (p, code, src) => { const d = getDoc(p, code); for (const [k, v] of Object.entries(src)) d.sections[k].text = v; return d; };
const codes = (c) => c.findings.map((f) => f.code);
const tok = (s) => `⟦${s.id}=${s.value}⟧`;
const verdantPools = (p) => {
  const e = newPool(p, 'efficacy'), s = newPool(p, 'safety');
  for (const x of [e, s]) { x.studies = ['HRP-301', 'HRP-302']; x.justification = { ...ex.justification }; x.heterogeneity = ex.heterogeneity; x.placement = { US: 'separate', EU: 'module2' }; }
  p.module2 ??= { docs: {} }; p.module2.pools = [e, s];
  return { e, s };
};

await t('VERDANT-2 first cohort: 48 of 324 planned, 16 per arm, statistics computed from the counts', async () => {
  const p = ost();
  assert.equal(randomised(p, 'HRP-302'), 48);
  const t3 = studyData(p, 'HRP-302').outputs.find((o) => o.id === 'T3').display.rows;
  assert.deepEqual(t3[1].cells.map((c) => c.text), ['2 (12.5)', '5 (31.3)', '7 (43.8)']);
  assert.equal(t3[3].cells[2].text, '31.3 (2.0, 60.5)');
  assert.equal(designOf(p, 'HRP-302').weeks, 16);
  assert.equal(designOf(p, 'HRP-303').weeks, 52);
});

await t('pooled exposure, adverse events and the weighted efficacy estimate', async () => {
  const p = ost(); const { e, s } = verdantPools(p);
  const r = poolResults(p, s);
  assert.deepEqual(r.exposure['25 mg'], { n: 32, py: 9.5 });
  assert.equal(r.exposure.Placebo.n, 31);
  const any = r.ae[0];
  assert.deepEqual(any.n, { Placebo: 17, '10 mg': 18, '25 mg': 21 });
  assert.equal(any.pct['25 mg'], '65.6');
  const iga = poolResults(p, e).efficacy.find((x) => x.output === 'T3');
  assert.deepEqual(iga.pooled['25 mg'], { diff: '21.7', lcl: '0.6', ucl: '42.7', i2: '0' });
  assert.ok(poolSources(p).some((x) => x.id === `pool.${e.id}.eff.T3.25mg.diff` && x.value === '21.7' && x.leaf === '5.3.5.3'));
});

await t('pooling checks: one study, no outputs, no reason, designs that differ, no placebo', async () => {
  const p = ost(); const { e } = verdantPools(p);
  assert.deepEqual(poolFindings(p, e), []);
  e.studies = ['HRP-301'];
  assert.deepEqual(poolFindings(p, e).map((f) => f.code), ['P1']);
  e.studies = ['HRP-301', 'HRP-302', 'HRP-303']; e.heterogeneity = '';
  const c = poolFindings(p, e).map((f) => f.code);
  for (const x of ['P2', 'P3', 'P4', 'P5']) assert.ok(c.includes(x), x);
  assert.match(poolFindings(p, e).find((f) => f.code === 'P4').message, /HRP-303 \(52 weeks/);
});

await t('placement by region: the ISS and ISE in 5.3.5.3 for the US, in 2.7.3 and 2.7.4 elsewhere', async () => {
  assert.ok(placementVerdict('US', 'separate').ok && placementVerdict('US', 'split').ok);
  assert.ok(!placementVerdict('US', 'module2').ok);
  for (const r of ['EU', 'JP', 'CA', 'CH', 'CN']) { assert.ok(placementVerdict(r, 'module2').ok, r); assert.ok(!placementVerdict(r, 'separate').ok, r); }
  assert.match(placementVerdict('IN', 'module2').why, /Second Schedule/); assert.equal(placementVerdict('IN', 'separate').ok, false);
});

await t('pooled results in 2.7.3 and 2.7.4 are clean; a wrong pooled number is not', async () => {
  const p = ost(); verdantPools(p);
  const d3 = fill(p, '2.7.3', { ...ex.drafts273, '2.7.3.3': fillPooled(p, ex.pooled['2.7.3.3']) });
  assert.deepEqual(codes(checkDoc(p, d3)), []);
  assert.ok(linksOf(p, d3).includes('5.3.5.3'));
  d3.sections['2.7.3.3'].text = 'In the pooled VERDANT-1 and VERDANT-2 analysis, the difference with 25 mg was 27.4 percentage points.';
  assert.ok(codes(checkDoc(p, d3)).includes('C6'));
});

await t('validator: M2-08 for a US NDA with pooled 2.7 and no ISS/ISE; M2-10 without a pointer; M2-11 for an unjustified pool', async () => {
  const p = await seedMission(30, 'standard', user);
  const { e, s } = verdantPools(p);
  fill(p, '2.7.3', { '2.7.3.3': fillPooled(p, ex.pooled['2.7.3.3']) });
  fill(p, '2.7.4', { '2.7.4.2': fillPooled(p, ex.pooled['2.7.4.2']).replace(' The full analysis is in the Integrated Summary of Safety in 5.3.5.3.', '') });
  placeSummary(p, '0000', '2.7.3'); placeSummary(p, '0000', '2.7.4');
  let ids = validate(p, '0000').findings.map((f) => f.ruleId);
  assert.ok(ids.includes('M2-08'));
  const { placeDoc } = await import('../src/engine/ops.js');
  placeDoc(p, '0000', 'd-5353a', '5.3.5.3', 'new'); placeDoc(p, '0000', 'd-5353b', '5.3.5.3', 'new');
  ids = validate(p, '0000').findings.map((f) => f.ruleId);
  assert.ok(!ids.includes('M2-08')); assert.ok(ids.includes('M2-10'));
  s.justification = {};
  placeSummary(p, '0000', '2.7.4');
  assert.ok(validate(p, '0000').findings.some((f) => f.ruleId === 'M2-11'));
  assert.equal(e.userId, p.userId); assert.ok('classId' in e);
  for (const r of ['M2-08', 'M2-09', 'M2-10', 'M2-11']) assert.ok(rules.rules.some((x) => x.id === r), r);
  assert.ok(rules.rules.length >= 130);
});

await t('an EU MAA with pooled 2.7 and no ISS/ISE is fine', async () => {
  const p = ost('EU', 'maa'); verdantPools(p);
  fill(p, '2.7.3', { ...ex.drafts273, '2.7.3.3': fillPooled(p, ex.pooled['2.7.3.3']) });
  p.sequences[0].leaves = [];
  placeSummary(p, '0000', '2.7.3');
  assert.ok(!validate(p, '0000').findings.some((f) => f.ruleId === 'M2-08'));
});

await t('Module 4 facts in M4S order, and the tabulated summaries', async () => {
  const p = ost();
  const s = module4Studies(p);
  assert.equal(s.length, 14);
  const tox = s.filter((x) => x.leaf.startsWith('4.2.3')).map((x) => x.study);
  assert.deepEqual(tox.slice(0, 5), ['HRN-0301', 'HRN-0326', 'HRN-0339', 'HRN-0410', 'HRN-0420']);
  const t7 = tabulated(p, '2.6.7', tok);
  assert.equal(t7.split('\n').length, 11);
  assert.match(t7, /HRN-0326 \| Repeat-dose toxicity .*⟦HRN-0326\.noael=30 mg\/kg\/day⟧ \| ⟦HRN-0326\.margin=12-fold⟧/);
  assert.ok(sources(p).some((x) => x.id === 'HRN-0620.rabbit.margin' && x.value === '3-fold'));
  assert.ok(available(p, '2.4') && available(p, '2.6.6'));
});

await t('the worked 2.4 and 2.6 are clean; each nonclinical check fires', async () => {
  const p = ost();
  assert.deepEqual(codes(checkDoc(p, fill(p, '2.4', ex.overview))), []);
  for (const [c, src] of [['2.6.1', ex.s261], ['2.6.2', ex.s262], ['2.6.4', ex.s264], ['2.6.6', ex.s266]]) assert.deepEqual(codes(checkDoc(p, fill(p, c, src))), [], c);
  for (const c of ['2.6.3', '2.6.5', '2.6.7']) assert.deepEqual(codes(checkDoc(p, fill(p, c, { [c]: tabulated(p, c, tok) }))), [], c);
  const d = fill(p, '2.4', ex.overview);
  const one = (text) => { d.sections['2.4.4'].text = text; return checkDoc(p, d).findings.filter((f) => f.heading === '2.4.4').map((f) => f.code); };
  assert.deepEqual(one('In the 26-week rat study (HRN-0326) the NOAEL was 50 mg/kg/day.'), ['C2']);
  assert.deepEqual(one('In the rat study (HRN-0326) the margin was 20-fold.'), ['C2']);
  assert.deepEqual(one('The 13-week rat study (HRN-0326) found nothing new.'), ['C2']);
  assert.deepEqual(one('The NOAEL in rats was 75 mg/kg/day.'), ['C1']);
  assert.deepEqual(one('Study HRN-0999 was negative.'), ['C1']);
  const planted = checkDoc(p, fill(p, '2.6.6', ex.s266Planted));
  assert.deepEqual(codes(planted).sort(), ['C13', 'C2', 'C2', 'C8']);
  assert.ok(studyOrder(p, getDoc(p, '2.6.6'), [{ code: '2.6.6.3', title: 'x' }]).length === 1);
  const g = fill(p, '2.6.6', { ...ex.s266, '2.6.6.1': Array(3000).fill('word').join(' ') });
  assert.ok(checkDoc(p, g).findings.some((f) => f.code === 'LEN' && f.heading === '2.6.6.1'));
});

await t('the validator reports study order under M2-09', async () => {
  const p = await seedMission(36, 'standard', user);
  placeSummary(p, '0000', '2.6.6');
  const ids = validate(p, '0000').findings.map((f) => f.ruleId);
  assert.ok(ids.includes('M2-09') && ids.includes('M2-01') && ids.includes('M2-03'));
});

await t('mission 30: both pools, the placements, pooled 2.7.3 and 2.7.4, the ISS and ISE: 100', async () => {
  const p = await seedMission(30, 'standard', user);
  assert.ok(!p.sequences[0].leaves.some((l) => l.nodeCode === '5.3.5.3' && /d-5353/.test(l.docId)));
  verdantPools(p);
  fill(p, '2.7.3', { '2.7.3.3': fillPooled(p, ex.pooled['2.7.3.3']) });
  fill(p, '2.7.4', { '2.7.4.2': fillPooled(p, ex.pooled['2.7.4.2']) });
  const { placeDoc } = await import('../src/engine/ops.js');
  placeDoc(p, '0000', 'd-5353a', '5.3.5.3', 'new'); placeDoc(p, '0000', 'd-5353b', '5.3.5.3', 'new');
  placeSummary(p, '0000', '2.7.3'); placeSummary(p, '0000', '2.7.4');
  for (const q of missionById(30).quiz) p.mission.answers[q.id] = q.answer;
  await publishWithFiles(p, '0000');
  const ev = evaluateMission(p);
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.score, 100);
});

await t('mission 30: the wrong US placement fails its check', async () => {
  const p = await seedMission(30, 'standard', user);
  const { e } = verdantPools(p); e.placement.US = 'module2';
  assert.ok(!evaluateMission(p).checks.find((c) => c.id === 'placement').ok);
});

await t('mission 36: four planted problems, 2.4, 2.6.6 and 2.6.7: 100', async () => {
  const p = await seedMission(36, 'standard', user);
  assert.deepEqual(ncFixes(p).fixed, []);
  const d = p.module2.docs['2.6.6'];
  d.sections['2.6.6.5'].text = ex.s266['2.6.6.5'];
  assert.deepEqual(ncFixes(p).fixed, ['coverage']);
  d.sections['2.6.6.3'].text = ex.s266['2.6.6.3'];
  assert.equal(ncFixes(p).fixed.length, 4);
  fill(p, '2.4', ex.overview); fill(p, '2.6.7', { '2.6.7': tabulated(p, '2.6.7', tok) });
  for (const c of ['2.4', '2.6.6', '2.6.7']) placeSummary(p, '0000', c);
  for (const q of missionById(36).quiz) p.mission.answers[q.id] = q.answer;
  await publishWithFiles(p, '0000');
  const ev = evaluateMission(p);
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.fixed, 4); assert.equal(ev.score, 100);
});

await t('missions 30 and 36 are Module 2 missions; the certificate stays on 1 to 25', async () => {
  assert.ok(missionById(30).module2 && missionById(36).module2);
  assert.equal(CERT.length, 25);
});

console.log(`Module 2 integrated and nonclinical: ${n} tests passed`);
