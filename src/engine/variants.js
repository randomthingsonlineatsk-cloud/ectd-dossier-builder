// Module 2 variants (Phase 6D): the biosimilar's comparative analytical assessment in 2.3, its
// totality-of-evidence 2.5 with or without a comparative efficacy study, and the India section on
// the local clinical trial or its waiver.
import { PRODUCTS } from './model.js';

// ---------------------------------------------------------------- biosimilar: analytical similarity
export const similarity = (project) => PRODUCTS[project.productId]?.similarity ?? null;
export function similaritySources(project) {
  const sim = similarity(project); if (!sim) return [];
  return sim.attributes.flatMap((a) => [
    { id: `sim.${a.id}.range`, leaf: sim.leaf, dest: 'Comparative analytical assessment', label: `${a.attribute}: similarity range (${sim.referenceLots} reference lots)`, value: a.range, kind: 'sim', scope: '2.3' },
    { id: `sim.${a.id}.result`, leaf: sim.leaf, dest: 'Comparative analytical assessment', label: `${a.attribute}: proposed biosimilar (${sim.biosimilarLots} lots)`, value: a.result, kind: 'sim', scope: '2.3' },
  ]);
}
const SENT = /(?<=[.;!?])\s+(?=[A-Z(])|\n+/;
const RANGE = /(\d+(?:\.\d+)?)\s*(?:–|-|to)\s*(\d+(?:\.\d+)?)\s*(%|mg\/mL)/g;
/** C16 on the comparability heading: every high-criticality attribute discussed, every attribute
 *  outside its range explained (never "all within"), and typed ranges equal to 3.2.R. */
export function similarityFindings(project, headingCode, plain) {
  const sim = similarity(project); if (!sim) return [];
  const f = [];
  const add = (code, message, extra = {}) => f.push({ code, heading: headingCode, severity: 'error', message, ...extra });
  const re = (a) => new RegExp(a.keys ?? a.attribute, 'i');
  for (const a of sim.attributes.filter((x) => x.criticality === 'High')) if (!re(a).test(plain)) add('C16', `${a.attribute} (high criticality) is not discussed.`);
  for (const a of sim.attributes.filter((x) => !x.within)) {
    const sens = plain.split(SENT).filter((s) => re(a).test(s));
    if (!sens.length) add('C16', `${a.attribute} is outside its similarity range (${a.result} against ${a.range}) and is not explained.`);
    else if (!sens.some((s) => /higher|lower|outside|above|below|differ|exceed/i.test(s))) add('C16', `${a.attribute}: say that it is outside the similarity range (${a.result} against ${a.range}) and why it does not matter.`);
  }
  if (sim.attributes.some((x) => !x.within) && /\ball\b[^.]*\b(within|inside)\b[^.]*\b(range|ranges)\b/i.test(plain)) add('C16', `The text says every attribute is within its range, but ${sim.attributes.filter((x) => !x.within).map((x) => x.attribute.toLowerCase()).join(', ')} is not.`);
  for (const s of plain.split(SENT)) {
    const named = sim.attributes.filter((a) => re(a).test(s));
    if (named.length !== 1) continue;
    const a = named[0];
    for (const m of s.matchAll(RANGE)) {
      const v = `${m[1]}–${m[2]}${m[3] === '%' ? '%' : ` ${m[3]}`}`;
      if (v !== a.range && v !== a.result) add('C2', `${a.attribute}: the text gives ${v}; 3.2.R gives a range of ${a.range} and a result of ${a.result}.`, { said: v });
    }
  }
  return f;
}

// ---------------------------------------------------------------- biosimilar: comparative efficacy switch
export const noCes = (project) => !!project.module2?.settings?.noCes;
export const CES_STUDY = 'BMB-301';
/** C18: without a comparative efficacy study, 2.5 and 2.7 must not rely on it, and 2.5.4 must justify its absence. */
export function cesFindings(project, doc) {
  if (project.productId !== 'biosimilar-mab' || !/^2\.(5|7)/.test(doc.code)) return [];
  const f = [];
  const text = (k) => doc.sections[k]?.text ?? '';
  for (const [k, s] of Object.entries(doc.sections)) {
    if (s.na) continue;
    if (noCes(project) && new RegExp(`\\b${CES_STUDY}\\b|comparative efficacy study (showed|found|met)`, 'i').test(s.text)) f.push({ code: 'C18', heading: k, severity: 'error', message: `This dossier is built without the comparative efficacy study: ${CES_STUDY} cannot support the summary.` });
  }
  if (doc.code === '2.5' && noCes(project)) for (const r of doc.br?.rows ?? []) if (r.study === CES_STUDY) f.push({ code: 'C18', heading: '2.5.6', severity: 'error', message: `${r.name || 'A row'} of the benefits and risks table uses ${CES_STUDY}, which is not in this dossier.` });
  if (doc.code === '2.5') {
    const e = text('2.5.4');
    if (noCes(project)) {
      const need = [['analytical similarity', /analytical/i], ['pharmacokinetics', /pharmacokinetic|\bPK\b/i], ['immunogenicity', /immunogenic|anti-drug antibod/i], ['residual uncertainty', /residual uncertaint/i]];
      const miss = need.filter(([, r]) => !r.test(e)).map(([w]) => w);
      if (e.trim() && miss.length) f.push({ code: 'C18', heading: '2.5.4', severity: 'error', message: `Without a comparative efficacy study, 2.5.4 must explain why the evidence is enough: it does not cover ${miss.join(', ')}.` });
    } else if (e.trim() && !new RegExp(`\\b${CES_STUDY}\\b`).test(e)) f.push({ code: 'C18', heading: '2.5.4', severity: 'error', message: `The comparative efficacy study ${CES_STUDY} is in the dossier but 2.5.4 does not discuss it.` });
  }
  return f;
}

// ---------------------------------------------------------------- India: the local clinical trial or its waiver
// Rule 101 of the New Drugs and Clinical Trials Rules, 2019, and the DCGI order of 7 August 2024
// (File No. DC-DT-15011(11)/85/2024, checked against the order itself on 29 November 2026). The order
// specifies the countries for considering a waiver of the local clinical trial for new drug approval
// (Chapter X) and for clinical trial permission (Chapter V). CDSCO's draft guidance on SEC procedures adds
// that the briefing material carries a detailed justification for the waiver and the regulatory status in
// other countries.
export const WAIVER_COUNTRIES = ['United States', 'United Kingdom', 'Japan', 'Australia', 'Canada', 'European Union'];
export const WAIVER_CATEGORIES = [
  { id: 'orphan', label: 'Orphan drugs for rare diseases', re: /orphan|rare disease/i },
  { id: 'gct', label: 'Gene and cellular therapy products', re: /gene (and|or) cell|cell(ular)? therapy|gene therapy/i },
  { id: 'pandemic', label: 'New drugs used in pandemic situations', re: /pandemic/i },
  { id: 'defence', label: 'New drugs used for special defence purposes', re: /defen[cs]e/i },
  { id: 'advance', label: 'New drugs with a significant therapeutic advance over the current standard of care', re: /significant therapeutic advance/i },
];
/** C17 on 2.5.IN: where the product is approved, which waiver category (or a local trial), and the Indian population. */
export function indiaFindings(project, headingCode, plain) {
  const f = [];
  const add = (code, severity, message) => f.push({ code, heading: headingCode, severity, message });
  const country = /\b(US|USA|United States|FDA|UK|United Kingdom|MHRA|Japan|PMDA|Australia|TGA|Canada|Health Canada|EU|European Union|EMA)\b/.test(plain);
  if (!country) add('C17', 'error', 'Say where the product is approved, or that it is not yet approved, in the countries the waiver order names (the US, the UK, Japan, Australia, Canada and the EU).');
  const local = /local (clinical )?(trial|study)|phase (3|III) (trial|study) in India|Indian (sites|participants|patients) (were|are) (enrolled|included)/i.test(plain);
  const cats = WAIVER_CATEGORIES.filter((c) => c.re.test(plain));
  if (/waive|waiver/i.test(plain) && !cats.length) add('C17', 'error', `A waiver must name the category it falls under: ${WAIVER_CATEGORIES.map((c) => c.label.toLowerCase()).join('; ')}.`);
  if (!local && !/waive|waiver/i.test(plain)) add('C17', 'error', 'Say whether a local clinical trial was done, or why it should be waived.');
  if (cats.some((c) => c.id === 'orphan') && /hand eczema/i.test(PRODUCTS[project.productId]?.product?.indication ?? '') && !/not (an )?orphan|does not (qualify|apply)/i.test(plain)) add('C17', 'error', 'Chronic hand eczema is common, so the product is not an orphan drug for a rare disease.');
  if (!/Indian|ethnic|E5/i.test(plain)) add('C17', 'error', 'Explain how the data apply to Indian patients (ethnic factors, ICH E5), with any Indian participants in the studies.');
  return f;
}
