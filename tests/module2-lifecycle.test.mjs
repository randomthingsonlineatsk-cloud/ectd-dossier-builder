// Phase 6E: Module 2 over the lifecycle (data cuts, a replaced Module 3 leaf, the change summary),
// missions 31 and 32, the M4Q(R2) re-cut, the journey hand-off and the Module 2 badge.
import assert from 'node:assert/strict';
import { seedMission, evaluateMission, missionById } from '../src/engine/missions.js';
import { checkDoc, placeSummary, getDoc, sources, fieldToken, FIELD } from '../src/engine/module2.js';
import { applyDataCut, m2Impact, m2HeadingsFor, replacedFacts } from '../src/engine/lifecycle2.js';
import { validate } from '../src/engine/validate.js';
import { publishWithFiles, placeDoc, updateLeaf } from '../src/engine/ops.js';
import { createProject, lifecycleState } from '../src/engine/model.js';
import rules from '../src/data/rules.json' with { type: 'json' };
import life from '../src/data/m2-lifecycle.json' with { type: 'json' };

const user = { userId: 'u-m2l', classId: 'c-4' };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const codes = (c) => c.findings.map((f) => f.code);
const relink = (p, code) => { const list = sources(p); for (const s of Object.values(p.module2.docs[code].sections)) s.text = s.text.replace(FIELD, (m, id) => { const x = list.find((y) => y.id === id); return x ? fieldToken(x) : m; }); };
const finishMission = async (p, id, seq) => { for (const q of missionById(id).quiz) p.mission.answers[q.id] = q.answer; await publishWithFiles(p, seq); return evaluateMission(p); };

await t('Module 3 to 5 headings map to the Module 2 parts that summarise them', async () => {
  assert.deepEqual(m2HeadingsFor('3.2.P.3.1'), [{ doc: '2.3', heading: '2.3.P.3' }]);
  assert.deepEqual(m2HeadingsFor('3.2.S.2.1'), [{ doc: '2.3', heading: '2.3.S.2' }]);
  assert.deepEqual(m2HeadingsFor('4.2.3.2').map((x) => x.doc), ['2.4', '2.6.6']);
  assert.ok(m2HeadingsFor('5.3.5.1').some((x) => x.doc === '2.7.4'));
});

await t('a data cut changes the study outputs: linked fields go stale, the old weeks are a C4', async () => {
  const p = createProject({ name: 'x', productId: 'nce-tablet', region: 'US', appType: 'nda', user: { id: 'u' } });
  applyDataCut(p, 'HRP-303', 'wk26');
  const d = getDoc(p, '2.7.4'); for (const [k, v] of Object.entries(life.s274wk26)) d.sections[k].text = v;
  assert.deepEqual(codes(checkDoc(p, d)), []);
  applyDataCut(p, 'HRP-303', 'wk52');
  const c = checkDoc(p, d);
  assert.ok(c.findings.filter((f) => f.stale).length >= 4);
  assert.ok(codes(c).includes('C4'));
  assert.ok(m2Impact(p, '0000').some((x) => x.doc === '2.7.4' && /52 weeks/.test(x.why[0])));
  assert.equal(p.clinical.studies['HRP-303'].userId, p.userId);
});

await t('mission 31: the 52-week data cut, 2.7.4 updated and replaced with a change summary: 100', async () => {
  const p = await seedMission(31, 'standard', user);
  assert.equal(p.sequences.length, 2);
  let ev = evaluateMission(p);
  assert.ok(!ev.checks.find((c) => c.id === 'cut').ok);
  applyDataCut(p, 'HRP-303', 'wk52');
  const d = p.module2.docs['2.7.4'];
  for (const [k, v] of Object.entries(life.s274wk52)) d.sections[k].text = v;
  placeSummary(p, '0001', '2.7.4');
  assert.ok(validate(p, '0001').findings.some((f) => f.ruleId === 'M2-14'));
  d.changeSummary = life.changeSummary;
  placeSummary(p, '0001', '2.7.4');
  assert.ok(!validate(p, '0001').findings.some((f) => f.ruleId === 'M2-14'));
  ev = await finishMission(p, 31, '0001');
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.score, 100);
});

await t('a replaced Module 3 leaf moves its source value: the QOS manufacturer goes stale', async () => {
  const p = await seedMission(32, 'standard', user);
  assert.equal(p.sequences[1].changePackage.category, 'PAS');
  assert.ok(m2Impact(p, '0001').some((x) => x.heading === '2.3.P.3') && m2Impact(p, '0001').some((x) => x.heading === '2.3.A'));
  const st = lifecycleState(p, '0001');
  const old = [...st.entries.values()].find((e) => e.status === 'current' && e.leaf.nodeCode === '3.2.P.3.1');
  placeDoc(p, '0001', 'd-p31-v2', '3.2.P.3.1', 'replace', { seq: old.seq, leafId: old.leaf.id });
  assert.match(replacedFacts(p)['3.2.P.3.1|dpManufacturer'].value, /Northgate/);
  assert.match(sources(p).find((s) => s.id === 'p-mfr').value, /Northgate/);
  assert.ok(checkDoc(p, p.module2.docs['2.3']).findings.some((f) => f.stale && f.source === 'p-mfr'));
});

