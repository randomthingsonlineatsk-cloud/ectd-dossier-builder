// Benefit-risk extras (Phase 7B): the absolute difference of each row of the 2.5.6 table, the
// frequency band of each key risk against the proposed label, and the value tree drawn from the rows.
import { proposedLabel } from './clinical.js';

// "31.3% (25 mg); 21.4% (10 mg)" -> [{ v: 31.3, dose: '25 mg' }, { v: 21.4, dose: '10 mg' }]
export function valuesOf(text) {
  return String(text ?? '').split(/;/).map((part) => { const m = /(-?\d+(?:\.\d+)?)/.exec(part); const d = /(\d+(?:\.\d+)?\s*mg)/.exec(part.replace(/^[^(]*/, '')); return m ? { v: Number(m[1]), dose: d ? d[1].replace(/\s+/, ' ') : null } : null; }).filter(Boolean);
}
const fmt = (v) => (Math.round(v * 10) / 10).toFixed(1);
/** The absolute difference between product and comparator, per dose, in the units of the values. */
export function absoluteDifference(row) {
  const p = valuesOf(row.product), c = valuesOf(row.comparator);
  if (!p.length || c.length !== 1) return null;
  const pct = /%/.test(`${row.product}${row.comparator}`);
  return p.map((x) => { const d = x.v - c[0].v; return { dose: x.dose, diff: d, text: Math.abs(d) < 1e-9 ? `no difference${x.dose ? ` (${x.dose})` : ''}` : `${d > 0 ? '+' : ''}${fmt(d)}${pct ? ' points' : ''}${x.dose ? ` (${x.dose})` : ''}` }; });
}

// Frequency bands as labels state them (CIOMS convention, used in the SmPC and widely elsewhere).
export const BANDS = [
  { id: 'very common', min: 10 }, { id: 'common', min: 1 }, { id: 'uncommon', min: 0.1 }, { id: 'rare', min: 0.01 }, { id: 'very rare', min: 0 },
];
export const bandOf = (pct) => (pct == null || Number.isNaN(pct) ? null : BANDS.find((b) => pct >= b.min)?.id ?? null);
/** C9: a key risk whose frequency, dose by dose, falls in a different band from the label's rate. */
export function bandFindings(project, rows) {
  const lab = proposedLabel(project); if (!lab) return [];
  const f = [];
  for (const r of rows.filter((x) => x.type === 'risk' && /%/.test(x.product ?? ''))) {
    const ar = lab.adverseReactions.find((a) => a.term.toLowerCase() === r.name.trim().toLowerCase());
    if (!ar) continue;
    for (const x of valuesOf(r.product)) {
      const arm = Object.keys(ar.rates).find((k) => x.dose && k.includes(x.dose));
      if (!arm) continue;
      const lb = bandOf(parseFloat(ar.rates[arm])), rb = bandOf(x.v);
      if (lb && rb && lb !== rb) f.push({ code: 'C9', heading: '2.5.6', severity: 'warning', message: `${r.name} at ${x.dose}: ${x.v}% is ${rb}, but the label gives ${ar.rates[arm]} (${lb}). The frequency band must match the label.` });
    }
  }
  return f;
}

/** The value tree: the decision, benefits and risks, and each row as a leaf with its difference. */
export function valueTree(project, rows, product) {
  const leaf = (r) => { const d = absoluteDifference(r); return { name: r.name || '(unnamed)', measure: r.measure, diff: d ? d.map((x) => x.text).join('; ') : (r.product || '—') }; };
  return { root: `Benefit-risk of ${product}`, benefits: rows.filter((r) => r.type === 'benefit').map(leaf), risks: rows.filter((r) => r.type === 'risk').map(leaf) };
}
