// IB file from the Protocol Builder: edition 3 goes into 1.14.4.1, edition 4 replaces it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createProject, currentLeaves } from '../src/engine/model.js';
import { parseIbFile, importIbFile } from '../src/engine/ibpkg.js';

let n = 0;
const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const ed3 = readFileSync(new URL('./fixtures/ib-ostrevia-ed3.json', import.meta.url), 'utf8');
const ed4 = readFileSync(new URL('./fixtures/ib-ostrevia-ed4.json', import.meta.url), 'utf8');
const proj = (region = 'US') => createProject({ name: 'ind', productId: 'nce-tablet', region, appType: region === 'US' ? 'ind' : 'maa', user: { userId: 'u-1' } });

t('parses an IB file and rejects other files', () => {
  assert.equal(parseIbFile(ed3).edition, 3);
  assert.throws(() => parseIbFile('{"format":"protocol-builder/rsi","schema":1}'), /not an Investigator/);
  assert.throws(() => parseIbFile({ format: 'protocol-builder/ib', schema: 9, edition: 1, product: {} }), /newer/);
  assert.throws(() => parseIbFile('nope'), /not valid JSON/);
});

t('edition 3 goes into 1.14.4.1 as a new leaf; edition 4 replaces it in a new amendment', () => {
  const p = proj();
  p.sequences[0].status = 'published';
  const a = importIbFile(p, parseIbFile(ed3), { seqNumber: p.sequences[0].number });
  assert.equal(a.operation, 'new');
  assert.equal(a.leaf.nodeCode, '1.14.4.1');
  assert.equal(a.seq.subType, 'amendment');
  assert.ok(a.warnings.some((w) => /high finding/.test(w)), 'edition 3 still has a high finding');
  a.seq.status = 'published';
  const b = importIbFile(p, parseIbFile(ed4), { seqNumber: a.seq.number });
  assert.notEqual(b.seq.number, a.seq.number);
  assert.equal(b.operation, 'replace');
  assert.match(b.replaced, /Edition 3/);
  // HRP-301 still cites edition 3 and does not name DVT as a risk: the protocol needs its own amendment
  assert.ok(b.warnings.some((w) => /cites IB edition 3, not edition 4/.test(w)));
  const cur = currentLeaves(p).filter((e) => e.leaf.nodeCode === '1.14.4.1');
  assert.equal(cur.length, 1);
  assert.match(cur[0].leaf.title, /Edition 4/);
  assert.equal(b.seq.ibFile.replaces.seq, a.seq.number);
  assert.ok(p.documents[b.leaf.docId].pages >= 8);
});

t('only for US projects', () => {
  assert.throws(() => importIbFile(proj('EU'), parseIbFile(ed3)), /US Module 1\.14\.4\.1/);
});

console.log(`ibpkg: ${n} passed`);
