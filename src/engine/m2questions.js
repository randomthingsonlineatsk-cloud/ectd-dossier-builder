// Answering agency questions in Module 2 (Phase 7D). Questions in the review simulator are traced
// to the Module 2 parts they touch, and the product's Module 2 questions (an FDA information
// request, the EU Day 120 list of questions, a PMDA inquiry) are answered by placing an updated
// Module 2 document in a response sequence. A question is met when the summary placed after it
// was raised says what the question asks for.
import d7 from '../data/m2-7d.json' with { type: 'json' };
import { lifecycleState, isRetireOp, docForLeaf, sortedSequences } from './model.js';
import { m2HeadingsFor } from './lifecycle2.js';
import { sources, fieldsIn, renderText, checkDoc } from './module2.js';
import { hasTable } from './safetytables.js';
import { structuredComplete } from './brmethods.js';

export const QUESTION_KIND = d7.questionKinds;
export const m2QuestionsFor = (project) => (d7.questions[project.productId] ?? []).filter((q) => !q.regions || q.regions.includes(project.region));
export const kindLabel = (project) => QUESTION_KIND[project.region] ?? 'List of questions';

/** The Module 2 parts a review question touches. */
export function traceQuestion(q) {
  if (q.kind === 'm2') return [{ doc: q.doc, heading: q.heading }, ...(q.also ?? []).map((h) => ({ doc: q.doc, heading: h }))];
  return q.section ? m2HeadingsFor(q.section) : [];
}

/** Adds the product's Module 2 questions to the review, in the current round. The review clock must have started. */
export function raiseModule2Questions(p, seqNumber, only = null) {
  const r = p.review;
  if (!r?.clock?.started) throw new Error('Start the review first: questions come at the agency\'s question milestone.');
  const round = r.questions.reduce((m, q) => Math.max(m, q.round), 0) || 1;
  const out = [];
  for (const q of m2QuestionsFor(p)) {
    if (r.questions.some((x) => x.m2id === q.id) || (only && !only.includes(q.id))) continue;
    out.push({ id: `q-${q.id}`, n: r.questions.length + out.length + 1, round, milestone: r.clock.idx >= 0 ? (r.clock.milestoneId ?? null) : null, raisedDay: r.clock.day, raisedAfter: seqNumber, status: 'open',
      kind: 'm2', m2id: q.id, module: 'Module 2', via: q.via ?? null, doc: q.doc, heading: q.heading, also: q.also ?? [], section: q.heading, concern: q.concern, needs: q.needs, text: q.text, userId: p.userId ?? null, classId: p.classId ?? null });
  }
  r.questions.push(...out);
  return out;
}

/** The Module 2 document for q.doc in the current view after seqNumber, if it was placed after the question. */
function answeringDoc(p, q, seqNumber) {
  const e = [...lifecycleState(p, seqNumber).entries.values()].find((x) => x.status === 'current' && x.leaf.nodeCode === q.doc && !isRetireOp(x.leaf.operation));
  if (!e) return { e: null, d: null };
  const d = docForLeaf(p, e.leaf);
  const order = sortedSequences(p).map((s) => s.number);
  const after = q.raisedAfter == null || order.indexOf(e.seq) > order.indexOf(q.raisedAfter);
  return { e, d: d?.m2 && after ? d : null, earlier: d?.m2 && !after };
}

/** What a Module 2 question still needs, against a document's sections and benefit-risk. */
export function unmetNeeds(p, q, m2) {
  const out = [];
  const list = new Map(sources(p).map((s) => [s.id, s.value]));
  for (const n of q.needs ?? []) {
    const text = m2.sections?.[n.heading]?.text ?? '';
    let ok = true;
    if (n.pattern) ok = new RegExp(n.pattern, 'i').test(renderText(text));
    if (n.table) { const t = hasTable(p, m2.sections, n.table); ok = t.present && t.current; }
    if (n.fields) ok = n.fields.every((id) => fieldsIn(text).some((f) => f.id === id && list.get(id) === f.value));
    if (n.fieldsPrefix) ok = ok && fieldsIn(text).filter((f) => f.id.startsWith(n.fieldsPrefix) && list.get(f.id) === f.value).length >= (n.min ?? 1);
    if (n.structuredBR) ok = structuredComplete(p, m2.br);
    if (n.noFindings) ok = !!text.trim() && !checkDoc(p, { code: m2.code, sections: m2.sections, br: m2.br, rounding: m2.rounding, blocks: m2.blocks, jp: m2.jp }).findings.some((f) => f.heading === n.heading && n.noFindings.includes(f.code));
    if (!ok) out.push(n.say);
  }
  return out;
}

/** Was the Module 2 question answered by sequence seqNumber? Returns { met, note }. */
export function m2QuestionStatus(p, q, seqNumber) {
  const { d, earlier } = answeringDoc(p, q, seqNumber);
  if (!d) return { met: false, note: earlier ? `${q.doc} in the dossier was placed before the question: place the updated ${q.doc} in the response.` : `No updated ${q.doc} is in the response.` };
  const left = unmetNeeds(p, q, d.m2);
  return left.length ? { met: false, note: left.join(' ') } : { met: true, note: `Answered in ${q.doc} version ${d.m2.version}.` };
}

/** The response text for a Module 2 question: where the answer is and what the new text says. */
export function m2ResponseText(p, q, seqNumber) {
  const { d } = answeringDoc(p, q, seqNumber);
  const head = d?.m2?.sections?.[q.heading]?.text ?? '';
  const quote = renderText(head).split('\n')[0].slice(0, 320);
  return `${q.doc} has been updated${d ? ` (version ${d.m2.version})` : ''}; see ${[q.heading, ...(q.also ?? [])].join(' and ')}.${quote ? ` The revised text reads: "${quote}${quote.length >= 320 ? '…' : ''}"` : ''}`;
}

/** A response sequence by region convention (as in the review simulator). */
export function responseLike(p, seq) {
  if (p.region === 'EU') return seq.subType === 'response';
  if (p.region === 'IN') return seq.subType === 'query-response';
  if (p.region === 'JP') return sortedSequences(p)[0]?.id !== seq.id;
  return seq.subType === 'amendment';
}
/** Validator (M2-23): a response sequence that leaves an open Module 2 question without the updated document. */
export function questionFindings(p, seqNumber, isResponse) {
  if (!isResponse) return [];
  const qs = (p.review?.questions ?? []).filter((q) => q.kind === 'm2' && q.status !== 'resolved');
  return qs.map((q) => ({ q, s: m2QuestionStatus(p, q, seqNumber) })).filter((x) => !x.s.met).map(({ q, s }) => ({ rule: 'M2-23', key: `q:${q.m2id}`, node: q.doc, message: `Question ${q.n} (${q.heading}) is not answered in Module 2: ${s.note}` }));
}
