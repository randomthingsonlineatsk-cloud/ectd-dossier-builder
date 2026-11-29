// Structured benefit-risk methods for 2.5.6 (Phase 7D): FDA's Benefit-Risk Framework (five
// dimensions, each with its evidence and uncertainties and its conclusions and reasons) and the
// PrOACT-URL steps of the EMA Benefit-Risk Methodology Project, with the effects table and the
// value tree filled from the 2.5.6 rows. Stored on the 2.5 document as br.fda and br.proact.
import d7 from '../data/m2-7d.json' with { type: 'json' };
import { renderText } from './module2.js';
import { valueTree, absoluteDifference } from './benefitrisk.js';

export const FDA = d7.fdaFramework;
export const PROACT = d7.proact;
/** The method a region's reviewers use: FDA's framework in the US, PrOACT-URL in the EU and the others. */
export const methodFor = (region) => (region === 'US' ? 'fda' : 'proact');
const wc = (t) => renderText(t ?? '').trim().split(/\s+/).filter(Boolean).length;
const firstSentences = (t, n = 2) => (t ?? '').split(/(?<=[.!?])\s+/).slice(0, n).join(' ');

/** Fills the empty cells of the FDA framework from the 2.5 headings it draws on. Returns the count filled. */
export function prefillFda(doc) {
  doc.br ??= { rows: [] }; doc.br.fda ??= {};
  let n = 0;
  for (const r of FDA.rows) {
    const cell = (doc.br.fda[r.id] ??= { evidence: '', conclusion: '' });
    if (cell.evidence.trim()) continue;
    // the condition is the first sentence of 2.5.1, the treatment options the next one
    const sents = (h) => (doc.sections[h]?.text ?? '').split(/(?<=[.!?])\s+/).filter(Boolean);
    const t = r.id === 'condition' ? sents('2.5.1')[0] : r.id === 'options' ? sents('2.5.1')[1] : r.from.map((h) => firstSentences(doc.sections[h]?.text, 2)).filter(Boolean).join(' ');
    if (t) { cell.evidence = t; n++; }
  }
  return n;
}

/** The PrOACT-URL worksheet with its automatic steps: alternatives, the effects table and the value tree. */
export function proactView(project, doc, product) {
  const rows = doc.br?.rows ?? [];
  const tree = valueTree(project, rows, product);
  const doses = [...new Set(rows.flatMap((r) => [...String(r.product ?? '').matchAll(/\((\d+(?:\.\d+)?\s*mg)\)/g)].map((m) => m[1])))];
  return {
    tree,
    alternatives: [...doses.map((x) => `${product} ${x}`), 'Placebo (the comparator in the studies)'],
    effects: rows.map((r) => ({ type: r.type, name: r.name, measure: r.measure, product: r.product, comparator: r.comparator, diff: absoluteDifference(r)?.map((x) => x.text).join('; ') ?? '', uncertainty: r.uncertainty })),
  };
}
export function prefillProact(doc) {
  doc.br ??= { rows: [] }; doc.br.proact ??= {};
  let n = 0;
  for (const s of PROACT.steps) if (s.from && !(doc.br.proact[s.id] ?? '').trim()) { const t = s.from.map((h) => firstSentences(doc.sections[h]?.text, 3)).join(' ').trim(); if (t) { doc.br.proact[s.id] = t; n++; } }
  return n;
}

