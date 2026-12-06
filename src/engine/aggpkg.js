// Import of a periodic safety report from the Aggregate Report Planner (a separate app). Where it
// goes, as this app places periodic reports:
//   US PADER or PBRER (NDA): 5.3.6, submission type "periodic safety reports", sub-type "report";
//   US DSUR (IND annual report, 21 CFR 312.33): 1.13.15, submission type "annual report";
//   EU PSUR (PBRER format, MAA): 5.3.6, submission type "PSUR";
//   EU DSUR: not in the eCTD (the annual safety report goes through CTIS);
//   India PSUR: not in the eCTD (sent to CDSCO through its portal).
// Each period's report is a new document, never a replacement of last period's.
// Keep in step with aggregate-report-planner/src/domain/certificate.ts (reportFile, format aggregate-planner/report, schema 1).
import { createSequence, placeDoc } from './ops.js';
import { makeDoc, seqByNumber, uid } from './model.js';

export const AGG_FORMAT = 'aggregate-planner/report';
export const AGG_SCHEMA = 1;
const PRODUCT_OF = { lumiravostat: 'nce-tablet', glevantrin: 'glv-tablet' };

export function parseAggregateReport(text) {
  let d;
  try { d = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('This file is not valid JSON.'); }
  if (d?.format !== AGG_FORMAT) throw new Error('This is not a report file from the Aggregate Report Planner.');
  if (d.schema > AGG_SCHEMA) throw new Error('This report file was made by a newer version of the Aggregate Report Planner.');
  if (!d.report?.type || !d.ectd || !d.product) throw new Error('The report file has no report, product or eCTD placement.');
  return d;
}

const pagesOf = (html) => Math.max(10, Math.round(String(html ?? '').replace(/<[^>]+>/g, ' ').length / 2800));

/** Places the report in the selected draft sequence, or in a new sequence of the right type. */
export function importAggregateReport(project, rep, { seqNumber = null } = {}) {
  const warnings = [];
  const type = rep.report.type, region = rep.ectd.region;
  if (region === 'IN') throw new Error('An India PSUR goes to CDSCO through its portal, not as an eCTD sequence in this app.');
  if (type === 'DSUR' && project.region === 'EU') throw new Error('In the EU the DSUR is the annual safety report under Regulation (EU) 536/2014 and goes through CTIS, not the eCTD.');
  if (project.region !== region) throw new Error(`This ${rep.report.kind} belongs in a ${region} dossier; this project is for ${project.region}.`);
  if (type === 'DSUR' && project.appType !== 'ind') warnings.push(`A DSUR answers the IND annual report (21 CFR 312.33); this project is a ${String(project.appType).toUpperCase()}.`);
  if (type !== 'DSUR' && region === 'US' && project.appType !== 'nda') warnings.push(`Periodic safety reports belong to an approved NDA; this project is a ${String(project.appType).toUpperCase()}.`);
  if (region === 'EU' && project.appType !== 'maa') warnings.push(`An EU PSUR belongs to a marketing authorisation; this project is a ${String(project.appType).toUpperCase()}.`);
  const want = PRODUCT_OF[rep.product.inn];
  if (want && project.productId !== want) warnings.push(`The report is for ${rep.product.brand} (${rep.product.inn}); this project is another product.`);
  if (rep.review?.stage !== 'signed off') warnings.push('The report is not signed off in the planner yet.');
  if (rep.findings?.high) warnings.push(`The report still has ${rep.findings.high} high finding(s) in the planner's checks.`);

  const chosen = seqNumber ? seqByNumber(project, seqNumber) : null;
  const seq = chosen && chosen.status === 'draft' ? chosen : createSequence(project, {
    submissionType: rep.ectd.submissionType, subType: rep.ectd.subType,
    description: `${rep.report.kind}, ${rep.report.start} to ${rep.report.dataLockPoint}`,
  });
  const node = rep.ectd.node;
  const id = `arp-${uid()}`;
  project.documents[id] = makeDoc({ id, section: node, region, title: rep.ectd.title ?? rep.report.title, fileName: rep.ectd.fileName ?? `${type.toLowerCase()}-${rep.report.dataLockPoint}.pdf`, pages: pagesOf(rep.html), generated: true, content: rep.html ?? '', source: 'Aggregate Report Planner' });
  const leaf = placeDoc(project, seq.number, id, node, 'new');
  seq.aggregateReport = { importedAt: new Date().toISOString(), kind: rep.report.kind, period: { start: rep.report.start, dataLockPoint: rep.report.dataLockPoint }, signedOff: rep.review?.signoff ?? null, from: { userId: rep.userId ?? null, classId: rep.classId ?? null } };
  return { seq, leaf, node, warnings };
}
