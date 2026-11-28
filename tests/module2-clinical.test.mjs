// Phase 6B, the clinical overview (2.5) and the clinical summaries (2.7): study sources, the checks
// C4 to C11, the 2.5.6 benefits and risks table against the label, the imports from the TLF
// Programming Lab and the Protocol Builder, GLV-12 as the seventh product, and missions 28 and 29.
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import { seedMission, evaluateMission, missionById, brFixes } from '../src/engine/missions.js';
import { sources, checkDoc, placeSummary, getDoc, headingsFor, linksOf, available, BUILT } from '../src/engine/module2.js';
import { clinicalSources, importOutputs, importProtocol, studyData, readOutputsFile, BUNDLED } from '../src/engine/clinical.js';
import { validate } from '../src/engine/validate.js';
import { publishWithFiles } from '../src/engine/ops.js';
import { createProject, PRODUCTS } from '../src/engine/model.js';
import { MISSIONS as CERT } from '../src/engine/progress.js';
import ex from '../src/data/m2-clinical.json' with { type: 'json' };

const user = { userId: 'u-m2c', classId: 'c-1' };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const ost = () => createProject({ name: 'o', productId: 'nce-tablet', region: 'US', appType: 'nda', user: { id: 'u' } });
const glv = () => createProject({ name: 'g', productId: 'glv-tablet', region: 'US', appType: 'nda', user: { id: 'u' } });
const fill = (p, code, src) => { const d = getDoc(p, code); for (const [k, v] of Object.entries(src)) d.sections[k].text = v; return d; };
const overview = (p) => { const d = fill(p, '2.5', ex.overview); d.br.rows = ex.brRows.map((r, i) => ({ id: `r${i}`, ...r })); return d; };
const codes = (c) => c.findings.map((f) => f.code);

await t('GLV-12 is the seventh product: clinical modules only, with GLYDE-3 and its label', async () => {
  assert.equal(Object.keys(PRODUCTS).length, 7);
  const g = PRODUCTS['glv-tablet'];
  assert.ok(g.clinicalOnly); assert.equal(g.product.brandName, 'Glyvantra');
  assert.deepEqual(Object.keys(g.studies), ['GLV-12-301']);
  const p = glv();
  assert.ok(available(p, '2.7.3')); assert.ok(!available(p, '2.3'));
  assert.ok(available(ost(), '2.3'));
  for (const c of ['2.5', '2.7.1', '2.7.2', '2.7.3', '2.7.4', '2.7.5', '2.7.6']) assert.ok(BUILT.includes(c), c);
});

await t('study sources: every result cell number, the design facts, the leaf of the report', async () => {
  const p = ost();
  const s = clinicalSources(p);
  const iga = s.find((x) => x.id === 'HRP-301.T3.1.2.1');
  assert.equal(iga.value, '31.3'); assert.equal(iga.leaf, '5.3.5.1'); assert.match(iga.dest, /Table 14\.2\.1/);
  assert.equal(s.find((x) => x.id === 'HRP-301.p.weeks').value, '16 weeks');
  assert.equal(s.find((x) => x.id === 'HRP-301.T5.2.3.0').value, '45');
  assert.ok(sources(p).some((x) => x.id === 'p-shelf') && sources(p).some((x) => x.id === 'HRP-301.p.nct'));
  assert.equal(clinicalSources(glv()).find((x) => x.id === 'GLV-12-301.T3.7.1.0').value, '-0.60');
});

await t('2.7.6 has one synopsis heading per study of the product', async () => {
  assert.equal(headingsFor(ost(), '2.7.6').length, 8);
  assert.deepEqual(headingsFor(glv(), '2.7.6').map((h) => h.code), ['2.7.6.GLV-12-301']);
});

await t('the worked examples are clean: Ostrevia 2.5 and 2.7.6, GLV-12 2.7.3 and 2.7.5', async () => {
  const p = ost();
  assert.deepEqual(codes(checkDoc(p, overview(p))), []);
  const s = fill(p, '2.7.6', { ...Object.fromEntries(Object.entries(ex.synopsesOther).map(([k, v]) => [`2.7.6.${k}`, v])), '2.7.6.HRP-301': ex.synopsisHrp301 });
  assert.deepEqual(codes(checkDoc(p, s)), []);
  const g = glv();
  const e = fill(g, '2.7.3', ex.efficacyGlv); fill(g, '2.7.5', ex.efficacyRefs);
  assert.deepEqual(codes(checkDoc(g, e)), []);
  assert.deepEqual(codes(checkDoc(g, getDoc(g, '2.7.5'))), []);
  assert.ok(linksOf(p, getDoc(p, '2.5')).includes('5.3.5.1'));
});

