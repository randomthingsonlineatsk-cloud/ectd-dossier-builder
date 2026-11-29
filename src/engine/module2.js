// Module 2 Summary Writer (Phase 6A): the Module 2 outline, the source values a summary may quote,
// linked fields, the claim checker and placing a written summary in the CTD tree.
//
// A linked field is written into the text as ⟦source-id=value⟧: the value as it was when it was
// inserted. If the source later changes, the field is stale. Plain numbers in the text are
// claims too: the checker finds them by the words around them and compares them with Module 3.
import outline from '../data/module2.json' with { type: 'json' };
import { PRODUCTS, makeDoc, seqByNumber, lifecycleState, docForLeaf, touch, isRetireOp } from './model.js';
import { factsForDoc } from './consistency.js';
import { placeDoc, updateLeaf } from './ops.js';
import { nonclinicalSources, nonclinicalFindings, studyOrder, nonclinicalCoverage, isNonclinical } from './nonclinical.js';
import { poolSources } from './pooling.js';
import { replacedFacts, replacesEarlier } from './lifecycle2.js';
import { bandFindings } from './benefitrisk.js';
import { blockFindings } from './library.js';
import { structuredFindings } from './brmethods.js';
import { qualityFindings } from './quality.js';
import { japanFindings, jpLanguage } from './japan2.js';
import { similaritySources, similarityFindings, cesFindings, indiaFindings } from './variants.js';
import { clinicalSources, clinicalFindings, coverage, referenceFindings, repetition, brFindings, indicationFinding, productStudies, studyLeaf, studyNames } from './clinical.js';

export const M2 = outline;
export const WORDS_PER_PAGE = outline.wordsPerPage;
export const m2Doc = (code) => outline.docs.find((d) => d.code === code);
export const BUILT = outline.docs.filter((d) => ['6A', '6B', '6C'].includes(d.phase)).map((d) => d.code);
// Source ids: Module 3 values (p-shelf) and study results (HRP-301.T3.1.2.0, HRP-301.p.weeks).
export const FIELD = /⟦([A-Za-z0-9.:_-]+)=([^⟧]*)⟧/g;
export const isClinical = (code) => /^2\.(5|7)/.test(code);
/** The documents this product can write: a clinical-only product has no Module 3 to summarise. */
export const available = (project, code) => BUILT.includes(code) && !(PRODUCTS[project.productId]?.clinicalOnly && !isClinical(code));
export { isNonclinical };
/** The headings of a document. 2.7.6 has one synopsis heading per study of the product. */
export function headingsFor(project, code) {
  const d = m2Doc(code);
  if (d.qbr && project.appType === 'anda') return d.qbr.headings;
  if (d.dynamic === 'studies') return productStudies(project).map((s) => ({ code: `2.7.6.${s.id}`, title: `${s.id}: ${s.title}`, required: true, study: s.id, guide: `A synopsis of ${s.id} as in the study report (ICH E3 synopsis): title, investigators and sites, dates, objectives, design, number of participants planned and analysed, diagnosis and main inclusion criteria, treatments and doses, duration, endpoints, statistical methods, results and conclusions. Every number must be in the study's outputs.` }));
  return (d.headings ?? []).filter((h) => (!h.onlyFor || h.onlyFor.includes(project.productId)) && (!h.regions || h.regions.includes(project.region)))
    .map((h) => (h.guideBiosimilar && project.productId === 'biosimilar-mab' ? { ...h, guide: h.guideBiosimilar } : h));
}

