// Mission seeds and scoring (Phase 1: missions 1, 4, 11; Phase 2: 2, 5-10, 12; Phase 3: 3, 13-16).
import missionsData from '../data/missions.json' with { type: 'json' };
import { createProject, docForLeaf, makeDoc, seqByNumber, PRODUCTS, isRetireOp } from './model.js';
import { tagFromDoc } from './stf.js';
import { addCoverLetter, placeDoc, publishWithFiles, updateLeaf } from './ops.js';
import { validate } from './validate.js';
import { consistencyMatrix } from './consistency.js';
import { publishSequence } from './backbone.js';
import { blankDoc, checkPlaced, fieldsIn, renderText } from './module2.js';
import m2Example from '../data/m2-ostrevia.json' with { type: 'json' };
import m2Clinical from '../data/m2-clinical.json' with { type: 'json' };
import m2Nc from '../data/m2-nonclinical.json' with { type: 'json' };
import m2Var from '../data/m2-variants.json' with { type: 'json' };
import m2Life from '../data/m2-lifecycle.json' with { type: 'json' };
import newSitePkg from '../data/change-package-newsite.json' with { type: 'json' };
import { applyDataCut, changeSummaryOk } from './lifecycle2.js';
import { importChangePackage, parseChangePackage } from './changepkg.js';
import { createSequence } from './ops.js';
import { signOff, declarationFindings, AREAS } from './experts.js';
import { placeSummary } from './module2.js';
import { pools as poolsOf, poolFindings, placementVerdict } from './pooling.js';
import { studyOrder, nonclinicalCoverage } from './nonclinical.js';
import { ensureReview } from './review.js';
import { raiseModule2Questions, m2QuestionStatus } from './m2questions.js';
import { newPool } from './pooling.js';
import { insertSafetyTable } from './safetytables.js';
import { sampleFor } from './japan2.js';
import { secBriefing } from './india2.js';
import { indiaDivision } from './model.js';
import { lifecycleState } from './model.js';

export const MISSIONS = missionsData.missions;
export const LEVELS = missionsData.levels;
export const missionById = (id) => MISSIONS.find((m) => m.id === Number(id));

const BASE_EXCLUDE = (d) => d.decoy || d.irOnly || d.later || d.defectOnly || d.generated || d.id === 'd-propname';

// Builds a complete, clean sequence 0000 from the library.
export function buildComplete(project, { exclude = () => false } = {}) {
  const s = project.settings;
  const prod = PRODUCTS[project.productId];
  if (project.region === 'EU') s.eu.trackingNumber = project.appType === 'asmf' ? 'EMEA/ASMF/01234' : ({ decentralised: 'NL/H/1234/001-002/DC', 'mutual-recognition': 'DE/H/0126/001/MR', national: 'IE/2026/00123' })[s.eu.procedureType] ?? 'EMEA/H/C/006123';
  else if (project.region === 'JP') s.jp.receptionNumber = '2026000123';
  else if (project.region === 'IN') Object.assign(s.in, { agentName: 'Kestrel Regulatory Services Pvt. Ltd., Mumbai', approvedAbroad: s.in.approvedAbroad || 'yes' });
  else if (project.region === 'CA') s.ca.dossierId = 'e123456';
  else if (project.region === 'CH') s.ch.applicationNumber = '123456789';
  else if (project.region === 'CN') Object.assign(s.cn, { applicationNumber: 'x202612345', productNumber: '2026000123', contactName: 'Wei Lin', contactPhone: '+86 21 5555 0100', contactEmail: 'wei.lin@halcyon-ridge.example' });
  else s.applicationNumber = project.appType === 'anda' ? '219876' : project.appType.startsWith('bla') ? '761999' : '299001';
  const docs = Object.values(project.documents);
  // Japan: use the Japanese Module 2 where one exists. India: the form that matches the submission type.
  const hasJa = new Set(docs.filter((d) => d.lang === 'ja').map((d) => d.id.replace(/-ja$/, '')));
  const regionSkip = (d) => (project.region === 'JP' && hasJa.has(d.id) && d.lang !== 'ja')
    || (project.region === 'IN' && d.form === (project.sequences[0].submissionType === 'new-drug-manufacture' ? 'ct-18' : 'ct-21'));
  const seq = project.sequences[0];
  const usLabel = { anda: 'Original ANDA', ind: 'Initial IND', dmf: 'Original Type II DMF', bla: 'Original BLA', 'bla-351k': 'Original BLA' }[project.appType] ?? (prod.basis === '505(b)(2)' ? 'Original 505(b)(2) NDA' : 'Original NDA');
  seq.description = `${{ EU: 'Initial MAA', JP: 'New drug application', IN: 'New drug application' }[project.region] ?? ({ CA: 'New drug submission', CH: 'New authorisation (new active substance)', CN: 'Drug registration application (category 5.1, imported)' })[project.region] ?? usLabel} for ${project.appType === 'dmf' || project.appType === 'ind' ? prod.product.inn : `${prod.product.brandName} (${prod.product.inn})`}`;
  const leafByDoc = {};
  for (const d of Object.values(project.documents)) {
    if (BASE_EXCLUDE(d) || exclude(d) || regionSkip(d)) continue;
    const leaf = placeDoc(project, seq.number, d.id, d.section);
    const tag = tagFromDoc(project, leaf);
    if (tag) leaf.study = tag;
    leafByDoc[d.id] = leaf;
  }
  const { leaf } = addCoverLetter(project, seq.number, true);
  leafByDoc.coverLetter = leaf;
  return leafByDoc;
}

function baseMissionProject(m, difficulty, user) {
  const p = createProject({
    name: `Mission ${m.id}: ${m.title}`,
    productId: m.productId, region: m.regionCode ?? (m.region === 'EU' ? 'EU' : 'US'), appType: m.appType, variant: m.variant ?? null, user, missionId: m.id, difficulty,
  });
  p.settings.expertMode = difficulty === 'expert';
  p.mission = { id: m.id, difficulty, startedAt: new Date().toISOString(), minutes: m.minutes?.[difficulty] ?? null, submitted: null, answers: {} };
  if (m.letter) p.mission.letter = m.letter;
  return p;
}

const addExtras = (p, m) => { for (const raw of m.extraDocuments ?? []) p.documents[raw.id] = makeDoc(raw); };

// An approved product: complete sequence 0000, published, plus the mission's new documents.
async function seedPublished(m, difficulty, user) {
  const p = baseMissionProject(m, difficulty, user);
  buildComplete(p);
  await publishWithFiles(p, '0000');
  addExtras(p, m);
  return p;
}