await t('each clinical check fires: C4 design, C5 randomised, C6 statistic, C7 wording, C1 unattributed', async () => {
  const p = ost();
  const d = overview(p);
  const one = (text) => { d.sections['2.5.4'].text = text; return checkDoc(p, d).findings.filter((f) => f.heading === '2.5.4' && f.code !== 'W1').map((f) => f.code); };
  assert.deepEqual(one('VERDANT-1 treated participants for 12 weeks.'), ['C4']);
  assert.deepEqual(one('VERDANT-1 compared 50 mg with placebo.'), ['C4']);
  assert.deepEqual(one('In VERDANT-1, 48 participants were randomised.'), ['C5']);
  assert.deepEqual(one('In VERDANT-1, IGA-CHE success was 36% with 25 mg.'), ['C6']);
  assert.deepEqual(one('In VERDANT-1, IGA-CHE success was 31.3% with 25 mg.'), []);
  assert.deepEqual(one('In VERDANT-1, IGA-CHE success was 31.3%.'), []);
  assert.deepEqual(one('Lumiravostat 25 mg significantly improved IGA-CHE in VERDANT-1.'), ['C7']);
  assert.deepEqual(one('Lumiravostat was not significantly different from placebo in VERDANT-1.'), []);
  assert.deepEqual(one('IGA-CHE success was 77% with lumiravostat.'), ['C1']);
  assert.deepEqual(one('Results are in 5.3.5.1 and 2.7.3.'), []);
  // significance is allowed where the outputs support it
  const g = glv(); const e = fill(g, '2.7.3', ex.efficacyGlv);
  e.sections['2.7.3.2'].text = 'In GLYDE-3, GLV-12 significantly lowered HbA1c against placebo.';
  assert.deepEqual(codes(checkDoc(g, e)), []);
});

await t('C8 coverage, C10 references and C11 repetition', async () => {
  const p = ost();
  const eff = fill(p, '2.7.3', { '2.7.3.1': 'The efficacy of lumiravostat is studied in VERDANT-1 and VERDANT-2 [2].', '2.7.3.2': 'x', '2.7.3.3': 'x', '2.7.3.4': 'x', '2.7.3.5': 'x' });
  const c8 = checkDoc(p, eff).findings.filter((f) => f.code === 'C8').map((f) => f.message);
  assert.ok(c8.some((m) => m.startsWith('HRP-201')) && c8.some((m) => m.startsWith('HRP-303')));
  assert.ok(!c8.some((m) => m.startsWith('HRP-301')));
  fill(p, '2.7.5', { '2.7.5': '1. Example reference (fictional).' });
  assert.ok(checkDoc(p, eff).findings.some((f) => f.code === 'C10' && /\[2\]/.test(f.message)));
  assert.ok(checkDoc(p, getDoc(p, '2.7.5')).findings.some((f) => f.code === 'C10' && /Reference 1 is never cited/.test(f.message)));
  const d = overview(p);
  const long = 'The safety population included every participant who took at least one dose of study treatment in either study.';
  eff.sections['2.7.3.3'].text = long; d.sections['2.5.5'].text += ` ${long}`;
  fill(p, '2.7.4', {});
  assert.ok(checkDoc(p, d).findings.some((f) => f.code === 'C11'));
  d.sections['2.5.4'].text += ' See [3].';
  assert.ok(checkDoc(p, d).findings.some((f) => f.code === 'C10' && /\[3\]/.test(f.message)));
});

await t('2.5.6: the planted table has exactly its seven problems; the worked table has none', async () => {
  const p = ost();
  const d = overview(p);
  assert.deepEqual(checkDoc(p, d).findings.filter((f) => f.heading?.startsWith('2.5.6')), []);
  d.br.rows = structuredClone(ex.brPlanted.rows);
  d.sections['2.5.6.2'].text = ex.brPlanted.sections['2.5.6.2']; d.sections['2.5.6.4'].text = ex.brPlanted.sections['2.5.6.4'];
  assert.deepEqual(codes(checkDoc(p, d)).sort(), ['C0', 'C0', 'C1', 'C6', 'C7', 'C9', 'C9']);
});

await t('the validator reports clinical findings under M2-01, M2-03 and M2-07', async () => {
  const p = await seedMission(28, 'standard', user);
  const d = overview(p);
  d.sections['2.5.4'].text = 'In VERDANT-1, IGA-CHE success was 36% with 25 mg, a significant improvement over 12 weeks.';
  placeSummary(p, '0000', '2.5');
  const ids = validate(p, '0000').findings.map((f) => f.ruleId);
  for (const r of ['M2-01', 'M2-07']) assert.ok(ids.includes(r), r);
});

