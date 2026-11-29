// Phase 7D: answering agency questions in Module 2, generated 2.7.4 safety tables, structured
// benefit-risk methods, the structured quality data with a KASA-style risk view, and Japan's
// bilingual Module 2.
import assert from 'node:assert/strict';
import { seedMission } from '../src/engine/missions.js';
import { getDoc, checkDoc, placeSummary } from '../src/engine/module2.js';
import { raiseModule2Questions, m2QuestionStatus, traceQuestion } from '../src/engine/m2questions.js';
import { ensureReview, checkResponses, responseText } from '../src/engine/review.js';
import { createSequence } from '../src/engine/ops.js';
import { newPool } from '../src/engine/pooling.js';
import { insertSafetyTable, hasTable, safetyTable } from '../src/engine/safetytables.js';
import { prefillFda, prefillProact, structuredFindings, structuredComplete, proactView, structuredHtml, FDA } from '../src/engine/brmethods.js';
import { riskView, qualityFindings, structuredExport } from '../src/engine/quality.js';
import { japanFindings, sampleFor, translated } from '../src/engine/japan2.js';
import { validate } from '../src/engine/validate.js';
import { secBriefing } from '../src/engine/india2.js';
import { m2QuestionsFor } from '../src/engine/m2questions.js';
import vx from '../src/data/m2-variants.json' with { type: 'json' };
import { createProject } from '../src/engine/model.js';
import rules from '../src/data/rules.json' with { type: 'json' };
import cl from '../src/data/m2-clinical.json' with { type: 'json' };
import ex from '../src/data/m2-variants.json' with { type: 'json' };

const user = { userId: 'u-m2a', classId: 'c-7' };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const proj = (region = 'US', appType = 'nda') => createProject({ name: 'x', productId: 'nce-tablet', region, appType, user: { id: 'u' } });
const overview = (p) => { const d = getDoc(p, '2.5'); for (const [k, v] of Object.entries(cl.overview)) d.sections[k].text = v; d.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r })); return d; };
const safetyPool = (p) => { const s = newPool(p, 'safety'); s.studies = ['HRP-301', 'HRP-302']; p.module2 ??= { docs: {} }; p.module2.pools = [s]; return s; };
const ids = (p, s) => validate(p, s).findings.map((f) => f.ruleId);
void ex;

await t('agency questions: traced to Module 2, open until the updated summary is placed in the response', async () => {
  const p = await seedMission(28, 'standard', user);
  const d = overview(p); placeSummary(p, '0000', '2.5');
  p.sequences[0].status = 'published';
  assert.throws(() => raiseModule2Questions(p, '0000'), /Start the review/);
  ensureReview(p).clock.started = true;
  const qs = raiseModule2Questions(p, '0000');
  assert.equal(qs.length, 4); assert.equal(raiseModule2Questions(p, '0000').length, 0);
  const dvt = qs.find((q) => q.m2id === 'm2q-dvt');
  assert.deepEqual(traceQuestion(dvt).map((x) => x.heading), ['2.5.5', '2.5.6.3']);
  assert.deepEqual(traceQuestion({ section: '5.3.5.3' }).map((x) => x.doc), ['2.7.3', '2.7.4', '2.5', '2.5']);
  assert.equal(dvt.userId, p.userId);
  const s1 = createSequence(p, { subType: 'amendment', submissionType: p.sequences[0].submissionType, description: 'Response to information request' });
  assert.match(m2QuestionStatus(p, dvt, s1.number).note, /placed before the question/);
  assert.ok(ids(p, s1.number).includes('M2-23'));
  d.sections['2.5.5'].text += ' In the extension study HRP-303, deep vein thrombosis was reported on lumiravostat at the 52-week data cut; it is discussed in 2.7.4.';
  placeSummary(p, s1.number, '2.5');
  assert.match(m2QuestionStatus(p, dvt, s1.number).note, /2\.5\.6\.3 does not yet weigh/);
  d.sections['2.5.6.3'].text += ' The deep vein thrombosis cases in HRP-303 confirm thrombosis as a risk to manage in the label.';
  placeSummary(p, s1.number, '2.5');
  assert.ok(m2QuestionStatus(p, dvt, s1.number).met);
  const res = checkResponses(p, s1.number);
  assert.match(res.find((x) => x.id === dvt.id).note, /no response document|Answered/);
  assert.match(responseText(p, s1.number), /2\.5 has been updated \(version \d\); see 2\.5\.5 and 2\.5\.6\.3/);
  assert.ok(!validate(p, s1.number).findings.some((f) => f.ruleId === 'M2-23' && /Question \d+ \(2\.5\.5\)/.test(f.message)));
});

