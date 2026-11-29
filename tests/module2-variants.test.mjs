// Phase 6D: the QbR QOS for the generic, the biosimilar's comparability-led 2.3 and its 2.5 with and
// without the comparative efficacy study, the India section, the EU expert sign-off, and missions
// 33, 34, 35 and 37.
import assert from 'node:assert/strict';
import { seedMission, evaluateMission, missionById } from '../src/engine/missions.js';
import { checkDoc, placeSummary, getDoc, headingsFor, sources, M2 } from '../src/engine/module2.js';
import { productStudies } from '../src/engine/clinical.js';
import { signOff, declarationFindings, expertProblems, expertById, overviewFor } from '../src/engine/experts.js';
import { WAIVER_CATEGORIES, WAIVER_COUNTRIES } from '../src/engine/variants.js';
import { validate } from '../src/engine/validate.js';
import { publishWithFiles } from '../src/engine/ops.js';
import { createProject } from '../src/engine/model.js';
import { MISSIONS as CERT } from '../src/engine/progress.js';
import rules from '../src/data/rules.json' with { type: 'json' };
import ex from '../src/data/m2-variants.json' with { type: 'json' };
import clinical from '../src/data/m2-clinical.json' with { type: 'json' };

const user = { userId: 'u-m2v', classId: 'c-3' };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const mk = (productId, region, appType) => createProject({ name: 'x', productId, region, appType, user: { id: 'u' } });
const fill = (p, code, src) => { const d = getDoc(p, code); for (const [k, v] of Object.entries(src)) if (d.sections[k]) d.sections[k].text = v; return d; };
const codes = (c) => c.findings.map((f) => f.code);
const rows = (list) => list.map((r, i) => ({ id: `r${i}`, ...r }));
const finishMission = async (p, id) => { for (const q of missionById(id).quiz) p.mission.answers[q.id] = q.answer; await publishWithFiles(p, '0000'); return evaluateMission(p); };

await t('QbR: an ANDA gets the QbR headings with their questions, labelled with the outline\'s date', async () => {
  const g = mk('generic-tablet', 'US', 'anda');
  const h = headingsFor(g, '2.3');
  assert.equal(h.length, 20);
  assert.ok(h.find((x) => x.code === '2.3.P.1').questions.some((q) => /IIG/.test(q.q)));
  assert.match(M2.docs.find((d) => d.code === '2.3').qbr.label, /22 May 2018/);
  assert.ok(!headingsFor(mk('nce-tablet', 'US', 'nda'), '2.3').some((x) => x.questions));
  assert.ok(sources(g).some((s) => s.id === 'p-diss' && s.value === 'Q = 80% in 30 minutes'));
});

await t('QbR: the worked QOS answers every question; an unanswered one is Q1; wrong values are C2', async () => {
  const g = mk('generic-tablet', 'US', 'anda');
  const d = fill(g, '2.3', ex.qbr);
  assert.deepEqual(codes(checkDoc(g, d)), []);
  d.sections['2.3.P.1'].text = d.sections['2.3.P.1'].text.replace('No excipient exceeds the IIG limit for oral tablets. ', '');
  assert.deepEqual(codes(checkDoc(g, d)), ['Q1']);
  d.sections['2.3.P.5'].text = 'The specification covers assay 90.0–110.0% and dissolution; the methods are validated and the limits justified.';
  assert.ok(codes(checkDoc(g, d)).includes('C2'));
});

await t('bioequivalence: the worked 2.7.1 is clean; a CI outside 80.00–125.00% cannot support bioequivalence', async () => {
  const g = mk('generic-tablet', 'US', 'anda');
  const d = fill(g, '2.7.1', ex.be271);
  assert.deepEqual(codes(checkDoc(g, d)), []);
  d.sections['2.7.1.2'].text = 'In AGL-BE-102 the Cmax ratio was 94.86% (78.20–104.02%), so the products are bioequivalent.';
  const c = codes(checkDoc(g, d));
  assert.ok(c.includes('C15') && c.includes('C6'));
});

