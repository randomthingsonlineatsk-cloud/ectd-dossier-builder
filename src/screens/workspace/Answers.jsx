import React, { useMemo, useState } from 'react';
import { getDoc, renderText } from '../../engine/module2.js';
import { PRODUCTS, sortedSequences } from '../../engine/model.js';
import { raiseModule2Questions, m2QuestionStatus, traceQuestion, kindLabel, m2QuestionsFor } from '../../engine/m2questions.js';
import { TABLES, safetyPools, insertSafetyTable, hasTable } from '../../engine/safetytables.js';
import { FDA, PROACT, methodFor, prefillFda, prefillProact, proactView, structuredFindings, structuredHtml } from '../../engine/brmethods.js';
import { riskView, structuredElements, structuredExport, KASA } from '../../engine/quality.js';
import { JA, jaTitle, sampleFor, translated, trialOk } from '../../engine/japan2.js';
import { SEC, secBriefing } from '../../engine/india2.js';

const save = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
const brand = (p) => PRODUCTS[p.productId]?.product?.brandName ?? 'the product';

// ---------------------------------------------------------------- agency questions
export function AgencyQuestions({ project, mutate, toast, go }) {
  const qs = project.review?.questions ?? [];
  const latest = sortedSequences(project).at(-1)?.number;
  const started = !!project.review?.clock?.started;
  const offered = m2QuestionsFor(project).length > 0;
  if (!qs.length && !offered) return null;
  return (
    <details className="panel">
      <summary><strong>Agency questions</strong> <span className="small muted">({kindLabel(project)})</span> {qs.filter((q) => q.status !== 'resolved').length > 0 && <span className="pill medium">{qs.filter((q) => q.status !== 'resolved').length} open</span>}</summary>
      <p className="small muted">Each question from the review, with the Module 2 parts it touches. A question about Module 2 is answered by updating the heading it names and placing the new version in the response sequence; the response letter then points to it.</p>
      {offered && !qs.some((q) => q.kind === 'm2') && (
        <p className="small">{started
          ? <button className="btn small" onClick={() => { if (mutate((p) => raiseModule2Questions(p, latest))) toast(`Module 2 questions added to the review (${kindLabel(project)}).`); }}>Raise the Module 2 questions</button>
          : 'Send a sequence through the gateway and start the review clock (Review tab) to receive questions.'}</p>
      )}
      {qs.length > 0 && (
        <div className="table-wrap"><table className="data"><caption className="sr-only">Questions and the Module 2 parts they touch</caption>
          <thead><tr><th>#</th><th>Question</th><th>Module 2</th><th>Status after {latest}</th></tr></thead>
          <tbody>{qs.map((q) => {
            const tr = traceQuestion(q);
            const st = q.kind === 'm2' ? m2QuestionStatus(project, q, latest) : null;
            return (
              <tr key={q.id}>
                <td>{q.n}</td>
                <td className="small" style={{ minWidth: '16rem' }}>{q.concern === 'major' && <span className="pill high">major</span>} {q.text}</td>
                <td className="small">{tr.length ? tr.map((x) => <button key={`${x.doc}${x.heading}`} className="btn ghost small" onClick={() => go(x.doc, x.heading)}>{x.heading ?? x.doc}</button>) : <span className="muted">none</span>}</td>
                <td className="small">{q.status === 'resolved' ? <span className="pill ok">resolved</span> : st ? <><span className={`pill ${st.met ? 'ok' : 'medium'}`}>{st.met ? 'answered' : 'open'}</span> {st.note}</> : <span className="pill">{q.status}</span>}</td>
              </tr>);
          })}</tbody>
        </table></div>
      )}
    </details>
  );
}

