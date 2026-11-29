import React, { useMemo, useState } from 'react';
import { getDoc, headingsFor } from '../../engine/module2.js';
import { STAGES, MEANING, peekReview, submitForReview, addComment, resolveComment, completeReview, completeQc, approve, verifyAudit, auditCsv, approvedFor } from '../../engine/approval.js';
import { qcReport, qcCsv, qcHtml } from '../../engine/qc.js';
import { peekLibrary, insertBlock, editBlock, addBlock, updateUse } from '../../engine/library.js';

const save = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
const STEP = { draft: ['author', 'Submit for review', submitForReview], review: ['reviewer', 'Complete the review', completeReview], qc: ['qc', 'Pass QC', completeQc], approval: ['approver', 'Approve', approve] };

// Review and approval, with the QC source-verification report and the audit trail.
export function ReviewPanel({ project, code, doc, head, mutate, toast }) {
  const r = peekReview(project, code);
  const qc = useMemo(() => qcReport(project, doc), [project, doc]);
  const [name, setName] = useState(''), [confirm, setConfirm] = useState(''), [comment, setComment] = useState(''), [reply, setReply] = useState({});
  const step = STEP[r.stage];
  const run = (fn, ok) => { if (mutate((p) => fn(p, getDoc(p, code)))) { toast(ok); setConfirm(''); } };
  const broken = verifyAudit(r.audit);
  const heads = headingsFor(project, code);
  const open = r.comments.filter((c) => !c.resolved);
  return (
    <details className="panel">
      <summary><strong>Review, QC and approval</strong> <span className={`pill ${r.stage === 'approved' ? (approvedFor(project, code, doc) ? 'ok' : 'medium') : ''}`}>{STAGES.find((s) => s.id === r.stage).label}</span> {open.length > 0 && <span className="pill medium">{open.length} open comment{open.length > 1 ? 's' : ''}</span>}</summary>
      <ol className="row small" style={{ listStyle: 'none', padding: 0, gap: '.25rem', flexWrap: 'wrap' }} aria-label="Stages">
        {STAGES.map((s) => <li key={s.id}><span className={`pill ${s.id === r.stage ? 'ok' : ''}`} aria-current={s.id === r.stage ? 'step' : undefined}>{s.label}</span></li>)}
      </ol>
      <p className="small muted">Each step is signed: your full name, the meaning of the signature and the time, with a hash of the content you signed. Editing the document after a signature sends it back to draft. In the style of 21 CFR Part 11, for training.</p>

      <h4>QC source verification</h4>
      <p className="small">{qc.rows.length} numbers: <span className="pill ok">{qc.pass} pass</span> <span className={`pill ${qc.fail ? 'high' : ''}`}>{qc.fail} fail</span> <span className="pill">{qc.unverified} to check by hand</span>
        {' '}<button className="btn ghost small" onClick={() => save(`qc-${code}.html`, qcHtml(project, qc, ''), 'text/html')}>QC report (HTML)</button>
        <button className="btn ghost small" onClick={() => save(`qc-${code}.csv`, qcCsv(qc), 'text/csv')}>QC report (CSV)</button></p>
      {qc.fail > 0 && <ul className="small">{qc.rows.filter((x) => x.result === 'fail').slice(0, 8).map((x, i) => <li key={i}><strong>{x.heading}</strong> {x.value}: {x.note}</li>)}</ul>}

      <h4>Comments</h4>
      {r.comments.length === 0 && <p className="small muted">No comments yet.</p>}
      <ul className="small">{r.comments.map((c) => (
        <li key={c.id} style={{ marginBottom: '.35rem' }}>
          <span className={`pill ${c.resolved ? 'ok' : 'medium'}`}>{c.resolved ? 'resolved' : 'open'}</span> <strong>{heads.find((h) => h.code === c.heading)?.title ?? c.heading}</strong>: {c.text} <span className="muted">({c.by})</span>
          {c.resolved ? (c.reply ? <div className="muted">Reply: {c.reply} ({c.resolvedBy})</div> : null) : (
            <div className="row" style={{ gap: '.35rem', marginTop: '.2rem' }}>
              <input aria-label={`Reply to comment ${c.id}`} placeholder="Reply (optional)" value={reply[c.id] ?? ''} onChange={(e) => setReply({ ...reply, [c.id]: e.target.value })} />
              <button className="btn small" onClick={() => run((p) => resolveComment(p, code, c.id, name || 'Author', reply[c.id] ?? ''), 'Comment resolved.')}>Resolve</button>
            </div>
          )}
        </li>
      ))}</ul>
      <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label className="field" style={{ flex: '1 1 16rem' }}>Comment on {heads.find((h) => h.code === head)?.title ?? head}<input value={comment} onChange={(e) => setComment(e.target.value)} /></label>
        <button className="btn small" disabled={!comment.trim()} onClick={() => run((p) => addComment(p, code, head, comment, name || 'Reviewer'), 'Comment added.') && setComment('')}>Add comment</button>
      </div>

      <h4>Sign</h4>
      {step ? (
        <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className="field">Your full name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          <label className="field">Type it again to sign<input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
          <button className="btn primary small" disabled={!name.trim() || !confirm.trim()} onClick={() => run((p, d) => step[2](p, code, d, name, confirm), `Signed as ${step[0]}.`)}>{step[1]}</button>
          <p className="small muted" style={{ flexBasis: '100%', margin: 0 }}>Meaning of this signature: “{MEANING[step[0]]}”</p>
        </div>
      ) : <p className="small">{approvedFor(project, code, doc) ? 'Approved: place this version in the sequence.' : 'Approved, but the document has changed since: it goes back to draft on the next edit.'}</p>}
      {r.signatures.length > 0 && (
        <div className="table-wrap" style={{ marginTop: '.5rem' }}>
          <table className="data"><caption className="sr-only">Signatures</caption>
            <thead><tr><th>Role</th><th>Name</th><th>Meaning</th><th>Time (UTC)</th><th>Content</th></tr></thead>
            <tbody>{r.signatures.map((s, i) => <tr key={i}><td>{s.role}</td><td>{s.name}</td><td className="small">{s.meaning}</td><td className="small">{s.at.replace('T', ' ').slice(0, 19)}</td><td className="small"><code>{s.contentHash.slice(0, 12)}</code></td></tr>)}</tbody>
          </table>
        </div>
      )}

      <h4>Audit trail</h4>
      <p className="small">{r.audit.length} entries, {broken < 0 ? <span className="pill ok">chain intact</span> : <span className="pill high">changed at entry {broken + 1}</span>}{' '}
        {r.audit.length > 0 && <button className="btn ghost small" onClick={() => save(`audit-${code}.csv`, auditCsv(code, r), 'text/csv')}>Audit trail (CSV)</button>}</p>
      {r.audit.length > 0 && (
        <div className="table-wrap"><table className="data"><caption className="sr-only">Audit trail</caption>
          <thead><tr><th>#</th><th>Time (UTC)</th><th>User</th><th>Action</th><th>Detail</th></tr></thead>
          <tbody>{r.audit.slice().reverse().slice(0, 12).map((e) => <tr key={e.n}><td>{e.n}</td><td className="small">{e.at.replace('T', ' ').slice(0, 19)}</td><td>{e.user}</td><td>{e.action}</td><td className="small">{e.detail}</td></tr>)}</tbody>
        </table></div>
      )}
    </details>
  );
}