// ---------------------------------------------------------------- sources
// Each source value lives in a Module 3 leaf. A value that a document in the current view states
// differently (a planted contradiction, a later correction) is read from that document's facts,
// so the sources follow the dossier, not just the product file.
export function sources(project) {
  const prod = PRODUCTS[project.productId];
  const list = [...(prod.m2sources ?? []).map((s) => ({ ...s })), ...clinicalSources(project), ...poolSources(project), ...nonclinicalSources(project), ...similaritySources(project)];
  // A source whose Module 3 leaf was replaced in a later sequence follows the new document, so a
  // field linked to the old value goes stale (a new site, a new shelf life).
  const rf = replacedFacts(project);
  for (const s of list) {
    const r = s.fact && FOLLOWS.includes(s.fact) && rf[`${s.leaf}|${s.fact}`];
    if (r) { s.value = r.value; s.changedIn = r.seq; s.replacedBy = r.docId; }
  }
  // A Module 3 document that states a fact differently (a planted contradiction) is noted on the
  // source, so the writer sees that Module 3 itself disagrees.
  for (const s of list) {
    if (!s.fact || s.changedIn) continue;
    const d = Object.values(project.documents).find((x) => x.section === s.leaf && !x.decoy && x.factOverrides?.[s.fact] && factsForDoc(project, x)[s.fact] !== prod.facts?.[s.fact]);
    if (d) s.overriddenBy = d.id;
  }
  return list;
}
// Facts whose source value is written the same way in the product file and in a replacing document.
const FOLLOWS = ['dpManufacturer', 'dsManufacturer', 'shelfLife', 'strengths'];
export const sourceById = (project, id) => sources(project).find((s) => s.id === id);

// ---------------------------------------------------------------- authored documents
export function blankDoc(project, code) {
  const d = m2Doc(code);
  return { code, title: d.title, version: 1, sections: Object.fromEntries(headingsFor(project, code).map((h) => [h.code, { text: '', na: false, reason: '' }])), ...(code === '2.5' ? { br: { rows: [] } } : {}), userId: project.userId, classId: project.classId ?? null, updatedAt: new Date().toISOString() };
}
export function getDoc(project, code) {
  project.module2 ??= { docs: {} };
  project.module2.docs[code] ??= blankDoc(project, code);
  const d = project.module2.docs[code];
  for (const h of headingsFor(project, code)) d.sections[h.code] ??= { text: '', na: false, reason: '' };
  return d;
}
// The rounding rule a document states for its inserted values: 'source' (as the source gives
// them), or a number of decimals. A field inserted under the rule is current when it equals the
// source value rounded the same way.
export const ROUNDING = [['source', 'As in the source'], ['1', 'One decimal'], ['0', 'Whole numbers']];
const rnd = (x, d) => (Math.round(Number(x) * 10 ** d + (Number(x) >= 0 ? 1e-9 : -1e-9)) / 10 ** d).toFixed(d);
export function roundValue(value, rule) {
  if (rule == null || rule === 'source') return value;
  const d = Number(rule);
  return String(value).replace(/-?\d+\.\d+/g, (m) => (m.split('.')[1].length > d ? rnd(m, d) : m));
}
export const fieldToken = (s, rule) => `⟦${s.id}=${roundValue(s.value, rule)}⟧`;
export const fieldCurrent = (s, f, rule) => s.value === f.value || roundValue(s.value, rule) === f.value;
export const renderText = (text) => text.replace(FIELD, (_, _id, v) => v);
export const fieldsIn = (text) => [...text.matchAll(FIELD)].map((m) => ({ id: m[1], value: m[2] }));
export const plainOf = (text) => text.replace(FIELD, ' ');
export const words = (text) => renderText(text).split(/\s+/).filter(Boolean).length;
export function docWords(doc) { return Object.values(doc.sections).reduce((n, s) => n + (s.na ? 0 : words(s.text)), 0); }
export function targetPages(project, code) {
  const d = m2Doc(code);
  if (d.targetPagesBy?.[project.productId]) return d.targetPagesBy[project.productId];
  return ['mab-infusion', 'biosimilar-mab'].includes(project.productId) && d.targetPagesBiologic ? d.targetPagesBiologic : d.targetPages;
}

