import React, { useMemo, useRef, useState } from 'react';
import { displayCode as dc } from '../../engine/tree.js';
import { M2, BUILT, FIELD, m2Doc, sources, blankDoc, getDoc, checkDoc, fieldToken, fieldsIn, renderText, docWords, targetPages, placeSummary, headingsFor, isClinical, available, WORDS_PER_PAGE } from '../../engine/module2.js';
import { productStudies, importOutputs, importProtocol, blankRow, proposedLabel } from '../../engine/clinical.js';
import { PRODUCTS } from '../../engine/model.js';
import { isNonclinical, tabulated } from '../../engine/nonclinical.js';
import { fillPooled, productHasStudies, newPool } from '../../engine/pooling.js';
import Pooling from './Pooling.jsx';
import { ReviewPanel, LibraryPanel } from './Governance.jsx';
import { noteEdit } from '../../engine/approval.js';
import ExpertSignOff from './ExpertSignOff.jsx';
import { AgencyQuestions, SafetyTables, StructuredBR, QualityData, JapaneseText, JapanFiling, SecBriefing } from './Answers.jsx';
import { signOffRegion } from '../../engine/experts.js';
import { m2Impact, replacesEarlier, dataCutsFor, applyDataCut, cutRiskChanges, labellingSignal } from '../../engine/lifecycle2.js';
import { linkMap, LINK_STATUS } from '../../engine/links.js';
import { ROUNDING, fieldCurrent } from '../../engine/module2.js';
import { absoluteDifference, valueTree } from '../../engine/benefitrisk.js';
import { placedSummaries } from '../../engine/module2.js';
import variants from '../../data/m2-variants.json' with { type: 'json' };
import nonclinical from '../../data/m2-nonclinical.json' with { type: 'json' };
import example from '../../data/m2-ostrevia.json' with { type: 'json' };
import clinical from '../../data/m2-clinical.json' with { type: 'json' };

const TLF = 'https://randomthingsonlineatsk-cloud.github.io/tlf-programming-lab/';
const PB = 'https://randomthingsonlineatsk-cloud.github.io/protocol-builder/';
const sev = (s) => (s === 'error' ? 'high' : 'medium');
const tag = (s) => (s.kind === 'pool' ? 'pooled' : s.kind === 'nc' ? s.study : s.study ? `${s.study} ${s.dest.replace(/^(Table|Listing|Figure) /, (m) => m[0])}` : dc(s.leaf));
// The group a source is chosen from: a study table, its protocol, a pool, or a Module 4 study.
const groupOf = (s) => (s.kind === 'pool' ? `pool|${s.pool}` : s.kind === 'nc' ? `nc|${s.study}` : `${s.study}|${s.kind === 'design' ? 'Protocol' : s.output}`);
const groupLabel = (s) => (s.kind === 'pool' ? `Pooled: ${s.dest}` : s.kind === 'nc' ? `${s.study} (${s.leaf})` : `${s.study}: ${s.dest}`);
// The text with each linked field shown as its value, marked so the source is visible.
function Preview({ text, list, rounding }) {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(FIELD)) {
    parts.push(text.slice(last, m.index));
    const s = list.find((x) => x.id === m[1]);
    const stale = !s || !fieldCurrent(s, { value: m[2] }, rounding);
    parts.push(<mark key={m.index} className={stale ? 'm2-stale' : 'm2-field'} title={s ? `${s.label}: ${s.study ? `${s.study}, ${s.dest}` : `${s.leaf} (${s.dest})`}${stale ? ` now says ${s.value}` : ''}` : 'Source not found'}>{m[2]}<sup className="small">{s ? tag(s) : '?'}</sup></mark>);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{parts}</p>;
}

