// Module 2 clinical (Phase 6B): the study results and designs that 2.5 and 2.7 summarise, and the
// checks C4 to C11. Results come from the TLF Programming Lab (bundled reference outputs, or the
// learner's own analysis package), designs from the Protocol Builder (bundled, or the learner's
// own project file). Everything is checked against them.
import { unzipSync, strFromU8 } from 'fflate';
import hrp301 from '../data/clinical/hrp-301.json' with { type: 'json' };
import glv301 from '../data/clinical/glv-12-301.json' with { type: 'json' };
import hrp302 from '../data/clinical/hrp-302.json' with { type: 'json' };
import { PRODUCTS } from './model.js';

export const BUNDLED = { 'HRP-301': hrp301, 'HRP-302': hrp302, 'GLV-12-301': glv301 };
export const STUDY_FORMAT = 'ectd-dossier-builder/clinical-study';

// ---------------------------------------------------------------- the studies of a project
export function studyData(project, id) {
  const own = project.clinical?.studies?.[id];
  return own ?? (BUNDLED[id] && PRODUCTS[project.productId]?.studies?.[id] ? BUNDLED[id] : null);
}
export function productStudies(project) {
  const prod = PRODUCTS[project.productId];
  // A biosimilar built without its comparative efficacy study leaves that study out of the dossier.
  const skip = project.module2?.settings?.noCes ? prod?.cesStudy : null;
  return Object.entries(prod?.studies ?? {}).filter(([id]) => id !== skip).map(([id, title]) => ({ id, title, data: studyData(project, id) }));
}
/** The Module 5 leaf that holds a study's report. */
export function studyLeaf(project, id) {
  const d = Object.values(project.documents).find((x) => x.section?.startsWith('5.3') && (x.study === id || x.title?.includes(id)) && !x.decoy);
  return d?.section ?? '5.3.5.1';
}
// Aliases a sentence may use for a study: its code and its acronym.
export function studyNames(project) {
  const out = [];
  for (const s of productStudies(project)) {
    out.push({ id: s.id, re: new RegExp(`\\b${s.id.replace(/[-]/g, '[- ]?')}\\b`, 'i') });
    const acr = s.data?.protocol?.acronym ?? /\(([A-Z][A-Z0-9-]+-\d)\)/.exec(s.title)?.[1];
    if (acr) out.push({ id: s.id, re: new RegExp(`\\b${acr.replace(/-/g, '[- ]?')}\\b`, 'i') });
  }
  return out;
}