await t('biosimilar 2.3: comparability leads; each C16 problem fires on its own', async () => {
  const b = mk('biosimilar-mab', 'US', 'bla-351k');
  assert.equal(headingsFor(b, '2.3')[1].code, '2.3.SIM');
  assert.ok(!headingsFor(mk('nce-tablet', 'US', 'nda'), '2.3').some((h) => h.code === '2.3.SIM'));
  const d = fill(b, '2.3', ex.qosB);
  assert.deepEqual(codes(checkDoc(b, d)), []);
  const one = (text) => { d.sections['2.3.SIM'].text = text; return checkDoc(b, d).findings.filter((f) => f.heading === '2.3.SIM').map((f) => f.message); };
  const base = ex.qosB['2.3.SIM'];
  assert.ok(one(base.replace(/ADCC activity \(⟦[^)]*\)/, 'effector function')).some((m) => /ADCC activity \(high criticality\)/.test(m)));
  assert.ok(one(`${base.replace(/Acidic charge variants.*$/, '')} All attributes were within the similarity ranges.`).some((m) => /Acidic charge variants is outside|every attribute is within/.test(m)));
  assert.ok(one(`${base} Target binding was 90–110%.`).some((m) => /Target binding: the text gives 90–110%/.test(m)));
});

await t('biosimilar 2.5: with the comparative efficacy study, and without it (the switch)', async () => {
  const b = mk('biosimilar-mab', 'US', 'bla-351k');
  const d = fill(b, '2.5', ex.coverWithCes); d.br.rows = rows(ex.brWithCes);
  assert.deepEqual(codes(checkDoc(b, d)), []);
  b.module2.settings = { noCes: true };
  assert.ok(!productStudies(b).some((s) => s.id === 'BMB-301'));
  const c = codes(checkDoc(b, d));
  assert.ok(c.filter((x) => x === 'C18').length >= 3, c.join());
  const e = fill(b, '2.5', ex.coverNoCes); e.br.rows = rows(ex.brNoCes);
  assert.deepEqual(codes(checkDoc(b, e)), []);
  e.sections['2.5.4'].text = 'The analytical and PK data are similar.';
  assert.match(checkDoc(b, e).findings.find((f) => f.code === 'C18').message, /immunogenicity, residual uncertainty/);
});

await t('India: 2.5.IN only for India; Rule 101 countries and categories; each C17 fires', async () => {
  assert.equal(WAIVER_COUNTRIES.length, 6); assert.equal(WAIVER_CATEGORIES.length, 5);
  const i = mk('nce-tablet', 'IN', 'nda');
  assert.ok(headingsFor(i, '2.5').some((h) => h.code === '2.5.IN'));
  assert.ok(!headingsFor(mk('nce-tablet', 'US', 'nda'), '2.5').some((h) => h.code === '2.5.IN'));
  assert.match(headingsFor(i, '2.5').find((h) => h.code === '2.5.IN').guide, /Subject Expert Committee/);
  const d = getDoc(i, '2.5');
  const one = (text) => { d.sections['2.5.IN'].text = text; return checkDoc(i, d).findings.filter((f) => f.heading === '2.5.IN').map((f) => f.message); };
  assert.deepEqual(one(ex.india['2.5.IN']), []);
  assert.ok(one('Ostrevia is approved in the United States. A waiver is requested. Indian patients were included.').some((m) => /name the category/.test(m)));
  assert.ok(one('Ostrevia is approved in the United States. A waiver is requested because it is an orphan drug. Indian patients were included.').some((m) => /not an orphan drug/.test(m)));
  assert.ok(one('A waiver is requested as a significant therapeutic advance. Indian patients were included.').some((m) => /where the product is approved/.test(m)));
  assert.ok(one('Ostrevia is approved in the United States. A waiver is requested as a significant therapeutic advance.').some((m) => /Indian patients/.test(m)));
});

