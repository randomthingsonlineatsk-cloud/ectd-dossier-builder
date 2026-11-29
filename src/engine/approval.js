// Review and approval of Module 2 documents (Phase 7C), as authoring teams run it: draft, review
// with comments, QC against the sources, approval. Each step is signed (name, meaning, time, and a
// hash of the content signed), and every action goes into a hash-chained audit trail, in the style
// of 21 CFR Part 11. Editing a document after any signature sends it back to draft.
import { sha256 } from './sha256.js';
import { checkDoc } from './module2.js';
import { qcReport } from './qc.js';

export const STAGES = [
  { id: 'draft', label: 'Draft' }, { id: 'review', label: 'In review' }, { id: 'qc', label: 'In QC' }, { id: 'approval', label: 'Awaiting approval' }, { id: 'approved', label: 'Approved' },
];
export const MEANING = {
  author: 'I am the author of this version and submit it for review.',
  reviewer: 'I have reviewed this version and my comments are resolved.',
  qc: 'I have checked every number in this version against its source.',
  approver: 'I approve this version for submission.',
};
export const contentHash = (doc) => sha256(JSON.stringify({ s: doc.sections, br: doc.br ?? null, r: doc.rounding ?? 'source' }));
export function reviewOf(project, code) {
  project.module2 ??= { docs: {} }; project.module2.review ??= {};
  return (project.module2.review[code] ??= { stage: 'draft', comments: [], signatures: [], audit: [] });
}
export const peekReview = (project, code) => project.module2?.review?.[code] ?? { stage: 'draft', comments: [], signatures: [], audit: [] };

function log(project, code, user, action, detail) {
  const r = reviewOf(project, code);
  const prev = r.audit.at(-1)?.hash ?? 'GENESIS';
  const e = { n: r.audit.length + 1, at: new Date().toISOString(), user: user || 'unknown', action, detail, prev };
  e.hash = sha256(`${e.prev}|${e.n}|${e.at}|${e.user}|${e.action}|${e.detail}`);
  r.audit.push(e);
  project.module2.reviewOn = true;
  return e;
}
/** The first audit entry whose hash does not match (a record changed after it was written), or -1. */
export function verifyAudit(entries) {
  let prev = 'GENESIS';
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.prev !== prev || e.hash !== sha256(`${e.prev}|${e.n}|${e.at}|${e.user}|${e.action}|${e.detail}`)) return i;
    prev = e.hash;
  }
  return -1;
}
function sign(project, code, doc, role, name, confirm) {
  if (!name?.trim() || name.trim().split(/\s+/).length < 2) throw new Error('Type your full name to sign.');
  if (confirm !== undefined && confirm.trim() !== name.trim()) throw new Error('The name typed to confirm the signature does not match.');
  const r = reviewOf(project, code);
  const s = { role, name: name.trim(), meaning: MEANING[role], at: new Date().toISOString(), contentHash: contentHash(doc), userId: project.userId ?? null, classId: project.classId ?? null };
  r.signatures.push(s);
  log(project, code, s.name, `signed as ${role}`, `${MEANING[role]} Content ${s.contentHash.slice(0, 12)}`);
  return s;
}
const need = (r, stage) => { if (r.stage !== stage) throw new Error(`This step needs the document ${STAGES.find((s) => s.id === stage).label.toLowerCase()}; it is ${STAGES.find((s) => s.id === r.stage).label.toLowerCase()}.`); };

export function submitForReview(project, code, doc, name, confirm) {
  const r = reviewOf(project, code); need(r, 'draft');
  sign(project, code, doc, 'author', name, confirm); r.stage = 'review';
  log(project, code, name, 'submitted for review', `${code} version for review`);
}
export function addComment(project, code, heading, text, name) {
  if (!text?.trim()) throw new Error('Write the comment.');
  const r = reviewOf(project, code);
  const c = { id: `c${r.comments.length + 1}`, heading, text: text.trim(), by: name?.trim() || 'Reviewer', at: new Date().toISOString(), resolved: false };
  r.comments.push(c); log(project, code, c.by, 'commented', `${heading}: ${c.text.slice(0, 200)}`);
  return c;
}
export function resolveComment(project, code, id, name, reply = '') {
  const r = reviewOf(project, code); const c = r.comments.find((x) => x.id === id);
  if (!c) throw new Error('Comment not found.');
  Object.assign(c, { resolved: true, resolvedBy: name?.trim() || 'Author', resolvedAt: new Date().toISOString(), reply });
  log(project, code, c.resolvedBy, 'resolved a comment', `${id}${reply ? `: ${reply.slice(0, 200)}` : ''}`);
}
export function completeReview(project, code, doc, name, confirm) {
  const r = reviewOf(project, code); need(r, 'review');
  const open = r.comments.filter((c) => !c.resolved).length;
  if (open) throw new Error(`${open} comment${open > 1 ? 's are' : ' is'} still open.`);
  sign(project, code, doc, 'reviewer', name, confirm); r.stage = 'qc';
}
export function completeQc(project, code, doc, name, confirm) {
  const r = reviewOf(project, code); need(r, 'qc');
  const q = qcReport(project, doc);
  if (q.fail || q.errors) throw new Error(`QC cannot pass: ${q.fail} number${q.fail === 1 ? '' : 's'} fail against the source and ${q.errors} claim error${q.errors === 1 ? '' : 's'} remain.`);
  sign(project, code, doc, 'qc', name, confirm); r.stage = 'approval';
  log(project, code, name, 'QC passed', `${q.pass} numbers verified, ${q.unverified} checked by hand`);
}
export function approve(project, code, doc, name, confirm) {
  const r = reviewOf(project, code); need(r, 'approval');
  if (checkDoc(project, doc).errors.length) throw new Error('The document has claim errors.');
  if (r.signatures.some((s) => s.role !== 'approver' && s.name === name.trim() && s.role === 'author')) throw new Error('The author cannot approve their own document.');
  sign(project, code, doc, 'approver', name, confirm); r.stage = 'approved';
}
/** Called when the document changes: after any signature it goes back to draft. */
export function noteEdit(project, code, doc, name) {
  const r = project.module2?.review?.[code]; if (!r || r.stage === 'draft') return false;
  const last = r.signatures.at(-1);
  if (last && last.contentHash === contentHash(doc)) return false;
  const was = r.stage; r.stage = 'draft';
  log(project, code, name, 'edited', `Changed while ${STAGES.find((s) => s.id === was).label.toLowerCase()}: back to draft; earlier signatures do not cover this version`);
  return true;
}
/** Is this content the approved content? */
export function approvedFor(project, code, doc) {
  const r = project.module2?.review?.[code];
  const a = r?.signatures.filter((s) => s.role === 'approver').at(-1);
  return !!a && r.stage === 'approved' && a.contentHash === contentHash(doc);
}
export function auditCsv(code, r) {
  const q = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  return ['#,Time (UTC),User,Action,Detail,Previous hash,Hash', ...r.audit.map((e) => [e.n, e.at, e.user, e.action, e.detail, e.prev, e.hash].map(q).join(','))].join('\r\n');
}
