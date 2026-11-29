// Module 2 links (Phase 7A): every link a Module 2 document makes (each linked field and each
// cross-reference in the text), resolved against the current view: its target leaf, the named
// destination in the target PDF (a table, a specification, a study), and whether the target was
// replaced after the summary was written.
import { lifecycleState, docForLeaf, isRetireOp } from './model.js';
import { sources, fieldsIn, headingsFor, fieldCurrent } from './module2.js';
import { studyData } from './clinical.js';

// Named destinations a document holds: set on the document, or for a study report the titles of
// the study's output tables ("Table 14.2.1"), its protocol and its key results. Unknown otherwise.
export function destinationsOf(project, doc) {
  if (!doc) return null;
  if (Array.isArray(doc.destinations)) return doc.destinations;
  const study = doc.study ?? /\b([A-Z]{2,4}-\d{3}(?:-\d{3})?)\b/.exec(doc.title ?? '')?.[1];
  if (study && doc.section?.startsWith('5.3')) {
    const d = studyData(project, study);
    if (d) return [...d.outputs.map((o) => o.title.replace(/:.*/, '')), 'Protocol', 'Key results'];
  }
  return null;
}

const plain = (t) => (t ?? '').replace(/⟦[^⟧]*⟧/g, ' ');
const XREF = /\b(3\.2\.[SPAR](?:\.\d+){0,2}|4\.2(?:\.\d+){1,3}|4\.3|5\.3\.\d(?:\.\d)?|5\.[24]|2\.[4-7](?:\.\d){0,2})\b/g;

/** Every link of a Module 2 document, with its status in the current view after `viewSeq`.
 *  placedSeq: the sequence the document was placed in (for "target replaced since"). */
export function linkMap(project, doc, viewSeq, placedSeq = null) {
  const list = sources(project);
  const current = viewSeq ? [...lifecycleState(project, viewSeq).entries.values()] : [];
  const at = (code) => current.filter((e) => e.leaf.nodeCode === code);
  const out = [];
  const heads = Object.fromEntries(headingsFor(project, doc.code).map((h) => [h.code, h.title]));
  for (const [hcode, sec] of Object.entries(doc.sections ?? {})) {
    if (sec.na) continue;
    for (const f of fieldsIn(sec.text ?? '')) {
      const s = list.find((x) => x.id === f.id);
      out.push({ kind: 'field', heading: hcode, headingTitle: heads[hcode] ?? hcode, id: f.id, label: s?.label ?? f.id, value: f.value, leaf: s?.leaf ?? null, dest: s?.dest ?? null, study: s?.study ?? null, sourceKind: s?.kind ?? 'module3', stale: !s || !fieldCurrent(s, f, doc.rounding) });
    }
    for (const m of plain(sec.text).matchAll(XREF)) if (m[1] !== doc.code && !m[1].startsWith(`${doc.code}.`)) out.push({ kind: 'xref', heading: hcode, headingTitle: heads[hcode] ?? hcode, leaf: m[1], label: `Cross-reference to ${m[1]}` });
  }
  // de-duplicate cross-references by heading and target
  const seen = new Set();
  const links = out.filter((l) => { if (l.kind !== 'xref') return true; const k = `${l.heading}|${l.leaf}`; if (seen.has(k)) return false; seen.add(k); return true; });
  for (const l of links) {
    if (!l.leaf) { l.status = 'no-source'; continue; }
    const es = at(l.leaf).filter((e) => e.status === 'current' && !isRetireOp(e.leaf.operation));
    // a cross-reference to a heading is satisfied by any leaf under it
    const under = l.kind === 'xref' ? current.filter((e) => e.status === 'current' && !isRetireOp(e.leaf.operation) && (e.leaf.nodeCode === l.leaf || e.leaf.nodeCode.startsWith(`${l.leaf}.`))) : es;
    if (!viewSeq) { l.status = 'unplaced'; continue; }
    if (!under.length) { l.status = at(l.leaf).some((e) => /delete/.test(e.status)) ? 'deleted' : 'missing'; continue; }
    // the target document: for a study's output, the report of that study
    const docs = under.map((e) => ({ e, d: docForLeaf(project, e.leaf) }));
    const pick = (l.study && docs.find((x) => x.d?.study === l.study || x.d?.title?.includes(l.study))) || docs[0];
    l.target = { seq: pick.e.seq, title: pick.d?.title ?? pick.e.leaf.title, docId: pick.d?.id };
    if (l.kind === 'field' && l.dest && l.sourceKind !== 'pool') {
      const dests = destinationsOf(project, pick.d);
      if (dests && !dests.some((x) => x === l.dest || x.startsWith(l.dest))) { l.status = 'no-destination'; l.dests = dests; continue; }
    }
    if (placedSeq && under.some((e) => e.seq > placedSeq && e.leaf.operation === 'replace')) { l.status = 'replaced'; continue; }
    l.status = l.stale ? 'stale' : 'ok';
  }
  return links;
}