// ---------------------------------------------------------------- 2.7.4 safety tables
export function SafetyTables({ project, doc, heading, mutate, toast }) {
  const kind = Object.entries(TABLES).find(([, t]) => t.heading === heading)?.[0];
  const ps = safetyPools(project);
  const [pool, setPool] = useState('');
  if (!kind) return null;
  const st = hasTable(project, doc.sections, kind);
  const chosen = pool || ps[0]?.id || '';
  return (
    <div className="callout small" style={{ marginTop: '.5rem' }}>
      <strong>Generated table: {TABLES[kind].title.toLowerCase()}</strong> {st.present && <span className={`pill ${st.current ? 'ok' : 'medium'}`}>{st.current ? 'current' : 'out of date: generate again'}</span>}
      {ps.length ? (
        <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '.35rem' }}>
          <label className="field">Safety pool<select value={chosen} onChange={(e) => setPool(e.target.value)}>{ps.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.studies.join(' + ')})</option>)}</select></label>
          <button className="btn small" onClick={() => { if (mutate((p) => insertSafetyTable(p, getDoc(p, '2.7.4'), kind, chosen))) toast(`Table 2.7.4-${TABLES[kind].n} ${st.present ? 'generated again' : 'added'}: every number is linked to the pool.`); }}>{st.present ? 'Generate again' : 'Generate the table'}</button>
        </div>
      ) : <div className="muted">Make a safety pool of two or more studies first (Integrated analyses, above).</div>}
    </div>
  );
}

// ---------------------------------------------------------------- 2.5.6 structured benefit-risk
export function StructuredBR({ project, doc, mutate, toast }) {
  const m = methodFor(project.region);
  const set = (fn) => mutate((p) => { const d = getDoc(p, '2.5'); d.br ??= { rows: [] }; fn(d); d.updatedAt = new Date().toISOString(); });
  const f = structuredFindings(project, doc.br);
  const view = useMemo(() => proactView(project, doc, brand(project)), [project, doc]);
  return (
    <details className="panel" style={{ marginTop: '.75rem' }}>
      <summary><strong>Structured benefit-risk: {m === 'fda' ? 'FDA Benefit-Risk Framework' : 'PrOACT-URL (EMA)'}</strong> {f.length > 0 && <span className="pill medium">{f.length} to complete</span>}</summary>
      <p className="small muted">{m === 'fda' ? FDA.source : PROACT.source} Optional, but reviewers read 2.5.6 against it; a question may ask for it.</p>
      <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
        <button className="btn small" onClick={() => { let n = 0; if (set((d) => { n = m === 'fda' ? prefillFda(d) : prefillProact(d); })) toast(n ? `${n} cells started from the 2.5 headings. Edit them.` : 'Nothing to fill: the cells already have text.'); }}>Start from the 2.5 text</button>
        <button className="btn ghost small" onClick={() => save('structured-benefit-risk.html', structuredHtml(project, doc, brand(project)), 'text/html')}>Download (HTML)</button>
      </div>
      {m === 'fda' ? (
        <div className="table-wrap" style={{ marginTop: '.5rem' }}><table className="data"><caption className="sr-only">Benefit-Risk Framework</caption>
          <thead><tr><th>Dimension</th>{FDA.columns.map((c) => <th key={c.id}>{c.label}</th>)}</tr></thead>
          <tbody>{FDA.rows.map((r) => (
            <tr key={r.id}>
              <th className="small" style={{ minWidth: '8rem' }}>{r.label}<div className="muted" style={{ fontWeight: 400 }}>{r.prompt}</div></th>
              {FDA.columns.map((c) => <td key={c.id}><textarea aria-label={`${r.label}: ${c.label}`} rows={3} style={{ minWidth: '14rem', width: '100%' }} value={doc.br?.fda?.[r.id]?.[c.id] ?? ''} onChange={(e) => set((d) => { d.br.fda ??= {}; d.br.fda[r.id] ??= { evidence: '', conclusion: '' }; d.br.fda[r.id][c.id] = e.target.value; })} /></td>)}
            </tr>))}</tbody>
        </table></div>
      ) : (
        <ol className="small" style={{ paddingLeft: '1.1rem' }}>{PROACT.steps.map((s) => (
          <li key={s.id} style={{ marginBottom: '.5rem' }}><strong>{s.label}</strong> <span className="muted">{s.prompt}</span>
            {s.auto === 'tree' ? <div>Favourable: {view.tree.benefits.map((b) => b.name).join('; ') || '—'}. Unfavourable: {view.tree.risks.map((b) => b.name).join('; ') || '—'}.</div>
              : s.auto === 'alternatives' ? <div>{view.alternatives.join('; ')}</div>
                : s.auto === 'effects' ? (
                  <div className="table-wrap"><table className="data"><caption className="sr-only">Effects table</caption><thead><tr><th>Effect</th><th>{brand(project)}</th><th>Comparator</th><th>Difference</th><th>Uncertainty</th></tr></thead>
                    <tbody>{view.effects.map((e, i) => <tr key={i}><td>{e.type === 'risk' ? 'Unfavourable' : 'Favourable'}: {e.name}</td><td>{e.product}</td><td>{e.comparator}</td><td>{e.diff}</td><td>{e.uncertainty}</td></tr>)}</tbody></table></div>)
                  : <textarea aria-label={`PrOACT-URL ${s.label}`} rows={2} style={{ width: '100%' }} value={doc.br?.proact?.[s.id] ?? ''} onChange={(e) => set((d) => { d.br.proact ??= {}; d.br.proact[s.id] = e.target.value; })} />}
          </li>))}</ol>
      )}
      {f.length > 0 && <ul className="small">{f.map((x, i) => <li key={i}><span className="pill medium">{x.code}</span> {x.message}</li>)}</ul>}
    </details>
  );
}

