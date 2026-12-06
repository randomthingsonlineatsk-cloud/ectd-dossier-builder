// Report files from the Aggregate Report Planner: EU PSUR into 5.3.6 of an MAA; DSUR into 1.13.15 of a US IND.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createProject } from '../src/engine/model.js';
import { parseAggregateReport, importAggregateReport } from '../src/engine/aggpkg.js';

let n = 0;
const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const psur = readFileSync(new URL('./fixtures/aggregate-psur-eu.json', import.meta.url), 'utf8');
const dsur = readFileSync(new URL('./fixtures/aggregate-dsur-glv.json', import.meta.url), 'utf8');
const proj = (productId, region, appType) => createProject({ name: 'x', productId, region, appType, user: { userId: 'u-1' } });

t('parses a report file and rejects other files', () => {
  assert.equal(parseAggregateReport(psur).report.type, 'PBRER');
  assert.throws(() => parseAggregateReport('{"format":"protocol-builder/ib"}'), /not a report file/);
  assert.throws(() => parseAggregateReport({ format: 'aggregate-planner/report', schema: 9, report: {}, ectd: {}, product: {} }), /newer/);
});

t('the EU PSUR goes into 5.3.6 of an Ostrevia MAA, in a PSUR sequence, as new', () => {
  const p = proj('nce-tablet', 'EU', 'maa');
  const r = importAggregateReport(p, parseAggregateReport(psur));
  assert.equal(r.node, '5.3.6'); assert.equal(r.leaf.operation, 'new'); assert.equal(r.seq.submissionType, 'psur');
  assert.deepEqual(r.warnings, []);
  assert.equal(r.seq.aggregateReport.signedOff.role, 'EU QPPV');
});

t('the DSUR goes into 1.13.15 of a US IND; the EU and other regions refuse it', () => {
  const p = proj('nce-tablet', 'US', 'ind');
  const r = importAggregateReport(p, parseAggregateReport(dsur));
  assert.equal(r.node, '1.13.15'); assert.equal(r.seq.submissionType, 'annual-report');
  assert.ok(r.warnings.some((w) => /another product/.test(w)), 'Glyvantra report in an Ostrevia project is flagged');
  assert.throws(() => importAggregateReport(proj('nce-tablet', 'EU', 'maa'), parseAggregateReport(dsur)), /CTIS/);
  assert.throws(() => importAggregateReport(proj('nce-tablet', 'US', 'nda'), parseAggregateReport(psur)), /EU dossier/);
});

console.log(`aggpkg: ${n} passed`);