// Study outputs and protocols: bundled reference data, or the learner's own files.
function Studies({ project, mutate, toast }) {
  const studies = productStudies(project);
  const run = (fn, ok) => { try { let r; mutate((p) => { r = fn(p); }); toast(ok(r)); } catch (e) { toast(e.message, 'error'); } };
  const onOutputs = async (f) => { const b = new Uint8Array(await f.arrayBuffer()); run((p) => importOutputs(p, f.name, b), (r) => `Imported ${r.data.study}: ${r.changed.length ? `${r.changed.join(', ')} redrawn from your results` : 'no result differs from the reference'}. Linked fields that changed are now marked out of date.`); };
  const onProtocol = async (f) => { const t = await f.text(); run((p) => importProtocol(p, f.name, t), (r) => `Imported the ${r.id} protocol: its design facts now come from your file.`); };
  const reset = (id) => mutate((p) => { delete p.clinical.studies[id]; });
  return (
    <section className="panel">
      <h3 style={{ marginTop: 0 }}>Study data</h3>
      <p className="small muted">2.5 and 2.7 are checked against each study's outputs and protocol. The builder holds reference outputs for {studies.filter((s) => s.data).map((s) => s.id).join(' and ') || 'none of this product\'s studies'}. Bring your own: an analysis package from the <a href={TLF} target="_blank" rel="noreferrer">TLF Programming Lab</a> (Export, analysis package or reporting event), or a project file from the <a href={PB} target="_blank" rel="noreferrer">Protocol Builder</a>.</p>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Studies of the product and where their data come from</caption>
          <thead><tr><th>Study</th><th>Results</th><th>Design</th><th /></tr></thead>
          <tbody>{studies.map((s) => (
            <tr key={s.id}><td><strong>{s.id}</strong> <span className="small muted">{s.title}</span></td>
              <td className="small">{s.data ? (s.data.importedAt && project.clinical?.studies?.[s.id]?.outputs ? s.data.source : 'Reference outputs') : 'None: write the synopsis from the study report'}</td>
              <td className="small">{s.data ? (s.data.protocolSource ?? 'Reference protocol') : '—'}</td>
              <td>{project.clinical?.studies?.[s.id] && <button className="btn ghost small" onClick={() => reset(s.id)}>Use the reference data</button>}</td></tr>
          ))}</tbody>
        </table>
      </div>
      {dataCutsFor(project).filter((c) => studies.some((s) => s.id === c.id)).map((c) => (
        <div key={c.id} className="row small" style={{ flexWrap: 'wrap', gap: '.5rem', marginTop: '.5rem' }}>
          <span><strong>{c.id} data cuts</strong>{c.current ? ` (now: ${c.current.label})` : ' (none applied)'}:</span>
          {c.list.map((x) => <button key={x.id} className="btn small" disabled={c.current?.id === x.id} onClick={() => run((p) => applyDataCut(p, c.id, x.id), (r) => `Applied the ${r.cut} data cut of ${r.study}${r.previous ? ` (it replaces the ${r.previous} cut)` : ''}. Linked fields that changed are marked out of date.`)}>Apply the {x.label} cut</button>)}
        </div>
      ))}
      <div className="row" style={{ flexWrap: 'wrap', marginTop: '.5rem' }}>
        <label className="btn small">Import study outputs
          <input type="file" accept=".zip,.json,application/zip,application/json" className="sr-only" onChange={(e) => { if (e.target.files[0]) onOutputs(e.target.files[0]); e.target.value = ''; }} />
        </label>
        <label className="btn small">Import a protocol
          <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { if (e.target.files[0]) onProtocol(e.target.files[0]); e.target.value = ''; }} />
        </label>
      </div>
    </section>
  );
}

// 2.5.6: key benefits and risks with their values, study, uncertainty and label section.
const COLS = [['name', 'Name'], ['measure', 'Measure'], ['product', 'Product'], ['comparator', 'Comparator'], ['uncertainty', 'Uncertainty'], ['label', 'Label section']];
function BenefitRisk({ project, doc, mutate, findings }) {
  const rows = doc.br?.rows ?? [];
  const studies = productStudies(project).filter((s) => s.data);
  const lab = proposedLabel(project);
  const set = (fn) => mutate((p) => { const d = getDoc(p, '2.5'); d.br ??= { rows: [] }; fn(d.br); d.updatedAt = new Date().toISOString(); });
  return (
    <div style={{ marginTop: '.75rem' }}>
      <h4 style={{ margin: '0 0 .25rem' }}>Benefits and risks table (2.5.6)</h4>
      <p className="small muted">Each key benefit and key risk, with the values from its study, what is uncertain about it and where the proposed label covers it.</p>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Key benefits and risks</caption>
          <thead><tr><th>Type</th><th>Study</th>{COLS.map(([, l]) => <th key={l}>{l}</th>)}<th>Absolute difference</th><th /></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={r.id}>
              <td><select aria-label={`Row ${i + 1} type`} style={{ minWidth: "6.5rem" }} value={r.type} onChange={(e) => set((b) => { b.rows[i].type = e.target.value; })}><option value="benefit">Benefit</option><option value="risk">Risk</option></select></td>
              <td><select aria-label={`Row ${i + 1} study`} style={{ minWidth: "7.5rem" }} value={r.study} onChange={(e) => set((b) => { b.rows[i].study = e.target.value; })}><option value="">—</option>{studies.map((s) => <option key={s.id}>{s.id}</option>)}</select></td>
              {COLS.map(([k, l]) => <td key={k}><input aria-label={`Row ${i + 1} ${l.toLowerCase()}`} value={r[k]} onChange={(e) => set((b) => { b.rows[i][k] = e.target.value; })} style={{ minWidth: k === 'uncertainty' ? '14rem' : '7rem' }} /></td>)}
              <td className="small" style={{ minWidth: '9rem' }}>{absoluteDifference(r)?.map((x) => x.text).join('; ') ?? <span className="muted">needs product and comparator</span>}</td>
              <td><button className="btn ghost small" aria-label={`Remove row ${i + 1}`} onClick={() => set((b) => { b.rows.splice(i, 1); })}>Remove</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="row" style={{ marginTop: '.5rem', flexWrap: 'wrap' }}>
        <button className="btn small" onClick={() => set((b) => { b.rows.push(blankRow('benefit')); })}>Add a benefit</button>
        <button className="btn small" onClick={() => set((b) => { b.rows.push(blankRow('risk')); })}>Add a risk</button>
      </div>
      {findings.length > 0 && <ul className="small">{findings.map((f, i) => <li key={i}><span className={`pill ${sev(f.severity)}`}>{f.code}</span> {f.message}</li>)}</ul>}
      {rows.length > 0 && <ValueTree tree={valueTree(project, rows, PRODUCTS[project.productId]?.product?.brandName ?? 'the product')} />}
      {lab && (
        <div className="callout small" style={{ marginTop: '.5rem' }}>
          <strong>Proposed label (1.14.1.3)</strong>
          <div>Indication: {lab.indication}.</div>
          <div>Warnings and precautions: {lab.warnings.join('; ')}.</div>
          <div>Adverse reactions: {lab.adverseReactions.map((a) => `${a.term} (${Object.entries(a.rates).map(([k, v]) => `${k} ${v}`).join(', ')})`).join('; ')}.</div>
        </div>
      )}
    </div>
  );
}