await t('mission 32: the new site placed, the QOS updated and replaced: 100', async () => {
  const p = await seedMission(32, 'standard', user);
  const cur = (code) => [...lifecycleState(p, '0001').entries.values()].find((e) => e.status === 'current' && e.leaf.nodeCode === code);
  for (const [doc, code] of [['d-p31-v2', '3.2.P.3.1'], ['d-a1-v2', '3.2.A.1']]) { const o = cur(code); placeDoc(p, '0001', doc, code, 'replace', { seq: o.seq, leafId: o.leaf.id }); }
  placeDoc(p, '0001', 'd-p35-siteb', '3.2.P.3.5', 'new'); placeDoc(p, '0001', 'd-p83-siteb', '3.2.P.8.3', 'new');
  relink(p, '2.3');
  p.module2.docs['2.3'].changeSummary = 'Adds Northgate Contract Manufacturing as a second drug product site in 2.3.P.3 and 2.3.A.';
  placeSummary(p, '0001', '2.3');
  const ev = await finishMission(p, 32, '0001');
  assert.deepEqual(ev.checks.filter((c) => !c.ok).map((c) => c.id), []);
  assert.equal(ev.score, 100);
});

await t('rule M2-14 is in the rules', async () => {
  assert.ok(rules.rules.some((r) => r.id === 'M2-14'));
});

await t('the QOS re-cut into the R2 layout, with 2.3.5.1 from the sequences', async () => {
  const { qosRecut } = await import('../src/engine/m4q.js');
  const p = await seedMission(32, 'standard', user);
  const r = qosRecut(p);
  assert.ok(r.rows.find((x) => x.r1 === '2.3.intro').r2[0].startsWith('2.3.1'));
  assert.ok(r.rows.find((x) => x.r1 === '2.3.P.3').r2.some((c) => c.startsWith('2.3.3.DP')));
  assert.ok(!r.rows.some((x) => /⟦/.test(x.text)));
});

await t('the Module 2 badge: separate from the certificate, M2- code, passport record', async () => {
  const { module2BadgeStatus, certificateStatus } = await import('../src/engine/progress.js');
  const { module2Record, sealOf } = await import('../src/engine/passport.js');
  const attempts = [26, 27, 28, 29, 30].map((id) => ({ kind: 'mission', missionId: id, score: 90, difficulty: 'standard' }));
  const st = module2BadgeStatus({ attempts, lessonProgress: { 11: { best: 80 }, 12: { best: 100 } } });
  assert.ok(st.eligible);
  assert.ok(!module2BadgeStatus({ attempts, lessonProgress: { 11: { best: 80 } } }).eligible);
  const rec = module2Record({ name: 'Asha Rao', userId: 'u1', status: st, date: '2026-11-29' });
  assert.match(rec.code, /^M2-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
  assert.equal(rec.app, 'ectd-module2-writer'); assert.equal(rec.seal, sealOf(rec));
  assert.equal(certificateStatus({ attempts, lessonProgress: {}, lessonCount: 10 }).criteria.find((c) => c.id === 'missions').detail, '0 of 25');
});

await t('the journey hand-off reports what the hub checks', async () => {
  const { module2Handoff } = await import('../src/engine/m2handoff.js');
  const p = await seedMission(31, 'standard', user);
  const h = module2Handoff(p);
  assert.equal(h.format, 'ectd-dossier-builder/module2-handoff');
  assert.equal(h.project.mission, true); assert.equal(h.docs['2.7.4'].placed, true); assert.equal(h.docs['2.3'].placed, false);
  assert.equal(h.verdant1.randomised, 45); assert.equal(h.verdant1.planned, 324); assert.equal(h.verdant1.own, false);
});

await t('lesson 12 and the 30 Module 2 quiz questions', async () => {
  const lessons = (await import('../src/data/lessons.json', { with: { type: 'json' } })).default;
  const L = Array.isArray(lessons) ? lessons : lessons.lessons;
  assert.ok(L.find((l) => l.id === 12 && l.module2 && l.sections[0].interactive === 'm2claims'));
  const qb = (await import('../src/data/quizbank.json', { with: { type: 'json' } })).default;
  assert.equal(qb.questions.filter((q) => q.topic === 'module2').length >= 30, true);
});

console.log(`Module 2 lifecycle: ${n} tests passed`);
