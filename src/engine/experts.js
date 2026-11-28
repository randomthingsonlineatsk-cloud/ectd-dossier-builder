// The EU expert sign-off (Phase 6D). In the EU the quality, nonclinical and clinical overviews are
// the experts' reports, and Module 1.4 holds each expert's signed information (Directive 2001/83/EC,
// Annex I, 1.4): their background and their relationship to the applicant, and a declaration that
// they carried out the duties in Article 12 and Annex I. An expert cannot sign while the overview has
// claim errors, and a declaration goes out of date when the overview is replaced.
import library from '../data/experts.json' with { type: 'json' };
import { makeDoc, seqByNumber, lifecycleState, docForLeaf, touch, isRetireOp } from './model.js';
import { placeDoc, updateLeaf } from './ops.js';
import { checkPlaced, m2Doc } from './module2.js';

export const AREAS = {
  quality: { code: '2.3', label: 'Quality', file: 'quality.pdf' },
  nonclinical: { code: '2.4', label: 'Non-clinical', file: 'nonclinical.pdf' },
  clinical: { code: '2.5', label: 'Clinical', file: 'clinical.pdf' },
};
const NODE = { EU: { quality: 'eu:1.4.1', nonclinical: 'eu:1.4.2', clinical: 'eu:1.4.3' }, CH: { quality: 'ch:1.4.1', nonclinical: 'ch:1.4.2', clinical: 'ch:1.4.3' } };
export const signOffRegion = (project) => !!NODE[project.region];
export const nodeFor = (project, area) => NODE[project.region]?.[area];
export const experts = (project) => [...library.experts, ...(project.module2?.experts ?? [])];
export const expertById = (project, id) => experts(project).find((e) => e.id === id);

const current = (project, seqNumber) => [...lifecycleState(project, seqNumber).entries.values()].filter((e) => e.status === 'current');
/** The placed Summary Writer overview for an area, in the current view after this sequence. */
export function overviewFor(project, seqNumber, area) {
  const e = current(project, seqNumber).find((x) => x.leaf.nodeCode === AREAS[area].code && !isRetireOp(x.leaf.operation));
  const d = e && docForLeaf(project, e.leaf);
  return d?.m2 ? d : null;
}
export function declarationFor(project, seqNumber, area) {
  const e = current(project, seqNumber).find((x) => x.leaf.nodeCode === nodeFor(project, area));
  return e ? docForLeaf(project, e.leaf) : null;
}
/** Whether an expert fits the area and has declared their relationship to the applicant. */
export function expertProblems(expert, area) {
  const p = [];
  if (!expert) return ['No expert is assigned.'];
  if (!expert.areas?.includes(area)) p.push(`${expert.name}'s qualifications (${expert.qualifications}) are not for the ${AREAS[area].label.toLowerCase()} area.`);
  if (!(expert.relationship ?? '').trim()) p.push(`${expert.name} has not declared their relationship to the applicant.`);
  return p;
}

/** The expert signs: a 1.4.x declaration naming the overview, its version and the sequence. */
export function signOff(project, seqNumber, area, expertId) {
  const seq = seqByNumber(project, seqNumber);
  if (!seq || seq.status === 'published') throw new Error(`Sequence ${seqNumber} is published. Sign in a new sequence.`);
  if (!signOffRegion(project)) throw new Error('Expert sign-off applies to EU and Swiss dossiers.');
  const ov = overviewFor(project, seqNumber, area);
  if (!ov) throw new Error(`Place ${AREAS[area].code} ${m2Doc(AREAS[area].code).title} from the Module 2 tab first.`);
  const errors = checkPlaced(project, ov).errors.length;
  if (errors) throw new Error(`The expert cannot sign: ${AREAS[area].code} has ${errors} open claim error${errors > 1 ? 's' : ''}.`);
  const ex = expertById(project, expertId);
  if (!ex) throw new Error('Choose an expert.');
  project.module2 ??= { docs: {} }; project.module2.declarations ??= [];
  const n = project.module2.declarations.filter((d) => d.area === area).length + 1;
  const id = `m2-decl-${area}-v${n}`, node = nodeFor(project, area);
  const declares = { area, code: AREAS[area].code, docId: ov.id, version: ov.m2.version, seq: seqNumber };
  project.documents[id] = makeDoc({
    id, section: node, title: `Information about the Expert - ${AREAS[area].label} (${ex.name})`, fileName: AREAS[area].file, pages: 3, version: n,
    expert: { id: ex.id, name: ex.name, qualifications: ex.qualifications, experience: ex.experience, relationship: ex.relationship, areas: ex.areas },
    declares, statement: `${ex.name} declares that they have carried out the duties set out in Article 12 and Annex I of Directive 2001/83/EC for ${AREAS[area].code} ${m2Doc(AREAS[area].code).title}, version ${ov.m2.version}, in sequence ${seqNumber}.`,
    userId: project.userId, classId: project.classId ?? null,
  });
  project.module2.declarations.push({ ...declares, docId: id, overviewId: ov.id, expertId: ex.id, signedAt: new Date().toISOString(), userId: project.userId, classId: project.classId ?? null });
  const here = seq.leaves.find((l) => l.nodeCode === node && !isRetireOp(l.operation));
  if (here) updateLeaf(project, seqNumber, here.id, { docId: id, title: project.documents[id].title });
  else {
    const earlier = current(project, seqNumber).find((e) => e.leaf.nodeCode === node && e.seq !== seqNumber);
    placeDoc(project, seqNumber, id, node, earlier ? 'replace' : 'new', earlier ? { seq: earlier.seq, leafId: earlier.leaf.id } : null);
  }
  touch(project);
  return { docId: id, message: `${ex.name} signed the ${AREAS[area].label.toLowerCase()} declaration for ${AREAS[area].code} version ${ov.m2.version}; it is placed in ${node.replace(/^[a-z]+:/, '')} of sequence ${seqNumber}.`, problems: expertProblems(ex, area) };
}

/** M2-12 and M2-13: a written overview with no current declaration, or a declaration that does not fit. */
export function declarationFindings(project, seqNumber) {
  if (!signOffRegion(project)) return [];
  const f = [];
  for (const area of Object.keys(AREAS)) {
    const ov = overviewFor(project, seqNumber, area); if (!ov) continue;
    const d = declarationFor(project, seqNumber, area);
    if (!d?.declares) f.push({ rule: 'M2-12', key: area, node: nodeFor(project, area), message: `${AREAS[area].code} was written in the Summary Writer, but ${nodeFor(project, area).replace(/^[a-z]+:/, '')} has no signed declaration for it.` });
    else if (d.declares.docId !== ov.id) f.push({ rule: 'M2-12', key: area, node: nodeFor(project, area), message: `The ${AREAS[area].label.toLowerCase()} declaration names ${AREAS[area].code} version ${d.declares.version}, but version ${ov.m2.version} is now current. The expert must sign again.` });
    if (d?.declares) for (const p of expertProblems(d.expert, area)) f.push({ rule: 'M2-13', key: `${area}:${p.slice(0, 20)}`, node: nodeFor(project, area), message: p });
  }
  return f;
}
