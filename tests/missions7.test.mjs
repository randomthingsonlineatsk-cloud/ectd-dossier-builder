// Phase 7 missions 38 to 41: seeded with their problems, scored low at the start and 100 when solved.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setFontLoader } from '../src/engine/pdfgen.js';
import { seedMission, evaluateMission, missionById } from '../src/engine/missions.js';
import { publishWithFiles, placeDoc, addCoverLetter } from '../src/engine/ops.js';
import { placeSummary, sources } from '../src/engine/module2.js';
import { insertSafetyTable } from '../src/engine/safetytables.js';
import { prefillFda, FDA } from '../src/engine/brmethods.js';
import { sampleFor } from '../src/engine/japan2.js';
import { seqByNumber } from '../src/engine/model.js';
import vx from '../src/data/m2-variants.json' with { type: 'json' };
import cl from '../src/data/m2-clinical.json' with { type: 'json' };

setFontLoader(async () => fs.readFileSync(new URL('../src/assets/fonts/public-sans-latin-400.ttf', import.meta.url)));
const user = { userId: 'u-m7', classId: 'c-7' };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const quiz = (p, id) => { for (const q of missionById(id).quiz) p.mission.answers[q.id] = q.answer; };
const failed = (ev) => ev.checks.filter((c) => !c.ok).map((c) => c.id);
const tok = (p, id) => { const s = sources(p).find((x) => x.id === id); return `⟦${id}=${s.value}⟧`; };
const SUMMARY = 'Updated in answer to the agency questions; see the headings named in the response.';

await t('mission 38: four Module 2 questions answered in the amendment', async () => {
  const p = await seedMission(38, 'standard', user);
  assert.equal(p.review.questions.filter((q) => q.kind === 'm2').length, 4);
  assert.ok(evaluateMission(p).score < 50);
  const d = p.module2.docs['2.5'];
  d.sections['2.5.5'].text += ' At the 52-week data cut of the extension study HRP-303, deep vein thrombosis was reported on lumiravostat (2.7.4).';
  d.sections['2.5.6.3'].text += ' The deep vein thrombosis cases in HRP-303 confirm thrombosis as a risk to manage through the label.';
  prefillFda(d);
  for (const r of FDA.rows) d.br.fda[r.id].conclusion = 'The reasons are set out in the overview and are fictional for training.';
  d.br.fda.benefit.evidence += ' The cohorts are small and the size of the effect is uncertain.';
  const d4 = p.module2.docs['2.7.4'];
  insertSafetyTable(p, d4, 'exposure', p.module2.pools[0].id); insertSafetyTable(p, d4, 'ae', p.module2.pools[0].id);
  p.module2.docs['2.3'].sections['2.3.P.8'].text = `A shelf life of ${tok(p, 'p-shelf')} is proposed. Store at ${tok(p, 'p-storage')} (3.2.P.8.1).`;
  for (const c of ['2.3', '2.5', '2.7.4']) { p.module2.docs[c].changeSummary = SUMMARY; placeSummary(p, '0001', c); }
  quiz(p, 38); await publishWithFiles(p, '0001');
  const ev = evaluateMission(p);
  assert.deepEqual(failed(ev), []); assert.equal(ev.score, 100);
});

await t('mission 39: the Japanese 2.5 completed and corrected', async () => {
  const p = await seedMission(39, 'standard', user);
  const s0 = p.sequences[0].number;
  const ev0 = evaluateMission(p);
  assert.ok(failed(ev0).includes('translated') && failed(ev0).includes('agree'));
  const d = p.module2.docs['2.5'];
  for (const k of Object.keys(cl.overview)) d.sections[k].ja = sampleFor(k);
  placeSummary(p, s0, '2.5');
  quiz(p, 39); await publishWithFiles(p, s0);
  const ev = evaluateMission(p);
  assert.deepEqual(failed(ev), []); assert.equal(ev.score, 100);
});

await t('mission 40: the SEC answered and the briefing complete', async () => {
  const p = await seedMission(40, 'standard', user);
  assert.deepEqual(p.review.questions.map((q) => q.m2id), ['m2q-in-waiver']);
  assert.ok(failed(evaluateMission(p)).includes('briefing'));
  const d = p.module2.docs['2.5'];
  d.sections['2.5.IN'].text = vx.india['2.5.IN'];
  d.changeSummary = 'Adds 2.5.IN, the case for waiving the local clinical trial, as the committee asked.';
  placeSummary(p, '0001', '2.5');
  const status = Object.values(p.documents).find((x) => x.section === 'in:1.5' && !x.decoy);
  placeDoc(p, '0001', status.id, 'in:1.5');
  quiz(p, 40); await publishWithFiles(p, '0001');
  const ev = evaluateMission(p);
  assert.deepEqual(failed(ev), []); assert.equal(ev.score, 100);
});

await t('mission 41: routed to the IND Division', async () => {
  const p = await seedMission(41, 'standard', user);
  const v0 = evaluateMission(p);
  assert.ok(failed(v0).includes('status') && failed(v0).includes('letter'));
  Object.assign(p.settings.in, { approvedAbroad: 'no', gctIndian: 'yes' });
  const seq = seqByNumber(p, '0000');
  seq.leaves = seq.leaves.filter((l) => l.nodeCode !== 'in:1.1');
  addCoverLetter(p, '0000');
  quiz(p, 41); await publishWithFiles(p, '0000');
  const ev = evaluateMission(p);
  assert.deepEqual(failed(ev), []); assert.equal(ev.score, 100);
});

console.log(`Phase 7 missions: ${n} tests passed`);
