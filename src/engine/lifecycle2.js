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

// ---------------------------------------------------------------- label follow-through
// A data cut that adds an adverse event, or moves a key risk into another frequency band, changes
// what the label should say. The change goes to the Labelling Workbench as a labelling signal in the
// format it already imports from pharmacovigilance apps (pv-app/labelling-signal, schema 1).
import { PRODUCTS } from './model.js';
import { bandOf } from './benefitrisk.js';
const aeRows = (outputs) => { const o = outputs.find((x) => /adverse events/i.test(x.title) && x.display); if (!o) return { head: [], rows: [] }; return { head: o.display.head, rows: o.display.rows.filter((r) => r.indent === 1) }; };
const pctOf = (t) => { const m = /\((\d+(?:\.\d+)?)\)/.exec(t ?? ''); return m ? Number(m[1]) : (String(t).trim() === '0' ? 0 : null); };
const nOf = (t) => parseInt(String(t ?? '0'), 10) || 0;
export function cutRiskChanges(project) {
  const out = [];
  const label = PRODUCTS[project.productId]?.proposedLabel;
  for (const [id, s] of Object.entries(project.clinical?.studies ?? {})) {
    const prevId = s.dataCut?.previous; if (!prevId) continue;
    const before = aeRows(DATACUTS[id]?.[prevId]?.outputs ?? []), after = aeRows(s.outputs ?? []);
    const arms = after.head.slice(0, -1).map((h) => h.replace(/\s*\(N=.*$/, ''));
    for (const r of after.rows) {
      const old = before.rows.find((x) => x.label === r.label);
      arms.forEach((arm, i) => {
        const n1 = nOf(r.cells[i]?.text), n0 = nOf(old?.cells[i]?.text), p1 = pctOf(r.cells[i]?.text), p0 = old ? pctOf(old.cells[i]?.text) : 0;
        const isNew = n1 > 0 && n0 === 0, moved = p0 != null && p1 != null && n0 > 0 && bandOf(p0) !== bandOf(p1);
        if (!isNew && !moved) return;
        const warning = label?.warnings.find((w) => r.label.toLowerCase().includes(w.toLowerCase().replace(/s$/, '')) || w.toLowerCase().includes(r.label.toLowerCase()));
        out.push({ study: id, cut: s.dataCut.label, term: r.label, arm, before: old?.cells[i]?.text ?? '0', after: r.cells[i]?.text, isNew, band: bandOf(p1), warning: warning ?? null, kind: warning ? 'warning' : 'adr', inLabel: !!warning || !!label?.adverseReactions.some((a) => a.term.toLowerCase() === r.label.toLowerCase()) });
      });
    }
  }
  return out;
}
export function labellingSignal(project, change) {
  const prod = PRODUCTS[project.productId]?.product ?? {};
  const nN = /^(\d+)/.exec(change.after)?.[1];
  const total = /N=(\d+)/.exec((project.clinical.studies[change.study].outputs.find((x) => /adverse events/i.test(x.title))?.display.head ?? []).find((h) => h.startsWith(change.arm)) ?? '')?.[1];
  const wording = change.kind === 'warning'
    ? `${change.term} has been reported in patients treated with ${prod.brandName ?? 'the product'} (${change.study}, data cut at ${change.cut}). ${change.warning} is already a warning; update its text with the new case or cases and the rate.`
    : change.inLabel
      ? `Update the frequency of ${change.term.toLowerCase()} in the adverse reactions: ${nN} of ${total} participants on ${change.arm} (${change.study}, data cut at ${change.cut}), now ${change.band}.`
      : `Add ${change.term.toLowerCase()} to the adverse reactions: reported in ${nN} of ${total} participants on ${change.arm} (${change.study}, data cut at ${change.cut}), ${change.band}.`;
  return {
    kind: 'pv-app/labelling-signal', schema: 1, createdAt: new Date().toISOString(),
    source: { app: 'eCTD Dossier Builder (Module 2 Summary Writer)', reason: `New data cut of ${change.study}` }, userId: project.userId ?? null, classId: project.classId ?? null,
    product: { inn: prod.inn, brandName: prod.brandName },
    signal: { title: `${change.term} in ${change.study} at ${change.cut}`.slice(0, 120), kind: change.kind, validatedOn: new Date().toISOString().slice(0, 10), proposedWording: wording, evidence: `${change.arm}: ${change.before} at the previous data cut, ${change.after} at ${change.cut} (fictional).`, markets: [String(project.region ?? 'US').toLowerCase()] },
  };
}