// ---------------------------------------------------------------- sources from outputs and protocols
const NUM = /<?-?\d+(?:\.\d+)?/g;
export function clinicalSources(project) {
  const out = [];
  for (const s of productStudies(project)) {
    const d = s.data;
    const leaf = studyLeaf(project, s.id);
    const k = keyResultsOf(project, s.id);
    if (!d && k) {
      const add = (id, label, value) => out.push({ id: `${s.id}.k.${id}`, study: s.id, output: 'key', leaf, dest: 'Key results', label, value: String(value), kind: 'result', scope: '2.' });
      add('subjects', 'Subjects', k.subjects); add('design', 'Design', k.design);
      for (const r of k.results) add(r.id, r.label, r.value);
    }
    if (!d) continue;
    for (const o of d.outputs) {
      if (!o.display) continue;
      const dest = o.title.replace(/:.*/, '');
      o.display.rows.forEach((r, ri) => r.cells.forEach((c, ci) => {
        [...c.text.matchAll(NUM)].forEach((m, k) => out.push({ id: `${s.id}.${o.id}.${ri}.${ci}.${k}`, study: s.id, output: o.id, leaf, dest, label: `${r.label}, ${o.display.head[ci] ?? ''}`.replace(/, $/, ''), value: m[0], cell: c.text, kind: 'result', scope: '2.' }));
      }));
    }
    const p = d.protocol, f = p?.facts ?? {};
    const add = (k, label, value) => out.push({ id: `${s.id}.p.${k}`, study: s.id, leaf, dest: 'Protocol', label, value: String(value), kind: 'design', scope: '2.' });
    if (f.treatmentWeeks) add('weeks', 'Treatment duration', `${f.treatmentWeeks} weeks`);
    if (f.participants) add('planned', 'Participants planned', f.participants);
    if (f.ageMin) add('ages', 'Age range', `${f.ageMin} to ${f.ageMax} years`);
    if (p?.nct) add('nct', 'Registration', p.nct);
    if (p?.acronym) add('acronym', 'Acronym', p.acronym);
    (p?.arms ?? []).forEach((a, i) => add(`arm${i + 1}`, `Arm ${i + 1}`, a.name));
    (p?.endpoints ?? []).filter((e) => e.level === 'Primary').forEach((e, i) => add(`primary${i ? i + 1 : ''}`, 'Primary endpoint', e.text));
  }
  const bw = PRODUCTS[project.productId]?.biowaiver;
  if (bw) for (const [k, label] of [['strength', 'Strength waived'], ['f2', 'f2 similarity factor'], ['basis', 'Basis for the biowaiver']]) out.push({ id: `biowaiver.${k}`, study: 'Biowaiver', output: 'bw', leaf: '3.2.P.2', dest: 'Biowaiver request', label, value: bw[k], kind: 'result', scope: '2.' });
  return out;
}
const norm = (n) => { const x = Number(String(n).replace('<', '')); return Number.isFinite(x) ? String(x) : n; };
/** Key results of a study the builder has no outputs for (bioequivalence, biosimilar PK), from the product file. */
export const keyResultsOf = (project, id) => PRODUCTS[project.productId]?.keyResults?.[id] ?? null;
export function numbersOf(project, id) {
  const d = studyData(project, id); const set = new Set();
  const add = (t) => { for (const m of String(t).matchAll(NUM)) { set.add(m[0]); set.add(norm(m[0])); set.add(norm(m[0].replace('-', ''))); } };
  if (!d) { const k = keyResultsOf(project, id); if (k) { add(k.design); add(k.subjects); for (const r of k.results) { add(r.value); add(r.label); } } return set; }
  for (const o of d.outputs) if (o.display) { o.display.head.forEach(add); for (const r of o.display.rows) { add(r.label); r.cells.forEach((c) => add(c.text)); } }
  const f = d.protocol?.facts ?? {};
  for (const k of ['participants', 'perArm', 'treatmentWeeks', 'followUpWeeks', 'participationWeeks', 'ageMin', 'ageMax', 'dropoutPct']) if (f[k] != null) add(f[k]);
  for (const a of d.protocol?.arms ?? []) add(a.name);
  for (const e of d.protocol?.endpoints ?? []) add(e.text);
  return set;
}
export function pValues(project, id) {
  const d = studyData(project, id); const out = [];
  for (const o of d?.outputs ?? []) for (const r of o.display?.rows ?? []) if (/p-value/i.test(r.label)) for (const c of r.cells) { const v = Number(c.text.replace('<', '')); if (c.text && Number.isFinite(v)) out.push({ output: o.id, v, text: c.text }); }
  return out;
}
/** Participants exposed in a study: the total of the n row of its exposure table. */
export function exposedOf(project, id) {
  const o = studyData(project, id)?.outputs.find((x) => /exposure/i.test(x.title) && x.display);
  const r = o?.display.rows.find((x) => x.label.trim() === 'n');
  const v = r && parseInt(r.cells.at(-1)?.text ?? '', 10);
  return Number.isFinite(v) ? v : null;
}
export function randomised(project, id) {
  const d = studyData(project, id);
  for (const o of d?.outputs ?? []) for (const r of o.display?.rows ?? []) if (/^randomi[sz]ed$/i.test(r.label.trim())) return Number(r.cells.at(-1)?.text);
  return null;
}

