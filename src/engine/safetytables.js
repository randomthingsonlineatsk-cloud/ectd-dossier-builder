// Generated safety tables for 2.7.4 (Phase 7D): the extent of exposure by duration and the
// treatment-emergent adverse events by system class and preferred term, built from a safety pool.
// Every number in a table is a linked field to the pooled source, so a new data cut makes the
// table stale (C2) until it is generated again.
import { pools, poolResults } from './pooling.js';
import { sources } from './module2.js';

export const TABLES = {
  exposure: { n: 1, heading: '2.7.4.1', title: 'Extent of exposure by duration' },
  ae: { n: 2, heading: '2.7.4.2', title: 'Treatment-emergent adverse events by system class and preferred term' },
};
const key = (s) => s.replace(/\s+/g, '');
const titleLine = (kind, pool, r) => `Table 2.7.4-${TABLES[kind].n}. ${TABLES[kind].title}: ${pool.name} (${r.studies.join(' + ')})`;

/** The safety pools that can make tables: two or more studies with outputs. */
export const safetyPools = (project) => pools(project).filter((p) => p.purpose !== 'efficacy' && poolResults(project, p).studies.length >= 2);

/** A table as rows of cells; each cell is text with linked fields. */
export function safetyTable(project, kind, poolId) {
  const pool = pools(project).find((p) => p.id === poolId);
  if (!pool) throw new Error('Choose a safety pool first (Integrated analyses).');
  const r = poolResults(project, pool);
  if (r.studies.length < 2) throw new Error(`${pool.name} needs two studies with outputs.`);
  const src = new Map(sources(project).filter((s) => s.pool === pool.id).map((s) => [s.id, s]));
  const tok = (k) => { const id = `pool.${pool.id}.${key(k)}`; const s = src.get(id); return s ? `⟦${id}=${s.value}⟧` : '–'; };
  const arms = r.arms;
  let head, rows;
  if (kind === 'exposure') {
    head = ['Duration', ...arms.map((a) => `${a} (N=${tok(`exp.${a}.n`)})`)];
    rows = r.durcats.map((c, i) => [c, ...arms.map((a) => `${tok(`exp.${a}.cat${i}.n`)} (${tok(`exp.${a}.cat${i}.pct`)}%)`)]);
    rows.push(['Participant-years', ...arms.map((a) => tok(`exp.${a}.py`))]);
  } else if (kind === 'ae') {
    head = ['System class / preferred term', ...arms.map((a) => `${a} (N=${tok(`aeN.${a}`)})`)];
    rows = r.ae.map((x, i) => [`${x.indent === 1 ? '  ' : ''}${x.term}`, ...arms.map((a) => (x.pct[a] === '' || x.pct[a] == null ? '–' : `${tok(`ae.${i}.${a}.n`)} (${tok(`ae.${i}.${a}.pct`)}%)`))]);
  } else throw new Error(`No table of kind ${kind}.`);
  return { kind, pool: pool.id, title: titleLine(kind, pool, r), head, rows };
}

/** The table as text for a Module 2 heading: a title line, then one line per row, cells split by " | ". */
export const tableText = (t) => [t.title, t.head.join(' | '), ...t.rows.map((r) => r.join(' | '))].join('\n');

const BLOCK = (kind) => new RegExp(`(^|\\n)Table 2\\.7\\.4-${TABLES[kind].n}\\. [^\\n]*(\\n[^\\n]+)*`);
/** Puts the table in its heading of 2.7.4, replacing an earlier generated copy of the same table. */
export function insertSafetyTable(project, doc, kind, poolId) {
  if (doc.code !== '2.7.4') throw new Error('Safety tables go in 2.7.4.');
  const t = safetyTable(project, kind, poolId);
  const sec = doc.sections[TABLES[kind].heading];
  const text = tableText(t);
  sec.text = BLOCK(kind).test(sec.text ?? '') ? sec.text.replace(BLOCK(kind), (m, pre) => `${pre}${text}`) : `${(sec.text ?? '').trimEnd()}${sec.text?.trim() ? '\n\n' : ''}${text}`;
  doc.tables = [...(doc.tables ?? []).filter((x) => x.kind !== kind), { kind, pool: poolId, heading: TABLES[kind].heading, at: new Date().toISOString(), userId: project.userId, classId: project.classId ?? null }];
  doc.updatedAt = new Date().toISOString();
  return t;
}
/** Is the generated table of this kind in the text, and are its linked numbers current? */
export function hasTable(project, sections, kind) {
  const text = sections?.[TABLES[kind].heading]?.text ?? '';
  const m = BLOCK(kind).exec(text); if (!m) return { present: false, current: false };
  const list = new Map(sources(project).map((s) => [s.id, s.value]));
  const current = [...m[0].matchAll(/⟦([^=⟧]+)=([^⟧]*)⟧/g)].every((f) => list.get(f[1]) === f[2]);
  return { present: true, current };
}