export async function seedMission(id, difficulty, user) {
  const m = missionById(id);
  if (m.id === 1 || m.id === 12) return baseMissionProject(m, difficulty, user);
  if (m.id === 4) return seedMission4(m, difficulty, user);
  if (m.id === 11) return seedMission11(m, difficulty, user);
  if ([5, 6, 7, 8, 9].includes(m.id)) return seedPublished(m, difficulty, user);
  if (m.id === 2) {
    const p = baseMissionProject(m, difficulty, user);
    for (const pl of m.plant ?? []) if (p.documents[pl.doc]) p.documents[pl.doc].factOverrides = { ...pl.facts };
    return p;
  }
  if (m.id === 20) {
    const p = baseMissionProject(m, difficulty, user);
    addExtras(p, m);
    p.settings.eu.rms = '';
    p.settings.eu.cms = [];
    return p;
  }
  if ([3, 14, 17, 18, 19, 21, 22, 23, 24, 25].includes(m.id)) {
    const p = baseMissionProject(m, difficulty, user);
    addExtras(p, m);
    return p;
  }
  if (m.id === 13) {
    const p = baseMissionProject(m, difficulty, user);
    addExtras(p, m);
    for (const pl of m.plant ?? []) if (p.documents[pl.doc]) p.documents[pl.doc].factOverrides = { ...pl.facts };
    return p;
  }
  if (m.id === 15) return seedMission15(m, difficulty, user);
  if (m.id === 16) return seedPublished(m, difficulty, user);
  if (m.id === 10) {
    const p = baseMissionProject(m, difficulty, user);
    p.sequences[0].submissionType = 'none';
    p.sequences[0].subType = 'reformat';
    addExtras(p, m);
    return p;
  }
  if (m.id === 26 || m.id === 27) {
    const p = baseMissionProject(m, difficulty, user);
    buildComplete(p);
    if (m.id === 27) {
      const d = blankDoc(p, '2.3');
      for (const [k, t] of Object.entries(m2Example.qosPlanted)) if (d.sections[k]) d.sections[k].text = t;
      p.module2 = { docs: { '2.3': d } };
      p.mission.planted = [...m2Example.plantedErrors];
    }
    return p;
  }
  if ([33, 34, 35, 37].includes(m.id)) return seedVariant(m, difficulty, user);
  if (m.id === 31 || m.id === 32) return seedLifecycle(m, difficulty, user);
  if ([38, 39, 40, 41].includes(m.id)) return seedPhase7(m, difficulty, user);
  if (m.id === 30) {
    const p = baseMissionProject(m, difficulty, user);
    buildComplete(p);
    const seq = p.sequences[0];
    seq.leaves = seq.leaves.filter((l) => !(l.nodeCode === '5.3.5.3' && ['d-5353a', 'd-5353b'].includes(l.docId)));
    const d3 = blankDoc(p, '2.7.3'), d4 = blankDoc(p, '2.7.4');
    for (const [k, t] of Object.entries(m2Nc.drafts273)) d3.sections[k].text = t;
    for (const [k, t] of Object.entries(m2Nc.drafts274)) d4.sections[k].text = t;
    p.module2 = { docs: { '2.7.3': d3, '2.7.4': d4 }, pools: [] };
    return p;
  }
  if (m.id === 36) {
    const p = baseMissionProject(m, difficulty, user);
    buildComplete(p);
    const d = blankDoc(p, '2.6.6');
    for (const [k, t] of Object.entries(m2Nc.s266Planted)) d.sections[k].text = t;
    p.module2 = { docs: { '2.6.6': d } };
    p.mission.planted = [...m2Nc.planted36];
    return p;
  }
  if (m.id === 28 || m.id === 29) {
    const p = baseMissionProject(m, difficulty, user);
    buildComplete(p);
    if (m.id === 28) {
      const d = blankDoc(p, '2.7.6');
      for (const [k, t] of Object.entries(m2Clinical.synopsesOther)) if (d.sections[`2.7.6.${k}`]) d.sections[`2.7.6.${k}`].text = t;
      p.module2 = { docs: { '2.7.6': d } };
    } else {
      const d = blankDoc(p, '2.5');
      for (const [k, t] of Object.entries(m2Clinical.overview)) d.sections[k].text = t;
      Object.assign(d.sections['2.5.6.2'], { text: m2Clinical.brPlanted.sections['2.5.6.2'] });
      d.sections['2.5.6.4'].text = m2Clinical.brPlanted.sections['2.5.6.4'];
      d.br = { rows: structuredClone(m2Clinical.brPlanted.rows) };
      p.module2 = { docs: { '2.5': d } };
      p.mission.planted = BR_PROBLEMS.map((x) => x.id);
    }
    return p;
  }
  throw new Error(`Mission ${id} arrives in a later phase.`);
}

// The holder is written into each holder document explicitly, so changing the envelope
// applicant later does not silently rewrite what earlier sequences said.
async function seedMission15(m, difficulty, user) {
  const p = baseMissionProject(m, difficulty, user);
  buildComplete(p);
  const old = p.settings.applicant.name;
  for (const id of ['eu-eaf', 'eu-pi', 'eu-pv']) if (p.documents[id]) p.documents[id].factOverrides = { ...(p.documents[id].factOverrides ?? {}), holder: old };
  await publishWithFiles(p, '0000');
  addExtras(p, m);
  for (const id of ['eu-eaf-renewal', 'eu-pi-renewal', 'd-co-renewal']) if (p.documents[id] && id !== 'd-co-renewal') p.documents[id].factOverrides = { ...(p.documents[id].factOverrides ?? {}), holder: old };
  return p;
}

async function seedMission4(m, difficulty, user) {
  return seedPublished(m, difficulty, user);
}

function seedMission11(m, difficulty, user) {
  const p = baseMissionProject(m, difficulty, user);
  const L = buildComplete(p);
  const seq = p.sequences[0];
  const D = p.documents;
  const defects = [];
  const remove = (leaf) => { seq.leaves = seq.leaves.filter((l) => l.id !== leaf.id); };
  const def = (label, hint, keys) => defects.push({ id: `D${String(defects.length + 1).padStart(2, '0')}`, label, hint, keys });

  remove(L['d-356h']); def('Form FDA 356h missing', 'Module 1.1 is short of the main application form.', ['M1-01:1.1/fda-356h']);
  remove(L.coverLetter); def('Cover letter missing', 'Every sequence opens with a letter in 1.2.', ['M1-02:1.2']);
  p.settings.applicationNumber = ''; def('Application number missing', 'Check the regional metadata.', ['BB-06:applicationNumber']);
  updateLeaf(p, '0000', L['d-qos'].id, { fileName: 'QOS_Final.PDF' }); def('QOS file name in capitals with underscore', 'Look at file names in Module 2.', [`FF-01:${L['d-qos'].id}`]);
  updateLeaf(p, '0000', L['d-s44'].id, { fileName: 'batch analyses.pdf' }); def('Space in a drug substance file name', 'Look at file names in 3.2.S.4.', [`FF-01:${L['d-s44'].id}`]);
  updateLeaf(p, '0000', L['d-276'].id, { fileName: 'synopses-of-individual-studies-hrp-101-102-103-104-201-301-302-303-final.pdf' }); def('Over-long file name', 'One file name in 2.7 is far too long.', [`FF-02:${L['d-276'].id}`]);
  D['d-s32'].pdfVersion = '1.3'; def('Unsupported PDF version', 'One quality document was saved in an old PDF version.', [`PDF-01:${L['d-s32'].id}`]);
  D['d-p53'].secured = true; def('Secured PDF in Module 3', 'A validation report is password-protected.', [`PDF-02:${L['d-p53'].id}`]);
  D['d-5331'].secured = true; def('Secured PDF in Module 5', 'A clinical study report is password-protected.', [`PDF-02:${L['d-5331'].id}`]);
  D['d-266'].fontsEmbedded = false; def('Fonts not embedded', 'A nonclinical summary will not render reliably.', [`PDF-03:${L['d-266'].id}`]);
  D['d-5351b'].bookmarks = 0; def('Long report without bookmarks', 'A 486-page study report has no navigation.', [`PDF-04:${L['d-5351b'].id}`]);
  D['d-qos'].brokenLinks = 3; def('Broken hyperlinks in the QOS', 'Some cross-module links lead nowhere.', [`PDF-05:${L['d-qos'].id}`]);
  D['d-s43'].textSearchable = false; def('Scanned, unsearchable PDF', 'One validation document is an image scan.', [`PDF-06:${L['d-s43'].id}`]);
  updateLeaf(p, '0000', L['d-262'].id, { title: '' }); def('Empty leaf title', 'A Module 2.6 leaf has no title.', [`BB-04:${L['d-262'].id}`]);
  updateLeaf(p, '0000', L['d-p2'].id, { title: 'pharmaceutical-development.pdf' }); def('File name used as leaf title', 'A 3.2.P leaf title reads like a file name.', [`BB-05:${L['d-p2'].id}`]);
  updateLeaf(p, '0000', L['d-p83'].id, { nodeCode: '3.2.P.5.4' }); def('Stability data filed under batch analyses', 'A 3.2.P.8 document sits in 3.2.P.5.', [`FF-04:${L['d-p83'].id}`, 'CT-01:3.2.P.8.3']);
  updateLeaf(p, '0000', L['d-cover'].id, { nodeCode: '2.4' }); def('Clinical overview filed as nonclinical overview', 'Check what sits under 2.4.', [`FF-04:${L['d-cover'].id}`, 'CT-01:2.5']);
  D['d-toc'] = makeDoc({ id: 'd-toc', section: '2.1', title: 'CTD Table of Contents', fileName: 'table-of-contents.pdf', pages: 12, bookmarks: 4, defectOnly: true });
  const tocLeaf = placeDoc(p, '0000', 'd-toc', '2.1'); def('Leaf in 2.1 (not used in eCTD)', 'One heading should never hold a document in eCTD.', [`FF-05:${tocLeaf.id}`]);
  const coarse = placeDoc(p, '0000', 'd-coarse-m3', '3.2.P.3.3'); def('Whole-3.2.P file placed', 'A 290-page file covers many subsections.', [`GR-01:${coarse.id}`]);
  const dup = placeDoc(p, '0000', 'd-s42', '3.2.S.4.2');
  def('Same file placed twice', 'Two leaves resolve to one path in 3.2.S.4.2.', [`BB-02:${dup.id}`]);
  updateLeaf(p, '0000', L['d-s5'].id, { operation: 'replace', target: { seq: '0000', leafId: 'L-unknown' } });
  def('Replace operation in the first sequence', 'Check the operations in 3.2.S.5.', [`LC-04:${L['d-s5'].id}`, `LC-02:${L['d-s5'].id}`]);
  remove(L['d-debar']); def('Debarment certification missing', 'An administrative certification in 1.3 is absent.', ['M1-05:1.3.3']);
  remove(L['d-pi']); def('Draft prescribing information missing', 'Labeling in 1.14.1 is incomplete.', ['M1-07:1.14.1.3']);
  p.settings.substance.manufacturer = ''; def('Drug substance manufacturer attribute blank', 'Repeatable-section attributes are in Project settings.', ['BB-07:substance']);
  remove(L['d-274']); def('Summary of Clinical Safety missing', 'A required 2.7 heading is empty.', ['CT-01:2.7.4']);

  p.mission.defects = defects;
  p.mission.baselineKeys = [...validate(p, '0000').keys];
  return p;
}