await t('safety tables: exposure by duration and adverse events by class and term, every number linked', async () => {
  const p = proj(); const pool = safetyPool(p);
  const exp = safetyTable(p, 'exposure', pool.id);
  assert.deepEqual(exp.rows.map((r) => r[0]), ['1-28 days', '29-56 days', '57-84 days', '>84 days', 'Participant-years']);
  assert.match(exp.head[1], /Placebo \(N=⟦pool\.[^=]+\.exp\.Placebo\.n=31⟧\)/);
  assert.match(exp.rows[3][1], /=28⟧ \(⟦[^=]+=90\.3⟧%\)/);
  const ae = safetyTable(p, 'ae', pool.id);
  assert.ok(ae.rows.some((r) => r[0] === '  Head pain'));
  const d = getDoc(p, '2.7.4');
  insertSafetyTable(p, d, 'exposure', pool.id); insertSafetyTable(p, d, 'ae', pool.id); insertSafetyTable(p, d, 'ae', pool.id);
  assert.equal((d.sections['2.7.4.2'].text.match(/Table 2\.7\.4-2\./g) ?? []).length, 1, 'regenerating replaces the table');
  assert.deepEqual(hasTable(p, d.sections, 'ae'), { present: true, current: true });
  const errs = checkDoc(p, d).errors.filter((f) => ['2.7.4.1', '2.7.4.2'].includes(f.heading));
  assert.deepEqual(errs, [], JSON.stringify(errs));
  d.sections['2.7.4.2'].text = d.sections['2.7.4.2'].text.replace(/=(\d+)⟧/, '=999⟧');
  assert.equal(hasTable(p, d.sections, 'ae').current, false);
  assert.equal(d.tables.length, 2); assert.equal(d.tables[0].userId, p.userId);
});

await t('structured benefit-risk: FDA framework in the US, PrOACT-URL in the EU', async () => {
  const p = proj(); const d = overview(p);
  assert.deepEqual(structuredFindings(p, d.br), [], 'not started: not checked');
  assert.equal(prefillFda(d), 5);
  assert.match(d.br.fda.condition.evidence, /^Chronic hand eczema/); assert.match(d.br.fda.options.evidence, /topical corticosteroids/);
  assert.ok(structuredFindings(p, d.br).some((f) => /Conclusions Regarding Benefit-Risk: give the conclusion/.test(f.message)));
  for (const r of FDA.rows) d.br.fda[r.id].conclusion = 'The reasons are given in the overview and are fictional for training.';
  d.br.fda.benefit.evidence += ' The cohorts are small and the effect is uncertain.';
  assert.deepEqual(structuredFindings(p, d.br), []); assert.ok(structuredComplete(p, d.br));
  assert.match(structuredHtml(p, d, 'Ostrevia'), /Analysis of Condition.*Current Treatment Options/s);
  const e = proj('EU', 'maa'); const de = overview(e);
  assert.ok(prefillProact(de) >= 2);
  const v = proactView(e, de, 'Ostrevia');
  assert.deepEqual(v.alternatives, ['Ostrevia 25 mg', 'Ostrevia 10 mg', 'Placebo (the comparator in the studies)']);
  assert.equal(v.effects.length, 6);
  assert.ok(structuredFindings(e, de.br).some((f) => /Trade-offs/.test(f.message)));
  assert.ok(checkDoc(e, de).findings.some((f) => f.code === 'BR2'));
});

await t('structured quality data: elements with their R2 place, the risk view and K1', async () => {
  const p = proj(); const d = getDoc(p, '2.3');
  const r = riskView(p, d);
  assert.deepEqual(r.filter((x) => x.band === 'high').map((x) => x.id), ['diss', 'psd']);
  assert.deepEqual(qualityFindings(p, d), [], 'an empty QOS is not checked');
  d.sections['2.3.P.1'].text = 'Ostrevia is a film-coated tablet.';
  assert.equal(qualityFindings(p, d).length, 2);
  d.sections['2.3.P.2'].text = 'Dissolution depends on the drug substance particle size (D90), which is controlled in the specification.';
  assert.deepEqual(qualityFindings(p, d), []);
  const x = structuredExport(p, d);
  assert.equal(x.kind, 'ectd-builder/structured-quality'); assert.equal(x.userId, p.userId);
  const diss = x.elements.find((e) => e.id === 'p-diss');
  assert.equal(diss.ctd, '3.2.P.5.1'); assert.match(diss.r2, /^2\.3\.3\.DP/);
  assert.equal(x.risks.find((e) => e.attribute === 'Content uniformity').compendial.length > 0, true);
});

