// India (Phase 7D, from the CDSCO documents attached on 29 November 2026): for a new drug, a CDSCO
// division prepares briefing material for the Subject Expert Committee (SEC) from the applicant's
// input, and the applicant gets the committee's questions before the meeting. This maps each part
// of the briefing material, paraphrased from CDSCO's draft guidance on SEC procedures, to where it
// comes from in the dossier, and says whether it is ready in the current view.
import d7 from '../data/m2-7d.json' with { type: 'json' };
import { lifecycleState, isRetireOp, docForLeaf, sortedSequences } from './model.js';
import { checkDoc, renderText } from './module2.js';
import { hasTable } from './safetytables.js';

export const SEC = d7.sec;

/** Each briefing item with where it comes from and whether it is ready after seqNumber (default: the latest). */
export function secBriefing(project, seqNumber = sortedSequences(project).at(-1)?.number) {
  const current = seqNumber ? [...lifecycleState(project, seqNumber).entries.values()].filter((e) => e.status === 'current' && !isRetireOp(e.leaf.operation)) : [];
  const placed = (code) => { const e = current.find((x) => x.leaf.nodeCode === code); const d = e && docForLeaf(project, e.leaf); return d?.m2 ? d.m2 : null; };
  return SEC.items.map((it) => {
    const f = it.from;
    let ready = false, where = '';
    if (f.doc) {
      const m2 = placed(f.doc); where = `${f.heading ?? f.doc}`;
      const text = renderText(m2?.sections?.[f.heading]?.text ?? '').trim();
      ready = !!m2 && !!text;
      if (ready && f.noFindings) ready = !checkDoc(project, { code: m2.code, sections: m2.sections, br: m2.br, rounding: m2.rounding, blocks: m2.blocks }).findings.some((x) => x.heading === f.heading && x.code === f.noFindings);
    } else if (f.docs) { where = f.docs.join(', '); ready = f.docs.every((c) => placed(c)); }
    else if (f.table) { where = '2.7.4.2 (generated table)'; const m2 = placed('2.7.4'); ready = !!m2 && hasTable(project, m2.sections, f.table).present; }
    else if (f.leaf) { where = f.leaf.replace(/^in:/, 'Module 1, '); ready = current.some((e) => e.leaf.nodeCode === f.leaf || e.leaf.nodeCode.startsWith(`${f.leaf}.`)); }
    return { ...it, where, ready };
  });
}
