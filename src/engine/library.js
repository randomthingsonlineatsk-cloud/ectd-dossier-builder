// The content library (Phase 7C): approved text blocks written once and reused (the indication,
// the mechanism, the key safety statement, a study description). A document records which version
// of a block it used; a newer version, or a local edit, is flagged so the reuse stays exact.
import { PRODUCTS } from './model.js';
import seed from '../data/content-library.json' with { type: 'json' };

export function library(project) {
  project.module2 ??= { docs: {} };
  if (!project.module2.library) project.module2.library = (seed[project.productId] ?? []).map((b) => ({ ...b, version: 1, status: 'approved', history: [{ version: 1, text: b.text, at: null, by: 'Seeded example' }], userId: project.userId ?? null, classId: project.classId ?? null }));
  return project.module2.library;
}
export const peekLibrary = (project) => project.module2?.library ?? (seed[project.productId] ?? []).map((b) => ({ ...b, version: 1, status: 'approved', history: [{ version: 1, text: b.text }] }));
const textAt = (b, v) => b.history.find((h) => h.version === v)?.text ?? b.text;

export function insertBlock(project, doc, heading, blockId) {
  const b = library(project).find((x) => x.id === blockId); if (!b) throw new Error('Block not found.');
  const sec = doc.sections[heading]; if (!sec) throw new Error('Choose a heading first.');
  sec.text = sec.text.trim() ? `${sec.text.trimEnd()} ${b.text}` : b.text;
  doc.blocks ??= []; doc.blocks = doc.blocks.filter((u) => !(u.heading === heading && u.id === blockId));
  doc.blocks.push({ heading, id: blockId, version: b.version });
  return b;
}
export function editBlock(project, blockId, text, by) {
  const b = library(project).find((x) => x.id === blockId); if (!b) throw new Error('Block not found.');
  if (!text.trim() || text.trim() === b.text) return b;
  b.version += 1; b.text = text.trim(); b.history.push({ version: b.version, text: b.text, at: new Date().toISOString(), by: by?.trim() || 'unknown' });
  return b;
}
export function addBlock(project, name, text, by) {
  if (!name.trim() || !text.trim()) throw new Error('Give the block a name and text.');
  const b = { id: `blk-${Date.now().toString(36)}`, name: name.trim(), text: text.trim(), version: 1, status: 'approved', history: [{ version: 1, text: text.trim(), at: new Date().toISOString(), by: by?.trim() || 'unknown' }], userId: project.userId ?? null, classId: project.classId ?? null };
  library(project).push(b); return b;
}
/** Bring one use of a block up to its newest version in the document. */
export function updateUse(project, doc, i) {
  const u = doc.blocks?.[i]; const b = library(project).find((x) => x.id === u?.id); if (!u || !b) return;
  const sec = doc.sections[u.heading]; const old = textAt(b, u.version);
  sec.text = sec.text.includes(old) ? sec.text.replace(old, b.text) : `${sec.text.trimEnd()} ${b.text}`;
  u.version = b.version;
}
/** B1: a reused block that is out of date, or was edited in the document. */
export function blockFindings(project, doc) {
  const lib = peekLibrary(project), f = [];
  for (const u of doc.blocks ?? []) {
    const b = lib.find((x) => x.id === u.id);
    if (!b) { f.push({ code: 'B1', heading: u.heading, severity: 'warning', message: `A reused block (${u.id}) is no longer in the content library.` }); continue; }
    if (!(doc.sections[u.heading]?.text ?? '').includes(textAt(b, u.version))) f.push({ code: 'B1', heading: u.heading, severity: 'warning', message: `“${b.name}” was edited in the document: reused text must match the library. Edit the block in the library instead, or remove the reuse.` });
    else if (b.version > u.version) f.push({ code: 'B1', heading: u.heading, severity: 'warning', message: `“${b.name}” is version ${u.version}; the library has version ${b.version}. Update it here.` });
  }
  return f;
}
export const blockProduct = (project) => PRODUCTS[project.productId]?.product?.brandName ?? '';
