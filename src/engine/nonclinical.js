// Module 2 nonclinical (Phase 6C): the structured Module 4 facts that 2.4 and 2.6 summarise, the
// order ICH M4S sets for the studies in 2.6, and the checks on NOAELs, margins and durations.
//
// M4S (paraphrased): within each type of study, in vitro before in vivo; then by species (mouse,
// rat, hamster, other rodents, rabbit, dog, non-human primate, other non-rodent mammals,
// non-mammals); then by route (the intended human route first); then by duration, shortest first.
import { PRODUCTS } from './model.js';

export const SPECIES = ['bacteria', 'cells', 'mouse', 'rat', 'hamster', 'other rodent', 'rabbit', 'dog', 'minipig', 'monkey', 'other mammal', 'non-mammal'];
const days = (d) => { const m = /(\d+)\s*(day|week|month|year)/i.exec(d ?? ''); if (!m) return /single/i.test(d ?? '') ? 1 : 0; return Number(m[1]) * { day: 1, week: 7, month: 30, year: 365 }[m[2].toLowerCase()]; };

/** Module 4 studies of the project with their structured facts, in M4S order. */
export function module4Studies(project) {
  const humanRoute = /oral/i.test(PRODUCTS[project.productId]?.product?.route ?? '') ? 'oral' : '';
  const list = Object.values(project.documents).filter((d) => d.nc && d.section?.startsWith('4.') && !d.decoy).map((d) => ({ ...d.nc, docId: d.id, leaf: d.section, title: d.title }));
  const key = (s) => [s.leaf.split('.').map((x) => x.padStart(3, '0')).join('.'), s.inVitro ? 0 : 1, SPECIES.indexOf(s.species) < 0 ? 99 : SPECIES.indexOf(s.species), s.route === humanRoute ? 0 : 1, days(s.duration)];
  const cmp = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };
  return list.sort(cmp).map((s, i) => ({ ...s, rank: i }));
}
export const humanExposure = (project) => PRODUCTS[project.productId]?.nonclinical ?? null;

/** Linked-field sources: each study's NOAEL, margin, duration and species. */
export function nonclinicalSources(project) {
  const out = [];
  for (const s of module4Studies(project)) {
    const add = (k, label, value) => value && value !== '—' && out.push({ id: `${s.study}.${k}`, study: s.study, leaf: s.leaf, dest: s.study, label: `${s.study} ${label}`, value, kind: 'nc', scope: '2.' });
    add('noael', 'NOAEL', s.noael);
    add('margin', `exposure margin (${s.marginBasis ?? 'AUC'})`, s.margin);
    add('duration', 'duration', s.duration);
    add('system', 'species or test system', s.system);
    (s.also ?? []).forEach((x) => { add(`${x.key}.noael`, `${x.label} NOAEL`, x.noael); add(`${x.key}.margin`, `${x.label} exposure margin`, x.margin); });
  }
  return out;
}

