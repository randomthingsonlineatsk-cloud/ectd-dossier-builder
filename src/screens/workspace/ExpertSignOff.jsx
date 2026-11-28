import React, { useState } from 'react';
import { AREAS, experts, expertById, expertProblems, overviewFor, declarationFor, signOff, nodeFor } from '../../engine/experts.js';
import { checkPlaced } from '../../engine/module2.js';

const shortNode = (n) => n.replace(/^[a-z]+:/, '');
// EU (and Swiss) expert sign-off: each overview is reviewed and signed by a qualified expert, and the
// declaration is placed in 1.4.1, 1.4.2 or 1.4.3.
export default function ExpertSignOff({ project, seq, mutate, toast }) {
  const [pick, setPick] = useState({});
  const [custom, setCustom] = useState({ name: '', qualifications: '', area: 'clinical', relationship: '' });
  const list = experts(project);
  const sign = (area) => {
    let r;
    if (mutate((p) => { r = signOff(p, seq.number, area, pick[area]); }) && r) toast(`${r.message}${r.problems.length ? ` But: ${r.problems.join(' ')}` : ''}`, r.problems.length ? 'warn' : undefined);
  };
  const addExpert = () => {
    if (custom.name.trim().split(/\s+/).length < 2 || !custom.qualifications.trim()) { toast('Give the expert\'s full name and qualifications.', 'error'); return; }
    mutate((p) => { p.module2 ??= { docs: {} }; p.module2.experts ??= []; p.module2.experts.push({ id: `exp-own-${Date.now().toString(36)}`, name: custom.name.trim(), qualifications: custom.qualifications.trim(), experience: '', areas: [custom.area], relationship: custom.relationship.trim(), own: true, userId: p.userId, classId: p.classId ?? null }); });
    setCustom({ name: '', qualifications: '', area: 'clinical', relationship: '' });
    toast('Expert added. In classroom mode, a classmate or the instructor can sign as the expert.');
  };
  return (
    <section className="panel">
      <h3 style={{ marginTop: 0 }}>Expert sign-off (Module 1.4)</h3>
      <p className="small muted">In the EU the overviews are the experts' reports. A qualified expert reviews each placed overview and signs a declaration (their background, their relationship to the applicant, and that they carried out the duties in Article 12 and Annex I of Directive 2001/83/EC). An expert cannot sign while the overview has claim errors, and replacing the overview puts the declaration out of date.</p>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Overviews and their declarations</caption>
          <thead><tr><th>Area</th><th>Overview</th><th>Declaration ({project.region})</th><th>Expert</th><th /></tr></thead>
          <tbody>{Object.entries(AREAS).map(([area, a]) => {
            const ov = overviewFor(project, seq.number, area), d = declarationFor(project, seq.number, area);
            const errs = ov ? checkPlaced(project, ov).errors.length : 0;
            const okDecl = d?.declares && ov && d.declares.docId === ov.id;
            const ex = expertById(project, pick[area] ?? '');
            const probs = ex ? expertProblems(ex, area) : [];
            return (
              <tr key={area}>
                <td>{a.label}<div className="small muted">{shortNode(nodeFor(project, area))}</div></td>
                <td>{ov ? <>{a.code} version {ov.m2.version} {errs ? <span className="pill high">{errs} error{errs > 1 ? 's' : ''}</span> : <span className="pill ok">clean</span>}</> : <span className="small muted">Not written in the Summary Writer yet</span>}</td>
                <td style={{ minWidth: '12rem' }}>{d?.declares ? <>{d.expert?.name}, for version {d.declares.version} <span className={`pill ${okDecl ? 'ok' : 'high'}`}>{okDecl ? 'current' : 'out of date'}</span>{expertProblems(d.expert, area).map((p) => <div key={p} className="small"><span className="pill medium">not qualified</span> {p}</div>)}</> : <span className="small muted">None signed</span>}</td>
                <td style={{ minWidth: '15rem' }}>
                  <select style={{ width: '100%' }} aria-label={`Expert for ${a.label.toLowerCase()}`} value={pick[area] ?? ''} onChange={(e) => setPick({ ...pick, [area]: e.target.value })}>
                    <option value="">Choose an expert…</option>
                    {list.map((x) => <option key={x.id} value={x.id}>{x.name}: {x.qualifications}</option>)}
                  </select>
                  {ex && <div className="small" style={{ marginTop: '.25rem' }}>{ex.experience}{ex.experience ? '. ' : ''}{ex.relationship || 'No relationship stated.'}{probs.map((p) => <div key={p}><span className="pill medium">check</span> {p}</div>)}</div>}
                </td>
                <td><button className="btn small" disabled={!ov || !pick[area] || seq.status === 'published'} onClick={() => sign(area)}>Sign</button></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <details style={{ marginTop: '.75rem' }}>
        <summary className="small">Add an expert (for classroom mode: a classmate or the instructor)</summary>
        <div className="row" style={{ flexWrap: 'wrap', gap: '.5rem', alignItems: 'flex-end', marginTop: '.5rem' }}>
          <label className="field">Full name<input value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} /></label>
          <label className="field" style={{ flex: '1 1 14rem' }}>Qualifications<input value={custom.qualifications} onChange={(e) => setCustom({ ...custom, qualifications: e.target.value })} /></label>
          <label className="field">Area<select value={custom.area} onChange={(e) => setCustom({ ...custom, area: e.target.value })}>{Object.entries(AREAS).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}</select></label>
          <label className="field" style={{ flex: '1 1 14rem' }}>Relationship to the applicant<input value={custom.relationship} placeholder="Employee, consultant or independent" onChange={(e) => setCustom({ ...custom, relationship: e.target.value })} /></label>
          <button className="btn small" onClick={addExpert}>Add</button>
        </div>
      </details>
    </section>
  );
}