// ---------------------------------------------------------------- 2.3 structured quality data
export function QualityData({ project, doc }) {
  const risks = useMemo(() => riskView(project, doc), [project, doc]);
  const els = useMemo(() => structuredElements(project), [project]);
  if (!risks.length && !els.length) return null;
  return (
    <details className="panel">
      <summary><strong>Structured quality data and risk</strong> <span className="small muted">({els.length} data elements; {risks.filter((r) => r.band === 'high').length} high-risk attributes)</span></summary>
      <p className="small muted">The Module 3 values as data elements, as FDA's PQ/CMC defines quality data (structured elements rather than PDF text), each with its place under the M4Q(R2) draft. The risk view rates each critical quality attribute and ties it to its controls, in the way FDA's KASA assessment does. {KASA.about}</p>
      {risks.length > 0 && (
        <div className="table-wrap"><table className="data"><caption className="sr-only">Critical quality attributes and their risk</caption>
          <thead><tr><th>Attribute</th><th>S × O × D</th><th>Risk</th><th>Controls</th><th>In the QOS</th></tr></thead>
          <tbody>{risks.map((r) => (
            <tr key={r.id}>
              <td className="small" style={{ minWidth: '10rem' }}><strong>{r.name}</strong><div className="muted">{r.why}</div></td>
              <td className="small">{r.severity} × {r.occurrence} × {r.detectability} = {r.score}</td>
              <td><span className={`pill ${r.band === 'high' ? 'high' : r.band === 'medium' ? 'medium' : 'ok'}`}>{r.band}</span></td>
              <td className="small">{r.controls.length ? r.controls.map((c) => <div key={c.id}>{c.ctd} {c.element}: {c.value}</div>) : r.compendial ?? <span className="pill high">none</span>}</td>
              <td className="small">{r.discussed ? <span className="pill ok">discussed</span> : <span className={`pill ${r.band === 'high' ? 'medium' : ''}`}>not in {r.discuss.join(', ')}</span>}</td>
            </tr>))}</tbody>
        </table></div>
      )}
      <details style={{ marginTop: '.5rem' }}><summary className="small">The {els.length} data elements</summary>
        <div className="table-wrap"><table className="data"><caption className="sr-only">Structured quality data elements</caption>
          <thead><tr><th>CTD</th><th>Element</th><th>Value</th><th>M4Q(R2) draft</th></tr></thead>
          <tbody>{els.map((e) => <tr key={e.id}><td className="small">{e.ctd}</td><td className="small">{e.element}</td><td className="small">{e.value}{e.changedIn && <span className="pill medium">changed in {e.changedIn}</span>}</td><td className="small">{e.r2 ?? '—'}</td></tr>)}</tbody>
        </table></div>
      </details>
      <button className="btn ghost small" style={{ marginTop: '.5rem' }} onClick={() => save('structured-quality.json', JSON.stringify(structuredExport(project, doc), null, 2), 'application/json')}>Download the structured data (JSON)</button>
    </details>
  );
}