await t('EU sign-off: no declaration, then a signed one; a replaced overview makes it out of date', async () => {
  const p = await seedMission(2, 'standard', user);
  const d = fill(p, '2.5', clinical.overview); d.br.rows = rows(clinical.brRows);
  placeSummary(p, p.sequences[0].number, '2.5');
  const seq = p.sequences[0].number;
  assert.ok(declarationFindings(p, seq).some((f) => f.rule === 'M2-12' && /no signed declaration/.test(f.message)));
  assert.ok(validate(p, seq).findings.some((f) => f.ruleId === 'M2-12'));
  const r = signOff(p, seq, 'clinical', 'exp-c-rosswell');
  assert.deepEqual(r.problems, []);
  assert.deepEqual(declarationFindings(p, seq), []);
  const decl = p.documents[r.docId];
  assert.equal(decl.section, 'eu:1.4.3'); assert.match(decl.statement, /Article 12 and Annex I of Directive 2001\/83\/EC/);
  assert.equal(p.module2.declarations[0].userId, p.userId); assert.ok('classId' in p.module2.declarations[0]);
  placeSummary(p, seq, '2.5');
  assert.ok(declarationFindings(p, seq).some((f) => f.rule === 'M2-12' && /version 1, but version 2/.test(f.message)));
  assert.ok(expertProblems(expertById(p, 'exp-q-venner'), 'clinical').length === 1);
  d.sections['2.5.4'].text += ' In VERDANT-1, 36% reached IGA-CHE treatment success.';
  placeSummary(p, seq, '2.5');
  assert.throws(() => signOff(p, seq, 'clinical', 'exp-c-rosswell'), /open claim error/);
  for (const r2 of ['M2-12', 'M2-13']) assert.ok(rules.rules.some((x) => x.id === r2));
  assert.ok(rules.rules.length >= 132);
});

await t('sign-off is EU and Swiss only', async () => {
  const p = mk('nce-tablet', 'US', 'nda');
  assert.deepEqual(declarationFindings(p, '0000'), []);
  assert.throws(() => signOff(p, '0000', 'quality', 'exp-q-talvesh'), /EU and Swiss/);
});

await t('mission 33: the QbR QOS scores 100', async () => {
  const p = await seedMission(33, 'standard', user);
  assert.ok(checkDoc(p, p.module2.docs['2.3']).findings.some((f) => f.code === 'C0' && f.heading.startsWith('2.3.P')));
  fill(p, '2.3', ex.qbr);
  placeSummary(p, '0000', '2.3');
  const ev = await finishMission(p, 33);
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.score, 100);
});

await t('mission 34: comparability and 2.5 without the comparative efficacy study: 100', async () => {
  const p = await seedMission(34, 'standard', user);
  assert.ok(p.module2.settings.noCes);
  assert.ok(checkDoc(p, p.module2.docs['2.5']).findings.some((f) => f.code === 'C18'));
  fill(p, '2.3', { '2.3.SIM': ex.qosB['2.3.SIM'] });
  const d = fill(p, '2.5', ex.coverNoCes); d.br.rows = rows(ex.brNoCes);
  placeSummary(p, '0000', '2.3'); placeSummary(p, '0000', '2.5');
  const ev = await finishMission(p, 34);
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.score, 100);
});

await t('mission 35: fix 2.5, sign with qualified experts: 100', async () => {
  const p = await seedMission(35, 'standard', user);
  const f0 = declarationFindings(p, '0000').map((x) => x.rule).sort();
  assert.deepEqual(f0, ['M2-12', 'M2-12', 'M2-13']);
  assert.throws(() => signOff(p, '0000', 'clinical', 'exp-c-rosswell'), /open claim error/);
  const d = p.module2.docs['2.5']; d.sections['2.5.4'].text = clinical.overview['2.5.4'];
  placeSummary(p, '0000', '2.5');
  signOff(p, '0000', 'clinical', 'exp-c-rosswell');
  signOff(p, '0000', 'nonclinical', 'exp-nc-pell');
  signOff(p, '0000', 'quality', 'exp-q-talvesh');
  assert.ok(overviewFor(p, '0000', 'quality'));
  const ev = await finishMission(p, 35);
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.score, 100);
});

await t('mission 37: the India section: 100', async () => {
  const p = await seedMission(37, 'standard', user);
  fill(p, '2.5', { '2.5.IN': ex.india['2.5.IN'] });
  placeSummary(p, '0000', '2.5');
  const ev = await finishMission(p, 37);
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.score, 100);
});

await t('missions 33, 34, 35 and 37 are Module 2 missions; the certificate stays on 1 to 25', async () => {
  for (const id of [33, 34, 35, 37]) assert.ok(missionById(id).module2, id);
  assert.equal(CERT.length, 25);
});

console.log(`Module 2 variants and the EU: ${n} tests passed`);