// The Module 2 writing workspace: write each summary heading by heading, insert values from their
// Module 3 or study source as linked fields, check every claim, and place the summary in the tree.
export default function Module2View({ project, seq, mutate, toast, setTab }) {
  const clinicalOnly = !!PRODUCTS[project.productId]?.clinicalOnly;
  const [code, setCode] = useState(clinicalOnly ? '2.7.3' : '2.3');
  const heads = headingsFor(project, code);
  const doc = project.module2?.docs?.[code] ?? blankDoc(project, code);
  const [head, setHead] = useState(heads[0]?.code);
  const h = heads.find((x) => x.code === head) ?? heads[0];
  const list = useMemo(() => sources(project), [project]);
  const chk = useMemo(() => checkDoc(project, doc), [project, doc]);
  const area = useRef(null);
  const [out, setOut] = useState('');
  const [pick, setPick] = useState('');
  const clin = isClinical(code), nonc = isNonclinical(code), grouped = clin || nonc;
  const sec = doc.sections[h.code] ?? { text: '', na: false, reason: '' };
  const inScope = clin ? list.filter((s) => ['result', 'design', 'pool'].includes(s.kind) && (!h.study || s.study === h.study)) : nonc ? list.filter((s) => s.kind === 'nc') : list.filter((s) => (!s.kind && (h.code.startsWith(s.scope) || s.scope === '2.')) || (s.kind === 'sim' && h.code === '2.3.SIM'));
  const outputs = grouped ? [...new Map(inScope.map((s) => [groupOf(s), groupLabel(s)])).entries()] : [];
  const choices = grouped ? inScope.filter((s) => groupOf(s) === out) : inScope;
  const byHead = (c) => chk.findings.filter((f) => f.heading === c);
  const edit = (patch) => mutate((p) => { const d = getDoc(p, code); Object.assign(d.sections[h.code], patch); d.updatedAt = new Date().toISOString(); noteEdit(p, code, d, 'Author'); });
  const insert = () => {
    const s = list.find((x) => x.id === pick); if (!s) return;
    const el = area.current, at = el ? el.selectionStart : sec.text.length;
    edit({ text: `${sec.text.slice(0, at)}${fieldToken(s, doc.rounding)}${sec.text.slice(at)}` });
    toast(`Inserted ${s.label} from ${s.kind === 'pool' ? s.dest : s.kind === 'nc' ? `${s.study} (${s.leaf})` : s.study ? `${s.study} ${s.dest}` : dc(s.leaf)}.`);
  };
  const relink = () => mutate((p) => {
    const d = p.module2.docs[code];
    for (const s of Object.values(d.sections)) s.text = s.text.replace(FIELD, (m, id) => { const src = list.find((x) => x.id === id); return src ? fieldToken(src, d.rounding) : m; });
  });
  const stale = chk.findings.some((f) => f.stale);
  const words = docWords(doc), target = targetPages(project, code);
  const NC = { '2.4': nonclinical.overview, '2.6.1': nonclinical.s261, '2.6.2': nonclinical.s262, '2.6.4': nonclinical.s264, '2.6.6': nonclinical.s266, '2.7.3': { ...nonclinical.drafts273, '2.7.3.3': nonclinical.pooled['2.7.3.3'] }, '2.7.4': { ...nonclinical.drafts274, '2.7.4.2': nonclinical.pooled['2.7.4.2'] } };
  const noCes = !!project.module2?.settings?.noCes;
  const VAR = { 'generic-tablet': { '2.3': variants.qbr, '2.7.1': variants.be271 }, 'biosimilar-mab': { '2.3': variants.qosB, '2.5': noCes ? variants.coverNoCes : variants.coverWithCes } };
  const EX = !project.mission && (VAR[project.productId]?.[code] ?? ({ 'nce-tablet': { ...NC, '2.2': example.introModel, '2.3': example.qosModel, '2.5': project.region === 'IN' ? { ...clinical.overview, ...variants.india } : clinical.overview, '2.7.6': { ...Object.fromEntries(Object.entries(clinical.synopsesOther).map(([k, v]) => [`2.7.6.${k}`, v])), '2.7.6.HRP-301': clinical.synopsisHrp301 } }, 'glv-tablet': { '2.7.3': clinical.efficacyGlv, '2.7.5': clinical.efficacyRefs } })[project.productId]?.[code]);
  const loadExample = () => {
    if (docWords(doc) && !window.confirm('Replace what you have written with the worked example?')) return;
    mutate((p) => {
      p.module2 ??= { docs: {} }; const d = blankDoc(p, code);
      // The pooled examples need the VERDANT pools: add them if they are not there.
      if (['2.7.3', '2.7.4'].includes(code) && p.productId === 'nce-tablet') {
        p.module2.pools ??= [];
        for (const purpose of ['efficacy', 'safety']) if (!p.module2.pools.some((x) => x.purpose === purpose)) {
          const x = newPool(p, purpose); x.studies = ['HRP-301', 'HRP-302']; x.justification = { ...nonclinical.justification }; x.heterogeneity = nonclinical.heterogeneity; x.placement = { US: 'separate', EU: 'module2' }; p.module2.pools.push(x);
        }
      }
      for (const [k, t] of Object.entries(EX)) if (d.sections[k]) d.sections[k].text = fillPooled(p, t);
      if (d.sections['2.3.A']) Object.assign(d.sections['2.3.A'], { na: true, reason: 'Not applicable: a chemically synthesised small molecule with no adventitious agents or novel excipients.' });
      if (code === '2.5') d.br = { rows: (p.productId === 'biosimilar-mab' ? (noCes ? variants.brNoCes : variants.brWithCes) : clinical.brRows).map((r) => ({ ...blankRow(r.type), ...r })) };
      if (d.sections['2.3.A'] && p.productId === 'biosimilar-mab') d.sections['2.3.A'].na = false;
      p.module2.docs[code] = d;
    });
  };
  const place = () => { let r; if (mutate((p) => { r = placeSummary(p, seq.number, code); })) toast(`${r.message}${r.errors ? ` It still has ${r.errors} claim error${r.errors > 1 ? 's' : ''}; the validator will list them.` : ''}`, r.errors ? 'warn' : undefined); };
  const impact = useMemo(() => m2Impact(project, seq.number), [project, seq.number]);
  const replaces = replacesEarlier(project, seq.number, code);
  const riskChanges = useMemo(() => (isClinical(code) ? cutRiskChanges(project) : []), [project, code]);
  const choose = (c) => { setCode(c); setHead(headingsFor(project, c)[0]?.code); setPick(''); setOut(''); };
  const title = (c) => (c === '2.5.6' ? '2.5.6 benefits and risks table' : c === '2.7.5' && code !== '2.7.5' ? '2.7.5 Literature References' : heads.find((x) => x.code === c)?.title ?? c);

  return (
    <div className="stack">
      <section className="panel">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '.75rem' }}>
          <div>
            <h2 style={{ fontSize: 'var(--step-1)', margin: 0 }}>Module 2 Summary Writer</h2>
            <span className="small muted">{nonc ? 'Write each nonclinical summary from the Module 4 studies. Insert each NOAEL and exposure margin from its study, and present the studies in the M4S order.' : clin ? 'Write each clinical summary from the study outputs and protocols. Insert results from their table so every number links to its source, and say no more than the results show.' : 'Write each summary from the dossier\'s own data. Insert values from their source so every claim links to Module 3, and fix what the checker finds before you place it.'}</span>
          </div>
          <label className="field">Rounding of inserted values
            <select value={doc.rounding ?? 'source'} onChange={(e) => mutate((p) => { getDoc(p, code).rounding = e.target.value; })}>{ROUNDING.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          <label className="field" style={{ minWidth: 260 }}>Document
            <select value={code} onChange={(e) => choose(e.target.value)}>
              {M2.docs.map((d) => <option key={d.code} value={d.code} disabled={!available(project, d.code)}>{d.code} {d.title}{BUILT.includes(d.code) ? (available(project, d.code) ? '' : ' (no Module 3 for this product)') : ` (Phase ${d.phase})`}</option>)}
            </select>
          </label>
        </div>
        <div className="row" style={{ gap: '1.5rem', flexWrap: 'wrap', marginTop: '.75rem' }}>
          <div><span className="small muted">Length</span><div style={{ fontWeight: 700 }}>{words} words, about {Math.max(1, Math.ceil(words / WORDS_PER_PAGE))}{target ? ` of ${target}` : ''} pages</div></div>
          <div><span className="small muted">Linked fields</span><div style={{ fontWeight: 700 }}>{Object.values(doc.sections).reduce((n, s) => n + fieldsIn(s.text).length, 0)}</div></div>
          <div><span className="small muted">Claim errors</span><div style={{ fontWeight: 700 }}><span className={`pill ${chk.errors.length ? 'high' : 'ok'}`}>{chk.errors.length}</span></div></div>
          <div><span className="small muted">Warnings</span><div style={{ fontWeight: 700 }}><span className={`pill ${chk.warnings.length ? 'medium' : 'ok'}`}>{chk.warnings.length}</span></div></div>
        </div>
        <div className="row" style={{ marginTop: '.75rem', flexWrap: 'wrap' }}>
          <button className="btn primary" disabled={seq.status === 'published' || !words} onClick={place}>Place in {dc(code)} of sequence {seq.number}</button>
          {stale && <button className="btn" onClick={relink}>Update every linked field to its current value</button>}
          {EX && <button className="btn ghost small" onClick={loadExample}>Load the worked example</button>}
          <button className="btn ghost small" onClick={() => setTab('validate')}>Validation</button>
          {project.productId === 'nce-tablet' && project.region === 'US' && !project.mission && <button className="btn ghost small" onClick={async () => { const { module2Handoff } = await import('../../engine/m2handoff.js'); const h = module2Handoff(project); const blob = new Blob([JSON.stringify(h, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ostrevia-module2-handoff.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast('Module 2 hand-off saved. Check it on the Ostrevia journey page (step 9).'); }}>Hand-off for the Ostrevia journey (.json)</button>}
        </div>
      </section>

      {impact.length > 0 && (
        <section className="panel" aria-label="What this sequence changes in Module 2">
          <h3 style={{ marginTop: 0 }}>What sequence {seq.number} changes in Module 2</h3>
          <p className="small muted">From the change package, the Module 3 to 5 leaves in this sequence and any new data cut. Update each part, then place it again: it replaces the earlier version.</p>
          <ul className="small">{impact.map((x) => {
            const placedStale = Object.values(project.documents).some((d) => d.m2?.code === x.doc && checkDoc(project, { code: d.m2.code, sections: d.m2.sections, br: d.m2.br }).findings.some((f) => f.stale));
            return <li key={`${x.doc}${x.heading}`}><button className="btn ghost small" disabled={!available(project, x.doc)} onClick={() => { choose(x.doc); if (x.heading) setHead(x.heading); }}>{x.heading ?? x.doc}</button> {placedStale && <span className="pill medium">linked fields out of date</span>} <span className="muted">{x.why.join('; ')}</span></li>;
          })}</ul>
        </section>
      )}
      {riskChanges.length > 0 && (
        <section className="panel" aria-label="What the data cut changes in the label">
          <h3 style={{ marginTop: 0 }}>What the new data cut changes in the label</h3>
          <p className="small muted">Adverse events that are new, or that moved into another frequency band, since the previous data cut. Send each one to the Labelling Workbench as a labelling signal (on the Changes tab, “Fill from a signal file”), where it starts a label change; then update 2.5.6 and 2.7.4 to match the new label.</p>
          <ul className="small">{riskChanges.map((c, i) => (
            <li key={i}><strong>{c.term}</strong>, {c.arm}: {c.before} → {c.after} ({c.isNew ? 'new' : `now ${c.band}`}){c.warning ? `; under the warning “${c.warning}”` : c.inLabel ? '; in the label' : '; not in the label'}{' '}
              <button className="btn ghost small" onClick={() => { const j = labellingSignal(project, c); const blob = new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `labelling-signal-${c.term.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast('Labelling signal saved. In the Labelling Workbench, use “Fill from a signal file” on the Changes tab.'); }}>Labelling signal (.json)</button>
            </li>
          ))}</ul>
        </section>
      )}
      {replaces && (
        <section className="panel">
          <label className="field">What changed in this version (shown at the top, above the summary)
            <textarea rows={2} value={doc.changeSummary ?? ''} onChange={(e) => mutate((p) => { getDoc(p, code).changeSummary = e.target.value; })} />
          </label>
          {['EU', 'CH'].includes(project.region) && <label className="row small" style={{ gap: '.4rem' }}><input type="checkbox" checked={!!doc.trackedCopy} onChange={(e) => mutate((p) => { getDoc(p, code).trackedCopy = e.target.checked; })} />A tracked-changes copy is provided as well</label>}
        </section>
      )}
      {signOffRegion(project) && ['2.3', '2.4', '2.5'].includes(code) && <ExpertSignOff project={project} seq={seq} mutate={mutate} toast={toast} />}
      {project.productId === 'biosimilar-mab' && clin && (
        <section className="panel">
          <label className="row" style={{ gap: '.5rem' }}>
            <input type="checkbox" checked={noCes} onChange={(e) => mutate((p) => { p.module2 ??= { docs: {} }; p.module2.settings = { ...(p.module2.settings ?? {}), noCes: e.target.checked }; })} />
            <span><strong>Build without the comparative efficacy study (BMB-301)</strong><br /><span className="small muted">As EMA's reflection paper (published 27 March 2026) and FDA's draft guidance (29 October 2025) allow when the analytical, PK and immunogenicity data are enough. 2.5 must then rest on those data alone.</span></span>
          </label>
        </section>
      )}
      {clin && <Studies project={project} mutate={mutate} toast={toast} />}
      {['2.7.3', '2.7.4'].includes(code) && productHasStudies(project) && <Pooling project={project} mutate={mutate} />}

      <div className="row" style={{ alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
        <nav className="panel" style={{ flex: '0 1 16rem', minWidth: '13rem' }} aria-label={`${code} headings`}>
          <h3 style={{ marginTop: 0 }}>Headings</h3>
          {!heads.length && <p className="small muted">This product has no studies listed.</p>}
          <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {heads.map((x) => {
              const f = [...byHead(x.code), ...(x.code === '2.5.6.2' ? byHead('2.5.6') : [])], s = doc.sections[x.code];
              const state = s?.na ? 'n/a' : !renderText(s?.text ?? '').trim() ? 'empty' : f.some((y) => y.severity === 'error') ? 'errors' : 'ok';
              return (
                <li key={x.code}>
                  <button className="btn ghost small" style={{ width: '100%', justifyContent: 'space-between', textAlign: 'left', fontWeight: x.code === h.code ? 700 : 400 }} aria-current={x.code === h.code} onClick={() => { setHead(x.code); setOut(''); setPick(''); }}>
                    <span>{x.title}</span>
                    <span className={`pill ${state === 'errors' ? 'high' : state === 'ok' ? 'ok' : state === 'n/a' ? '' : 'medium'}`}>{state === 'errors' ? f.filter((y) => y.severity === 'error').length : state}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {h && (
          <section className="panel" style={{ flex: '1 1 30rem', minWidth: 0 }}>
            <h3 style={{ marginTop: 0 }}>{h.title}</h3>
            <p className="small">{h.guide}</p>
            {h.questions && (
              <div className="callout small" style={{ marginBottom: '.5rem' }}>
                <strong>QbR questions</strong>
                <ol style={{ margin: '.25rem 0 0', paddingLeft: '1.25rem' }}>{h.questions.map((q) => <li key={q.q}>{q.q}</li>)}</ol>
                {h.note && <div className="muted">{h.note}</div>}
                <div className="muted">{M2.docs.find((d) => d.code === '2.3').qbr.label}</div>
              </div>
            )}
            <label className="row small" style={{ gap: '.4rem' }}><input type="checkbox" checked={!!sec.na} onChange={(e) => edit({ na: e.target.checked })} />Not applicable to this product</label>
            {sec.na ? (
              <label className="field">Why it does not apply<input value={sec.reason ?? ''} onChange={(e) => edit({ reason: e.target.value })} /></label>
            ) : (
              <>
                <label className="field">Text<textarea ref={area} rows={9} value={sec.text} onChange={(e) => edit({ text: e.target.value })} aria-describedby="m2-tokens" /></label>
                <p id="m2-tokens" className="small muted">Linked fields appear in the text as ⟦source=value⟧. Leave them as they are; the preview shows the value and its source.{clin ? ' Name the study in each sentence that gives a result.' : ''}</p>
                <div className="row" style={{ flexWrap: 'wrap', gap: '.5rem', alignItems: 'flex-end' }}>
                  {grouped && (
                    <label className="field" style={{ flex: '1 1 14rem' }}>{nonc ? 'Module 4 study' : 'Study output'}
                      <select aria-label={nonc ? 'Module 4 study' : 'Study output'} value={out} onChange={(e) => { setOut(e.target.value); setPick(''); }}>
                        <option value="">{nonc ? 'Choose a study…' : 'Choose a table, the protocol or a pool…'}</option>
                        {outputs.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </label>
                  )}
                  <label className="field" style={{ flex: '1 1 18rem' }}>{grouped ? 'Result' : 'Insert from source'}
                    <select aria-label={grouped ? 'Result' : 'Insert from source'} value={pick} onChange={(e) => setPick(e.target.value)} disabled={grouped && !out}>
                      <option value="">Choose a value…</option>
                      {choices.map((s) => <option key={s.id} value={s.id}>{s.label}: {s.value}{s.cell && s.cell !== s.value ? ` (in “${s.cell}”)` : ''}{s.kind ? '' : ` (${dc(s.leaf)})`}</option>)}
                    </select>
                  </label>
                  <button className="btn" disabled={!pick} onClick={insert}>Insert at the cursor</button>
                </div>
                {m2Doc(code).tabulated && (
                  <div className="row" style={{ marginTop: '.5rem', flexWrap: 'wrap' }}>
                    <button className="btn small" onClick={() => { if (sec.text.trim() && !window.confirm('Replace the table with one generated from Module 4?')) return; edit({ text: tabulated(project, code, fieldToken) }); toast(`Generated the table from ${m2Doc(code).tabulated}, in M4S order.`); }}>Generate from Module 4</button>
                    <span className="small muted">One row per study in {m2Doc(code).tabulated}, cells split by |.</span>
                  </div>
                )}
                {code === '2.7.4' && <SafetyTables project={project} doc={doc} heading={h.code} mutate={mutate} toast={toast} />}
                <div className="callout small" style={{ marginTop: '.75rem' }}><strong>Preview</strong><Preview text={sec.text || ' '} list={list} rounding={doc.rounding} /></div>
                <JapaneseText project={project} doc={doc} code={code} h={h} sec={sec} edit={edit} mutate={mutate} toast={toast} />
              </>
            )}
            {byHead(h.code).length > 0 && (
              <ul className="small" style={{ marginTop: '.75rem' }}>
                {byHead(h.code).map((f, i) => <li key={i}><span className={`pill ${sev(f.severity)}`}>{f.code}</span> {f.message}</li>)}
              </ul>
            )}
            {h.code === '2.5.6.2' && <BenefitRisk project={project} doc={doc} mutate={mutate} findings={byHead('2.5.6')} />}
            {h.code === '2.5.6.4' && <StructuredBR project={project} doc={doc} mutate={mutate} toast={toast} />}
          </section>
        )}
      </div>

      <AgencyQuestions project={project} mutate={mutate} toast={toast} go={(c, hd) => { if (!available(project, c)) return; choose(c); if (hd) setHead(hd); }} />
      <SecBriefing project={project} />
      {code === '2.3' && <QualityData project={project} doc={doc} />}
      <JapanFiling project={project} code={code} doc={doc} mutate={mutate} />
      <LinkMapPanel project={project} seq={seq} doc={doc} code={code} />
      <ReviewPanel project={project} code={code} doc={doc} head={h?.code} mutate={mutate} toast={toast} />
      <LibraryPanel project={project} code={code} doc={doc} head={h?.code} mutate={mutate} toast={toast} />

      {chk.findings.length > 0 && (
        <section className="panel">
          <h3 style={{ marginTop: 0 }}>Every finding in {code}</h3>
          <div className="table-wrap">
            <table className="data">
              <caption className="sr-only">Claim checker findings</caption>
              <thead><tr><th>Check</th><th>Heading</th><th>Finding</th></tr></thead>
              <tbody>{chk.findings.map((f, i) => (
                <tr key={i}><td><span className={`pill ${sev(f.severity)}`}>{f.code}</span></td><td>{f.heading && (heads.some((x) => x.code === f.heading) || f.heading === '2.5.6') ? <button className="btn small ghost" onClick={() => setHead(f.heading === '2.5.6' ? '2.5.6.2' : f.heading)}>{title(f.heading)}</button> : f.heading ? title(f.heading) : '—'}</td><td>{f.message}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="small muted">{nonc
            ? 'C0 empty heading · C1 a NOAEL, margin or study with no source in Module 4 · C2 a NOAEL, margin or duration that differs from its study, or a linked field out of date · C8 a Module 4 study not covered · C12 not applicable without a valid reason · C13 studies out of the M4S order · L2 a web link · LEN longer than the target, or a brief summary longer than M4S suggests.'
            : clin
            ? 'C0 empty heading or incomplete table row · C1 a number with no study named · C2 a linked result out of date · C4 a design fact that differs from the protocol · C5 a patient number that differs from the disposition table · C6 a statistic not in the study outputs · C7 wording stronger than the results · C8 a study not covered · C9 benefits, risks or indication that differ from the label · C10 a citation with no reference, or a reference not cited · C11 the overview repeats a summary · C12 not applicable without a valid reason · C15 a bioequivalence claim outside 80.00–125.00% · C17 the India section incomplete · C18 relies on a comparative efficacy study the dossier does not have · L2 a web link · LEN longer than the target.'
            : 'C0 empty heading · C1 a number with no source · C2 a value that differs from its source or a linked field out of date · C3 a condition that differs · C12 not applicable without a valid reason · W1 a value typed rather than linked · Q1 a QbR question not answered · C16 a comparability claim that differs from 3.2.R or leaves a difference unexplained · L2 a link outside the dossier · LEN longer than the target.'}</p>
        </section>
      )}
    </div>
  );
}

// The link map: every link from this document (linked fields and cross-references), resolved
// against the current view: target, named destination, and whether the target was replaced since.
function LinkMapPanel({ project, seq, doc, code }) {
  const placed = useMemo(() => placedSummaries(project, seq.number).find((x) => x.doc.m2.code === code), [project, seq.number, code]);
  const links = useMemo(() => linkMap(project, doc, seq.number, placed?.entry.seq ?? null), [project, doc, seq.number, placed]);
  if (!links.length) return null;
  const bad = links.filter((l) => l.status !== 'ok').length;
  return (
    <details className="panel">
      <summary><strong>Link map: {links.length} link{links.length > 1 ? 's' : ''}</strong> {bad ? <span className="pill medium">{bad} to check</span> : <span className="pill ok">all work</span>}</summary>
      <p className="small muted">Each linked value and cross-reference becomes a hyperlink in the published PDF, aimed at a named destination in its target. Status is against the current view after sequence {seq.number}{placed ? `; this document was placed in ${placed.entry.seq}` : '; not placed yet'}.</p>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Links from {code}</caption>
          <thead><tr><th>Heading</th><th>Link</th><th>Target</th><th>Destination</th><th>Status</th></tr></thead>
          <tbody>{links.map((l, i) => { const [cls, label] = LINK_STATUS[l.status] ?? ['', l.status]; return (
            <tr key={i}>
              <td className="small">{l.headingTitle}</td>
              <td className="small" style={{ minWidth: '10rem' }}>{l.kind === 'field' ? <>{l.label}: <strong>{l.value}</strong></> : l.label}</td>
              <td className="small">{l.leaf ? dc(l.leaf) : '—'}{l.target ? <div className="muted">{l.target.title} ({l.target.seq})</div> : null}</td>
              <td className="small">{l.dest ?? '—'}</td>
              <td><span className={`pill ${cls}`}>{label}</span></td>
            </tr>); })}</tbody>
        </table>
      </div>
    </details>
  );
}

// The value tree of 2.5.6, drawn from the table rows: the decision, then benefits and risks, then each
// key benefit and risk with its absolute difference from the comparator.
function ValueTree({ tree }) {
  const leaves = [...tree.benefits.map((x) => ({ ...x, side: 'benefit' })), ...tree.risks.map((x) => ({ ...x, side: 'risk' }))];
  const rowH = 44, top = 20, H = Math.max(2, leaves.length) * rowH + top * 2, W = 760;
  const y = (i) => top + i * rowH + rowH / 2;
  const mid = (side) => { const ix = leaves.map((l, i) => (l.side === side ? i : -1)).filter((i) => i >= 0); return ix.length ? (y(ix[0]) + y(ix.at(-1))) / 2 : H / 2; };
  const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
  return (
    <figure style={{ margin: '.75rem 0 0' }}>
      <figcaption className="small"><strong>Value tree</strong> <span className="muted">(drawn from the table; differences against the comparator)</span></figcaption>
      <div className="table-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Value tree: ${tree.benefits.length} key benefits and ${tree.risks.length} key risks`} style={{ display: 'block', maxWidth: 'none', color: 'var(--text)' }}>
          <g fill="none" stroke="var(--border-strong, #999)" strokeWidth="1.2">
            {['benefit', 'risk'].map((side) => <path key={side} d={`M150 ${H / 2} C 190 ${H / 2}, 190 ${mid(side)}, 230 ${mid(side)}`} />)}
            {leaves.map((l, i) => <path key={i} d={`M330 ${mid(l.side)} C 370 ${mid(l.side)}, 370 ${y(i)}, 410 ${y(i)}`} />)}
          </g>
          <rect x="8" y={H / 2 - 22} width="142" height="44" rx="6" fill="var(--surface-2)" stroke="var(--border-strong, #999)" />
          <text x="79" y={H / 2 + 4} textAnchor="middle" fontSize="12" fill="currentColor">{clip(tree.root, 24)}</text>
          {['benefit', 'risk'].map((side) => (
            <g key={side}>
              <rect x="230" y={mid(side) - 16} width="100" height="32" rx="6" fill={side === 'benefit' ? 'var(--ok-bg, #e5f4e4)' : 'var(--high-bg, #fbebeb)'} stroke="var(--border-strong, #999)" />
              <text x="280" y={mid(side) + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">{side === 'benefit' ? 'Key benefits' : 'Key risks'}</text>
            </g>
          ))}
          {leaves.map((l, i) => (
            <g key={i}>
              <rect x="410" y={y(i) - 18} width="342" height="36" rx="5" fill="var(--surface-2)" stroke={l.side === 'benefit' ? 'var(--ok, #2e7d32)' : 'var(--high, #c62828)'} />
              <text x="420" y={y(i) - 3} fontSize="12" fontWeight="600" fill="currentColor">{clip(l.name, 46)}</text>
              <text x="420" y={y(i) + 12} fontSize="11" fill="currentColor" opacity="0.8">{clip(l.diff, 56)}</text>
            </g>
          ))}
        </svg>
      </div>
    </figure>
  );
}