/** Findings on a structured assessment the writer has started (code BR2). An untouched one is not checked. */
export function structuredFindings(project, br) {
  const f = [];
  const add = (message) => f.push({ code: 'BR2', heading: '2.5.6.4', severity: 'warning', message });
  const m = methodFor(project.region);
  if (m === 'fda') {
    const fda = br?.fda; if (!fda || !Object.values(fda).some((c) => (c.evidence + c.conclusion).trim())) return f;
    for (const r of FDA.rows) {
      const c = fda[r.id] ?? {};
      if (wc(c.evidence) < 8) add(`Benefit-Risk Framework, ${r.label}: give the evidence and uncertainties.`);
      if (wc(c.conclusion) < 6) add(`Benefit-Risk Framework, ${r.label}: give the conclusion and the reasons for it.`);
    }
    if (fda.benefit && !/uncertain|confidence|small|limited|not (yet )?known|unknown/i.test(fda.benefit.evidence ?? '')) add('Benefit-Risk Framework, Benefit: say how certain the evidence is.');
  } else {
    const p = br?.proact; if (!p || !Object.values(p).some((t) => (t ?? '').trim())) return f;
    for (const s of PROACT.steps.filter((x) => !x.auto)) if (wc(p[s.id]) < 6) add(`PrOACT-URL, ${s.label}: ${s.prompt}`);
    const names = (br.rows ?? []).filter((r) => r.type === 'risk' || r.type === 'benefit').map((r) => r.name.split(/\s+/)[0].toLowerCase());
    if (p.T && names.length && !names.some((n) => p.T.toLowerCase().includes(n))) add('PrOACT-URL, Uncertainty: name the effects in the effects table that the uncertainty is about.');
  }
  return f;
}
/** Is the structured assessment complete for the region's method? */
export function structuredComplete(project, br) {
  const m = methodFor(project.region);
  const started = m === 'fda' ? br?.fda && Object.keys(br.fda).length : br?.proact && Object.keys(br.proact).length;
  return !!started && structuredFindings(project, br).length === 0;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** The structured assessment as a page (HTML) to attach in 2.5.6.5 or keep with the dossier. */
export function structuredHtml(project, doc, product) {
  const m = methodFor(project.region);
  const body = m === 'fda'
    ? `<table><thead><tr><th>Dimension</th>${FDA.columns.map((c) => `<th>${c.label}</th>`).join('')}</tr></thead><tbody>${FDA.rows.map((r) => `<tr><th>${r.label}</th><td>${esc(renderText(doc.br?.fda?.[r.id]?.evidence ?? ''))}</td><td>${esc(renderText(doc.br?.fda?.[r.id]?.conclusion ?? ''))}</td></tr>`).join('')}</tbody></table><p class="src">${esc(FDA.source)}</p>`
    : (() => { const v = proactView(project, doc, product); return `<table><thead><tr><th>Step</th><th>Assessment</th></tr></thead><tbody>${PROACT.steps.map((s) => `<tr><th>${s.label}</th><td>${s.auto === 'tree' ? `Favourable: ${v.tree.benefits.map((b) => esc(b.name)).join('; ')}. Unfavourable: ${v.tree.risks.map((b) => esc(b.name)).join('; ')}.` : s.auto === 'alternatives' ? esc(v.alternatives.join('; ')) : s.auto === 'effects' ? `<table><thead><tr><th>Effect</th><th>${esc(product)}</th><th>Comparator</th><th>Difference</th><th>Uncertainty</th></tr></thead><tbody>${v.effects.map((e) => `<tr><td>${esc(e.name)}</td><td>${esc(e.product)}</td><td>${esc(e.comparator)}</td><td>${esc(e.diff)}</td><td>${esc(e.uncertainty)}</td></tr>`).join('')}</tbody></table>` : esc(renderText(doc.br?.proact?.[s.id] ?? ''))}</td></tr>`).join('')}</tbody></table><p class="src">${esc(PROACT.source)}</p>`; })();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Structured benefit-risk: ${esc(product)}</title><style>body{font:15px/1.5 system-ui,sans-serif;margin:2rem;max-width:60rem;color:#111;background:#fff}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:.4rem;vertical-align:top;text-align:left}.src{color:#555;font-size:13px}</style></head><body><h1>Structured benefit-risk assessment: ${esc(product)}</h1><p>${m === 'fda' ? 'FDA Benefit-Risk Framework' : 'PrOACT-URL with the effects table'}. TRAINING ONLY. Fictional content.</p>${body}<footer><p class="src">Built by Khan Gulrez Shagufa Fazal Ahmed</p></footer></body></html>`;
}
