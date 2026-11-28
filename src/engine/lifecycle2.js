// Module 2 over the lifecycle (Phase 6E): which written summaries a change or new data touches,
// the source values that follow a replaced Module 3 leaf, data cuts of a study's outputs, and the
// change summary a replaced Module 2 document must carry.
import cuts from '../data/clinical/hrp-303-cuts.json' with { type: 'json' };
import { sortedSequences, lifecycleState, docForLeaf, isRetireOp } from './model.js';

export const DATACUTS = { [cuts.study]: cuts.cuts };
export const latestSeq = (project) => sortedSequences(project).at(-1)?.number ?? null;

/** Facts restated by a document that replaced a Module 3 leaf, in the current view. A source whose
 *  leaf was replaced follows the new document: a field linked to the old value goes stale. */
export function replacedFacts(project) {
  const n = latestSeq(project); if (!n) return {};
  const out = {};
  for (const e of lifecycleState(project, n).entries.values()) {
    if (e.status !== 'current' || e.leaf.operation !== 'replace') continue;
    const d = docForLeaf(project, e.leaf);
    for (const [k, v] of Object.entries(d?.factOverrides ?? {})) out[`${e.leaf.nodeCode}|${k}`] = { value: v, seq: e.seq, docId: d.id };
  }
  return out;
}

// ---------------------------------------------------------------- data cuts
/** Applies a data cut: the study's outputs become the cut's (the import date and cut are kept). */
export function applyDataCut(project, studyId, cutId) {
  const c = DATACUTS[studyId]?.[cutId];
  if (!c) throw new Error(`There is no ${cutId} data cut for ${studyId}.`);
  project.clinical ??= { studies: {} }; project.clinical.studies ??= {};
  const prev = project.clinical.studies[studyId];
  project.clinical.studies[studyId] = { ...structuredClone(c), dataCut: { id: cutId, label: c.cut, previous: prev?.dataCut?.id ?? null, at: new Date().toISOString() }, importedAt: new Date().toISOString(), userId: project.userId, classId: project.classId ?? null };
  return { study: studyId, cut: c.cut, previous: prev?.dataCut?.label ?? null };
}
export const dataCutsFor = (project) => Object.entries(DATACUTS).map(([id, list]) => ({ id, list: Object.entries(list).map(([k, v]) => ({ id: k, label: v.cut })), current: project.clinical?.studies?.[id]?.dataCut ?? null }));

// ---------------------------------------------------------------- what a change touches
// A Module 3 heading maps to the QOS heading that summarises it; Module 4 to 2.4 and 2.6; Module 5 to 2.5 and 2.7.
export function m2HeadingsFor(code) {
  let m = /^3\.2\.([SP])\.(\d+)/.exec(code);
  if (m) return [{ doc: '2.3', heading: `2.3.${m[1]}.${m[2]}` }];
  if (code.startsWith('3.2.A')) return [{ doc: '2.3', heading: '2.3.A' }];
  if (code.startsWith('3.2.R')) return [{ doc: '2.3', heading: '2.3.R' }];
  m = /^4\.2\.(\d)/.exec(code);
  if (m) return [{ doc: '2.4', heading: `2.4.${Number(m[1]) + 1}` }, { doc: `2.6.${Number(m[1]) * 2}`, heading: null }];
  if (/^5\.3\.1/.test(code)) return [{ doc: '2.7.1', heading: null }, { doc: '2.5', heading: '2.5.2' }];
  if (/^5\.3\.[34]/.test(code)) return [{ doc: '2.7.2', heading: null }, { doc: '2.5', heading: '2.5.3' }];
  if (/^5\.3\.5/.test(code)) return [{ doc: '2.7.3', heading: null }, { doc: '2.7.4', heading: null }, { doc: '2.5', heading: '2.5.4' }, { doc: '2.5', heading: '2.5.5' }];
  return [];
}
/** The Module 2 parts a sequence's change touches (from its change package and its Module 3 to 5
 *  leaves), and the parts a data cut touches (2.7.4, 2.5.5 and 2.5.6), with why. */
export function m2Impact(project, seqNumber) {
  const seq = sortedSequences(project).find((s) => s.number === seqNumber);
  const out = new Map();
  const add = (x, why) => { const k = `${x.doc}|${x.heading ?? ''}`; const cur = out.get(k) ?? { ...x, why: [] }; if (!cur.why.includes(why)) cur.why.push(why); out.set(k, cur); };
  for (const t of seq?.changePackage?.todo ?? []) for (const x of m2HeadingsFor(t.code)) add(x, `${t.label} (${t.code}, ${t.operation})`);
  for (const l of seq?.leaves ?? []) if (/^[345]\./.test(l.nodeCode) && !isRetireOp(l.operation)) for (const x of m2HeadingsFor(l.nodeCode)) add(x, `${l.operation} ${l.nodeCode} ${l.title ?? ''}`.trim());
  for (const [id, s] of Object.entries(project.clinical?.studies ?? {})) if (s.dataCut?.previous) for (const x of [{ doc: '2.7.4', heading: null }, { doc: '2.5', heading: '2.5.5' }, { doc: '2.5', heading: '2.5.6.3' }]) add(x, `${id}: new data cut at ${s.dataCut.label}`);
  return [...out.values()];
}

/** A Module 2 document placed again over one in an earlier sequence must say what changed. */
export function replacesEarlier(project, seqNumber, code) {
  for (const e of lifecycleState(project, seqNumber).entries.values()) if (e.status === 'current' && e.leaf.nodeCode === code && e.seq !== seqNumber) return true;
  return false;
}
export const changeSummaryOk = (project, m2) => (m2?.changeSummary ?? '').trim().split(/\s+/).filter(Boolean).length >= 8 || (['EU', 'CH'].includes(project.region) && !!m2?.trackedCopy);
