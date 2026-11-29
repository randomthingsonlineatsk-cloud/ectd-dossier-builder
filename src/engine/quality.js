// Structured quality data (Phase 7D): the Module 3 values as data elements (in the spirit of
// FDA's PQ/CMC, which defines quality data as structured elements rather than PDF text), a
// KASA-style risk view of the critical quality attributes and their controls, and the check that
// the QOS discusses each high-risk attribute (K1). The export is this app's own JSON, not the
// HL7 FHIR format of the PQ/CMC implementation guide.
import d7 from '../data/m2-7d.json' with { type: 'json' };
import { sources, renderText } from './module2.js';
import { mapFor, R2 } from './m4q.js';

export const KASA = d7.kasa;
export const cqasFor = (project) => d7.quality[project.productId]?.cqas ?? [];
export const riskBand = (score) => KASA.bands.find((b) => score >= b.min).id;

/** Every Module 3 value as a data element: CTD heading, element, value, and its place under M4Q(R2). */
export function structuredElements(project) {
  return sources(project).filter((s) => /^3\.2\./.test(s.leaf ?? '') && (!s.kind || s.kind === 'module3')).map((s) => {
    const m = mapFor(s.leaf);
    return { id: s.id, ctd: s.leaf, section: s.dest, element: s.label, value: s.value, r2: m?.core?.[0] ? `${m.core[0]} ${R2[m.core[0]] ?? ''}`.trim() : null, r2data: m?.data ? `${m.data} ${R2[m.data] ?? ''}`.trim() : null, changedIn: s.changedIn ?? null };
  });
}

/** The risk view: each critical quality attribute, its score, its controls and whether the QOS discusses it. */
export function riskView(project, qos) {
  const els = new Map(structuredElements(project).map((e) => [e.id, e]));
  return cqasFor(project).map((c) => {
    const score = c.severity * c.occurrence * c.detectability;
    const controls = c.controls.map((id) => els.get(id)).filter(Boolean);
    const text = c.discuss.map((h) => renderText(qos?.sections?.[h]?.text ?? '')).join(' ');
    return { ...c, score, band: riskBand(score), controls, controlled: controls.length > 0 || !!c.compendial, discussed: new RegExp(c.keys, 'i').test(text) };
  });
}

/** K1: a high-risk attribute the QOS does not discuss where it should, and one with no control. */
export function qualityFindings(project, doc) {
  if (doc.code !== '2.3' || !cqasFor(project).length) return [];
  const started = Object.values(doc.sections ?? {}).some((s) => renderText(s.text ?? '').trim());
  if (!started) return [];
  const f = [];
  for (const r of riskView(project, doc)) {
    if (r.band === 'high' && !r.discussed) f.push({ code: 'K1', heading: r.discuss[0], severity: 'warning', message: `${r.name} is a high-risk attribute (score ${r.score}: severity ${r.severity} × occurrence ${r.occurrence} × detectability ${r.detectability}) but ${r.discuss.join(' and ')} do not discuss it. Say how the control strategy manages it.` });
    if (!r.controlled) f.push({ code: 'K1', heading: r.discuss[0], severity: 'warning', message: `${r.name} has no control in the structured quality data.` });
  }
  return f;
}

/** The export: the data elements and the risk view, with userId and classId. */
export function structuredExport(project, qos) {
  return {
    kind: 'ectd-builder/structured-quality', schema: 1, createdAt: new Date().toISOString(), userId: project.userId ?? null, classId: project.classId ?? null,
    product: project.productId, note: 'Training format of this app, in the spirit of FDA PQ/CMC structured data; not the HL7 FHIR PQ/CMC format. Fictional data.',
    elements: structuredElements(project),
    risks: riskView(project, qos).map((r) => ({ attribute: r.name, type: r.type, severity: r.severity, occurrence: r.occurrence, detectability: r.detectability, score: r.score, band: r.band, controls: r.controls.map((c) => `${c.ctd} ${c.element}: ${c.value}`), compendial: r.compendial ?? null, discussedInQos: r.discussed, why: r.why })),
  };
}