// Which Module 4 section each Module 2 nonclinical document covers.
export const COVERS = { '2.6.2': '4.2.1', '2.6.3': '4.2.1', '2.6.4': '4.2.2', '2.6.5': '4.2.2', '2.6.6': '4.2.3', '2.6.7': '4.2.3' };
export const isNonclinical = (code) => code === '2.4' || code.startsWith('2.6');
const SENT = /(?<=[.;!?])\s+(?=[A-Z(])|\n+/;
const STUDY = /\bHRN-\d{4}\b|\b[A-Z]{2,4}-N\d{3,4}\b/g;
const bare = (t) => (t ?? '').replace(/⟦[^⟧]*⟧/g, ' ');
// Every value a study states: its main NOAEL and margin, and any further ones (a second species).
const valuesOf = (s, field) => [s[field], ...(s.also ?? []).map((x) => x[field])].filter(Boolean);

/** C2 (and C1) on one heading: NOAELs, margins and durations against the study each sentence names. */
export function nonclinicalFindings(project, headingCode, plain) {
  const f = [];
  const studies = module4Studies(project);
  const byId = Object.fromEntries(studies.map((s) => [s.study, s]));
  const allNoael = new Set(studies.flatMap((s) => valuesOf(s, 'noael'))), allMargin = new Set(studies.flatMap((s) => valuesOf(s, 'margin')));
  for (const sen of plain.split(SENT).map((x) => x.trim()).filter(Boolean)) {
    const named = [...new Set(sen.match(STUDY) ?? [])].filter((id) => byId[id]);
    for (const id of sen.match(STUDY) ?? []) if (!byId[id]) f.push({ code: 'C1', heading: headingCode, severity: 'error', message: `${id} is not a study in Module 4.`, said: id });
    const noaels = [...sen.matchAll(/NOAEL[^.;]{0,30}?(\d[\d,]*(?:\.\d+)?)\s*mg\/kg(\/day)?/gi)].map((m) => `${m[1].replace(',', '')} mg/kg${m[2] ?? ''}`);
    const margins = [...sen.matchAll(/(\d+(?:\.\d+)?)[- ]?(?:fold|times)\b/gi)].map((m) => `${m[1]}-fold`);
    const weeks = [...sen.matchAll(/(\d+)[- ]week\b/gi)].map((m) => `${m[1]} weeks`);
    const check = (vals, field, label) => {
      for (const v of vals) {
        if (named.length === 1) { const s = byId[named[0]]; if (s[field] && !valuesOf(s, field).includes(v)) f.push({ code: 'C2', heading: headingCode, severity: 'error', message: `${s.study}: the text gives the ${label} as ${v}; ${s.leaf} gives ${s[field]}.`, said: v, source: `${s.study}.${field === 'noael' ? 'noael' : field === 'margin' ? 'margin' : 'duration'}` }); }
        else if (named.length > 1) { if (!named.some((id) => valuesOf(byId[id], field).includes(v))) f.push({ code: 'C2', heading: headingCode, severity: 'error', message: `No study named here (${named.join(', ')}) has a ${label} of ${v}.`, said: v }); }
        else if (field !== 'duration' && !(field === 'noael' ? allNoael : allMargin).has(v)) f.push({ code: 'C1', heading: headingCode, severity: 'error', message: `${label[0].toUpperCase()}${label.slice(1)} ${v} has no study: name the study it comes from.`, said: v });
      }
    };
    check(noaels, 'noael', 'NOAEL');
    check(margins, 'margin', 'exposure margin');
    check(weeks, 'duration', 'duration');
  }
  return f;
}

/** C13: the studies a 2.6 document names, in the order it first names them, against M4S order. */
export function studyOrder(project, doc, headings) {
  const rank = Object.fromEntries(module4Studies(project).map((s) => [s.study, s]));
  const seen = [];
  for (const h of headings) {
    const sec = doc.sections[h.code]; if (!sec || sec.na || /Brief Summary|Discussion|Tables/i.test(h.title)) continue;
    for (const id of bare(sec.text).match(STUDY) ?? []) if (rank[id] && !seen.includes(id)) seen.push(id);
  }
  const f = [];
  for (let i = 1; i < seen.length; i++) {
    const a = rank[seen[i - 1]], b = rank[seen[i]];
    if (b.rank < a.rank) {
      const why = a.leaf !== b.leaf ? `${b.type.toLowerCase()} (${b.leaf}) comes before ${a.type.toLowerCase()} (${a.leaf})` : a.inVitro !== b.inVitro ? 'in vitro studies come before in vivo' : a.species !== b.species ? `${b.species} comes before ${a.species}` : 'shorter studies come first';
      f.push({ code: 'C13', heading: headings.find((h) => !/Brief Summary/i.test(h.title) && bare(doc.sections[h.code]?.text).includes(b.study))?.code ?? null, severity: 'warning', message: `${b.study} is presented after ${a.study}; in M4S order ${why}.` });
    }
  }
  return f;
}

/** C8: every Module 4 study of the section a 2.6 document covers is named in it. */
export function nonclinicalCoverage(project, doc) {
  const sec = COVERS[doc.code]; if (!sec) return [];
  const text = Object.values(doc.sections).filter((s) => !s.na).map((s) => bare(s.text)).join(' ');
  return module4Studies(project).filter((s) => s.leaf.startsWith(sec) && !text.includes(s.study)).map((s) => ({ code: 'C8', heading: null, severity: 'error', message: `${s.study} (${s.leaf}, ${s.title.replace(/^Study [^:]+:\s*/, '')}) is not covered in ${doc.code}.` }));
}

/** The tabulated summary for 2.6.3, 2.6.5 or 2.6.7, generated from Module 4 in M4S order. */
export function tabulated(project, code, token) {
  const sec = COVERS[code];
  const rows = module4Studies(project).filter((s) => s.leaf.startsWith(sec));
  const head = 'Study | Type | Species or test system | Route | Duration | NOAEL | Exposure margin | Location';
  const t = (s, k, v) => (v && v !== '—' ? token({ id: `${s.study}.${k}`, value: v }) : '—');
  return [head, ...rows.map((s) => [s.study, s.type, t(s, 'system', s.system), s.route, t(s, 'duration', s.duration), t(s, 'noael', s.noael), t(s, 'margin', s.margin), s.leaf].join(' | '))].join('\n');
}
