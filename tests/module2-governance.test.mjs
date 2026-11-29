// Phase 7C: the QC source-verification report, review and approval with signatures and a
// hash-chained audit trail, and the content library.
import assert from 'node:assert/strict';
import { seedMission } from '../src/engine/missions.js';
import { getDoc, placeSummary, checkDoc } from '../src/engine/module2.js';
import { qcReport, qcCsv, qcHtml } from '../src/engine/qc.js';
import { reviewOf, submitForReview, addComment, resolveComment, completeReview, completeQc, approve, noteEdit, verifyAudit, approvedFor } from '../src/engine/approval.js';
import { library, insertBlock, editBlock, updateUse } from '../src/engine/library.js';
import { validate } from '../src/engine/validate.js';
import { createProject } from '../src/engine/model.js';
import rules from '../src/data/rules.json' with { type: 'json' };
import cl from '../src/data/m2-clinical.json' with { type: 'json' };

const user = { userId: 'u-m2g', classId: 'c-5' };
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const ost = () => createProject({ name: 'x', productId: 'nce-tablet', region: 'US', appType: 'nda', user: { id: 'u' } });
const overview = (p) => { const d = getDoc(p, '2.5'); for (const [k, v] of Object.entries(cl.overview)) d.sections[k].text = v; d.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r })); return d; };

await t('QC report: every number with its source and a pass or fail', async () => {
  const p = ost(); const d = overview(p);
  let r = qcReport(p, d);
  assert.equal(r.fail, 0); assert.ok(r.pass >= 25);
  const iga = r.rows.find((x) => x.how === 'linked' && x.value === '31.3');
  assert.match(iga.source, /HRP-301 Table 14\.2\.1/); assert.equal(iga.result, 'pass');
  d.sections['2.5.4'].text += ' In VERDANT-1, 36% of participants on 25 mg reached IGA-CHE treatment success.';
  r = qcReport(p, d);
  assert.equal(r.fail, 1); assert.match(r.rows.find((x) => x.result === 'fail').note, /not in the study's outputs/);
  assert.match(qcCsv(r).split('\r\n')[0], /QC initials/);
  assert.match(qcHtml(p, r, ''), /1 fail/);
});

await t('review and approval: each step signed, comments resolved, QC must pass, author cannot approve', async () => {
  const p = ost(); const d = overview(p);
  assert.throws(() => submitForReview(p, '2.5', d, 'Asha', 'Asha'), /full name/);
  assert.throws(() => submitForReview(p, '2.5', d, 'Asha Rao', 'Asha R'), /does not match/);
  submitForReview(p, '2.5', d, 'Asha Rao', 'Asha Rao');
  const c = addComment(p, '2.5', '2.5.4', 'Say why the cohort is small.', 'Ben Ode');
  assert.throws(() => completeReview(p, '2.5', d, 'Ben Ode', 'Ben Ode'), /still open/);
  resolveComment(p, '2.5', c.id, 'Asha Rao', 'Done in 2.5.4.');
  completeReview(p, '2.5', d, 'Ben Ode', 'Ben Ode');
  d.sections['2.5.4'].text += ' In VERDANT-1, 36% reached IGA-CHE treatment success with 25 mg.';
  assert.throws(() => completeQc(p, '2.5', d, 'Cy Tan', 'Cy Tan'), /QC cannot pass/);
  d.sections['2.5.4'].text = cl.overview['2.5.4'];
  completeQc(p, '2.5', d, 'Cy Tan', 'Cy Tan');
  assert.throws(() => approve(p, '2.5', d, 'Asha Rao', 'Asha Rao'), /author cannot approve/);
  approve(p, '2.5', d, 'Dee Ray', 'Dee Ray');
  const r = reviewOf(p, '2.5');
  assert.equal(r.stage, 'approved'); assert.equal(r.signatures.length, 4); assert.ok(approvedFor(p, '2.5', d));
  assert.equal(verifyAudit(r.audit), -1);
  r.audit[2].detail = 'changed afterwards';
  assert.equal(verifyAudit(r.audit), 2);
});

await t('an edit after a signature goes back to draft; placing an unapproved version is M2-20', async () => {
  const p = await seedMission(28, 'standard', user); const d = overview(p);
  submitForReview(p, '2.5', d, 'Asha Rao', 'Asha Rao');
  d.sections['2.5.1'].text += ' More text.';
  assert.ok(noteEdit(p, '2.5', d, 'Asha Rao'));
  assert.equal(reviewOf(p, '2.5').stage, 'draft');
  placeSummary(p, '0000', '2.5');
  assert.ok(validate(p, '0000').findings.some((f) => f.ruleId === 'M2-20'));
  const fresh = await seedMission(28, 'standard', user); const d2 = overview(fresh); placeSummary(fresh, '0000', '2.5');
  assert.ok(!validate(fresh, '0000').findings.some((f) => f.ruleId === 'M2-20'));
  assert.ok(reviewOf(p, '2.5').signatures[0].userId !== undefined && 'classId' in reviewOf(p, '2.5').signatures[0]);
  void d2;
});

await t('content library: blocks reused, a newer version or a local edit is flagged, update brings it in line', async () => {
  const p = ost(); const lib = library(p);
  assert.ok(lib.find((b) => b.id === 'blk-indication')); assert.equal(lib[0].userId, p.userId);
  const d = overview(p); d.sections['2.5.1'].text = '';
  insertBlock(p, d, '2.5.1', 'blk-indication');
  assert.ok(!checkDoc(p, d).findings.some((f) => f.code === 'B1'));
  editBlock(p, 'blk-indication', 'Ostrevia is proposed for the treatment of adults with moderate-to-severe chronic hand eczema inadequately controlled with topical corticosteroids, or when those are not advisable.', 'Asha Rao');
  assert.match(checkDoc(p, d).findings.find((f) => f.code === 'B1').message, /version 1; the library has version 2/);
  updateUse(p, d, 0);
  assert.ok(!checkDoc(p, d).findings.some((f) => f.code === 'B1'));
  d.sections['2.5.1'].text = d.sections['2.5.1'].text.replace('adults', 'grown-ups');
  assert.match(checkDoc(p, d).findings.find((f) => f.code === 'B1').message, /edited in the document/);
  for (const r of ['M2-20', 'M2-21']) assert.ok(rules.rules.some((x) => x.id === r));
});

console.log(`Module 2 governance: ${n} tests passed`);
