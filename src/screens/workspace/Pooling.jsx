import React from 'react';
import { productStudies } from '../../engine/clinical.js';
import { getDoc } from '../../engine/module2.js';
import { newPool, pools as poolsOf, poolResults, poolFindings, designOf, PLACEMENTS, placementVerdict } from '../../engine/pooling.js';

const REGION_NAME = { US: 'US (NDA, BLA)', EU: 'EU', JP: 'Japan', CA: 'Canada', CH: 'Switzerland', CN: 'China', IN: 'India' };

// The pooling workspace for 2.7.3 and 2.7.4: choose the studies, say why each is pooled, read the
// pooled results, and decide where the integrated summaries go for the US and for the EU.
export default function Pooling({ project, mutate }) {
  const list = poolsOf(project);
  const studies = productStudies(project);
  const regions = [...new Set(['US', 'EU', project.region])].filter((r) => REGION_NAME[r]);
  const set = (id, fn) => mutate((p) => { getDoc(p, '2.7.3'); p.module2.pools ??= []; const x = p.module2.pools.find((y) => y.id === id); if (x) fn(x); });
  const add = (purpose) => mutate((p) => { getDoc(p, '2.7.3'); p.module2.pools ??= []; p.module2.pools.push(newPool(p, purpose)); });
  const remove = (id) => mutate((p) => { p.module2.pools = p.module2.pools.filter((x) => x.id !== id); });
  return (
    <section className="panel">
      <h3 style={{ marginTop: 0 }}>Pooled analyses</h3>
      <p className="small muted">Pool studies for the integrated analyses in 2.7.3 and 2.7.4. The results are computed from each study's outputs; insert them in the text from Study output, where each pool is listed.</p>
      {!list.length && <p className="small">No pools yet.</p>}
      {list.map((pool) => {
        const r = poolResults(project, pool), f = poolFindings(project, pool);
        const terms = r.ae.filter((x) => x.indent !== 1).slice(0, 6);
        return (
          <article key={pool.id} className="callout" style={{ marginBottom: '1rem' }} aria-label={pool.name}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '.5rem', alignItems: 'flex-end' }}>
              <label className="field" style={{ flex: '1 1 14rem' }}>Name<input value={pool.name} onChange={(e) => set(pool.id, (x) => { x.name = e.target.value; })} /></label>
              <label className="field">Purpose
                <select value={pool.purpose} onChange={(e) => set(pool.id, (x) => { x.purpose = e.target.value; })}><option value="efficacy">Efficacy (2.7.3)</option><option value="safety">Safety (2.7.4)</option></select>
              </label>
              <button className="btn ghost small" onClick={() => remove(pool.id)}>Remove the pool</button>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: '.5rem 0' }}>
              <legend className="small" style={{ fontWeight: 700 }}>Studies and why each is pooled</legend>
              {studies.map((s) => {
                const on = pool.studies.includes(s.id), d = designOf(project, s.id);
                return (
                  <div key={s.id} style={{ marginBottom: '.4rem' }}>
                    <label className="row small" style={{ gap: '.4rem' }}>
                      <input type="checkbox" checked={on} onChange={(e) => set(pool.id, (x) => { x.studies = e.target.checked ? [...x.studies, s.id] : x.studies.filter((y) => y !== s.id); })} />
                      <strong>{s.id}</strong> {s.title}{d ? ` · ${d.weeks ?? '?'} week${d.weeks === 1 ? '' : 's'} · ${d.control ?? ''}` : ''}{s.data ? '' : ' · no outputs'}
                    </label>
                    {on && <input aria-label={`Why ${s.id} is pooled`} placeholder="Design, population, dose and duration" value={pool.justification?.[s.id] ?? ''} onChange={(e) => set(pool.id, (x) => { x.justification = { ...x.justification, [s.id]: e.target.value }; })} style={{ width: '100%' }} />}
                  </div>
                );
              })}
            </fieldset>
            <label className="field">How the studies differ, and why they can still be pooled
              <textarea rows={2} value={pool.heterogeneity} onChange={(e) => set(pool.id, (x) => { x.heterogeneity = e.target.value; })} />
            </label>
            {r.studies.length > 0 && (
              <div className="table-wrap" style={{ marginTop: '.5rem' }}>
                <table className="data">
                  <caption>{pool.purpose === 'efficacy' ? 'Pooled efficacy: difference from placebo, weighted by study' : 'Pooled exposure and adverse events'}</caption>
                  {pool.purpose === 'efficacy' ? (
                    <>
                      <thead><tr><th>Endpoint</th><th>Dose</th>{r.studies.map((s) => <th key={s}>{s}</th>)}<th>Pooled (95% CI)</th><th>I²</th></tr></thead>
                      <tbody>{r.efficacy.flatMap((e) => Object.entries(e.pooled).map(([a, v]) => (
                        <tr key={`${e.output}${a}`}><td>{e.name}</td><td>{a}</td>{e.byStudy.map((b) => <td key={b.id}>{b.arms[a]?.diff?.toFixed(1)}</td>)}<td>{v.diff} ({v.lcl}, {v.ucl})</td><td>{v.i2}%</td></tr>
                      )))}</tbody>
                    </>
                  ) : (
                    <>
                      <thead><tr><th>Measure</th>{r.arms.map((a) => <th key={a}>{a}{r.aeN?.[a] ? ` (N=${r.aeN[a]})` : ''}</th>)}</tr></thead>
                      <tbody>
                        <tr><td>Participants exposed</td>{r.arms.map((a) => <td key={a}>{r.exposure[a]?.n ?? ''}</td>)}</tr>
                        <tr><td>Participant-years</td>{r.arms.map((a) => <td key={a}>{r.exposure[a]?.py?.toFixed(1) ?? ''}</td>)}</tr>
                        {terms.map((x) => <tr key={x.term}><td>{x.term}</td>{r.arms.map((a) => <td key={a}>{x.n[a] ?? ''} ({x.pct[a]}%)</td>)}</tr>)}
                      </tbody>
                    </>
                  )}
                </table>
              </div>
            )}
            {f.length > 0 && <ul className="small">{f.map((x, i) => <li key={i}><span className="pill high">{x.code}</span> {x.message}</li>)}</ul>}
            <fieldset style={{ border: 0, padding: 0, marginTop: '.5rem' }}>
              <legend className="small" style={{ fontWeight: 700 }}>Where the integrated summary goes</legend>
              {regions.map((rg) => {
                const v = pool.placement?.[rg] ? placementVerdict(rg, pool.placement[rg]) : null;
                return (
                  <div key={rg} style={{ marginBottom: '.4rem' }}>
                    <label className="field">{REGION_NAME[rg]}
                      <select aria-label={`Placement for ${REGION_NAME[rg]}`} value={pool.placement?.[rg] ?? ''} onChange={(e) => set(pool.id, (x) => { x.placement = { ...x.placement, [rg]: e.target.value }; })}>
                        <option value="">Choose…</option>{PLACEMENTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                    {v && <p className="small" style={{ margin: '.2rem 0 0' }}><span className={`pill ${v.ok ? 'ok' : 'high'}`}>{v.ok ? 'Right' : 'Not right'}</span> {v.why}</p>}
                  </div>
                );
              })}
            </fieldset>
          </article>
        );
      })}
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button className="btn small" onClick={() => add('efficacy')}>Add an efficacy pool</button>
        <button className="btn small" onClick={() => add('safety')}>Add a safety pool</button>
      </div>
    </section>
  );
}