// ---------------------------------------------------------------- imports
const round = (v, d) => (Math.round(v * 10 ** d + (v >= 0 ? 1e-9 : -1e-9)) / 10 ** d).toFixed(d);
const dec = (s) => (s.includes('.') ? s.split('.')[1].length : 0);
const statsOf = (f, an, g, cat) => { const c = (n) => f.columns.indexOf(n); return f.rows.filter((r) => r[c('ANALYSIS')] === an && r[c('GROUP')] === g && (r[c('CATEGORY')] ?? null) === cat && r[c('VALUE')] !== null && Number.isFinite(Number(r[c('VALUE')]))).map((r) => ({ stat: String(r[c('STAT')]), value: Number(r[c('VALUE')]) })); };
/** Redraw one cell: each number is replaced by the learner's value of the same statistic (as the CSR Studio does). */
export function redraw(text, ref, mine) {
  const used = new Set();
  return text.replace(/(<)?-?\d+(?:\.\d+)?/g, (m, lt) => {
    const raw = m.replace('<', ''), d = dec(raw), x = Number(raw);
    const i = ref.findIndex((s, k) => !used.has(k) && (lt ? s.value < x : round(s.value, d) === round(x, d)));
    if (i < 0) return m;
    used.add(i);
    const v = mine.find((s) => s.stat === ref[i].stat)?.value;
    if (v === undefined) return m;
    return lt ? (v < x ? m : round(v, d)) : round(v, d);
  });
}
function applyResults(study, tables, source) {
  const base = BUNDLED[study]; if (!base) throw new Error(`The file is for ${study}, which has no outputs in the builder (HRP-301, HRP-302 and GLV-12-301 do).`);
  const data = structuredClone(base), changed = [];
  for (const o of data.outputs) {
    if (o.kind !== 'ard' || !tables[o.id]) continue;
    let diff = false;
    for (const r of o.display?.rows ?? []) for (const c of r.cells) {
      if (!c.keys?.length || !c.text.trim()) continue;
      const t = redraw(c.text, c.keys.flatMap((x) => statsOf(o.frame, x.an, x.g, x.cat)), c.keys.flatMap((x) => statsOf(tables[o.id], x.an, x.g, x.cat)));
      if (t !== c.text) { diff = true; c.text = t; }
    }
    o.frame = tables[o.id];
    if (diff) changed.push(o.id);
  }
  data.source = source;
  return { data, changed };
}
function fromReportingEvent(r, source) {
  if (!r || typeof r.id !== 'string' || !r.id.startsWith('RE_') || !Array.isArray(r.analyses)) throw new Error('This is not an analysis results file from the TLF Programming Lab.');
  const tables = {};
  for (const a of r.analyses) {
    const p = `${a.methodId}_`;
    tables[a.id.replace(/^AN_/, '')] = { columns: ['ANALYSIS', 'GROUP', 'CATEGORY', 'STAT', 'VALUE'], rows: (a.results ?? []).map((x) => [x.analysis, x.resultGroups?.[0]?.groupName ?? null, x.category ?? null, x.operationId.startsWith(p) ? x.operationId.slice(p.length) : x.operationId, x.rawValue]) };
  }
  return applyResults(r.id.slice(3), tables, source);
}
/** A TLF Programming Lab analysis package (zip), its reporting event, or a study-outputs file. */
export function readOutputsFile(name, bytes) {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const files = unzipSync(bytes), ars = files['ars-reporting-event.json'];
    if (!ars) throw new Error('This zip is not a TLF Programming Lab analysis package (no ars-reporting-event.json).');
    return fromReportingEvent(JSON.parse(strFromU8(ars)), `TLF Programming Lab analysis package (${name})`);
  }
  let j; try { j = JSON.parse(strFromU8(bytes)); } catch { throw new Error('This file is not a zip or JSON.'); }
  if (j.format === 'csr-studio/study-outputs' || j.format === STUDY_FORMAT) {
    if (!BUNDLED[j.study]) throw new Error(`Unknown study ${j.study}.`);
    const base = structuredClone(BUNDLED[j.study]);
    base.outputs = j.outputs.filter((o) => o.kind !== 'dataset'); base.source = `${j.source ?? 'Study outputs'} (${name})`;
    return { data: base, changed: base.outputs.map((o) => o.id) };
  }
  return fromReportingEvent(j, `TLF Programming Lab reporting event (${name})`);
}
/** A Protocol Builder project file or application bundle: the design facts that 2.7.6 uses. */
export function readProtocolFile(text) {
  let j; try { j = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('This file is not JSON.'); }
  const data = j?.format === 'protocol-builder-project' ? (j.project ?? j).versions?.at(-1)?.data : null;
  if (!data?.title) throw new Error('This is not a Protocol Builder project file (Export page, project file).');
  const t = data.title, id = t['Sponsor Protocol Identifier'];
  if (!BUNDLED[id]) throw new Error(`The protocol is for ${id}; the builder has outputs for HRP-301, HRP-302 and GLV-12-301 only.`);
  return { id, protocol: { title: t['Full Title'], acronym: t['Trial Acronym'], id, phase: t['Trial Phase'], nct: (t['NCT Number'] ?? '').replace(' (fictional)', ''), population: data.design?.['Population Diagnosis or Condition'], control: data.design?.['Control Description'], randomisation: data.design?.['Randomisation Type'], facts: data.facts, arms: (data.arms ?? []).map((a) => ({ name: a.name, intervention: a.intervention, ratio: a.ratio })), endpoints: (data.endpoints ?? []).map((e) => ({ level: e.level, text: e.text })), interventions: (data.interventions ?? []).map((i) => `${i.name}: ${i.dose}`) } };
}
export function importOutputs(project, name, bytes) {
  const r = readOutputsFile(name, bytes);
  project.clinical ??= { studies: {} }; project.clinical.studies ??= {};
  const prev = project.clinical.studies[r.data.study];
  if (prev?.protocol && prev.protocolSource) { r.data.protocol = prev.protocol; r.data.protocolSource = prev.protocolSource; }
  project.clinical.studies[r.data.study] = { ...r.data, importedAt: new Date().toISOString(), userId: project.userId, classId: project.classId ?? null };
  return r;
}
export function importProtocol(project, name, text) {
  const r = readProtocolFile(text);
  project.clinical ??= { studies: {} }; project.clinical.studies ??= {};
  const cur = project.clinical.studies[r.id] ?? structuredClone(BUNDLED[r.id]);
  project.clinical.studies[r.id] = { ...cur, protocol: r.protocol, protocolSource: `Protocol Builder (${name})`, importedAt: new Date().toISOString(), userId: project.userId, classId: project.classId ?? null };
  return r;
}