export function evaluateMission(project) {
  const id = project.mission?.id ?? project.missionId;
  const fn = { 38: evalM38, 39: evalM39, 40: evalM40, 41: evalM41, 31: evalM31, 32: evalM32, 33: evalM33, 34: evalM34, 35: evalM35, 37: evalM37, 30: evalM30, 36: evalM36, 28: evalM28, 29: evalM29, 26: evalM26, 27: evalM27, 25: evalM25, 23: evalM23, 24: evalM24, 22: evalM22, 20: evalM20, 21: evalM21, 17: evalM17, 18: evalM18, 19: evalM19, 3: evalM3, 13: evalM13, 14: evalM14, 15: evalM15, 16: evalM16, 1: evalM1, 2: evalM2, 4: evalM4, 5: evalM5, 6: evalM6, 7: evalM7, 8: evalM8, 9: evalM9, 10: evalM10, 11: evalM11, 12: evalM12 }[id];
  if (!fn) return null;
  const ev = fn(project);
  ev.axes = axesFor(project, ev);
  return ev;
}

// ---------- helpers for Phase 2 checks ----------
const leavesIn = (p, n) => seqByNumber(p, n)?.leaves ?? [];
const has = (p, n, docId, code, ops = ['new']) => leavesIn(p, n).some((l) => l.docId === docId && l.nodeCode === code && ops.includes(l.operation));
const hasForm = (p, n, code, form) => leavesIn(p, n).some((l) => l.nodeCode === code && !isRetireOp(l.operation) && (!form || docForLeaf(p, l)?.form === form));
function replaced(p, n, newDoc, oldDoc, code, seq0 = '0000') {
  const old = leavesIn(p, seq0).find((l) => l.docId === oldDoc);
  return !!old && leavesIn(p, n).some((l) => l.docId === newDoc && l.nodeCode === code && l.operation === 'replace' && l.target?.seq === seq0 && l.target?.leafId === old.id);
}
const consistent = (p, n) => seqByNumber(p, n) ? consistencyMatrix(p, n).issues.length === 0 : false;
const quizOk = (p) => {
  const m = missionById(p.mission.id);
  return (m.quiz ?? []).every((q) => p.mission.answers?.[q.id] === q.answer);
};
const pub = (p, n) => seqByNumber(p, n)?.status === 'published';
const onlyIn = (p, n, codes) => { const ls = leavesIn(p, n); return ls.length > 0 && ls.every((l) => codes.includes(l.nodeCode)); };
function finish(id, ok, validation) {
  const m = missionById(id);
  const checks = m.checks.map((c) => ({ ...c, ok: !!ok[c.id] }));
  return { checks, score: scoreOf(checks), validation };
}

function evalBuild(p, id, extra = {}) {
  const seq = seqByNumber(p, '0000');
  const v = validate(p, '0000');
  const hasF = (prefix) => v.findings.some((f) => f.ruleId.startsWith(prefix));
  return finish(id, {
    meta: !hasF('BB-06'),
    m1: !v.findings.some((f) => f.family.startsWith('Module 1') && f.severity !== 'Low'),
    required: !hasF('CT-01'),
    noHigh: v.counts.High === 0,
    noMedium: v.counts.Medium === 0,
    noDecoys: !seq.leaves.some((l) => docForLeaf(p, l)?.decoy),
    consistent: consistent(p, '0000'),
    published: seq.status === 'published',
    quiz: quizOk(p),
    ...extra,
  }, v);
}
const evalM2 = (p) => evalBuild(p, 2);
const evalM12 = (p) => evalBuild(p, 12);

function evalM5(p) {
  const s1 = seqByNumber(p, '0001');
  const v = s1 ? validate(p, '0001') : null;
  return finish(5, {
    seq: s1?.submissionType === 'maa' && s1?.subType === 'response',
    related: s1?.relatedSequence === '0000',
    forms: hasForm(p, '0001', 'eu:1.0'),
    response: has(p, '0001', 'eu-resp-d120', 'eu:responses'),
    replaceSpec: replaced(p, '0001', 'd-p51-v2', 'd-p51', '3.2.P.5.1'),
    replacePi: replaced(p, '0001', 'eu-pi-v2', 'eu-pi', 'eu:1.3.1'),
    consistent: consistent(p, '0001'),
    onlyAsked: onlyIn(p, '0001', ['eu:1.0', 'eu:responses', '3.2.P.5.1', 'eu:1.3.1', '2.3', '3.2.P.5.6']),
    noHigh: !!v && v.counts.High === 0,
    published: pub(p, '0001'),
  }, v);
}

function evalM6(p) {
  const s1 = seqByNumber(p, '0001');
  const v = s1 ? validate(p, '0001') : null;
  return finish(6, {
    quiz: quizOk(p),
    seq: s1?.submissionType === 'chemistry-manufacturing-controls-supplement' && s1?.subType === 'application',
    forms: has(p, '0001', 'd-356h-s1', '1.1') && hasForm(p, '0001', '1.2'),
    replaceP31: replaced(p, '0001', 'd-p31-v2', 'd-p31', '3.2.P.3.1'),
    replaceA1: replaced(p, '0001', 'd-a1-v2', 'd-a1', '3.2.A.1'),
    siteB: has(p, '0001', 'd-p35-siteb', '3.2.P.3.5', ['new', 'append']) && has(p, '0001', 'd-p83-siteb', '3.2.P.8.3', ['new', 'append']),
    consistent: consistent(p, '0001'),
    noHigh: !!v && v.counts.High === 0,
    published: pub(p, '0001'),
  }, v);
}

function evalM7(p) {
  const s1 = seqByNumber(p, '0001');
  const v = s1 ? validate(p, '0001') : null;
  return finish(7, {
    quiz: quizOk(p),
    seq: s1?.submissionType === 'labeling-supplement' && s1?.subType === 'application',
    forms: hasForm(p, '0001', '1.1', 'fda-356h') && hasForm(p, '0001', '1.2'),
    replacePi: replaced(p, '0001', 'd-pi-v2', 'd-pi', '1.14.1.3'),
    replaceAnnot: replaced(p, '0001', 'd-annot-v2', 'd-annot', '1.14.1.2'),
    review: has(p, '0001', 'd-hep-review', '5.3.6'),
    onlyAsked: onlyIn(p, '0001', ['1.1', '1.2', '1.14.1.2', '1.14.1.3', '5.3.6']),
    noHigh: !!v && v.counts.High === 0,
    published: pub(p, '0001'),
  }, v);
}

function evalM8(p) {
  const s1 = seqByNumber(p, '0001');
  const s2 = seqByNumber(p, '0002');
  const v1 = s1 ? validate(p, '0001') : null;
  const v2 = s2 ? validate(p, '0002') : null;
  return finish(8, {
    quiz: quizOk(p),
    ar: s1?.submissionType === 'annual-report' && s1?.subType === 'report' && hasForm(p, '0001', '1.1', 'fda-2252') && hasForm(p, '0001', '1.2'),
    arDocs: [['d-ar-safety', '1.13.3'], ['d-ar-mfg', '1.13.5'], ['d-ar-dist', '1.13.11'], ['d-ar-pmc', '1.13.12']].every(([d, c]) => has(p, '0001', d, c)),
    psr: s2?.submissionType === 'periodic-safety-reports' && s2?.subType === 'report' && hasForm(p, '0002', '1.1', 'fda-2252') && hasForm(p, '0002', '1.2'),
    pader: has(p, '0002', 'd-pader', '5.3.6'),
    noHigh: !!v1 && !!v2 && v1.counts.High === 0 && v2.counts.High === 0,
    published: pub(p, '0001') && pub(p, '0002'),
  }, v2 ?? v1);
}

