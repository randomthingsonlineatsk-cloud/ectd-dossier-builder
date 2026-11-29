// Module 2 in the consistency matrix (Phase 7A): every value a placed Module 2 document quotes,
// linked or typed, beside the source it comes from in Module 3, 4 or 5.
import { placedSummaries, sources, fieldsIn, claimsIn, checkPlaced, fieldCurrent } from './module2.js';
import { INDEX } from './tree.js';
const order = (code) => { const i = INDEX.order.indexOf(code); return i < 0 ? 1e6 : i; };

const moduleOf = (s) => (s.kind === 'pool' ? '5' : String(s.leaf ?? '?')[0]);
export function m2Matrix(project, seqNumber) {
  const list = sources(project);
  const placed = placedSummaries(project, seqNumber).sort((a, b) => a.doc.m2.code.localeCompare(b.doc.m2.code, undefined, { numeric: true }));
  const rows = new Map();
  const row = (s) => { if (!rows.has(s.id)) rows.set(s.id, { id: s.id, label: s.label, leaf: s.leaf, module: moduleOf(s), source: s.value, cells: {} }); return rows.get(s.id); };
  for (const { doc } of placed) {
    const code = doc.m2.code;
    for (const [h, sec] of Object.entries(doc.m2.sections)) {
      if (sec.na) continue;
      for (const f of fieldsIn(sec.text ?? '')) {
        const s = list.find((x) => x.id === f.id); if (!s) continue;
        row(s).cells[code] = { value: f.value, kind: 'linked', status: fieldCurrent(s, f, doc.m2.rounding) ? 'ok' : 'stale', heading: h };
      }
      if (['2.2', '2.3'].includes(code)) for (const c of claimsIn(project, h, sec.text ?? '', list)) {
        const r = row(c.source); if (r.cells[code]?.kind === 'linked' && r.cells[code].status === 'ok' && c.ok) continue;
        r.cells[code] = { value: c.said, kind: 'typed', status: c.ok ? 'ok' : 'differs', heading: h };
      }
    }
    // typed values the checker found to differ (nonclinical and comparability claims)
    for (const f of checkPlaced(project, doc).findings) if (f.code === 'C2' && f.source && f.said && !f.stale) {
      const s = list.find((x) => x.id === f.source); if (s) row(s).cells[code] = { value: f.said, kind: 'typed', status: 'differs', heading: f.heading };
    }
  }
  const all = [...rows.values()].sort((a, b) => a.module.localeCompare(b.module) || order(a.leaf) - order(b.leaf) || a.label.localeCompare(b.label));
  const issues = all.flatMap((r) => Object.entries(r.cells).filter(([, c]) => c.status !== 'ok').map(([code, c]) => ({ row: r, code, ...c })));
  return { docs: placed.map((x) => x.doc.m2.code), rows: all, issues };
}