// ---------------------------------------------------------------- extraction
const num = (s) => String(Number(s));
const EXTRACT = {
  range: (t) => { const m = /(\d+(?:\.\d+)?)\s*%?\s*(?:–|-|to)\s*(\d+(?:\.\d+)?)\s*%/.exec(t); return m && `${Number(m[1]).toFixed(1)}–${Number(m[2]).toFixed(1)}%`; },
  nmt: (t) => { const m = /(?:NMT|not more than|≤|no more than)\s*(\d+(?:\.\d+)?)\s*%/i.exec(t); return m && `NMT ${m[1]}%`; },
  um: (t) => { const m = /(?:NMT|not more than|≤)?\s*(\d+(?:\.\d+)?)\s*(?:µm|μm|um|microns?)/i.exec(t); return m && `NMT ${num(m[1])} µm`; },
  months: (t) => { const m = /(\d+)\s*months?/i.exec(t); return m && `${m[1]} months`; },
  rh: (t) => { const m = /(\d+)\s*°\s*C\s*\/\s*(\d+)\s*%\s*RH/i.exec(t); return m && `${m[1]}°C/${m[2]}% RH`; },
  temp: (t) => {
    let m = /(\d+)\s*°\s*C\s*(?:to|–|-)\s*(\d+)\s*°\s*C/.exec(t); if (m) return `${m[1]}°C to ${m[2]}°C`;
    m = /(?:below|not above|up to|at or below|under)\s*(\d+)\s*°\s*C/i.exec(t); return m && `below ${m[1]}°C`;
  },
  q: (t) => { const m = /Q\s*=?\s*(\d+)\s*%\s*(?:in|at|within)\s*(\d+)\s*min/i.exec(t); return m && `Q = ${m[1]}% in ${m[2]} minutes`; },
  strengths: (t) => { const m = /(\d+(?:\.\d+)?)\s*mg\s*(?:and|,|or)\s*(\d+(?:\.\d+)?)\s*mg/i.exec(t); return m && `${m[1]} mg and ${m[2]} mg`; },
  batches: (t) => { const b = [...t.matchAll(/\b(?:HR|AGT|BM-DS)-\d{4}\b/g)].map((x) => x[0]); return b.length ? [...new Set(b)].sort().join(', ') : null; },
  count: (t) => { const m = /(\d{1,3}(?:,\d{3})+|\d+)\s*tablets/i.exec(t); return m && `${m[1]} tablets`; },
  steps: (t) => { const m = /(\d+|one|two|three|four|five|six|seven|eight)[- ]steps?\b/i.exec(t); if (!m) return null; const w = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }; return String(w[m[1].toLowerCase()] ?? m[1]); },
  formula: (t) => { const m = /\b(C\d+H\d+[A-Z][A-Za-z0-9]*)\b/.exec(t); return m && m[1]; },
  mw: (t) => { const m = /(\d+(?:\.\d+)?)\s*g\/mol/.exec(t); return m && `${m[1]} g/mol`; },
  pka: (t) => { const m = /pKa\s*(?:of|is|=|:)?\s*(?:about\s*)?(\d+(?:\.\d+)?)/i.exec(t); return m && m[1]; },
  polymorph: (t) => { const m = /\bForm\s+([A-Z]|I{1,3}|IV)\b/.exec(t); return m && `Form ${m[1]}`; },
};
// Values written as words or names: the source's own words must appear, and a known alternative
// must not.
const KNOWN = {
  company: ['Corvane Fine Chemicals', 'Halcyon Ridge Manufacturing', 'Halcyon Ridge Pharmaceuticals', 'Brightwater Synthesis', 'Northgate Contract Manufacturing', 'Brindell Organics', 'Ashvale Generics', 'Brightmere Biosimilars'],
  process: ['direct compression', 'wet granulation', 'dry granulation', 'roller compaction', 'hot-melt extrusion'],
  container: ['high-density polyethylene bottles', 'blisters', 'aluminium/aluminium blisters', 'PVC/aluminium blisters', 'glass bottles'],
};
function wordCheck(s, sentence) {
  const t = sentence.toLowerCase();
  if (s.type === 'company') {
    const named = KNOWN.company.filter((c) => t.includes(c.toLowerCase()));
    if (!named.length) return null;
    const own = s.value.split(',')[0].toLowerCase();
    return named.some((c) => own.startsWith(c.toLowerCase())) ? s.value : named[0];
  }
  if (s.type === 'process') { const hit = KNOWN.process.find((c) => t.includes(c)); return hit ?? null; }
  if (s.id === 'p-container') { if (/blister/.test(t)) return 'blisters'; if (/bottle/.test(t)) return /high-density polyethylene|hdpe/.test(t) ? s.value : 'bottles of another material'; return null; }
  if (s.id === 's-container') return /drum|bag/.test(t) ? (/polyethylene/.test(t) ? s.value : 'another container') : null;
  if (s.type === 'excipients') {
    const want = s.value.split(', ');
    const known = [...want, 'lactose monohydrate', 'povidone', 'sodium starch glycolate', 'colloidal silicon dioxide', 'mannitol', 'talc'];
    const said = known.filter((e) => t.includes(e));
    if (!said.length) return null;
    const extra = said.filter((e) => !want.includes(e));
    return extra.length ? `${s.value} (and ${extra.join(', ')})` : s.value;
  }
  return null;
}
const SENT = /(?<=[.;!?])\s+(?=[A-Z(])|\n+/;
const sentences = (text) => plainOf(text).split(SENT).map((x) => x.trim()).filter(Boolean);
const scoped = (s, headingCode) => headingCode.startsWith(s.scope) || (s.scope === '2.' && headingCode.startsWith('2.'));

// Every value a sentence states for the sources in scope.
export function claimsIn(project, headingCode, text, list = sources(project)) {
  const out = [];
  for (const sen of sentences(text)) {
    const low = sen.toLowerCase();
    for (const s of list) {
      const extractable = EXTRACT[s.type] || ['company', 'process', 'excipients'].includes(s.type) || ['p-container', 's-container'].includes(s.id);
      if (!extractable || !scoped(s, headingCode)) continue;
      if (!s.near.some((n) => low.includes(n.toLowerCase()))) continue;
      const said = EXTRACT[s.type] ? EXTRACT[s.type](sen) : wordCheck(s, sen);
      if (said == null) continue;
      out.push({ source: s, said, sentence: sen, ok: said === s.value });
    }
  }
  return out;
}

// ---------------------------------------------------------------- the checker
// C1 a number with units that no source holds · C2 a value that differs from its source (or a
// linked field that is out of date) · C3 a storage or stability condition that differs · C12 a
// heading marked not applicable without a good reason · plus empty required headings, links and
// length.
const UNIT = /(\d+(?:\.\d+)?)\s*(%|mg|months?|°\s*C|µm|minutes?|g\/mol)/g;
/** The claim checker for a Module 2 document, with the content-library checks on reused blocks. */
export function checkDoc(project, doc, docs = project.module2?.docs ?? {}) {
  const r = checkDocCore(project, doc, docs);
  const b = blockFindings(project, doc);
  if (b.length) { r.findings.push(...b); r.warnings.push(...b); }
  // Phase 7D: the structured benefit-risk (BR2), the high-risk quality attributes (K1), Japanese (J1 to J3)
  const extra = [...(doc.code === '2.5' ? structuredFindings(project, doc.br) : []), ...qualityFindings(project, doc), ...japanFindings(project, doc)];
  for (const x of extra) { r.findings.push(x); (x.severity === 'error' ? r.errors : r.warnings).push(x); }
  return r;
}
function checkDocCore(project, doc, docs) {
  if (isClinical(doc.code)) return checkClinical(project, doc, docs);
  if (isNonclinical(doc.code)) return checkNonclinical(project, doc);
  const list = sources(project);
  const all = new Set(list.filter((s) => !s.kind || s.kind === 'sim').flatMap((s) => [s.value, ...(s.value.match(/\d+(?:\.\d+)?/g) ?? [])]));
  const findings = [];
  const add = (code, heading, severity, message, extra = {}) => findings.push({ code, heading, severity, message, ...extra });
  for (const h of headingsFor(project, doc.code)) {
    const sec = doc.sections[h.code] ?? { text: '', na: false };
    const required = h.required || (h.requiredFor ?? []).includes(project.productId);
    if (sec.na) {
      if (required) add('C12', h.code, 'error', `${h.title} cannot be marked not applicable for this product.`);
      else if ((sec.reason ?? '').trim().split(/\s+/).length < 4) add('C12', h.code, 'error', `${h.title} is marked not applicable: give the reason.`);
      continue;
    }
    if (!renderText(sec.text).trim()) { if (required) add('C0', h.code, 'error', `${h.title} is empty.`); continue; }
    for (const f of fieldsIn(sec.text)) {
      const s = list.find((x) => x.id === f.id);
      if (!s) add('C2', h.code, 'error', `A linked field points to a source that no longer exists (${f.id}).`, { stale: true });
      else if (!fieldCurrent(s, f, doc.rounding)) add('C2', h.code, 'error', `Linked field out of date: ${s.label} is now ${s.value} in ${s.leaf} (the text says ${f.value}).`, { source: s.id, stale: true });
    }
    const claims = claimsIn(project, h.code, sec.text, list);
    for (const c of claims) {
      if (c.ok) add('W1', h.code, 'warning', `${c.source.label} (${c.said}) is typed, not linked: insert it from ${c.source.leaf} so the reviewer can click through.`, { source: c.source.id, unlinked: true });
      else add(['temp', 'rh'].includes(c.source.type) ? 'C3' : 'C2', h.code, 'error', `${c.source.label}: the text says ${c.said}; ${c.source.leaf} (${c.source.dest}) says ${c.source.value}.`, { source: c.source.id, said: c.said });
    }
    const claimed = new Set(claims.flatMap((c) => [c.said, ...(c.said.match(/\d+(?:\.\d+)?/g) ?? [])]));
    for (const m of plainOf(sec.text).matchAll(UNIT)) {
      if (all.has(m[1]) || claimed.has(m[1]) || all.has(`${m[1]}${m[2]}`)) continue;
      add('C1', h.code, 'error', `"${m[0]}" has no source in Module 3.`, { said: m[0] });
    }
    if (/https?:\/\/|file:\/\/|[A-Z]:\\/.test(sec.text)) add('L2', h.code, 'error', 'The text has an absolute or web link; Module 2 links point to leaves in the dossier.');
    if (h.code === '2.3.SIM') findings.push(...similarityFindings(project, h.code, plainOf(sec.text)));
    // QbR: each question under the heading needs an answer.
    for (const q of h.questions ?? []) if (!new RegExp(q.keys, 'i').test(renderText(sec.text))) add('Q1', h.code, 'error', `Question not answered: ${q.q}`);
  }
  const pages = docWords(doc) / WORDS_PER_PAGE, target = targetPages(project, doc.code);
  if (target && pages > target) add('LEN', null, 'warning', `About ${Math.ceil(pages)} pages against a target of ${target}.`);
  return { findings, errors: findings.filter((f) => f.severity === 'error'), warnings: findings.filter((f) => f.severity === 'warning'), pages: Math.max(1, Math.ceil(pages)), target };
}

// The clinical checker for 2.5 and 2.7: C4 design, C5 patient numbers, C6 statistics against the
// study outputs, C7 wording against the evidence, C8 coverage, C9 the label, C10 references, C11
// repetition, plus empty headings, linked fields, links and length.
function checkClinical(project, doc, docs) {
  const list = sources(project);
  const pooled = new Set(list.filter((s) => s.kind === 'pool').flatMap((s) => [s.value, String(Number(s.value))]));
  if (doc.rounding != null && doc.rounding !== 'source') for (const s of list) if (['result', 'pool'].includes(s.kind) && /\./.test(s.value)) { const v = roundValue(s.value, doc.rounding); pooled.add(v); pooled.add(String(Number(v))); }
  const findings = [];
  const add = (code, heading, severity, message, extra = {}) => findings.push({ code, heading, severity, message, ...extra });
  const heads = headingsFor(project, doc.code);
  for (const h of heads) {
    const sec = doc.sections[h.code] ?? { text: '', na: false };
    if (sec.na) {
      if (h.required) add('C12', h.code, 'error', `${h.title} cannot be marked not applicable.`);
      else if ((sec.reason ?? '').trim().split(/\s+/).length < 4) add('C12', h.code, 'error', `${h.title} is marked not applicable: give the reason.`);
      continue;
    }
    if (!renderText(sec.text).trim()) { if (h.required) add('C0', h.code, 'error', `${h.title} is empty.`); continue; }
    for (const f of fieldsIn(sec.text)) {
      const s = list.find((x) => x.id === f.id);
      if (!s) add('C2', h.code, 'error', `A linked field points to a result that is not in the study outputs now (${f.id}).`, { stale: true });
      else if (!fieldCurrent(s, f, doc.rounding)) add('C2', h.code, 'error', `Linked field out of date: ${s.label} is now ${s.value} in ${s.study ?? s.leaf} ${s.dest} (the text says ${f.value}).`, { source: s.id, stale: true });
    }
    for (const x of clinicalFindings(project, doc.code, h.code, plainOf(sec.text), pooled)) findings.push(x);
    if (h.code === '2.5.IN') findings.push(...indiaFindings(project, h.code, plainOf(sec.text)));
    if (/https?:\/\/|file:\/\/|[A-Z]:\\/.test(sec.text)) add('L2', h.code, 'error', 'The text has an absolute or web link; Module 2 links point to leaves in the dossier.');
  }
  // the dossier-level checks
  findings.push(...cesFindings(project, doc));
  const all = { ...docs, [doc.code]: doc };
  for (const f of coverage(project, all)) if (f.doc === doc.code) findings.push(f);
  if (doc.code === '2.5') {
    findings.push(...referenceFindings(doc.sections, '2.5.7'));
    findings.push(...repetition(doc, ['2.7.3', '2.7.4'].map((c) => docs[c]).filter(Boolean)));
    if (!doc.sections['2.5.6.2']?.na) findings.push(...brFindings(project, doc.br?.rows ?? [], renderText(doc.sections['2.5.6.4']?.text ?? '')), ...bandFindings(project, doc.br?.rows ?? []));
    const ind = indicationFinding(project, renderText(`${doc.sections['2.5.1']?.text ?? ''} ${doc.sections['2.5.6.1']?.text ?? ''}`));
    if (ind) findings.push({ ...ind, heading: '2.5.1' });
  } else {
    // 2.7 shares one reference list, 2.7.5: each summary is checked for citations with no entry,
    // and 2.7.5 for entries that no summary cites.
    const refs = all['2.7.5']?.sections?.['2.7.5'] ?? { text: '' };
    if (doc.code === '2.7.5') {
      const merged = Object.fromEntries(['2.7.1', '2.7.2', '2.7.3', '2.7.4', '2.7.6'].flatMap((c) => Object.entries(all[c]?.sections ?? {})));
      findings.push(...referenceFindings({ ...merged, '2.7.5': refs }, '2.7.5').filter((f) => !f.message.startsWith('Citation')));
    } else if (refs.text?.trim()) {
      for (const f of referenceFindings({ ...doc.sections, '2.7.5': refs }, '2.7.5')) {
        const n = /^Citation \[(\d+)\]/.exec(f.message)?.[1]; if (!n) continue;
        findings.push({ ...f, message: `${f.message.replace('the reference list', '2.7.5')}`, heading: Object.keys(doc.sections).find((k) => new RegExp(`\\[[^\\]]*\\b${n}\\b[^\\]]*\\]`).test(doc.sections[k].text ?? '')) ?? null });
      }
    }
  }
  const pages = docWords(doc) / WORDS_PER_PAGE, target = targetPages(project, doc.code);
  if (target && pages > target) add('LEN', null, 'warning', `About ${Math.ceil(pages)} pages against a target of ${target}.`);
  return { findings, errors: findings.filter((f) => f.severity === 'error'), warnings: findings.filter((f) => f.severity === 'warning'), pages: Math.max(1, Math.ceil(pages)), target };
}

// The nonclinical checker for 2.4 and 2.6: NOAELs, margins and durations against Module 4 (C1, C2),
// coverage of the Module 4 studies (C8), the M4S study order (C13), brief-summary lengths, plus
// empty headings, linked fields, links and length.
function checkNonclinical(project, doc) {
  const list = sources(project);
  const findings = [];
  const add = (code, heading, severity, message, extra = {}) => findings.push({ code, heading, severity, message, ...extra });
  const heads = headingsFor(project, doc.code);
  for (const h of heads) {
    const sec = doc.sections[h.code] ?? { text: '', na: false };
    if (sec.na) {
      if (h.required) add('C12', h.code, 'error', `${h.title} cannot be marked not applicable.`);
      else if ((sec.reason ?? '').trim().split(/\s+/).length < 4) add('C12', h.code, 'error', `${h.title} is marked not applicable: give the reason.`);
      continue;
    }
    if (!renderText(sec.text).trim()) { if (h.required) add('C0', h.code, 'error', `${h.title} is empty.`); continue; }
    for (const f of fieldsIn(sec.text)) {
      const s = list.find((x) => x.id === f.id);
      if (!s) add('C2', h.code, 'error', `A linked field points to a study fact that no longer exists (${f.id}).`, { stale: true });
      else if (!fieldCurrent(s, f, doc.rounding)) add('C2', h.code, 'error', `Linked field out of date: ${s.label} is now ${s.value} in ${s.leaf} (the text says ${f.value}).`, { source: s.id, stale: true });
    }
    findings.push(...nonclinicalFindings(project, h.code, plainOf(sec.text)));
    if (h.maxPages && words(sec.text) / WORDS_PER_PAGE > h.maxPages) add('LEN', h.code, 'warning', `${h.title} is about ${Math.ceil(words(sec.text) / WORDS_PER_PAGE)} pages; M4S suggests no more than ${h.maxPages}.`);
    if (/https?:\/\/|file:\/\/|[A-Z]:\\/.test(sec.text)) add('L2', h.code, 'error', 'The text has an absolute or web link; Module 2 links point to leaves in the dossier.');
  }
  findings.push(...nonclinicalCoverage(project, doc), ...studyOrder(project, doc, heads));
  const pages = docWords(doc) / WORDS_PER_PAGE, target = targetPages(project, doc.code);
  if (target && pages > target) add('LEN', null, 'warning', `About ${Math.ceil(pages)} pages against a target of ${target}.`);
  return { findings, errors: findings.filter((f) => f.severity === 'error'), warnings: findings.filter((f) => f.severity === 'warning'), pages: Math.max(1, Math.ceil(pages)), target };
}

// The Module 3 leaves a document links to: every linked field's leaf, and every section number
// the text cites.
export function linksOf(project, doc) {
  const list = sources(project), out = new Set();
  for (const sec of Object.values(doc.sections)) {
    if (sec.na) continue;
    for (const f of fieldsIn(sec.text)) { const s = list.find((x) => x.id === f.id); if (s) out.add(s.leaf); }
    for (const m of plainOf(sec.text).matchAll(/\b(3\.2\.[SPAR](?:\.\d+){0,2})\b/g)) out.add(m[1]);
    if (isNonclinical(doc.code)) {
      const t = plainOf(sec.text);
      for (const m of t.matchAll(/\b(4\.2(?:\.\d+){1,3}|4\.3|2\.6\.[1-7])\b/g)) if (m[1] !== doc.code) out.add(m[1]);
    }
    if (isClinical(doc.code)) {
      const t = plainOf(sec.text);
      if (/\b(pooled|integrated)\b/i.test(t) || fieldsIn(sec.text).some((f) => f.id.startsWith('pool.'))) out.add('5.3.5.3');
      for (const n of studyNames(project)) if (n.re.test(t)) out.add(studyLeaf(project, n.id));
      for (const m of t.matchAll(/\b(5\.3\.\d(?:\.\d)?|5\.[24]|2\.7\.[1-6])\b/g)) if (m[1] !== doc.code) out.add(m[1]);
    }
  }
  return [...out];
}

// ---------------------------------------------------------------- facts for the consistency matrix
// A placed summary states the facts it quotes. Only a value that differs from the product file is
// recorded, in the fact's own wording, so the matrix lights up exactly where the summary is wrong.
const FACT_FORMAT = {
  assay: (v) => `${v.replace('–', '-').replace(/%$/, '')}% of label claim`,
  storage: (v) => `Store at ${v}`,
};
export function statedFacts(project, doc) {
  const out = {};
  const prod = PRODUCTS[project.productId];
  for (const [code, sec] of Object.entries(doc.sections)) {
    if (sec.na) continue;
    for (const c of claimsIn(project, code, sec.text)) {
      const k = c.source.fact; if (!k || c.ok || out[k]) continue;
      const v = (FACT_FORMAT[k] ?? ((x) => x))(c.said);
      if (v !== prod.facts?.[k]) out[k] = v;
    }
  }
  return out;
}

// ---------------------------------------------------------------- placing in the tree
const FILE = { '2.2': 'introduction.pdf', '2.3': 'quality-overall-summary.pdf', '2.4': 'nonclinical-overview.pdf', '2.6.1': 'introduction-nonclinical.pdf', '2.6.2': 'pharmacology-written-summary.pdf', '2.6.3': 'pharmacology-tabulated-summary.pdf', '2.6.4': 'pk-written-summary.pdf', '2.6.5': 'pk-tabulated-summary.pdf', '2.6.6': 'toxicology-written-summary.pdf', '2.6.7': 'toxicology-tabulated-summary.pdf', '2.5': 'clinical-overview.pdf', '2.7.1': 'summary-biopharm.pdf', '2.7.2': 'summary-clin-pharm.pdf', '2.7.3': 'summary-clin-efficacy.pdf', '2.7.4': 'summary-clin-safety.pdf', '2.7.5': 'literature-references.pdf', '2.7.6': 'synopses.pdf' };
export function placeSummary(project, seqNumber, code) {
  const seq = seqByNumber(project, seqNumber);
  if (!seq || seq.status === 'published') throw new Error(`Sequence ${seqNumber} is published. Create a new sequence to send the summary.`);
  const doc = getDoc(project, code);
  const chk = checkDoc(project, doc);
  const heads = headingsFor(project, code).filter((h) => !doc.sections[h.code]?.na);
  const prev = Object.values(project.documents).filter((d) => d.m2?.code === code).sort((a, b) => b.version - a.version)[0];
  const version = (prev?.version ?? 0) + 1;
  const id = `m2-${code.replace(/\./g, '')}-v${version}`;
  project.documents[id] = makeDoc({
    id, section: code, title: m2Doc(code).title, fileName: FILE[code] ?? `m2-${code.replace(/\./g, '-')}.pdf`,
    pages: chk.pages + 1, ...(project.region === 'JP' ? { lang: jpLanguage(doc) } : {}), bookmarks: Math.max(2, heads.length), links: linksOf(project, doc), version,
    factOverrides: statedFacts(project, doc),
    m2: { code, version, words: docWords(doc), sections: structuredClone(doc.sections), ...(doc.br ? { br: structuredClone(doc.br) } : {}), rounding: doc.rounding ?? 'source', blocks: structuredClone(doc.blocks ?? []), replaces: replacesEarlier(project, seqNumber, code), changeSummary: doc.changeSummary ?? '', trackedCopy: !!doc.trackedCopy, ...(doc.jp ? { jp: structuredClone(doc.jp) } : {}), ...(doc.tables ? { tables: structuredClone(doc.tables) } : {}), errors: chk.errors.length, placedAt: new Date().toISOString() },
    userId: project.userId, classId: project.classId ?? null,
  });
  // In this sequence already: point the leaf at the new version. In an earlier sequence: replace it.
  const here = seq.leaves.find((l) => l.nodeCode === code && !isRetireOp(l.operation));
  if (here) updateLeaf(project, seqNumber, here.id, { docId: id, title: project.documents[id].title });
  else {
    const st = lifecycleState(project, seqNumber);
    const earlier = [...st.entries.values()].find((e) => e.status === 'current' && e.leaf.nodeCode === code && e.seq !== seqNumber);
    placeDoc(project, seqNumber, id, code, earlier ? 'replace' : 'new', earlier ? { seq: earlier.seq, leafId: earlier.leaf.id } : null);
  }
  doc.version = version + 1;
  touch(project);
  return { docId: id, errors: chk.errors.length, message: `Placed ${code} ${m2Doc(code).title} (version ${version}) in sequence ${seqNumber}${here ? '' : ''}.` };
}

// The written summaries in the current view, and what the validator says about each.
export function placedSummaries(project, seqNumber) {
  const st = lifecycleState(project, seqNumber);
  return [...st.entries.values()].filter((e) => e.status === 'current').map((e) => ({ entry: e, doc: docForLeaf(project, e.leaf) })).filter((x) => x.doc?.m2);
}
export function checkPlaced(project, doc) {
  return checkDoc(project, { code: doc.m2.code, sections: doc.m2.sections, br: doc.m2.br, rounding: doc.m2.rounding, blocks: doc.m2.blocks, jp: doc.m2.jp });
}
