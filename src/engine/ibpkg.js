// Import of an Investigator's Brochure from the Protocol Builder (a separate app). The IB goes into
// 1.14.4.1 of a US IND sequence (21 CFR 312.23(a)(5)). A new edition replaces the IB leaf that is
// current in 1.14.4.1, so the lifecycle shows edition 3 replaced by edition 4; a first IB is "new".
// Keep in step with protocol-builder/src/domain/ibconnect.ts (ibFile, format protocol-builder/ib, schema 1).
import { createSequence, placeDoc } from './ops.js';
import { makeDoc, seqByNumber, uid, currentLeaves } from './model.js';

export const IB_FILE_FORMAT = 'protocol-builder/ib';
export const IB_FILE_SCHEMA = 1;
export const IB_NODE = '1.14.4.1';

export function parseIbFile(text) {
  let d;
  try { d = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('This file is not valid JSON.'); }
  if (d?.format !== IB_FILE_FORMAT) throw new Error("This is not an Investigator's Brochure file from the Protocol Builder.");
  if (d.schema > IB_FILE_SCHEMA) throw new Error('This IB file was made by a newer version of the Protocol Builder.');
  if (!d.edition || !d.product) throw new Error('The IB file has no product or edition.');
  return d;
}

const pagesOf = (html) => Math.max(8, Math.round(String(html ?? '').replace(/<[^>]+>/g, ' ').length / 2800));

// Places the IB in the selected draft sequence, or in a new IND amendment (information amendment,
// 21 CFR 312.31) when the selected sequence is published. Returns the sequence, the leaf and warnings.
export function importIbFile(project, ib, { seqNumber = null } = {}) {
  const warnings = [];
  if (project.region !== 'US') throw new Error(`An IB file goes into US Module 1.14.4.1; this project is for ${project.region}.`);
  if (project.appType !== 'ind') warnings.push(`This project is a ${String(project.appType).toUpperCase()}, not an IND; 1.14.4.1 is an IND place.`);
  if (ib.basis?.kind === 'smpc') warnings.push(`The product is authorised and its trial uses SmPC version ${ib.basis.version ?? '?'} in place of an IB; the file is placed as the IB document all the same.`);
  if (ib.findings?.high) warnings.push(`The IB still has ${ib.findings.high} high finding(s) in the Protocol Builder's checks.`);
  if (ib.citedBy?.edition != null && ib.citedBy.edition !== ib.edition) warnings.push(`The protocol ${ib.citedBy.protocol ?? ''} cites IB edition ${ib.citedBy.edition}, not edition ${ib.edition}.`.replace('  ', ' '));

  const chosen = seqNumber ? seqByNumber(project, seqNumber) : null;
  // only a leaf in a published sequence can be the target of a replace
  const published = new Set(project.sequences.filter((s) => s.status === 'published').map((s) => s.number));
  const prior = currentLeaves(project).filter((e) => e.leaf.nodeCode === IB_NODE && published.has(e.seq));
  const seq = chosen && chosen.status === 'draft' ? chosen : createSequence(project, {
    // US regional: every submission to an IND is submission type "original-application"; later ones are sub-type "amendment"
    submissionType: 'original-application',
    subType: published.size ? 'amendment' : 'application',
    description: `Investigator's Brochure, edition ${ib.edition}`,
  });

  const id = `pb-${uid()}`;
  const title = ib.ectd?.title ?? `Investigator's Brochure - ${ib.product.name} (Edition ${ib.edition})`;
  project.documents[id] = makeDoc({ id, section: IB_NODE, region: 'US', title, fileName: ib.ectd?.fileName ?? `investigators-brochure-edition-${ib.edition}.pdf`, pages: pagesOf(ib.html), generated: true, content: ib.html ?? '', source: 'Protocol Builder' });
  const target = prior.at(-1);
  if (prior.length > 1) warnings.push(`${prior.length} IB documents are current in 1.14.4.1; the newest one is replaced.`);
  const leaf = target
    ? placeDoc(project, seq.number, id, IB_NODE, 'replace', { seq: target.seq, leafId: target.leaf.id })
    : placeDoc(project, seq.number, id, IB_NODE, 'new');
  seq.ibFile = { importedAt: new Date().toISOString(), product: ib.product.name, edition: ib.edition, released: ib.releaseDate ?? null, replaces: target ? { seq: target.seq, title: target.leaf.title } : null, from: { userId: ib.learner?.userId ?? null, classId: ib.learner?.classId ?? null } };
  return { seq, leaf, operation: target ? 'replace' : 'new', replaced: target ? target.leaf.title : null, warnings };
}