export const LINK_STATUS = {
  ok: ['ok', 'Works'], stale: ['medium', 'Value out of date'], replaced: ['medium', 'Target replaced since'], 'no-destination': ['high', 'Destination missing'],
  missing: ['high', 'Target missing'], deleted: ['high', 'Target deleted'], 'no-source': ['high', 'Source not found'], unplaced: ['', 'Not placed yet'],
};

/** Validator findings for a placed Module 2 document (rules M2-15 to M2-18). */
export function linkFindings(project, doc, seqNumber, placedSeq) {
  const m2 = doc.m2; if (!m2) return [];
  const links = linkMap(project, { code: m2.code, sections: m2.sections, rounding: m2.rounding }, seqNumber, placedSeq);
  const f = [];
  for (const l of links) {
    if (l.status === 'no-destination') f.push({ rule: 'M2-15', key: `${l.heading}:${l.id}`, message: `${l.label} points to "${l.dest}", which is not in ${l.target?.title ?? l.leaf}.` });
    if (l.status === 'replaced') f.push({ rule: 'M2-16', key: `${l.heading}:${l.id ?? l.leaf}`, message: `${l.kind === 'field' ? l.label : l.label} goes to ${l.leaf}, which was replaced after this summary was placed: the link works, but check the claim.` });
  }
  if (m2.code === '2.7.3') for (const l of links.filter((x) => x.kind === 'field' && x.leaf && !/^5\./.test(x.leaf))) f.push({ rule: 'M2-17', key: `out:${l.id}`, message: `An efficacy claim in 2.7.3 (${l.label}) links to ${l.leaf}, outside Module 5.` });
  if (m2.code === '2.5' && !links.some((l) => /^2\.7(\.|$)/.test(l.leaf ?? ''))) f.push({ rule: 'M2-18', key: '2.5:2.7', message: '2.5 does not link to the 2.7 summaries it interprets. Refer to 2.7.3 and 2.7.4 where the overview draws on them.' });
  return f;
}

/** M2-19: each reference listed in 2.5.7 or 2.7.5 has its copy in 5.4 (a collective "Literature
 *  References" document counts for all of them). */
export function referenceCopyFindings(project, doc, seqNumber) {
  const m2 = doc.m2; if (!m2 || !['2.5', '2.7.5'].includes(m2.code)) return [];
  const list = m2.sections[m2.code === '2.5' ? '2.5.7' : '2.7.5'];
  if (!list || list.na) return [];
  const refs = String(list.text ?? '').split('\n').map((l) => /^\s*\[?(\d+)[\].]\s*(.+)$/.exec(l)).filter(Boolean).map((m) => ({ n: m[1], text: m[2], author: /^([A-Z][A-Za-z'-]+)/.exec(m[2].replace(/^(Sample|Example)\s+Author\s+/, ''))?.[1] ?? m[2].split(/[ ,.]/)[0] }));
  if (!refs.length) return [];
  const in54 = [...lifecycleState(project, seqNumber).entries.values()].filter((e) => e.status === 'current' && e.leaf.nodeCode.startsWith('5.4') && !isRetireOp(e.leaf.operation)).map((e) => docForLeaf(project, e.leaf)?.title ?? e.leaf.title ?? '');
  if (in54.some((t) => /literature references/i.test(t))) return [];
  return refs.filter((r) => !in54.some((t) => t.toLowerCase().includes(r.author.toLowerCase()) || t.toLowerCase().includes(r.text.slice(0, 30).toLowerCase()))).map((r) => ({ rule: 'M2-19', key: `ref:${m2.code}:${r.n}`, message: `Reference ${r.n} in ${m2.code === '2.5' ? '2.5.7' : '2.7.5'} (${r.text.slice(0, 60)}${r.text.length > 60 ? '…' : ''}) has no copy in 5.4.` }));
}