function evalM9(p) {
  const s1 = seqByNumber(p, '0001');
  const v = s1 ? validate(p, '0001') : null;
  return finish(9, {
    quiz: quizOk(p),
    seq: s1?.submissionType === 'chemistry-manufacturing-controls-supplement' && s1?.subType === 'application',
    forms: hasForm(p, '0001', '1.1', 'fda-356h') && hasForm(p, '0001', '1.2'),
    replaceLoa: replaced(p, '0001', 'd-loa-v2', 'd-loa', '1.4.1'),
    replaceS22: replaced(p, '0001', 'd-s22-v2', 'd-s22', '3.2.S.2.2'),
    batches: has(p, '0001', 'd-s44-post', '3.2.S.4.4', ['new', 'append']),
    noHigh: !!v && v.counts.High === 0,
    published: pub(p, '0001'),
  }, v);
}

function evalM10(p) {
  const s0 = seqByNumber(p, '0000');
  const v = validate(p, '0000');
  return finish(10, {
    seq: s0.subType === 'reformat' && ['none', 'maa'].includes(s0.submissionType),
    forms: hasForm(p, '0000', 'eu:1.0'),
    required: !v.findings.some((f) => f.ruleId === 'CT-01'),
    noLegacy: !s0.leaves.some((l) => ['legacy-s', 'legacy-p'].includes(l.docId)),
    onlyM3: s0.leaves.length > 0 && s0.leaves.every((l) => l.nodeCode.startsWith('3.') || l.nodeCode === 'eu:1.0'),
    noHigh: v.counts.High === 0,
    published: s0.status === 'published',
  }, v);
}

// ---------- Phase 3 ----------
const noHighIn = (p, n) => !!seqByNumber(p, n) && validate(p, n).counts.High === 0;
const evalM13 = (p) => evalBuild(p, 13);

function evalM3(p) {
  const v1 = seqByNumber(p, '0001') ? validate(p, '0001') : null;
  const f1 = (pre) => !!v1 && v1.findings.some((f) => f.ruleId.startsWith(pre));
  const u1 = leavesIn(p, '0001');
  const u2 = leavesIn(p, '0002');
  const interim = u1.find((l) => l.docId === 'jp-p83-interim');
  return finish(3, {
    meta: !!v1 && !f1('BB-06') && !f1('JP-07'),
    m1: !!v1 && !v1.findings.some((f) => f.family.startsWith('Module 1') && f.severity !== 'Low') && u1.some((l) => l.nodeCode === 'jp:cover'),
    ja: !!v1 && !f1('JP-06'),
    keywords: !!v1 && !f1('SG-') && u1.some((l) => l.study?.id),
    noHigh1: !!v1 && v1.counts.High === 0,
    published1: pub(p, '0001'),
    replace: replaced(p, '0002', 'jp-p83-v2', 'd-p83', '3.2.P.8.3', '0001'),
    suspend: !!interim && u2.some((l) => l.operation === 'suspend' && l.target?.leafId === interim.id),
    reuse: u1.some((l) => l.docId === 'jp-lit-moa') && u2.some((l) => l.docId === 'jp-lit-moa' && l.nodeCode === '5.4' && !isRetireOp(l.operation)),
    response: u2.some((l) => l.nodeCode === 'jp:cover') && has(p, '0002', 'jp-resp-1', 'jp:1.13.3'),
    published2: pub(p, '0002') && noHighIn(p, '0002'),
    quiz: quizOk(p),
  }, seqByNumber(p, '0002') ? validate(p, '0002') : v1);
}

function evalM14(p) {
  const s0 = seqByNumber(p, '0000');
  const v = validate(p, '0000');
  const hasF = (pre) => v.findings.some((f) => f.ruleId.startsWith(pre));
  return finish(14, {
    meta: !hasF('BB-06'),
    type: s0.submissionType === 'new-drug-import',
    ct18: hasForm(p, '0000', 'in:1.2.2', 'ct-18') && hasForm(p, '0000', 'in:1.2.2', 'fee'),
    noCt21: !hasForm(p, '0000', 'in:1.2.2', 'ct-21'),
    agent: has(p, '0000', 'in-5', 'in:1.2.3') && has(p, '0000', 'in-6', 'in:1.2.3'),
    waiver: has(p, '0000', 'in-10', 'in:1.5'),
    required: !hasF('CT-01'),
    noHigh: v.counts.High === 0,
    published: s0.status === 'published',
    gateway: p.review?.submissions?.['0000']?.outcome === 'accepted',
    quiz: quizOk(p),
  }, v);
}

function evalM15(p) {
  const m = missionById(15);
  const s1 = seqByNumber(p, '0001');
  const s2 = seqByNumber(p, '0002');
  const holderIssue = s2 ? consistencyMatrix(p, '0002').issues.some((i) => i.fact.key === 'holder') : true;
  return finish(15, {
    renewal: s1?.submissionType === 'renewal' && s1?.subType === 'initial' && !s1?.relatedSequence,
    renewalDocs: hasForm(p, '0001', 'eu:1.0') && has(p, '0001', 'eu-eaf-renewal', 'eu:1.2') && has(p, '0001', 'd-co-renewal', '2.5'),
    renewalPi: replaced(p, '0001', 'eu-pi-renewal', 'eu-pi', 'eu:1.3.1'),
    published1: pub(p, '0001') && noHighIn(p, '0001'),
    transfer: s2?.submissionType === 'transfer-ma' && s2?.subType === 'initial',
    transferDocs: hasForm(p, '0002', 'eu:1.0') && has(p, '0002', 'eu-eaf-transfer', 'eu:1.2'),
    transferPi: replaced(p, '0002', 'eu-pi-transfer', 'eu-pi-renewal', 'eu:1.3.1', '0001'),
    transferPv: replaced(p, '0002', 'eu-pv-transfer', 'eu-pv', 'eu:1.8.1'),
    envelope: (p.settings.applicant?.name ?? '').trim().toLowerCase().startsWith(m.newHolder.split(',')[0].toLowerCase()),
    holder: !!s2 && !holderIssue,
    published2: pub(p, '0002') && noHighIn(p, '0002'),
    quiz: quizOk(p),
  }, s2 ? validate(p, '0002') : s1 ? validate(p, '0001') : null);
}

function evalM16(p) {
  const s1 = seqByNumber(p, '0001');
  const ls = leavesIn(p, '0001');
  return finish(16, {
    seq: s1?.submissionType === 'original-application' && s1?.subType === 'amendment',
    forms: hasForm(p, '0001', '1.2') && hasForm(p, '0001', '1.1', 'fda-356h'),
    letter: has(p, '0001', 'd-withdraw', '1.5.5'),
    wrong: !!s1 && !ls.some((l) => l.nodeCode === '1.5.7'),
    noDelete: !!s1 && !ls.some((l) => isRetireOp(l.operation)),
    onlyLetter: onlyIn(p, '0001', ['1.1', '1.2', '1.5.5']),
    published: pub(p, '0001') && noHighIn(p, '0001'),
    quiz: quizOk(p),
  }, s1 ? validate(p, '0001') : null);
}