// ---------------------------------------------------------------- the clinical checks
const SENT = /(?<=[.;!?])\s+(?=[A-Z(])|\n+/;
// Numbers that are design constants or regulatory limits, not results: the bioequivalence limits
// (80.00–125.00%) and the 90% and 95% confidence levels among them.
const DESIGN = /^(?:0|1|2|3|4|5|10|25|65|75|80|80\.00|90|95|100|125|125\.00|2024|2025|2026|2027)$/;
export function clinicalFindings(project, code, headingCode, plain, extra = new Set()) {
  const f = [];
  const names = studyNames(project);
  const studiesIn = (t) => [...new Set(names.filter((n) => n.re.test(t)).map((n) => n.id))];
  const headStudy = headingCode.startsWith('2.7.6.') ? headingCode.slice(6) : null;
  for (const sen of plain.split(SENT).map((x) => x.trim()).filter(Boolean)) {
    const ids = headStudy ? [headStudy] : studiesIn(sen);
    const withData = ids.filter((i) => studyData(project, i) || keyResultsOf(project, i));
    // C15: a bioequivalence claim needs every 90% confidence interval within 80.00–125.00%.
    if (/bioequivalen|\bequivalent\b/i.test(sen)) for (const m of sen.matchAll(/(\d+(?:\.\d+)?)\s*%?\s*(?:–|-|to)\s*(\d+(?:\.\d+)?)\s*%/g)) { const lo = Number(m[1]), hi = Number(m[2]); if (lo > 50 && (lo < 80 || hi > 125)) f.push({ code: 'C15', heading: headingCode, severity: 'error', message: `A 90% CI of ${m[1]}–${m[2]}% is outside 80.00–125.00%, so it cannot support bioequivalence.`, said: m[0] }); }
    const pool = new Set([...withData.flatMap((i) => [...numbersOf(project, i)]), ...extra]);
    // C4 design facts: duration, doses and planned size
    for (const i of withData) {
      if (!studyData(project, i)) continue;
      const p = studyData(project, i).protocol, fx = p?.facts ?? {};
      // weeks: right if any study the sentence names has that duration (or that data cut)
      const weeksOk = (w) => withData.some((j) => { const d = studyData(project, j); const x = d?.protocol?.facts ?? {}; return [x.treatmentWeeks, x.followUpWeeks, x.participationWeeks, parseInt(d?.cut ?? '', 10)].map(String).includes(w); });
      if (i === withData.find((j) => studyData(project, j))) for (const m of sen.matchAll(/(\d+)[- ]weeks?\b/gi)) if (!weeksOk(m[1])) f.push({ code: 'C4', heading: headingCode, severity: 'error', message: `${i}: "${m[0]}" does not match the protocol (${fx.treatmentWeeks} weeks of treatment)${studyData(project, i).cut ? ` or the data cut (${studyData(project, i).cut})` : ''}.`, said: m[0] });
      const doses = [...(p?.arms ?? []).map((a) => a.name), ...(p?.interventions ?? [])].flatMap((a) => [...a.matchAll(/(\d+(?:\.\d+)?)\s*mg/g)].map((x) => x[1]));
      for (const m of sen.matchAll(/(\d+(?:\.\d+)?)\s*mg\b/g)) if (doses.length && !doses.includes(m[1])) f.push({ code: 'C4', heading: headingCode, severity: 'error', message: `${i}: ${m[0]} is not a dose in the protocol (${doses.map((x) => `${x} mg`).join(', ')}).`, said: m[0] });
      const pl = /(\d+)\s*(?:participants|patients|subjects)\s*(?:were\s*)?planned|planned\s*(?:sample\s*size\s*(?:of|was)\s*)?(\d+)/i.exec(sen);
      if (pl && fx.participants && Number(pl[1] ?? pl[2]) !== fx.participants) f.push({ code: 'C4', heading: headingCode, severity: 'error', message: `${i}: the protocol plans ${fx.participants} participants, not ${pl[1] ?? pl[2]}.`, said: pl[0] });
      // C5 patient numbers
      const rn = /(\d+)\s*(?:participants|patients|subjects|adults)?\s*(?:were\s*)?randomi[sz]ed|randomi[sz]ed\s*(\d+)(?![\d:])/i.exec(sen);
      const r = randomised(project, i);
      if (rn && r != null && Number(rn[1] ?? rn[2]) !== r && !/each|per\s+(?:arm|group)|group/i.test(sen)) f.push({ code: 'C5', heading: headingCode, severity: 'error', message: `${i}: ${rn[1] ?? rn[2]} randomised; the disposition table gives ${r}.`, said: rn[0] });
      // C5 totals: a total across the named studies must equal the sum of each study's exposed (or randomised) participants
      if (i === withData.find((j) => studyData(project, j)) && withData.filter((j) => studyData(project, j)).length >= 2 && /\b(in total|overall|altogether|across|combined|in all)\b/i.test(sen)) {
        const tm = /(\d[\d,]*)\s*(?:participants|patients|subjects|adults)\b(?!\s*(?:were\s*)?randomi)/i.exec(sen);
        const parts = withData.filter((j) => studyData(project, j)).map((j) => ({ j, n: exposedOf(project, j) ?? randomised(project, j) }));
        if (tm && parts.every((x) => x.n != null)) {
          const sum = parts.reduce((t, x) => t + x.n, 0);
          if (Number(tm[1].replace(/,/g, '')) !== sum) f.push({ code: 'C5', heading: headingCode, severity: 'error', message: `The total of ${tm[1]} does not add up: ${parts.map((x) => `${x.j} ${x.n}`).join(' + ')} = ${sum}.`, said: tm[0] });
        }
      }
      // C7 wording against the evidence
      const ps = pValues(project, i);
      if (/\bsignificant(ly)?\b/i.test(sen) && !/\b(not|no|non)[- ](statistically )?significant/i.test(sen) && ps.length && !ps.some((x) => x.v < 0.05)) f.push({ code: 'C7', heading: headingCode, severity: 'warning', message: `${i}: "significant" with p-values of ${ps.map((x) => x.text).join(', ')}; no comparison reached p < 0.05.` });
      else if (/\b(demonstrated|proved|established)\s+(efficacy|superiority|benefit)|\bsuperior to\b/i.test(sen) && ps.length && !ps.some((x) => x.v < 0.05)) f.push({ code: 'C7', heading: headingCode, severity: 'warning', message: `${i}: the claim is stronger than the results (no comparison reached p < 0.05).` });
    }
    // C6 statistics against the outputs (C1 when no study is named)
    const stats = [...sen.matchAll(/(?<![\w.±-])(<?-?\d+\.\d+(?!\.?\d)|\d+(?=\s*%)|\d+(?=\s*\(\d))/g)].map((m) => m[1]).filter((n) => !/^\d\.\d+(\.\d+)+$/.test(n));
    const xrefs = new Set([...sen.matchAll(/\b\d+(?:\.\d+){1,4}\b/g)].filter((m) => /^(?:[1-5]\.\d+(?:\.\d+)+|1[0-9]\.\d+(?:\.\d+)*)$/.test(m[0]) && m[0].split('.').length >= 3).map((m) => m[0]));
    for (const m of sen.matchAll(/\((\d\.\d)\)|\b(?:in|see|section|Module)\s+(\d\.\d)\b/g)) xrefs.add(m[1] ?? m[2]);
    for (const n of stats) {
      if (xrefs.has(n) || DESIGN.test(n)) continue;
      const nn = norm(n);
      if (withData.length) {
        if (!pool.has(n) && !pool.has(nn) && !pool.has(norm(n.replace('-', '')))) f.push({ code: 'C6', heading: headingCode, severity: 'error', message: `${withData.join(', ')}: ${n} is not in the study's outputs.`, said: n });
        // W1: a result typed rather than inserted from its table cell (statistics only, not design facts)
        else if (/\./.test(n) || /%/.test(sen.slice(sen.indexOf(n), sen.indexOf(n) + n.length + 2))) f.push({ code: 'W1', heading: headingCode, severity: 'warning', message: `${n} is typed: insert it from ${withData[0]}'s outputs so it links to its table.`, said: n, unlinked: true });
      }
      else if (/%|p\s*[=<]/.test(sen)) {
        const any = extra.has(n) || extra.has(nn) || productStudies(project).some((s) => s.data && (numbersOf(project, s.id).has(n) || numbersOf(project, s.id).has(nn)));
        if (!any) f.push({ code: 'C1', heading: headingCode, severity: 'error', message: `${n} has no source: name the study it comes from, or link it.`, said: n });
      }
    }
  }
  return f;
}
/** C8: every study in the tabular listing is covered where it belongs, and has a synopsis. */
export function coverage(project, docs) {
  const f = [];
  const where = (id) => { const l = studyLeaf(project, id); return l.startsWith('5.3.1') ? '2.7.1' : l.startsWith('5.3.3') || l.startsWith('5.3.4') ? '2.7.2' : '2.7.3'; };
  const text = (code) => Object.values(docs[code]?.sections ?? {}).map((s) => s.text).join(' ');
  const names = studyNames(project);
  const named = (id, t) => names.some((n) => n.id === id && n.re.test(t));
  for (const s of productStudies(project)) {
    const code = where(s.id);
    if (docs[code] && !named(s.id, text(code)) && !(code === '2.7.3' && named(s.id, text('2.7.4')))) f.push({ code: 'C8', heading: null, doc: code, severity: 'error', message: `${s.id} (${s.title}) is not mentioned in ${code}.` });
  }
  return f;
}
/** C10: every citation [n] has a reference, and every reference is cited. */
export function referenceFindings(sections, refHeading) {
  const f = [];
  const refs = new Set([...(sections[refHeading]?.text ?? '').matchAll(/^\s*\[?(\d+)[\].]/gm)].map((m) => m[1]));
  const cited = new Set(Object.entries(sections).filter(([k]) => k !== refHeading).flatMap(([, s]) => [...(s.text ?? '').matchAll(/\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g)].flatMap((m) => m[1].split(/\s*[,–-]\s*/))));
  for (const c of cited) if (!refs.has(c)) f.push({ code: 'C10', heading: refHeading, severity: 'warning', message: `Citation [${c}] has no entry in the reference list.` });
  for (const r of refs) if (!cited.has(r)) f.push({ code: 'C10', heading: refHeading, severity: 'warning', message: `Reference ${r} is never cited.` });
  return f;
}
/** C11: the overview interprets; long sentences copied from a clinical summary are flagged. */
export function repetition(overview, summaries) {
  const f = [];
  const sum = summaries.map((d) => Object.values(d.sections).map((s) => s.text).join(' ').replace(/\s+/g, ' ').toLowerCase()).join(' ');
  if (!sum.trim()) return f;
  for (const [k, s] of Object.entries(overview.sections)) for (const sen of (s.text ?? '').split(SENT)) { const t = sen.replace(/\s+/g, ' ').trim().toLowerCase(); if (t.split(' ').length >= 15 && sum.includes(t)) f.push({ code: 'C11', heading: k, severity: 'warning', message: `Copied word for word from a clinical summary: "${sen.slice(0, 70)}…". The overview should interpret, not repeat.` }); }
  return f;
}

// ---------------------------------------------------------------- 2.5.6 benefits and risks, and the label
export const blankRow = (type) => ({ id: `br${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, type, name: '', study: '', measure: '', product: '', comparator: '', uncertainty: '', label: '' });
export function proposedLabel(project) {
  return PRODUCTS[project.productId]?.proposedLabel ?? null;
}
export function brFindings(project, rows, conclusion) {
  const f = [];
  const add = (code, severity, message) => f.push({ code, heading: '2.5.6', severity, message });
  const ben = rows.filter((r) => r.type === 'benefit'), risk = rows.filter((r) => r.type === 'risk');
  if (ben.length < 2) add('C0', 'error', 'List at least two key benefits.');
  if (risk.length < 2) add('C0', 'error', 'List at least two key risks.');
  const lab = proposedLabel(project);
  for (const r of rows) {
    const nm = r.name || '(unnamed)';
    if (!r.name.trim() || !r.measure.trim()) { add('C0', 'error', `${nm}: give the name and the measure.`); continue; }
    if ((r.product || r.comparator) && !r.study) add('C1', 'error', `${nm}: name the study the values come from.`);
    if (r.study) {
      const pool = numbersOf(project, r.study);
      for (const v of [r.product, r.comparator].filter(Boolean)) for (const m of v.matchAll(/-?\d+(?:\.\d+)?/g)) if (!pool.has(m[0]) && !pool.has(norm(m[0]))) add('C6', 'error', `${nm}: ${m[0]} is not in ${r.study}'s outputs.`);
    }
    if (r.uncertainty.trim().split(/\s+/).length < 5) add('C0', 'error', `${nm}: say what is uncertain about it.`);
    if (r.type === 'risk' && lab) {
      const where = [...lab.warnings, ...lab.adverseReactions.map((a) => a.term)];
      if (!where.some((w) => w.toLowerCase().includes(r.name.toLowerCase()) || r.name.toLowerCase().includes(w.toLowerCase()))) add('C9', 'warning', `${nm} is not in the proposed label's warnings or adverse reactions; a key risk must be in the label.`);
    }
  }
  if (lab) for (const w of lab.warnings) if (!risk.some((r) => w.toLowerCase().includes(r.name.toLowerCase()) || r.name.toLowerCase().includes(w.toLowerCase()))) add('C9', 'warning', `The label warns of ${w.toLowerCase()}; 2.5.6 does not weigh it as a key risk.`);
  if (conclusion != null && conclusion.trim() && !/uncertain/i.test(conclusion)) add('C0', 'error', '2.5.6.4 must say how the uncertainties affect the conclusion.');
  return f;
}
export function indicationFinding(project, text) {
  const lab = proposedLabel(project); if (!lab) return null;
  const key = lab.indication.toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter((w) => w.length > 4);
  const said = text.toLowerCase();
  if (!/indicat|proposed for|for the treatment of/i.test(text)) return null;
  const miss = key.filter((w) => !said.includes(w));
  return miss.length > 2 ? { code: 'C9', severity: 'warning', message: `The indication differs from the proposed label: "${lab.indication}".` } : null;
}
