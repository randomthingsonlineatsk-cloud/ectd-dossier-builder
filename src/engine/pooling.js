// Integrated analyses (Phase 6C): pools of studies for 2.7.3 and 2.7.4, computed from the study
// outputs, the checks on why each study is pooled, and where the integrated summaries go by region.
import { productStudies, studyData } from './clinical.js';
import { PRODUCTS } from './model.js';

const uid = () => `pool${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export function newPool(project, purpose = 'safety') {
  return { id: uid(), name: purpose === 'efficacy' ? 'Pooled efficacy' : 'Pooled safety', purpose, studies: [], justification: {}, heterogeneity: '', placement: {}, userId: project.userId, classId: project.classId ?? null, createdAt: new Date().toISOString() };
}
export const pools = (project) => project.module2?.pools ?? [];

/** The design of a study: from its protocol when it has outputs, otherwise from the product file. */
export function designOf(project, id) {
  const d = studyData(project, id);
  if (d?.protocol) {
    const p = d.protocol;
    return { phase: p.phase, population: p.population, weeks: p.facts?.treatmentWeeks, control: /placebo/i.test(p.control ?? '') ? 'Placebo' : p.control, doses: (p.arms ?? []).map((a) => /(\d+(?:\.\d+)?\s*mg)/.exec(a.name)?.[1]).filter(Boolean) };
  }
  return PRODUCTS[project.productId]?.designs?.[id] ?? null;
}

// ---------------------------------------------------------------- reading the outputs
const out = (d, re) => d?.outputs.find((o) => o.display && re.test(o.title));
const armOf = (label) => (/placebo/i.test(label) ? 'Placebo' : /(\d+(?:\.\d+)?\s*mg)/.exec(label)?.[1].replace(/\s+/, ' ') ?? null);
const nOf = (t) => { const m = /^\s*(\d+)/.exec(t ?? ''); return m ? Number(m[1]) : null; };
const fmt = (v, d = 1) => (Math.round(v * 10 ** d + (v >= 0 ? 1e-9 : -1e-9)) / 10 ** d).toFixed(d);
// Column index → arm, skipping the total column.
const arms = (head) => head.map((h, i) => ({ i, arm: armOf(h), N: Number(/N=(\d+)/.exec(h)?.[1] ?? NaN) })).filter((x) => x.arm);

/** Exposure, adverse events and binary efficacy endpoints, pooled over the studies with outputs. */
export function poolResults(project, pool) {
  const studies = pool.studies.map((id) => ({ id, d: studyData(project, id) })).filter((s) => s.d);
  const res = { studies: studies.map((s) => s.id), arms: [], exposure: {}, durcats: [], durcat: {}, ae: [], efficacy: [] };
  if (!studies.length) return res;
  const armSet = new Set();
  // exposure: participants and participant-years by arm
  for (const s of studies) {
    const t = out(s.d, /exposure/i); if (!t) continue;
    const n = t.display.rows.find((r) => r.label.trim() === 'n'), py = t.display.rows.find((r) => /participant-years/i.test(r.label));
    for (const a of arms(t.display.head)) {
      armSet.add(a.arm);
      const e = (res.exposure[a.arm] ??= { n: 0, py: 0 });
      e.n += nOf(n?.cells[a.i]?.text) ?? 0; e.py += Number(py?.cells[a.i]?.text) || 0;
      // duration categories ("1-28 days", ">84 days"), summed over the studies
      for (const r of t.display.rows.filter((x) => /^\s*[<>≥]?\s*\d+(-\d+)?\s*days\s*$/.test(x.label))) {
        const lab = r.label.trim(); if (!res.durcats.includes(lab)) res.durcats.push(lab);
        const c = (res.durcat[a.arm] ??= {}); c[lab] = (c[lab] ?? 0) + (nOf(r.cells[a.i]?.text) ?? 0);
      }
    }
  }
  // adverse events by row (system class or preferred term), summed counts over summed N
  const aeRows = new Map(), N = {};
  for (const s of studies) {
    const t = out(s.d, /adverse events/i); if (!t) continue;
    const cols = arms(t.display.head);
    for (const a of cols) N[a.arm] = (N[a.arm] ?? 0) + a.N;
    for (const r of t.display.rows) {
      const x = aeRows.get(r.label) ?? { term: r.label, indent: r.indent ?? null, n: {} };
      for (const a of cols) x.n[a.arm] = (x.n[a.arm] ?? 0) + (nOf(r.cells[a.i]?.text) ?? 0);
      aeRows.set(r.label, x);
    }
  }
  for (const s of studies) { const t = out(s.d, /adverse events/i); if (!t) for (const a of Object.keys(N)) N[a] = NaN; }
  res.ae = [...aeRows.values()].map((x) => ({ ...x, pct: Object.fromEntries(Object.entries(x.n).map(([a, n]) => [a, N[a] ? fmt((100 * n) / N[a]) : '']) ) }));
  res.aeN = N;
  // binary endpoints: each study's difference from placebo, and the inverse-variance weighted estimate
  const ids = studies[0].d.outputs.filter((o) => o.display?.rows?.some((r) => /^N$/.test(r.label.trim())) && o.display.rows.some((r) => /p-value/i.test(r.label))).map((o) => o.id);
  for (const oid of ids) {
    const per = studies.map((s) => ({ id: s.id, o: s.d.outputs.find((o) => o.id === oid) })).filter((x) => x.o);
    if (per.length !== studies.length) continue;
    const name = per[0].o.display.rows.find((r) => /n \(%\)/.test(r.label))?.label.replace(/, n \(%\)$/, '') ?? oid;
    const row = { output: oid, title: per[0].o.title.replace(/:.*/, ''), name, byStudy: [], pooled: {} };
    const doses = arms(per[0].o.display.head.map((h, i) => h)).map((a) => a.arm).filter((a) => a !== 'Placebo');
    for (const x of per) {
      const head = x.o.display.head, Nr = x.o.display.rows.find((r) => /^N$/.test(r.label.trim())), R = x.o.display.rows.find((r) => /n \(%\)/.test(r.label));
      const col = (arm) => head.findIndex((h) => armOf(h) === arm);
      const at = (arm) => ({ r: nOf(R.cells[col(arm)]?.text), n: nOf(Nr.cells[col(arm)]?.text) });
      const p = at('Placebo');
      const st = { id: x.id, arms: {} };
      for (const arm of ['Placebo', ...doses]) { const a = at(arm); st.arms[arm] = { ...a, pct: a.n ? fmt((100 * a.r) / a.n) : '' }; }
      for (const arm of doses) {
        const a = at(arm), p1 = a.r / a.n, p0 = p.r / p.n;
        const se = Math.sqrt((p1 * (1 - p1)) / a.n + (p0 * (1 - p0)) / p.n);
        st.arms[arm].diff = 100 * (p1 - p0); st.arms[arm].se = 100 * se;
      }
      row.byStudy.push(st);
    }
    for (const arm of doses) {
      const xs = row.byStudy.map((s) => s.arms[arm]).filter((a) => a && a.se > 0);
      const w = xs.map((a) => 1 / a.se ** 2), sw = w.reduce((s, v) => s + v, 0);
      if (!sw) continue;
      const est = xs.reduce((s, a, i) => s + a.diff * w[i], 0) / sw, se = Math.sqrt(1 / sw);
      // Cochran's Q and I² for the heterogeneity prompt
      const q = xs.reduce((s, a, i) => s + w[i] * (a.diff - est) ** 2, 0), i2 = xs.length > 1 && q > 0 ? Math.max(0, (q - (xs.length - 1)) / q) * 100 : 0;
      row.pooled[arm] = { diff: fmt(est), lcl: fmt(est - 1.96 * se), ucl: fmt(est + 1.96 * se), i2: fmt(i2, 0) };
    }
    res.efficacy.push(row);
  }
  res.arms = ['Placebo', ...[...armSet].filter((a) => a !== 'Placebo').sort((a, b) => parseFloat(a) - parseFloat(b))];
  return res;
}

/** Linked-field sources for every pooled number, pointing at the integrated summary in 5.3.5.3. */
export function poolSources(project) {
  const outList = [];
  for (const p of pools(project)) {
    const r = poolResults(project, p); if (!r.studies.length) continue;
    const add = (k, label, value) => outList.push({ id: `pool.${p.id}.${k.replace(/\s+/g, '')}`, pool: p.id, leaf: '5.3.5.3', dest: `${p.name} (${r.studies.join(' + ')})`, label, value: String(value), kind: 'pool', scope: '2.' });
    for (const [a, e] of Object.entries(r.exposure)) {
      add(`exp.${a}.n`, `${a}: participants exposed`, e.n); add(`exp.${a}.py`, `${a}: participant-years`, fmt(e.py));
      r.durcats.forEach((c, i) => { const n = r.durcat[a]?.[c] ?? 0; add(`exp.${a}.cat${i}.n`, `${a}: exposed ${c}`, n); add(`exp.${a}.cat${i}.pct`, `${a}: exposed ${c}, %`, e.n ? fmt((100 * n) / e.n) : '0.0'); });
    }
    for (const [a, n] of Object.entries(r.aeN ?? {})) if (Number.isFinite(n)) add(`aeN.${a}`, `${a}: participants in the safety pool`, n);
    r.ae.forEach((x, i) => { for (const [a, v] of Object.entries(x.pct)) if (v !== '') { add(`ae.${i}.${a}.n`, `${x.term}, ${a}: participants`, x.n[a]); add(`ae.${i}.${a}.pct`, `${x.term}, ${a}: %`, v); } });
    for (const e of r.efficacy) for (const [a, v] of Object.entries(e.pooled)) { add(`eff.${e.output}.${a}.diff`, `${e.name}, ${a} vs placebo: pooled difference`, v.diff); add(`eff.${e.output}.${a}.lcl`, `${e.name}, ${a}: lower 95% limit`, v.lcl); add(`eff.${e.output}.${a}.ucl`, `${e.name}, ${a}: upper 95% limit`, v.ucl); }
  }
  return outList;
}

// ---------------------------------------------------------------- the checks on a pool
const wordsIn = (t) => (t ?? '').trim().split(/\s+/).filter(Boolean).length;
export function poolFindings(project, pool) {
  const f = [];
  const add = (code, severity, message) => f.push({ code, severity, pool: pool.id, message });
  if (pool.studies.length < 2) add('P1', 'error', `${pool.name}: a pool needs at least two studies.`);
  for (const id of pool.studies) {
    if (!studyData(project, id)) add('P2', 'error', `${id} has no study outputs to pool. Leave it out, or import its outputs.`);
    if (wordsIn(pool.justification?.[id]) < 8) add('P3', 'error', `${id}: say why it is pooled, against its design, population, dose and duration.`);
  }
  const ds = pool.studies.map((id) => ({ id, d: designOf(project, id) })).filter((x) => x.d);
  // Each study that differs from the first in duration, control, population or phase.
  const LABEL = { weeks: (v) => `${v} week${v === 1 ? '' : 's'}`, control: (v) => `control: ${v}`, population: (v) => `population: ${v}`, phase: (v) => v };
  const diff = ds.slice(1).map((x) => ({ id: x.id, keys: ['weeks', 'control', 'population', 'phase'].filter((k) => String(x.d[k] ?? '') !== String(ds[0].d[k] ?? '')) })).filter((x) => x.keys.length)
    .map((x) => `${x.id} (${x.keys.map((k) => LABEL[k](designOf(project, x.id)[k])).join('; ')}) from ${ds[0].id} (${x.keys.map((k) => LABEL[k](ds[0].d[k])).join('; ')})`);
  if (diff.length && wordsIn(pool.heterogeneity) < 10) add('P4', 'error', `${pool.name}: the designs differ: ${diff.join(', and ')}. Explain why they can still be pooled, or leave one out.`);
  if (pool.purpose === 'efficacy') for (const x of ds) if (!/placebo/i.test(x.d.control ?? '')) add('P5', 'error', `${x.id} has no placebo group, so it cannot add to a pooled difference from placebo.`);
  const r = poolResults(project, pool);
  for (const e of r.efficacy) for (const [a, v] of Object.entries(e.pooled)) if (Number(v.i2) >= 50 && wordsIn(pool.heterogeneity) < 10) add('P4', 'error', `${e.name}, ${a}: the studies disagree (I² = ${v.i2}%). Explain the difference before pooling.`);
  return f;
}

// ---------------------------------------------------------------- where the integrated summaries go
export const PLACEMENTS = [
  { id: 'separate', label: 'Full ISS and ISE in 5.3.5.3; 2.7.3 and 2.7.4 summarise them and point to them' },
  { id: 'split', label: 'Narrative in 2.7.3 and 2.7.4, tables in 5.3.5.3, each pointing to the other' },
  { id: 'module2', label: 'Integrated analyses in 2.7.3 and 2.7.4 only, with multi-study reports in 5.3.5.3 if they are too large for Module 2' },
];
export const PLACEMENT_REGIONS = ['US', 'EU', 'JP', 'CA', 'CH', 'CN', 'IN'];
/** Is a placement right for a region? US: an ISS and ISE in 5.3.5.3; elsewhere: no separate ISS/ISE.
 *  India: checked against the NDCT Rules, 2019, Second Schedule, Table 1, and CDSCO's Guidance for
 *  Industry (Biologicals), Doc. No. MA/032024 v1.2, whose Module 5 is laid out by trial phase. */
export function placementVerdict(region, choice) {
  if (!choice) return { ok: false, why: 'Choose where the integrated analyses go.' };
  if (region === 'US') return choice === 'module2' ? { ok: false, why: 'FDA expects the ISS and ISE in 5.3.5.3; pooled data only in Module 2 can lead to a refusal to file.' } : { ok: true, why: choice === 'split' ? 'Allowed for a small ISS or ISE: the narrative in 2.7.3 or 2.7.4, the tables in 5.3.5.3, each pointing to the other.' : 'The usual US layout.' };
  if (choice === 'separate') return { ok: false, why: 'There is no separate ISS or ISE outside the US: the integrated analyses are 2.7.3 and 2.7.4.' };
  return { ok: true, why: region === 'IN' ? 'No separate ISS or ISE: the Second Schedule of the NDCT Rules, 2019 (Table 1) asks for a summary of each phase of trials and an assessment of risk versus benefit, so the integrated analyses sit in 2.7.3 and 2.7.4.' : choice === 'split' ? 'Acceptable: 2.7.3 and 2.7.4 hold the integrated analyses, with supporting tables in 5.3.5.3.' : 'The CTD layout outside the US.' };
}
export const productHasStudies = (project) => productStudies(project).filter((s) => s.data).length >= 2;

/** Resolves {{pool:efficacy:key}} in a worked example against the project's first pool of that purpose. */
export function fillPooled(project, text) {
  const list = poolSources(project);
  return text.replace(/\{\{pool:(efficacy|safety):([^}]+)\}\}/g, (m, purpose, key) => {
    const p = pools(project).find((x) => x.purpose === purpose);
    const s = p && list.find((x) => x.id === `pool.${p.id}.${key}`);
    return s ? `⟦${s.id}=${s.value}⟧` : m;
  });
}