// ---------------------------------------------------------------- Japan: the Japanese text of a heading
export function JapaneseText({ project, doc, code, h, sec, edit, mutate, toast }) {
  if (project.region !== 'JP' || sec.na) return null;
  const sample = sampleFor(h.code);
  const tr = translated(project, doc);
  if (doc.jp?.english) return <p className="small muted" style={{ marginTop: '.5rem' }}>Filed in English under the English-language trial{trialOk(doc) ? '' : ': confirm every condition below'}.</p>;
  return (
    <div style={{ marginTop: '.75rem' }}>
      <label className="field"><span>日本語 <span className="muted small">(Japanese){jaTitle(h.code) ? `: ${jaTitle(h.code)}` : ''}</span></span>
        <textarea lang="ja" rows={7} value={sec.ja ?? ''} onChange={(e) => edit({ ja: e.target.value })} aria-describedby="m2-ja-help" />
      </label>
      <p id="m2-ja-help" className="small muted">Module 2 is filed in Japanese. Keep every linked field ⟦…⟧ as it is in the English; the checker compares the linked values and the numbers with units in both versions. {tr.done} of {tr.total} headings translated.{sample && <> {JA.samplesNote}</>}
        {sample && !(sec.ja ?? '').trim() && <> <button className="btn ghost small" onClick={() => { edit({ ja: sample }); toast('Sample translation inserted (fictional, for training). Check it against the English.'); }}>Insert the sample translation</button></>}</p>
    </div>
  );
}
export function JapanFiling({ project, code, doc, mutate }) {
  if (project.region !== 'JP') return null;
  const set = (fn) => mutate((p) => { const d = getDoc(p, code); d.jp ??= { english: false, conditions: {} }; fn(d.jp); d.updatedAt = new Date().toISOString(); });
  return (
    <details className="panel">
      <summary><strong>Language for PMDA</strong> <span className={`pill ${doc.jp?.english ? (trialOk(doc) ? 'ok' : 'medium') : ''}`}>{doc.jp?.english ? 'English (trial)' : 'Japanese'}</span></summary>
      <p className="small muted">{JA.englishTrial.source}</p>
      <label className="row small" style={{ gap: '.4rem' }}><input type="checkbox" checked={!!doc.jp?.english} onChange={(e) => set((j) => { j.english = e.target.checked; })} />File in English under the trial</label>
      {doc.jp?.english && <ul className="small" style={{ listStyle: 'none', paddingLeft: 0 }}>{JA.englishTrial.conditions.map((c) => (
        <li key={c.id}><label className="row" style={{ gap: '.4rem' }}><input type="checkbox" checked={!!doc.jp?.conditions?.[c.id]} onChange={(e) => set((j) => { j.conditions ??= {}; j.conditions[c.id] = e.target.checked; })} />{c.label}</label></li>))}</ul>}
    </details>
  );
}

// ---------------------------------------------------------------- India: the SEC briefing material
export function SecBriefing({ project }) {
  if (project.region !== 'IN') return null;
  const items = secBriefing(project);
  const ready = items.filter((i) => i.ready).length;
  return (
    <details className="panel">
      <summary><strong>Subject Expert Committee briefing</strong> <span className={`pill ${ready === items.length ? 'ok' : 'medium'}`}>{ready} of {items.length} ready</span></summary>
      <p className="small muted">{SEC.about} {SEC.source}</p>
      <div className="table-wrap"><table className="data"><caption className="sr-only">Briefing material and where it comes from</caption>
        <thead><tr><th>Briefing material</th><th>From</th><th>Ready</th></tr></thead>
        <tbody>{items.map((i) => <tr key={i.id}><td className="small">{i.label}</td><td className="small">{i.where}</td><td><span className={`pill ${i.ready ? 'ok' : ''}`}>{i.ready ? 'ready' : 'not yet'}</span></td></tr>)}</tbody>
      </table></div>
      <p className="small muted">The waiver item and the local trial wording are checked by C17. The countries and categories come from the DCGI order of 7 August 2024 under Rule 101 (File No. DC-DT-15011(11)/85/2024).</p>
    </details>
  );
}