// ---------- Phase 5 ----------
const findingsIn = (p, n) => (seqByNumber(p, n) ? validate(p, n) : null);
function evalM17(p) {
  const v = validate(p, '0000');
  const f = (pre) => v.findings.some((x) => x.ruleId.startsWith(pre));
  const ls = leavesIn(p, '0000');
  return finish(17, {
    meta: !f('BB-06'),
    forms: ['fda-1571', 'fda-1572', 'fda-3674'].every((fm) => hasForm(p, '0000', '1.1', fm)) && hasForm(p, '0000', '1.2'),
    no356h: !hasForm(p, '0000', '1.1', 'fda-356h'),
    plan: hasForm(p, '0000', '1.20'),
    ib: hasForm(p, '0000', '1.14.4.1'),
    protocol: ls.some((l) => l.docId === 'ind-protocol' && l.nodeCode === '5.3.3.1' && l.study?.tag === 'protocol-or-amendment' && l.study?.id),
    required: !f('CT-01'),
    noHigh: v.counts.High === 0,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
function evalM18(p) {
  const r = evalBuild(p, 18, {
    patcert: hasForm(p, '0000', '1.3.5.2'),
    bridge: has(p, '0000', 'x-ba101', '5.3.1.2'),
    literature: has(p, '0000', 'x-43', '4.3') && has(p, '0000', 'x-54', '5.4'),
  });
  return r;
}
function evalM19(p) {
  const v0 = validate(p, '0000');
  const s1 = seqByNumber(p, '0001');
  const l0 = leavesIn(p, '0000');
  return finish(19, {
    meta: !v0.findings.some((x) => x.ruleId === 'BB-06') && /corvane/i.test(p.settings.applicant?.name ?? ''),
    forms: hasForm(p, '0000', '1.1', 'fda-3938') && hasForm(p, '0000', '1.2'),
    qos: has(p, '0000', 'dmf-qos', '2.3'),
    onlyS: l0.length > 0 && !l0.some((l) => /^3\.2\.(P|A)/.test(l.nodeCode)),
    required: !v0.findings.some((x) => x.ruleId === 'CT-01'),
    published0: pub(p, '0000') && v0.counts.High === 0,
    amend: s1?.subType === 'amendment',
    loa: has(p, '0001', 'dmf-loa', '1.4.1'),
    onlyLoa: onlyIn(p, '0001', ['1.1', '1.2', '1.4.1']),
    published1: pub(p, '0001') && noHighIn(p, '0001'),
    quiz: quizOk(p),
  }, findingsIn(p, '0001') ?? v0);
}

function evalM20(p) {
  const v = validate(p, '0000');
  const f = (pre) => v.findings.some((x) => x.ruleId.startsWith(pre));
  const eu = p.settings.eu ?? {};
  const xml = seqByNumber(p, '0000').leaves.length ? publishSequence(p, '0000').regional : '';
  return finish(20, {
    proc: eu.procedureType === 'decentralised' && eu.rms === 'nl' && [...(eu.cms ?? [])].sort().join() === 'de,fr,ie',
    tracking: eu.trackingNumber === 'NL/H/1234/001-002/DC',
    envelopes: (xml.match(/<envelope country=/g) ?? []).length === 4,
    pi: !f('EU-14') && ['nl', 'de', 'fr', 'ie'].every((c) => leavesIn(p, '0000').some((l) => l.nodeCode === 'eu:1.3.1' && l.country === c)),
    noEma: !f('EU-15'),
    m1: !v.findings.some((x) => x.family.startsWith('Module 1') && x.severity !== 'Low'),
    required: !f('CT-01'),
    noHigh: v.counts.High === 0,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
function evalM21(p) {
  const v = validate(p, '0000');
  const f = (pre) => v.findings.some((x) => x.ruleId.startsWith(pre));
  const ls = leavesIn(p, '0000');
  const s0 = seqByNumber(p, '0000');
  return finish(21, {
    meta: !f('BB-06') && /corvane/i.test(p.settings.applicant?.name ?? ''),
    type: s0.submissionType === 'asmf' && s0.subType === 'initial',
    m1: hasForm(p, '0000', 'eu:1.0') && hasForm(p, '0000', 'eu:1.4.1'),
    qos: has(p, '0000', 'asmf-qos-ap', '2.3') && has(p, '0000', 'asmf-qos-rp', '2.3'),
    parts: ['ap', 'rp'].every((pt) => ls.some((l) => l.nodeCode.startsWith('3.2.S') && l.part === pt)),
    noLeak: !f('EU-17'),
    labels: !f('EU-16'),
    required: !f('CT-01'),
    noHigh: v.counts.High === 0,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}

function evalM22(p) {
  const v = validate(p, '0000');
  const f = (pre) => v.findings.some((x) => x.ruleId.startsWith(pre));
  const s0 = seqByNumber(p, '0000');
  return finish(22, {
    meta: !f('BB-06'),
    type: s0.submissionType === 'clinical-trial',
    forms: hasForm(p, '0000', 'in:1.2.2', 'ct-04') && hasForm(p, '0000', 'in:1.2.2', 'fee'),
    noCt18: !hasForm(p, '0000', 'in:1.2.2', 'ct-18') && !hasForm(p, '0000', 'in:1.2.2', 'ct-21'),
    ctdocs: ['in:ct.1', 'in:ct.2', 'in:ct.3', 'in:ct.4'].every((c) => hasForm(p, '0000', c)),
    required: !f('CT-01'),
    noHigh: v.counts.High === 0,
    published: pub(p, '0000'),
    gateway: p.review?.submissions?.['0000']?.outcome === 'accepted',
    quiz: quizOk(p),
  }, v);
}

function evalM23(p) {
  const v = validate(p, '0000');
  const f = (pre) => v.findings.some((x) => x.ruleId.startsWith(pre));
  const s0 = seqByNumber(p, '0000');
  return finish(23, {
    meta: !f('BB-06') && p.settings.ca?.dossierId === 'e123456',
    type: s0.submissionType === 'nds' && s0.subType === 'initial',
    m1: !['CA-01', 'CA-02', 'CA-03', 'CA-04', 'CA-05'].some((id) => f(id)),
    empty: !f('CA-06'),
    required: !f('CT-01'),
    noHigh: v.counts.High === 0,
    noMedium: v.counts.Medium === 0,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
function evalM24(p) {
  const v = validate(p, '0000');
  const f = (pre) => v.findings.some((x) => x.ruleId.startsWith(pre));
  const s0 = seqByNumber(p, '0000');
  return finish(24, {
    meta: !f('BB-06'),
    type: s0.submissionType === 'na-nas',
    art13: p.settings.ch?.article13 === 'yes',
    foreign: hasForm(p, '0000', 'ch:1.7') && !f('CH-07'),
    other: hasForm(p, '0000', 'ch:1.3.4'),
    m1: !v.findings.some((x) => x.family.startsWith('Module 1') && x.severity !== 'Low'),
    required: !f('CT-01'),
    noHigh: v.counts.High === 0,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
function evalM25(p) {
  const v = validate(p, '0000');
  const f = (pre) => v.findings.some((x) => x.ruleId.startsWith(pre));
  const s0 = seqByNumber(p, '0000');
  const cn = p.settings.cn ?? {};
  return finish(25, {
    meta: !f('BB-06') && !f('CN-07') && cn.applicationNumber === 'x202612345' && cn.productNumber === '2026000123' && cn.category === '5.1' && cn.imported === 'yes',
    type: s0.submissionType === 'initial' && s0.subType === 'initial' && !f('CN-08') && !f('CN-09'),
    chinese: !f('CN-10') && hasForm(p, '0000', 'cn:1.3.1'),
    imported: hasForm(p, '0000', 'cn:1.10.2') && hasForm(p, '0000', 'cn:1.10.3') && !f('CN-06'),
    m1: !v.findings.some((x) => x.family.startsWith('Module 1') && x.severity !== 'Low'),
    required: !f('CT-01'),
    noHigh: v.counts.High === 0,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}

// ---------- Module 2 (Phase 6A) ----------
const placedM2 = (p, n, code) => { const l = leavesIn(p, n).find((x) => x.nodeCode === code && !isRetireOp(x.operation)); const d = l && docForLeaf(p, l); return d?.m2 ? d : null; };
const linkedCount = (d) => Object.values(d.m2.sections).reduce((k, s) => k + (s.na ? 0 : fieldsIn(s.text).length), 0);
function evalM26(p) {
  const v = validate(p, '0000');
  const d = placedM2(p, '0000', '2.2');
  const text = d ? renderText(Object.values(d.m2.sections).map((s) => s.text).join(' ')).toLowerCase() : '';
  const c = d ? checkPlaced(p, d) : null;
  return finish(26, {
    content: ['ostrevia', 'lumiravostat', 'strk1', 'film-coated tablet', 'oral', '10 mg and 25 mg', 'chronic hand eczema'].every((w) => text.includes(w)),
    length: !!d && d.m2.words > 40 && d.m2.words <= 450,
    linked: !!d && linkedCount(d) >= 3,
    noErrors: !!c && c.errors.length === 0,
    placed: !!d,
    noHigh: v.counts.High === 0,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
// An error counts as fixed when the checker no longer flags that source and the summary states the
// source's value, typed or linked.
export function qosFixes(p) {
  const d = placedM2(p, '0000', '2.3');
  const secs = d ? d.m2.sections : p.module2?.docs?.['2.3']?.sections ?? {};
  const c = checkPlaced(p, { m2: { code: '2.3', sections: secs } });
  const planted = p.mission?.planted ?? m2Example.plantedErrors;
  const linked = new Set(Object.values(secs).flatMap((s) => fieldsIn(s.text ?? '').map((f) => f.id)));
  const fixed = planted.filter((id) => !c.findings.some((f) => f.source === id && f.severity === 'error') && (linked.has(id) || c.findings.some((f) => f.source === id && f.unlinked)));
  return { d, c, fixed, total: planted.length };
}
function evalM27(p) {
  const v = validate(p, '0000');
  const { d, c, fixed, total } = qosFixes(p);
  const ev = finish(27, {
    fixedAll: fixed.length === total,
    fixedMost: fixed.length >= 12,
    noErrors: !!d && c.errors.length === 0,
    linked: !!d && linkedCount(d) >= 10,
    placed: !!d,
    consistent: consistent(p, '0000'),
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
  return { ...ev, fixed: fixed.length, total };
}

// ---------- Module 2 clinical (Phase 6B) ----------
const sectionFindings = (c, prefix) => c.findings.filter((f) => (f.heading ?? '').startsWith(prefix));
function evalM28(p) {
  const v = validate(p, '0000');
  const o = placedM2(p, '0000', '2.5'), s = placedM2(p, '0000', '2.7.6');
  const co = o ? checkPlaced(p, o) : null, cs = s ? checkPlaced(p, s) : null;
  const syn = s?.m2.sections['2.7.6.HRP-301'];
  const br = co ? sectionFindings(co, '2.5.6').filter((f) => ['C0', 'C1', 'C6', 'C9'].includes(f.code)) : [];
  return finish(28, {
    overview: !!co && !co.findings.some((f) => ['C0', 'C12'].includes(f.code) && f.heading !== '2.5.6'),
    noErrors: !!co && co.errors.length === 0,
    linked: !!o && linkedCount(o) >= 6,
    br: !!co && (o.m2.br?.rows ?? []).length >= 4 && br.length === 0,
    synopsis: !!syn && renderText(syn.text).split(/\s+/).length >= 80 && fieldsIn(syn.text).length >= 3 && cs.errors.length === 0,
    placed: !!o && !!s,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
// The seven planted problems in 2.5.6 for mission 29, and how each is found fixed.
const rowFind = (c, re, code) => c.findings.some((f) => f.heading === '2.5.6' && f.code === code && re.test(f.message.split(':')[0]));
export const BR_PROBLEMS = [
  { id: 'iga', label: 'IGA-CHE value not in the outputs', fixed: (c, rows) => rows.some((r) => /IGA/i.test(r.name)) && !rowFind(c, /IGA/i, 'C6') },
  { id: 'hecsi', label: 'HECSI-75 values with no study', fixed: (c, rows) => rows.some((r) => /HECSI/i.test(r.name)) && !rowFind(c, /HECSI/i, 'C1') },
  { id: 'malignancy', label: 'Malignancy without its uncertainty', fixed: (c, rows) => rows.some((r) => /malignan/i.test(r.name)) && !rowFind(c, /malignan/i, 'C0') },
  { id: 'notInLabel', label: 'A key risk that is not in the label', fixed: (c) => !c.findings.some((f) => f.code === 'C9' && /is not in the proposed label/.test(f.message)) },
  { id: 'thrombosis', label: 'A label warning not weighed', fixed: (c) => !c.findings.some((f) => f.code === 'C9' && /label warns of/.test(f.message)) },
  { id: 'significant', label: '"Significant" without the p-values', fixed: (c) => !c.findings.some((f) => f.code === 'C7' && f.heading === '2.5.6.2') },
  { id: 'uncertainty', label: 'A conclusion that ignores the uncertainties', fixed: (c, rows, secs) => /uncertain/i.test(secs['2.5.6.4']?.text ?? '') },
];
export function brFixes(p) {
  const d = placedM2(p, '0000', '2.5');
  const draft = p.module2?.docs?.['2.5'];
  const secs = d ? d.m2.sections : draft?.sections ?? {}, br = d ? d.m2.br : draft?.br;
  const c = checkPlaced(p, { m2: { code: '2.5', sections: secs, br } });
  const fixed = BR_PROBLEMS.filter((x) => x.fixed(c, br?.rows ?? [], secs)).map((x) => x.id);
  return { d, c, fixed, total: BR_PROBLEMS.length };
}
function evalM29(p) {
  const v = validate(p, '0000');
  const { d, c, fixed, total } = brFixes(p);
  const ev = finish(29, {
    fixedAll: fixed.length === total,
    fixedMost: fixed.length >= 5,
    noErrors: !!d && c.errors.length === 0,
    label: !!d && !c.findings.some((f) => f.code === 'C9'),
    placed: !!d,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
  return { ...ev, fixed: fixed.length, total };
}

// ---------- integrated analyses and nonclinical (Phase 6C) ----------
const VERDANT = ['HRP-301', 'HRP-302'];
const poolOk = (p, purpose) => poolsOf(p).some((x) => x.purpose === purpose && VERDANT.every((s) => x.studies.includes(s)) && poolFindings(p, x).length === 0);
const poolFields = (d) => Object.values(d.m2.sections).reduce((n, s) => n + fieldsIn(s.text).filter((f) => f.id.startsWith('pool.')).length, 0);
function evalM30(p) {
  const v = validate(p, '0000');
  const d3 = placedM2(p, '0000', '2.7.3'), d4 = placedM2(p, '0000', '2.7.4');
  const ids = new Set(v.findings.map((f) => f.ruleId));
  const ps = poolsOf(p).filter((x) => VERDANT.every((s) => x.studies.includes(s)));
  return finish(30, {
    pools: poolOk(p, 'efficacy') && poolOk(p, 'safety'),
    placement: ps.length >= 2 && ps.every((x) => placementVerdict('US', x.placement?.US).ok && placementVerdict('EU', x.placement?.EU).ok),
    pooled: !!d3 && !!d4 && poolFields(d3) >= 2 && poolFields(d4) >= 2 && checkPlaced(p, d3).errors.length === 0 && checkPlaced(p, d4).errors.length === 0,
    iss: leavesIn(p, '0000').some((l) => l.docId === 'd-5353a' && !isRetireOp(l.operation)) && leavesIn(p, '0000').some((l) => l.docId === 'd-5353b' && !isRetireOp(l.operation)) && !ids.has('M2-08') && !ids.has('M2-10') && !!d3,
    placed: !!d3 && !!d4,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
// The four planted problems in 2.6.6 for mission 36, each found fixed on its own.
export function ncFixes(p) {
  const d = placedM2(p, '0000', '2.6.6');
  const doc = d ? { code: '2.6.6', sections: d.m2.sections } : p.module2?.docs?.['2.6.6'] ?? { code: '2.6.6', sections: {} };
  const c = checkPlaced(p, { m2: { code: '2.6.6', sections: doc.sections } });
  const has = (code, re) => c.findings.some((f) => f.code === code && re.test(f.message));
  const fixed = [
    !has('C13', /HRN-0326 is presented after HRN-0339/) && 'order',
    !has('C2', /HRN-0326: the text gives the NOAEL/) && /HRN-0326/.test(JSON.stringify(doc.sections)) && 'noael',
    !has('C2', /HRN-0339: the text gives the exposure margin/) && /HRN-0339/.test(JSON.stringify(doc.sections)) && 'margin',
    !has('C8', /HRN-0520/) && 'coverage',
  ].filter(Boolean);
  return { d, c, fixed, total: 4 };
}
function evalM36(p) {
  const v = validate(p, '0000');
  const o = placedM2(p, '0000', '2.4'), t = placedM2(p, '0000', '2.6.7');
  const { d, c, fixed, total } = ncFixes(p);
  const ncLinks = o ? Object.values(o.m2.sections).reduce((n, s) => n + fieldsIn(s.text).filter((f) => /\.(noael|margin)$/.test(f.id)).length, 0) : 0;
  const ev = finish(36, {
    overview: !!o && checkPlaced(p, o).errors.length === 0,
    linked: ncLinks >= 4,
    fixed: fixed.length === total,
    order: !!d && !c.findings.some((f) => f.code === 'C13'),
    tabulated: !!t && checkPlaced(p, t).errors.length === 0 && /HRN-0326/.test(t.m2.sections['2.6.7']?.text ?? ''),
    placed: !!o && !!d && !!t,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
  return { ...ev, fixed: fixed.length, total };
}

// ---------- variants and the EU (Phase 6D) ----------
function seedVariant(m, difficulty, user) {
  const p = baseMissionProject(m, difficulty, user);
  buildComplete(p);
  const fill = (code, src, extra = {}) => { const d = blankDoc(p, code); for (const [k, t] of Object.entries(src)) if (d.sections[k]) d.sections[k].text = t; Object.assign(d, extra); p.module2.docs[code] = d; return d; };
  p.module2 = { docs: {} };
  const rows = (list) => list.map((r, i) => ({ id: `br${i}`, ...r }));
  if (m.id === 33) fill('2.3', m2Var.qbrSeed);
  if (m.id === 34) {
    p.module2.settings = { noCes: true };
    const seq = p.sequences[0];
    seq.leaves = seq.leaves.filter((l) => l.docId !== 'b-5351');
    fill('2.3', Object.fromEntries(Object.entries(m2Var.qosB).filter(([k]) => k !== '2.3.SIM')));
    fill('2.5', m2Var.coverWithCes, { br: { rows: rows(m2Var.brWithCes) } });
  }
  if (m.id === 35) {
    const q = fill('2.3', m2Example.qosModel);
    Object.assign(q.sections['2.3.A'], { na: true, reason: 'Not applicable: a chemically synthesised small molecule with no adventitious agents or novel excipients.' });
    fill('2.4', m2Nc.overview);
    const c = fill('2.5', m2Clinical.overview, { br: { rows: rows(m2Clinical.brRows) } });
    for (const code of ['2.3', '2.4']) placeSummary(p, '0000', code);
    signOff(p, '0000', 'nonclinical', 'exp-q-talvesh');
    // The planted claim error: a typed IGA result that is not in VERDANT-1's outputs.
    c.sections['2.5.4'] = { ...c.sections['2.5.4'], text: `${c.sections['2.5.4'].text} In VERDANT-1, 36% of participants on 25 mg reached IGA-CHE treatment success.` };
    placeSummary(p, '0000', '2.5');
  }
  if (m.id === 37) fill('2.5', m2Clinical.overview, { br: { rows: rows(m2Clinical.brRows) } });
  return p;
}
const placedClean = (p, code) => { const d = placedM2(p, '0000', code); return d && checkPlaced(p, d).errors.length === 0 ? d : null; };
function evalM33(p) {
  const v = validate(p, '0000');
  const d = placedM2(p, '0000', '2.3'), c = d && checkPlaced(p, d);
  return finish(33, {
    answered: !!c && !c.findings.some((f) => ['Q1', 'C0'].includes(f.code)),
    noErrors: !!c && c.errors.length === 0,
    linked: !!d && linkedCount(d) >= 8,
    placed: !!d,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
function evalM34(p) {
  const v = validate(p, '0000');
  const q = placedM2(p, '0000', '2.3'), c = placedM2(p, '0000', '2.5');
  const cq = q && checkPlaced(p, q), cc = c && checkPlaced(p, c);
  const simLinks = q ? fieldsIn(q.m2.sections['2.3.SIM']?.text ?? '').filter((f) => f.id.startsWith('sim.')).length : 0;
  return finish(34, {
    comparability: !!cq && simLinks >= 4 && !!(q.m2.sections['2.3.SIM']?.text ?? '').trim() && !cq.findings.some((f) => f.heading === '2.3.SIM' && f.severity === 'error'),
    qos: !!cq && cq.errors.length === 0,
    noCes: !!cc && !!p.module2?.settings?.noCes && !cc.findings.some((f) => f.code === 'C18'),
    cover: !!cc && cc.errors.length === 0,
    placed: !!q && !!c,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
function evalM35(p) {
  const v = validate(p, '0000');
  const f = declarationFindings(p, '0000');
  const all = Object.keys(AREAS).every((a) => placedM2(p, '0000', AREAS[a].code));
  return finish(35, {
    signed: all && !f.some((x) => x.rule === 'M2-12'),
    qualified: all && !f.some((x) => x.rule === 'M2-13') && !f.some((x) => x.rule === 'M2-12'),
    clean: !!placedClean(p, '2.5'),
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}
function evalM37(p) {
  const v = validate(p, '0000');
  const d = placedM2(p, '0000', '2.5'), c = d && checkPlaced(p, d);
  return finish(37, {
    india: !!c && !!(d.m2.sections['2.5.IN']?.text ?? '').trim() && !c.findings.some((f) => f.heading === '2.5.IN'),
    noErrors: !!c && c.errors.length === 0,
    placed: !!d,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}

// ---------- lifecycle (Phase 6E) ----------
async function seedLifecycle(m, difficulty, user) {
  const p = baseMissionProject(m, difficulty, user);
  buildComplete(p);
  p.module2 = { docs: {} };
  if (m.id === 31) {
    applyDataCut(p, 'HRP-303', 'wk26');
    const d = blankDoc(p, '2.7.4');
    for (const [k, t] of Object.entries(m2Life.s274wk26)) d.sections[k].text = t;
    p.module2.docs['2.7.4'] = d;
    placeSummary(p, '0000', '2.7.4');
    await publishWithFiles(p, '0000');
    createSequence(p, { submissionType: 'original-application', subType: 'amendment', description: '120-day safety update: HRP-303 data at 52 weeks' });
  } else {
    const d = blankDoc(p, '2.3');
    for (const [k, t] of Object.entries(m2Example.qosModel)) if (d.sections[k]) d.sections[k].text = t;
    Object.assign(d.sections['2.3.A'], { na: true, reason: 'Not applicable: a chemically synthesised small molecule with no adventitious agents or novel excipients.' });
    p.module2.docs['2.3'] = d;
    placeSummary(p, '0000', '2.3');
    await publishWithFiles(p, '0000');
    addExtras(p, m);
    importChangePackage(p, parseChangePackage(structuredClone(newSitePkg)));
  }
  return p;
}
const stale = (p, d) => !!d && checkPlaced(p, d).findings.some((f) => f.stale);
const replacedIn = (p, n, code) => leavesIn(p, n).find((l) => l.nodeCode === code && l.operation === 'replace');
function evalM31(p) {
  const v = validate(p, '0001');
  const l = replacedIn(p, '0001', '2.7.4'), d = l && docForLeaf(p, l);
  return finish(31, {
    cut: p.clinical?.studies?.['HRP-303']?.dataCut?.id === 'wk52',
    fresh: !!d?.m2 && !stale(p, d),
    event: !!d?.m2 && /thrombosis/i.test(renderText(Object.values(d.m2.sections).map((s) => s.text).join(' '))),
    replaced: !!d?.m2,
    summary: !!d?.m2 && changeSummaryOk(p, d.m2),
    clean: !!d?.m2 && checkPlaced(p, d).errors.length === 0,
    published: pub(p, '0001'),
    quiz: quizOk(p),
  }, v);
}
function evalM32(p) {
  const v = validate(p, '0001');
  const l = replacedIn(p, '0001', '2.3'), d = l && docForLeaf(p, l);
  return finish(32, {
    site: has(p, '0001', 'd-p31-v2', '3.2.P.3.1', ['replace']) && has(p, '0001', 'd-a1-v2', '3.2.A.1', ['replace']),
    fresh: !!d?.m2 && !stale(p, d),
    replaced: !!d?.m2,
    summary: !!d?.m2 && changeSummaryOk(p, d.m2),
    clean: !!d?.m2 && checkPlaced(p, d).errors.length === 0,
    published: pub(p, '0001'),
    quiz: quizOk(p),
  }, v);
}

// ---------- Phase 7: agency questions, Japan, the SEC, the IND Division ----------
async function seedPhase7(m, difficulty, user) {
  const p = baseMissionProject(m, difficulty, user);
  buildComplete(p);
  const n0 = p.sequences[0].number;
  p.module2 = { docs: {}, pools: [] };
  const fill = (code, src, extra = {}) => { const d = blankDoc(p, code); for (const [k, t] of Object.entries(src)) if (d.sections[k]) d.sections[k].text = t; Object.assign(d, extra); p.module2.docs[code] = d; return d; };
  const rows = (list) => list.map((r, i) => ({ id: `br${i}`, ...r }));
  const safetyPool = () => { const x = newPool(p, 'safety'); x.studies = ['HRP-301', 'HRP-302']; p.module2.pools.push(x); return x; };
  if (m.id === 38) {
    applyDataCut(p, 'HRP-303', 'wk26');
    fill('2.5', m2Clinical.overview, { br: { rows: rows(m2Clinical.brRows) } });
    const q = fill('2.3', m2Example.qosModel);
    Object.assign(q.sections['2.3.A'], { na: true, reason: 'Not applicable: a chemically synthesised small molecule with no adventitious agents or novel excipients.' });
    q.sections['2.3.P.8'].text = 'Stability studies on three primary batches at the long-term and accelerated conditions support the proposed shelf life (3.2.P.8.1).';
    fill('2.7.4', m2Nc.drafts274);
    safetyPool();
    for (const c of ['2.3', '2.5', '2.7.4']) placeSummary(p, n0, c);
    await publishWithFiles(p, n0);
    applyDataCut(p, 'HRP-303', 'wk52');
    ensureReview(p).clock.started = true;
    raiseModule2Questions(p, n0);
    createSequence(p, { submissionType: p.sequences[0].submissionType, subType: 'amendment', description: 'Response to information request: Module 2' });
  } else if (m.id === 39) {
    const d = fill('2.5', m2Clinical.overview, { br: { rows: rows(m2Clinical.brRows) } });
    for (const k of Object.keys(m2Clinical.overview)) if (!['2.5.6.3', '2.5.7'].includes(k)) d.sections[k].ja = sampleFor(k);
    // two figures changed in translation
    d.sections['2.5.4'].ja = d.sections['2.5.4'].ja.replace('=31.3⟧', '=13.3⟧');
    d.sections['2.5.5'].ja = d.sections['2.5.5'].ja.replace('10 mg群で', '1 mg群で');
    p.mission.planted = ['J1:2.5.6.3', 'J1:2.5.7', 'J2:2.5.4', 'J2:2.5.5'];
  } else if (m.id === 40) {
    const seq = p.sequences[0];
    seq.leaves = seq.leaves.filter((l) => l.nodeCode !== 'in:1.5');
    fill('2.5', m2Clinical.overview, { br: { rows: rows(m2Clinical.brRows) } });
    fill('2.4', m2Nc.overview); fill('2.6.1', m2Nc.s261); fill('2.7.3', m2Nc.drafts273);
    const d4 = fill('2.7.4', m2Nc.drafts274);
    const pool = safetyPool();
    insertSafetyTable(p, d4, 'exposure', pool.id); insertSafetyTable(p, d4, 'ae', pool.id);
    for (const c of ['2.4', '2.6.1', '2.5', '2.7.3', '2.7.4']) placeSummary(p, n0, c);
    await publishWithFiles(p, n0);
    ensureReview(p).clock.started = true;
    raiseModule2Questions(p, n0, ['m2q-in-waiver']);
    createSequence(p, { submissionType: seq.submissionType, subType: 'query-response', description: 'Reply to the Subject Expert Committee' });
  } else if (m.id === 41) {
    Object.assign(p.settings.in, { approvedAbroad: '', gctIndian: '' });
  }
  return p;
}
const m2Met = (p, n, id) => { const q = (p.review?.questions ?? []).find((x) => x.m2id === id); return !!q && m2QuestionStatus(p, q, n).met; };
function evalM38(p) {
  const v = validate(p, '0001');
  const c = placedM2(p, '0001', '2.5');
  return finish(38, {
    dvt: m2Met(p, '0001', 'm2q-dvt'), tables: m2Met(p, '0001', 'm2q-tables'), br: m2Met(p, '0001', 'm2q-br'), shelf: m2Met(p, '0001', 'm2q-shelf'),
    noOpen: !!seqByNumber(p, '0001') && !v.findings.some((f) => f.ruleId === 'M2-23'),
    clean: !!c && checkPlaced(p, c).errors.length === 0,
    published: pub(p, '0001'),
    quiz: quizOk(p),
  }, v);
}
function evalM39(p) {
  const n = p.sequences[0].number;
  const v = validate(p, n);
  const d = placedM2(p, n, '2.5'), c = d && checkPlaced(p, d);
  return finish(39, {
    translated: !!c && !c.findings.some((f) => f.code === 'J1'),
    agree: !!c && !c.findings.some((f) => f.code === 'J2'),
    japanese: !!d && !d.m2.jp?.english && d.lang === 'ja',
    placed: !!d,
    valid: !!d && !v.findings.some((f) => ['M2-24', 'M2-25'].includes(f.ruleId)),
    published: pub(p, n),
    quiz: quizOk(p),
  }, v);
}
function evalM40(p) {
  const v = validate(p, '0001');
  const c = placedM2(p, '0001', '2.5');
  const has15 = !!seqByNumber(p, '0001') && [...lifecycleState(p, '0001').entries.values()].some((e) => e.status === 'current' && e.leaf.nodeCode === 'in:1.5' && !isRetireOp(e.leaf.operation));
  return finish(40, {
    waiver: m2Met(p, '0001', 'm2q-in-waiver'),
    status: has15,
    briefing: !!seqByNumber(p, '0001') && secBriefing(p, '0001').every((x) => x.ready),
    noOpen: !!seqByNumber(p, '0001') && !v.findings.some((f) => f.ruleId === 'M2-23'),
    clean: !!c && checkPlaced(p, c).errors.length === 0,
    published: pub(p, '0001'),
    quiz: quizOk(p),
  }, v);
}
function evalM41(p) {
  const v = validate(p, '0000');
  const i = p.settings.in ?? {};
  return finish(41, {
    status: i.approvedAbroad === 'no' && i.gctIndian === 'yes',
    division: indiaDivision(p) === 'ind',
    letter: indiaDivision(p) === 'ind' && !v.findings.some((f) => f.ruleId === 'IN-13'),
    noHigh: v.counts.High === 0,
    published: pub(p, '0000'),
    quiz: quizOk(p),
  }, v);
}

// ---------- four scoring axes ----------
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
export function axesFor(p, ev) {
  const seqs = p.sequences.filter((s) => s.leaves.length);
  const vals = seqs.map((s) => validate(p, s.number));
  const last = [...seqs].sort((a, b) => b.number.localeCompare(a.number))[0];
  const tech = ev.validation ? clamp(100 - ev.validation.counts.High * 30 - ev.validation.counts.Medium * 10 - ev.validation.counts.Low * 2) : 0;
  const lcFindings = vals.reduce((n, v) => n + v.findings.filter((f) => f.family === 'Lifecycle').length, 0);
  const lifecycle = clamp(100 - lcFindings * 25);
  const issues = last ? consistencyMatrix(p, last.number).issues.length : 0;
  const consistency = clamp(100 - issues * 25);
  const m = p.mission ?? {};
  const seconds = m.submitted?.seconds ?? Math.floor((Date.now() - new Date(m.startedAt ?? Date.now()).getTime()) / 1000);
  const limit = (m.minutes ?? 45) * 60;
  const time = clamp(seconds <= limit ? 100 : 100 - ((seconds - limit) / 60) * 5);
  return { technical: tech, lifecycle, consistency, time };
}

function scoreOf(checks) {
  const ok = checks.filter((c) => c.ok).length;
  return Math.round((ok / checks.length) * 100);
}

function evalM1(p) {
  const m = missionById(1);
  const seq = seqByNumber(p, '0000');
  const v = validate(p, '0000');
  const has = (prefix) => v.findings.some((f) => f.ruleId.startsWith(prefix));
  const ok = {
    meta: !has('BB-06'),
    m1: !has('M1-'),
    required: !has('CT-01'),
    noHigh: v.counts.High === 0,
    noMedium: v.counts.Medium === 0,
    noDecoys: !seq.leaves.some((l) => docForLeaf(p, l)?.decoy),
    published: seq.status === 'published',
  };
  const checks = m.checks.map((c) => ({ ...c, ok: !!ok[c.id] }));
  return { checks, score: scoreOf(checks), validation: v };
}

function evalM4(p) {
  const m = missionById(4);
  const seq = seqByNumber(p, '0001');
  const v = seq ? validate(p, '0001') : null;
  const leaves = seq?.leaves ?? [];
  const s0 = seqByNumber(p, '0000');
  const leaf0 = (docId) => s0.leaves.find((l) => l.docId === docId);
  const replaced = (newDoc, oldDoc, code) => leaves.some((l) => l.docId === newDoc && l.nodeCode === code && l.operation === 'replace'
    && l.target?.seq === '0000' && l.target?.leafId === leaf0(oldDoc)?.id);
  const allowed = new Set(['1.1', '1.2', '1.11.1', '3.2.P.5.1', '3.2.P.8.3']);
  const ok = {
    seq: !!seq && seq.subType === 'amendment' && seq.submissionType === 'original-application',
    forms: leaves.some((l) => l.nodeCode === '1.1' && docForLeaf(p, l)?.form === 'fda-356h') && leaves.some((l) => l.nodeCode === '1.2'),
    response: leaves.some((l) => l.nodeCode === '1.11.1' && l.docId === 'd-ir-resp'),
    replaceSpec: replaced('d-p51-v2', 'd-p51', '3.2.P.5.1'),
    replaceStab: replaced('d-p83-v2', 'd-p83', '3.2.P.8.3'),
    onlyAsked: !!seq && leaves.length > 0 && leaves.every((l) => allowed.has(l.nodeCode) && l.docId !== 'd-p56-v2'),
    noHigh: !!v && v.counts.High === 0,
    published: seq?.status === 'published',
  };
  const checks = m.checks.map((c) => ({ ...c, ok: !!ok[c.id] }));
  return { checks, score: scoreOf(checks), validation: v };
}

function evalM11(p) {
  const v = validate(p, '0000');
  const defects = (p.mission.defects ?? []).map((d) => ({ ...d, fixed: d.keys.every((k) => !v.keys.has(k)) }));
  const fixed = defects.filter((d) => d.fixed).length;
  const known = new Set((p.mission.defects ?? []).flatMap((d) => d.keys));
  const introduced = v.findings.filter((f) => f.severity !== 'Low' && !known.has(f.key) && !(p.mission.baselineKeys ?? []).includes(f.key));
  const score = Math.max(0, Math.round((fixed / defects.length) * 100) - introduced.length * 2);
  return { defects, fixed, total: defects.length, introduced, score, validation: v };
}