// The content library: approved blocks written once and reused; each use is tied to a version.
export function LibraryPanel({ project, code, doc, head, mutate, toast }) {
  const lib = peekLibrary(project);
  const [editing, setEditing] = useState(null), [text, setText] = useState(''), [nb, setNb] = useState({ name: '', text: '' });
  const heads = headingsFor(project, code);
  return (
    <details className="panel">
      <summary><strong>Content library</strong> <span className="small muted">({lib.length} blocks; {doc.blocks?.length ?? 0} used here)</span></summary>
      <p className="small muted">Approved text written once and reused across 2.5, 2.7 and the other summaries, so the indication or a key safety statement reads the same everywhere. Each use remembers the version it took; a newer version or a local edit is flagged.</p>
      <ul className="small" style={{ paddingLeft: '1rem' }}>{lib.map((b) => (
        <li key={b.id} style={{ marginBottom: '.5rem' }}>
          <strong>{b.name}</strong> <span className="pill">v{b.version}</span>
          {editing === b.id ? (
            <div>
              <textarea aria-label={`New version of ${b.name}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} style={{ width: '100%' }} />
              <button className="btn small" onClick={() => { if (mutate((p) => editBlock(p, b.id, text, 'Author'))) { toast(`${b.name}: new version saved; documents that use it are flagged.`); setEditing(null); } }}>Save as a new version</button>
              <button className="btn ghost small" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          ) : <div>{b.text}</div>}
          <div className="row" style={{ gap: '.35rem', marginTop: '.2rem' }}>
            <button className="btn small" onClick={() => { if (mutate((p) => insertBlock(p, getDoc(p, code), head, b.id))) toast(`Inserted “${b.name}” in ${head}.`); }}>Insert in {heads.find((h) => h.code === head)?.title.split(' ')[0] ?? head}</button>
            {editing !== b.id && <button className="btn ghost small" onClick={() => { setEditing(b.id); setText(b.text); }}>Edit</button>}
          </div>
        </li>
      ))}</ul>
      {(doc.blocks ?? []).length > 0 && (
        <>
          <h4>Used in {code}</h4>
          <ul className="small">{doc.blocks.map((u, i) => { const b = lib.find((x) => x.id === u.id); return (
            <li key={i}>{b?.name ?? u.id} in {u.heading}, v{u.version}{b && b.version > u.version && <> <span className="pill medium">v{b.version} in the library</span> <button className="btn small" onClick={() => mutate((p) => updateUse(p, getDoc(p, code), i))}>Update</button></>}</li>); })}</ul>
        </>
      )}
      <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label className="field">New block name<input value={nb.name} onChange={(e) => setNb({ ...nb, name: e.target.value })} /></label>
        <label className="field" style={{ flex: '1 1 18rem' }}>Text<input value={nb.text} onChange={(e) => setNb({ ...nb, text: e.target.value })} /></label>
        <button className="btn small" disabled={!nb.name.trim() || !nb.text.trim()} onClick={() => { if (mutate((p) => addBlock(p, nb.name, nb.text, 'Author'))) { toast('Block added to the library.'); setNb({ name: '', text: '' }); } }}>Add to the library</button>
      </div>
    </details>
  );
}