await t('Japan: Module 2 in Japanese with the same values, or the English trial with its conditions', async () => {
  const p = proj('JP', 'nda'); const d = getDoc(p, '2.5');
  for (const k of ['2.5.1', '2.5.5', '2.5.6.4']) d.sections[k].text = cl.overview[k];
  assert.equal(japanFindings(p, d).filter((f) => f.code === 'J1').length, 3);
  for (const k of ['2.5.1', '2.5.5', '2.5.6.4']) d.sections[k].ja = sampleFor(k);
  assert.deepEqual(japanFindings(p, d), []); assert.deepEqual(translated(p, d), { done: 3, total: 3 });
  d.sections['2.5.5'].ja = d.sections['2.5.5'].ja.replace('=62.5⟧', '=65.2⟧').replace('10 mg群', '1 mg群');
  const j2 = japanFindings(p, d).filter((f) => f.code === 'J2').map((f) => f.message).join(' ');
  assert.match(j2, /missing in Japanese HRP-301\.T2\.0\.2\.1=62\.5/); assert.match(j2, /10 mg only in English/);
  d.jp = { english: true, conditions: { noOffice: true } };
  assert.match(japanFindings(p, d)[0].message, /consulted PMDA/);
  d.jp.conditions = { noOffice: true, category: true, consulted: true };
  assert.deepEqual(japanFindings(p, d), []);
  assert.deepEqual(japanFindings(proj(), d), [], 'only for Japan');
  for (const r of ['M2-22', 'M2-23', 'M2-24', 'M2-25', 'M2-26']) assert.ok(rules.rules.some((x) => x.id === r), r);
});

await t('Japan: a placed Module 2 is filed in Japanese; English without the trial is M2-24, not JP-06', async () => {
  const p = proj('JP', 'nda'); const s = p.sequences[0].number; const d = overview(p);
  placeSummary(p, s, '2.5');
  let f = validate(p, s).findings;
  assert.ok(f.some((x) => x.ruleId === 'M2-24')); assert.ok(!f.some((x) => x.ruleId === 'JP-06' && x.nodeCode === '2.5'));
  assert.equal(Object.values(p.documents).find((x) => x.m2?.code === '2.5').lang, 'ja');
  d.jp = { english: true, conditions: { noOffice: true, category: true, consulted: true } };
  placeSummary(p, s, '2.5');
  f = validate(p, s).findings;
  assert.ok(!f.some((x) => x.ruleId === 'M2-24'));
  assert.equal(Object.values(p.documents).filter((x) => x.m2?.code === '2.5').sort((a, b) => b.version - a.version)[0].lang, 'en');
});

await t('India: the SEC waiver question and the briefing material', async () => {
  const p = proj('IN', 'nda'); const s0 = p.sequences[0].number;
  assert.ok(m2QuestionsFor(p).some((q) => q.m2id === undefined && q.id === 'm2q-in-waiver'));
  assert.ok(!m2QuestionsFor(proj()).some((q) => q.id === 'm2q-in-waiver'));
  const d = overview(p);
  let b = secBriefing(p);
  assert.equal(b.length, 10); assert.equal(b.filter((x) => x.ready).length, 0);
  placeSummary(p, s0, '2.5'); p.sequences[0].status = 'published';
  b = secBriefing(p);
  assert.ok(b.find((x) => x.id === 'product').ready); assert.ok(!b.find((x) => x.id === 'waiver').ready);
  ensureReview(p).clock.started = true;
  const q = raiseModule2Questions(p, s0).find((x) => x.m2id === 'm2q-in-waiver');
  assert.equal(q.via, 'SEC');
  const s1 = createSequence(p, { subType: 'query-response', submissionType: p.sequences[0].submissionType, description: 'Reply to SEC' });
  d.sections['2.5.IN'].text = vx.india['2.5.IN'];
  placeSummary(p, s1.number, '2.5');
  assert.ok(m2QuestionStatus(p, q, s1.number).met, m2QuestionStatus(p, q, s1.number).note);
  assert.ok(secBriefing(p, s1.number).find((x) => x.id === 'waiver').ready);
});