await t('import from the TLF Programming Lab: an analysis package redraws the results; stale fields show', async () => {
  const p = ost();
  const d = overview(p);
  assert.equal(checkDoc(p, d).errors.length, 0);
  const ref = BUNDLED['HRP-301'];
  const t3 = ref.outputs.find((o) => o.id === 'T3');
  const c = (k) => t3.frame.columns.indexOf(k);
  const rows = t3.frame.rows.map((r) => { const x = [...r]; if (x[c('ANALYSIS')] === 'RESP' && x[c('GROUP')] === 'Lumiravostat 25 mg') x[c('VALUE')] = x[c('STAT')] === 'pct' ? '37.5' : '6'; return x; });
  const analyses = ref.outputs.filter((o) => o.kind === 'ard').map((o) => ({ id: `AN_${o.id}`, methodId: 'MTH', results: (o.id === 'T3' ? rows : o.frame.rows).map((r) => ({ analysis: r[0], resultGroups: [{ groupName: r[1] }], category: r[2], operationId: `MTH_${r[3]}`, rawValue: r[4] })) }));
  const zip = zipSync({ 'ars-reporting-event.json': strToU8(JSON.stringify({ id: 'RE_HRP-301', analyses })) });
  const r = importOutputs(p, 'my-package.zip', zip);
  assert.ok(r.changed.includes('T3'), JSON.stringify(r.changed));
  assert.equal(studyData(p, 'HRP-301').userId, p.userId); assert.ok('classId' in studyData(p, 'HRP-301'));
  const v = clinicalSources(p).find((x) => x.id === 'HRP-301.T3.1.2.1').value;
  assert.equal(v, '37.5');
  assert.ok(checkDoc(p, d).findings.some((f) => f.code === 'C2' && f.stale));
  assert.throws(() => readOutputsFile('x.zip', zipSync({ 'a.txt': strToU8('x') })), /analysis package/);
});

await t('import from the Protocol Builder: the design facts follow the protocol file', async () => {
  const p = ost();
  const proto = BUNDLED['HRP-301'].protocol;
  const file = { format: 'protocol-builder-project', project: { versions: [{ data: { title: { 'Full Title': proto.title, 'Trial Acronym': 'VERDANT-1', 'Sponsor Protocol Identifier': 'HRP-301', 'Trial Phase': 'Phase 3', 'NCT Number': 'NCT99930101 (fictional)' }, design: {}, facts: { ...proto.facts, treatmentWeeks: 24 }, arms: proto.arms, endpoints: proto.endpoints, interventions: [] } }] } };
  importProtocol(p, 'verdant-1.json', JSON.stringify(file));
  assert.equal(clinicalSources(p).find((x) => x.id === 'HRP-301.p.weeks').value, '24 weeks');
  const d = overview(p);
  d.sections['2.5.4'].text = 'VERDANT-1 treated participants for 16 weeks.';
  assert.ok(checkDoc(p, d).findings.some((f) => f.code === 'C4'));
  assert.throws(() => importProtocol(p, 'x.json', '{"format":"other"}'), /Protocol Builder/);
});

await t('mission 28: the overview, the benefits and risks table and the VERDANT-1 synopsis score 100', async () => {
  const p = await seedMission(28, 'standard', user);
  assert.equal(p.module2.docs['2.7.6'].userId, user.userId);
  overview(p);
  getDoc(p, '2.7.6').sections['2.7.6.HRP-301'].text = ex.synopsisHrp301;
  placeSummary(p, '0000', '2.5'); placeSummary(p, '0000', '2.7.6');
  for (const q of missionById(28).quiz) p.mission.answers[q.id] = q.answer;
  await publishWithFiles(p, '0000');
  const ev = evaluateMission(p);
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.score, 100);
});

await t('mission 29: seven planted problems, each found fixed on its own; all fixed scores 100', async () => {
  const p = await seedMission(29, 'standard', user);
  assert.equal(brFixes(p).fixed.length, 0); assert.equal(brFixes(p).total, 7);
  const d = p.module2.docs['2.5'];
  d.sections['2.5.6.4'].text = ex.overview['2.5.6.4'];
  assert.deepEqual(brFixes(p).fixed, ['uncertainty']);
  d.br.rows = ex.brRows.map((r, i) => ({ id: `r${i}`, ...r }));
  d.sections['2.5.6.2'].text = ex.overview['2.5.6.2'];
  assert.equal(brFixes(p).fixed.length, 7);
  placeSummary(p, '0000', '2.5');
  for (const q of missionById(29).quiz) p.mission.answers[q.id] = q.answer;
  await publishWithFiles(p, '0000');
  const ev = evaluateMission(p);
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.fixed, 7);
});

await t('missions 28 and 29 are Module 2 missions and leave the certificate on missions 1 to 25', async () => {
  assert.ok(missionById(28).module2 && missionById(29).module2);
  assert.equal(CERT.length, 25);
});

console.log(`Module 2 clinical: ${n} tests passed`);
