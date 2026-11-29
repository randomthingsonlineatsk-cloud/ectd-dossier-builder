// QC source verification (Phase 7C): every number in a Module 2 document, with where it comes from
// and a pass or fail, the way a medical writing QC check lists them. Built from the claim checker.
import { sources, fieldsIn, plainOf, headingsFor, checkDoc, fieldCurrent, renderText } from './module2.js';

const SENT = /(?<=[.;!?])\s+(?=[A-Z(⟦])|\n+/;
const NUM = /(?<![\w.⟦=-])[<≤]?-?\d[\d,]*(?:\.\d+)?/g;
const SKIP_BEFORE = /(phase|week|day|month|table|figure|listing|section|module|grade|cohort|type|step|level|version|class|NCT|\[)\s*$/i;
const tokens = (v) => String(v ?? '').match(/-?\d[\d,]*(?:\.\d+)?/g)?.map((x) => x.replace(/,/g, '')) ?? [];
const KINDS = (code) => (/^2\.(5|7)/.test(code) ? ['result', 'design', 'pool'] : /^2\.(4|6)/.test(code) ? ['nc'] : [undefined, 'sim']);
const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** One row per number: linked fields from their source, typed numbers against the checker. */
export function qcReport(project, doc) {
  const list = sources(project);
  const chk = checkDoc(project, doc);
  const rows = [];
  for (const h of headingsFor(project, doc.code)) {
    const sec = doc.sections[h.code]; if (!sec || sec.na) continue;
    for (const sen of (sec.text ?? '').split(SENT).filter((x) => x.trim())) {
      const shown = renderText(sen).trim();
      for (const f of fieldsIn(sen)) {
        const s = list.find((x) => x.id === f.id);
        rows.push({ heading: h.code, sentence: shown, value: f.value, how: 'linked', source: s ? `${s.study ? `${s.study} ` : ''}${s.dest} (${s.leaf}): ${s.label}` : f.id, sourceValue: s?.value ?? '—', result: s && fieldCurrent(s, f, doc.rounding) ? 'pass' : 'fail', note: s ? (fieldCurrent(s, f, doc.rounding) ? '' : 'Out of date') : 'Source not found' });
      }
      const typed = plainOf(sen);
      if (/Reference|Literature/i.test(h.title)) continue;
      const named = list.filter((x) => x.study && typed.includes(x.study)).map((x) => x.study);
      const acr = list.filter((x) => x.id?.endsWith('.p.acronym') && typed.includes(x.value)).map((x) => x.study);
      const studies = new Set([...named, ...acr]);
      const pool = list.filter((x) => KINDS(doc.code).includes(x.kind) && (!x.study || !studies.size || studies.has(x.study)));
      for (const m of typed.matchAll(NUM)) {
        const n = m[0].replace(/,/g, ''), bare = n.replace(/^[<≤]/, '');
        const after = typed.slice(m.index + m[0].length, m.index + m[0].length + 6);
        if (/^\.[\dA-Z]/.test(after)) continue;
        if (/^(19|20)\d\d$/.test(bare) || /^\d\.\d(\.\d+)+$/.test(bare) || SKIP_BEFORE.test(typed.slice(0, m.index)) || /^[\]\d]/.test(typed.slice(m.index + m[0].length, m.index + m[0].length + 1)) && false) continue;
        if (/^\d\.\d$/.test(bare) && /\(\d\.\d\)|\b(?:in|see)\s+\d\.\d/.test(typed)) continue;
        const bad = chk.findings.find((x) => x.heading === h.code && x.severity === 'error' && x.said && tokens(x.said).includes(bare));
        const hit = (x) => tokens(x.value).includes(bare) || tokens(x.value).map(Number).includes(Number(bare));
        const prefer = /^\s*mg\b/.test(after) ? (x) => x.kind === 'design' || !x.kind : /^\s*%/.test(after) ? (x) => x.kind !== 'design' && /%|\(/.test(String(x.value) + (x.cell ?? '')) || x.kind === 'result' : () => true;
        const src = pool.find((x) => prefer(x) && hit(x)) ?? pool.find(hit);
        rows.push({ heading: h.code, sentence: shown, value: m[0], how: 'typed', source: src ? `${src.study ? `${src.study} ` : ''}${src.dest} (${src.leaf}): ${src.label}` : '—', sourceValue: src?.value ?? '—', result: bad ? 'fail' : src ? 'pass' : 'not verified', note: bad ? bad.message : src ? (src.kind === 'design' ? 'From the protocol' : 'Typed: insert it from its source') : 'No source found: check by hand (a design fact, a count or a cross-reference)' });
      }
    }
  }
  const count = (r) => rows.filter((x) => x.result === r).length;
  return { code: doc.code, rows, pass: count('pass'), fail: count('fail'), unverified: count('not verified'), errors: chk.errors.length };
}

export function qcCsv(r) {
  const q = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  return ['Heading,Value,How,Source,Source value,Result,Note,Sentence,QC initials', ...r.rows.map((x) => [x.heading, x.value, x.how, x.source, x.sourceValue, x.result, x.note, x.sentence, ''].map(q).join(','))].join('\r\n');
}
export function qcHtml(project, r, title) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>QC source verification: ${esc(r.code)}</title><style>body{font:13px/1.4 Arial,sans-serif;margin:24px;color:#111}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;vertical-align:top;text-align:left}th{background:#eee}.pass{color:#1b5e20}.fail{color:#b71c1c;font-weight:700}.nv{color:#8a5a00}small{color:#555}</style></head><body>
<h1>QC source verification: ${esc(r.code)} ${esc(title)}</h1>
<p>${esc(project.name)} · ${new Date().toISOString().slice(0, 10)} · ${r.rows.length} numbers: ${r.pass} pass, ${r.fail} fail, ${r.unverified} to check by hand. Claim errors: ${r.errors}.</p>
<p><small>Training exercise with fictional data. Each number is listed with its source: linked values from the field's source, typed values against the claim checker.</small></p>
<table><thead><tr><th>Heading</th><th>Value</th><th>How</th><th>Source</th><th>Source value</th><th>Result</th><th>Note</th><th>QC initials</th></tr></thead><tbody>
${r.rows.map((x) => `<tr><td>${esc(x.heading)}</td><td>${esc(x.value)}</td><td>${esc(x.how)}</td><td>${esc(x.source)}<br><small>${esc(x.sentence.slice(0, 160))}</small></td><td>${esc(x.sourceValue)}</td><td class="${x.result === 'pass' ? 'pass' : x.result === 'fail' ? 'fail' : 'nv'}">${esc(x.result)}</td><td>${esc(x.note)}</td><td></td></tr>`).join('\n')}
</tbody></table><p><small>Built by Khan Gulrez Shagufa Fazal Ahmed · eCTD Dossier Builder</small></p></body></html>`;
}