await t('agency questions for Talmisartan, Selvanta and Glyvantra', async () => {
  const { sources: srcOf, placeSummary: place, getDoc: doc } = await import('../src/engine/module2.js');
  const tk = (p, s) => `⟦${s.id}=${s.value}⟧`;
  const run = (pid, app, write) => {
    const p = createProject({ name: 'x', productId: pid, region: 'US', appType: app, user: { id: 'u' } });
    const s0 = p.sequences[0].number; p.sequences[0].status = 'published';
    ensureReview(p).clock.started = true;
    const qs = raiseModule2Questions(p, s0);
    const s1 = createSequence(p, { subType: 'amendment', submissionType: p.sequences[0].submissionType, description: 'Response' });
    assert.ok(qs.length >= 2, pid);
    const codes = write(p, srcOf(p));
    for (const c of codes) place(p, s1.number, c);
    for (const q of qs) assert.ok(m2QuestionStatus(p, q, s1.number).met, `${pid} ${q.m2id}: ${m2QuestionStatus(p, q, s1.number).note}`);
    return qs.length;
  };
  assert.equal(run('generic-tablet', 'anda', (p, S) => {
    const d = doc(p, '2.3'), f = (id) => tk(p, S.find((x) => x.id === id));
    d.sections['2.3.P.5'].text = `Dissolution: ${f('p-diss')}, set from the reference listed drug's dissolution profile (3.2.P.5.1).`;
    d.sections['2.3.S.4'].text = `Particle size (d90): ${f('s-psd')}, controlled because it affects dissolution.`;
    const b = doc(p, '2.7.1');
    b.sections['2.7.1.2'].text = `In the fed study AGL-BE-102, the Cmax ratio was ${f('AGL-BE-102.k.cmax')}, AUC0-t ${f('AGL-BE-102.k.auct')} and AUC0-inf ${f('AGL-BE-102.k.auci')}, all within 80.00–125.00%.`;
    return ['2.3', '2.7.1'];
  }), 3);
  assert.equal(run('biosimilar-mab', 'bla-351k', (p, S) => {
    const d = doc(p, '2.3'), f = (id) => tk(p, S.find((x) => x.id === id));
    d.sections['2.3.P.8'].text = `A shelf life of ${f('p-shelf')} is proposed; store at ${f('p-storage')} (3.2.P.8.1).`;
    const sim = S.filter((x) => x.id.startsWith('sim.'));
    d.sections['2.3.SIM'].text = vx.qosB['2.3.SIM'];
    const c = doc(p, '2.5');
    c.sections['2.5.5'].text = `Immunogenicity was similar: anti-drug antibodies by day 85 in BMB-101 were ${f('BMB-101.k.ada')}, and by week 30 in BMB-301 ${f('BMB-301.k.ada')}.`;
    void sim;
    return ['2.3', '2.5'];
  }) >= 0, true);
  assert.equal(run('glv-tablet', 'nda', (p, S) => {
    const pick = (re) => S.find((x) => x.id.startsWith('GLV-12-301.T') && re.test(x.label));
    const e = doc(p, '2.7.3');
    const diffs = S.filter((x) => x.id.startsWith('GLV-12-301.T') && /Difference from placebo/.test(x.label)).slice(0, 3);
    e.sections['2.7.3.2'].text = `In GLV-12-301, HbA1c fell more with GLV-12 than with placebo at Week 26: ${diffs.map((x) => tk(p, x)).join(', ')}.`;
    const s4 = doc(p, '2.7.4');
    const cv = S.filter((x) => x.id.startsWith('GLV-12-301.T') && /infarction|ischaemia/i.test(x.label)).slice(0, 2);
    s4.sections['2.7.4.2'].text = `In GLV-12-301, one heart muscle infarction and one transient brain ischaemia were reported on 10 mg: ${cv.map((x) => tk(p, x)).join(' and ')}.`;
    void pick;
    return ['2.7.3', '2.7.4'];
  }), 2);
});

await t('Japan: sample translations for 2.2, the key 2.3 headings and 2.7.4 agree with the English', async () => {
  const ex = (await import('../src/data/m2-ostrevia.json', { with: { type: 'json' } })).default;
  const nc = (await import('../src/data/m2-nonclinical.json', { with: { type: 'json' } })).default;
  const p = proj('JP', 'nda');
  for (const [code, src, keys] of [['2.2', ex.introModel, ['2.2']], ['2.3', ex.qosModel, ['2.3.intro', '2.3.S.1', '2.3.P.1', '2.3.P.5', '2.3.P.8']], ['2.7.4', nc.drafts274, Object.keys(nc.drafts274)]]) {
    const d = getDoc(p, code);
    for (const k of keys) { d.sections[k].text = src[k]; d.sections[k].ja = sampleFor(k); assert.ok(sampleFor(k), k); }
    assert.deepEqual(japanFindings(p, d), [], code);
  }
});

console.log(`Module 2 answers: ${n} tests passed`);
