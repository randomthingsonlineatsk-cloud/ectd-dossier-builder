// Rule engine for the eCTD v3.2.2 profiles (US and EU core rules).
import rulesData from '../data/rules.json' with { type: 'json' };
import { INDEX, ancestors, REGION_PACKS, displayCode as dc, inRegion, euCountry } from './tree.js';
import { docForLeaf, leafPath, lifecycleState, seqByNumber, sortedSequences, PRODUCTS, optionFor, isRetireOp, indiaDivision, indiaNewDrugApp } from './model.js';
import { needsStudyTag, isValidTag, suggestedStudy } from './stf.js';
import { checkPlaced } from './module2.js';
import { pools, poolFindings } from './pooling.js';
import { declarationFindings } from './experts.js';
import { changeSummaryOk } from './lifecycle2.js';
import { linkFindings, referenceCopyFindings } from './links.js';
import { questionFindings, responseLike } from './m2questions.js';
import { approvedFor } from './approval.js';
import { placedSummaries } from './module2.js';

export const RULES = Object.fromEntries(rulesData.rules.map((r) => [r.id, r]));
export const REQUIRED = Object.fromEntries(Object.entries(rulesData.required).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, new Set(v)]));
export const SEVERITY_ORDER = { High: 0, Medium: 1, Low: 2 };
const PDF_OK = new Set(['1.4', '1.5', '1.6', '1.7', 'A-1', 'A-2']);
const FILE_RE = /^[a-z0-9][a-z0-9-]*\.pdf$/;

// Japan uses one submission unit code for every unit, so later units are keyed separately.
const isFirstSeq = (project, seq) => sortedSequences(project)[0]?.id === seq.id;
const keysFor = (project, seq) => {
  const later = project.region === 'JP' && !isFirstSeq(project, seq) ? ':later' : '';
  const base = [`${project.appType}:${seq.submissionType}:${seq.subType}${later}`, `${project.appType}:${seq.subType}${later}`];
  const rk = optionFor(project.productId, project.region, project.appType, project.variant)?.requiredKey;
  return rk ? [...base.map((k) => `${rk}:${k}`), ...base] : base;
};

export function requiredFor(project, seq) {
  for (const k of keysFor(project, seq)) if (REQUIRED[k]) return REQUIRED[k];
  return new Set();
}

export function m1Checklist(project, seq) {
  const cl = REGION_PACKS[project.region]?.checklist ?? {};
  for (const k of keysFor(project, seq)) if (cl[k]) return cl[k];
  return [];
}

export const profileLabel = (project) => rulesData.profiles[`${project.region}-${project.ectdVersion}`]?.label ?? `${project.region} · ${project.ectdVersion}`;

// EU procedure tracking numbers by procedure (simplified from the EU numbering conventions).
const TRACKING = {
  centralised: [/^EMEA\/H\/C\/\d{6}$/, 'Procedure tracking number (EMEA/H/C/ plus six digits)'],
  decentralised: [/^[A-Z]{2}\/H\/\d{4}\/\d{3}(-\d{3})?\/DC$/, 'Procedure number in the DCP format, e.g. NL/H/1234/001-002/DC'],
  'mutual-recognition': [/^[A-Z]{2}\/H\/\d{4}\/\d{3}(-\d{3})?\/MR$/, 'Procedure number in the MRP format, e.g. DE/H/0126/001/MR'],
  national: [/^\S.{2,}$/, 'National procedure number (or "to be advised")'],
  asmf: [/^(EMEA\/ASMF\/\d{5}|EU\/ASMF\/\d{5}|To be advised)$/, 'ASMF number (EMEA/ASMF/ or EU/ASMF/ plus five digits, or "To be advised")'],
};
const trackingKey = (project, seq) => (seq.submissionType === 'asmf' ? 'asmf' : project.settings.eu?.procedureType ?? 'centralised');
const trackingOk = (project, seq) => (TRACKING[trackingKey(project, seq)]?.[0] ?? /./).test(project.settings.eu?.trackingNumber || '');
const trackingLabel = (project, seq) => TRACKING[trackingKey(project, seq)]?.[1] ?? 'Procedure tracking number';

export function validate(project, seqNumber) {
  const seq = seqByNumber(project, seqNumber);
  const findings = [];
  const add = (ruleId, key, message, extra = {}) => {
    const r = RULES[ruleId];
    findings.push({ ruleId, severity: r.severity, family: r.family, title: r.title, key: `${ruleId}:${key}`, message, ...extra });
  };
  if (!seq) return summarise(findings);

  const seqs = sortedSequences(project);
  const idx = seqs.findIndex((s) => s.id === seq.id);
  const prev = idx > 0 ? seqs[idx - 1] : null;
  const before = prev ? lifecycleState(project, prev.number) : { entries: new Map(), byNode: {} };
  const after = lifecycleState(project, seq.number);
  const isFirst = idx === 0;
  const s = project.settings;

  // Sequence-level
  if (!/^\d{4}$/.test(seq.number)) add('LC-01', 'format', `Sequence number "${seq.number}" is not four digits.`);
  if (project.sequences.filter((x) => x.number === seq.number).length > 1) add('LC-01', 'unique', `Sequence ${seq.number} is used more than once.`);
  if (seq.status !== 'published' && seqs.slice(idx + 1).some((x) => x.status === 'published')) add('LC-01', 'order', `A later sequence is already published; ${seq.number} would arrive out of order.`);

  const eu = project.region === 'EU';
  const jpR = project.region === 'JP';
  const inR = project.region === 'IN';
  const v4 = project.ectdVersion === '4.0' && !seq.legacy;
  const m1Root = { EU: 'eu:1', JP: 'jp:1', IN: 'in:1', CA: 'ca:1', CH: 'ch:1', CN: 'cn:1' }[project.region] ?? '1';
  const cnR = project.region === 'CN';
  const meta = jpR ? [
    ['receptionNumber', s.jp?.receptionNumber, 'eCTD reception number'],
    ['brandName', s.jp?.brandName, 'Brand name'],
    ['janName', s.jp?.janName, 'JAN (non-proprietary name)'],
    ['applicantName', s.jp?.applicantName, 'Applicant name'],
    ['submissionType', seq.submissionType, 'Submission code'],
    ['subType', seq.subType, 'Submission unit code'],
  ] : inR ? [
    ['applicant', s.applicant?.name, 'Applicant name'],
    ['agentName', s.in?.agentName, 'Authorised agent in India'],
    ['submissionType', seq.submissionType, 'Application type'],
    ['subType', seq.subType, 'Submission type'],
  ] : project.region === 'CA' ? [
    ['applicant', s.applicant?.name, 'Applicant'],
    ['productName', s.product?.name, 'Product name'],
    ['dossierId', /^[a-z]\d{6}$/.test(s.ca?.dossierId || '') ? 'ok' : '', 'Dossier identifier (one lowercase letter and six digits, e.g. e123456)'],
    ['dossierType', s.ca?.dossierType, 'Dossier type'],
    ['submissionType', seq.submissionType, 'Regulatory activity type'],
    ['subType', seq.subType, 'Sequence description'],
  ] : cnR ? [
    ['applicant', s.applicant?.name, 'Applicant'],
    ['applicationNumber', s.cn?.applicationNumber, 'Application number'],
    ['productNumber', s.cn?.productNumber, 'Product number (original number)'],
    ['productType', s.cn?.productType, 'Product type'],
    ['submissionType', seq.submissionType, 'Regulatory activity type'],
    ['subType', seq.subType, 'Sequence type'],
    ['description', seq.description, 'Sequence description'],
    ['contactName', s.cn?.contactName, 'Contact name'],
    ['contactPhone', s.cn?.contactPhone, 'Contact phone'],
    ['contactEmail', s.cn?.contactEmail, 'Contact email'],
  ] : project.region === 'CH' ? [
    ['applicant', s.applicant?.name, 'Applicant'],
    ['applicationNumber', /^(pending|[1-9]\d{8})$/.test(s.ch?.applicationNumber || '') ? 'ok' : '', 'Application number (nine digits without leading zeros, or "pending")'],
    ['galenicFolder', /^[a-z]+$/.test(s.ch?.galenicFolder || '') ? 'ok' : '', 'Galenic form folder (lowercase, no hyphens)'],
    ['galenicName', s.ch?.galenicName, 'Galenic name'],
    ['inn', s.substance?.name, 'INN'],
    ['submissionType', seq.submissionType, 'Application type'],
  ] : eu ? [
    ['applicant', s.applicant?.name, 'Applicant name'],
    ['trackingNumber', trackingOk(project, seq) ? 'ok' : '', trackingLabel(project, seq)],
    ['uuid', s.eu?.uuid, 'Envelope identifier (UUID)'],
    ['procedureType', s.eu?.procedureType, 'Procedure type'],
    ['inventedName', s.eu?.inventedName, 'Invented name'],
    ['inn', s.eu?.inn, 'INN'],
    ['submissionType', seq.submissionType, 'Submission type'],
    ['subType', seq.subType, 'Submission unit type'],
  ] : [
    ['applicant', s.applicant?.name, 'Applicant name'],
    ['applicationNumber', /^\d{6}$/.test(s.applicationNumber || '') ? 'ok' : '', 'Application number (six digits)'],
    ['submissionType', seq.submissionType, 'Submission type'],
    ['subType', seq.subType, 'Submission sub-type'],
    ['duns', s.applicant?.duns, 'D-U-N-S number'],
  ];
  for (const [k, v, label] of meta) if (!String(v ?? '').trim()) add('BB-06', k, `${label} is missing from the regional metadata.`, { nodeCode: m1Root });
  // India: which CDSCO division examines a new drug application (circular of 10 August 2026)
  if (inR && indiaNewDrugApp(seq)) {
    const div = indiaDivision(project);
    if (!div) add('IN-13', 'status', 'State whether the drug is approved in any country and, if not, whether phase III global clinical trials with Indian subjects support it: that decides which CDSCO division examines the application.', { nodeCode: 'in:1.1' });
    else if (div === 'ind') {
      const letters = [...lifecycleState(project, seq.number).entries.values()].filter((e) => e.status === 'current' && e.leaf.nodeCode === 'in:1.1').map((e) => docForLeaf(project, e.leaf)?.content ?? '');
      if (letters.length && !letters.some((t) => /IND Division/i.test(t))) add('IN-13', 'division', 'The drug is not approved anywhere and rests on phase III global clinical trials with Indian subjects, so the application goes to the IND Division, CDSCO (HQ): address the covering letter there.', { nodeCode: 'in:1.1' });
    }
  }

  if (v4 && !(/^\d{4}$/.test(seq.number) && parseInt(seq.number, 10) >= 1)) add('V4-02', 'number', `Sequence ${seq.number} would be numbered 0; v4.0 starts at 1.`, { nodeCode: m1Root });
  if (v4) {
    const legacy = seqs.filter((x) => x.legacy), firstV4 = seqs.find((x) => !x.legacy);
    if (legacy.length && firstV4?.id === seq.id) {
      const last = legacy.at(-1).number;
      if (seq.forwardFrom !== last) add('V4-03', 'carry', `Unit ${parseInt(seq.number, 10)} is the first v4.0 unit but does not carry the last v3.2.2 sequence number (${last}).`, { nodeCode: m1Root });
      if (parseInt(seq.number, 10) !== parseInt(last, 10) + 1) add('V4-03', 'next', `The first v4.0 unit is ${parseInt(seq.number, 10)}; it should be ${parseInt(last, 10) + 1}, the next whole number after v3.2.2 sequence ${last}.`, { nodeCode: m1Root });
    }
    if (legacy.length && seq.forwardFrom && firstV4?.id !== seq.id) add('V4-03', 'only-first', `Only the first v4.0 unit carries the v3.2.2 sequence number; unit ${parseInt(seq.number, 10)} also carries ${seq.forwardFrom}.`, { nodeCode: m1Root });
  }
  if (jpR && s.jp?.brandName && s.jp.brandName !== PRODUCTS[project.productId]?.product.brandName) add('JP-07', 'brand', `Brand name "${s.jp.brandName}" does not match the application form ("${PRODUCTS[project.productId]?.product.brandName}").`, { nodeCode: m1Root });
  if (jpR && s.jp?.applicantName && s.jp.applicantName !== PRODUCTS[project.productId]?.applicant.name) add('JP-07', 'applicant', `Applicant "${s.jp.applicantName}" does not match the application form ("${PRODUCTS[project.productId]?.applicant.name}").`, { nodeCode: m1Root });

  if (eu) {
    const needsRelated = !['initial', 'reformat'].includes(seq.subType);
    const rel = seq.relatedSequence?.trim();
    if (needsRelated && !rel) add('EU-11', 'missing', `Sequence ${seq.number} (${seq.subType}) has no related sequence.`, { nodeCode: m1Root });
    else if (rel && (!seqByNumber(project, rel) || rel >= seq.number)) add('EU-11', 'invalid', `Related sequence "${rel}" is not an earlier sequence of this application.`, { nodeCode: m1Root });
    else if (rel && !needsRelated) add('EU-11', 'unexpected', `An ${seq.subType} sequence should not name a related sequence.`, { nodeCode: m1Root });
    if (seq.submissionMode !== 'single' && (seq.changes?.length ?? 0) < 2) add('EU-12', 'changes', `Submission mode is ${seq.submissionMode} but ${seq.changes?.length ?? 0} change(s) are listed.`, { nodeCode: m1Root });
    const proc = s.eu?.procedureType ?? 'centralised';
    if (proc !== 'centralised' && seq.submissionType !== 'asmf') {
      const states = proc === 'national' ? [s.eu?.rms] : [s.eu?.rms, ...(s.eu?.cms ?? [])];
      if (!s.eu?.rms || (proc !== 'national' && !(s.eu?.cms ?? []).length)) add('EU-13', 'states', proc === 'national' ? 'Name the member state for the national procedure.' : 'Name the reference member state and at least one concerned member state.', { nodeCode: m1Root });
      if (seq.submissionType === 'maa' && seq.subType === 'initial') {
        for (const cc of states.filter(Boolean)) {
          if (!seq.leaves.some((l) => l.nodeCode === 'eu:1.3.1' && !isRetireOp(l.operation) && l.country === cc)) add('EU-14', cc, `No product information for ${cc.toUpperCase()} in 1.3.1.`, { nodeCode: 'eu:1.3.1' });
        }
      }
      for (const l of seq.leaves) if (!isRetireOp(l.operation) && l.country === 'ema') add('EU-15', l.id, `"${l.title}" is filed in the "ema" folder, which is only for the centralised procedure.`, { leafId: l.id, nodeCode: l.nodeCode });
    }
    if (seq.submissionType === 'asmf') {
      for (const l of seq.leaves) {
        if (isRetireOp(l.operation) || !(l.nodeCode === '2.3' || l.nodeCode.startsWith('3.2.S'))) continue;
        if (!l.part || !new RegExp(`\\b${l.part}\\b`, 'i').test(l.title)) add('EU-16', l.id, `"${l.title}" does not say whether it is AP or RP.`, { leafId: l.id, nodeCode: l.nodeCode });
        if (docForLeaf(project, l)?.decoy === 'rp-in-ap') add('EU-17', l.id, `"${l.title}" puts restricted information in the applicant's part.`, { leafId: l.id, nodeCode: l.nodeCode });
      }
    }
  }

  const leaves = seq.leaves;
  if (project.region === 'CA') for (const l of leaves) if (!isRetireOp(l.operation) && ['ca:1.2.2', 'ca:1.5'].includes(l.nodeCode)) add('CA-06', l.id, `"${l.title}" is in ${dc(l.nodeCode)}, where no documents may be placed.`, { leafId: l.id, nodeCode: l.nodeCode });
  if (cnR) {
    const cn = s.cn ?? {};
    if (cn.applicationNumber && !/^[xyl]\d{4}\d{5}$/.test(cn.applicationNumber)) add('CN-07', 'format', `Application number "${cn.applicationNumber}" is not a letter (x, y or l), a four-digit year and a five-digit serial.`, { nodeCode: m1Root });
    else if (cn.applicationNumber && cn.applicationNumber[0] !== { nda: 'x', anda: 'y', ind: 'l' }[project.appType]) add('CN-07', 'letter', `Application number "${cn.applicationNumber}" starts with "${cn.applicationNumber[0]}", which is not the letter for this application type.`, { nodeCode: m1Root });
    if (cn.productNumber && !/^\d{10}$/.test(cn.productNumber)) add('CN-07', 'product', `Product number "${cn.productNumber}" is not a four-digit year and a six-digit serial.`, { nodeCode: m1Root });
    const allowed = REGION_PACKS.CN.allowed?.[project.appType]?.[seq.submissionType] ?? [];
    if (!allowed.includes(seq.subType)) add('CN-08', 'combo', `Regulatory activity "${seq.submissionType}" with sequence type "${seq.subType}" is not an allowed combination.`, { nodeCode: m1Root });
    if (isFirst && seq.subType !== 'initial') add('CN-09', 'first', `Sequence ${seq.number} is the first sequence but its sequence type is "${seq.subType}".`, { nodeCode: m1Root });
    if ((seq.description ?? '').length > 120) add('CN-12', 'desc', `The description has ${seq.description.length} characters.`, { nodeCode: m1Root });
    if (prev && parseInt(seq.number, 10) !== parseInt(prev.number, 10) + 1) add('CN-14', 'gap', `Sequence ${seq.number} follows ${prev.number}: sequence ${String(parseInt(prev.number, 10) + 1).padStart(4, '0')} is missing.`, { nodeCode: m1Root });
    if (isFirst && seq.number !== '0000') add('CN-14', 'start', `The first sequence is ${seq.number}; it must be 0000.`, { nodeCode: m1Root });
  }
  if (project.region === 'CH' && s.ch?.article13 === 'yes' && seq.subType === 'initial' && !leaves.some((l) => l.nodeCode === 'ch:1.7' && !isRetireOp(l.operation))) add('CH-07', 'art13', 'The envelope says Article 13, but 1.7 has no decisions of foreign authorities.', { nodeCode: 'ch:1.7' });
  if (leaves.some((l) => l.nodeCode.startsWith('3.2.S'))) {
    if (!s.substance?.name?.trim() || !s.substance?.manufacturer?.trim()) add('BB-07', 'substance', '3.2.S is missing its substance or manufacturer attribute.', { nodeCode: '3.2.S' });
  }
  if (leaves.some((l) => l.nodeCode.startsWith('3.2.P'))) {
    if (!s.product?.name?.trim() || !s.product?.dosageForm?.trim() || !s.product?.manufacturer?.trim()) add('BB-07', 'product', '3.2.P is missing its product-name, dosage form or manufacturer attribute.', { nodeCode: '3.2.P' });
  }

  // Duplicate paths
  const paths = {};
  for (const l of leaves) {
    if (isRetireOp(l.operation)) continue;
    const p = leafPath(project, l);
    (paths[p] ??= []).push(l);
  }
  for (const [p, ls] of Object.entries(paths)) {
    if (ls.length > 1) add('BB-02', ls[ls.length - 1].id, `${ls.length} leaves resolve to ${p}.`, { nodeCode: ls[1].nodeCode, leafId: ls[1].id });
  }

  const currentAfterCodes = new Set([...after.entries.values()].filter((e) => e.status === 'current').map((e) => e.leaf.nodeCode));

  for (const l of leaves) {
    const node = INDEX.map[l.nodeCode];
    const doc = docForLeaf(project, l);
    if (!inRegion(l.nodeCode, project.region)) { add('FF-04', l.id, `"${l.title || l.id}" is under ${dc(l.nodeCode)}, which belongs to another region's Module 1.`, { nodeCode: l.nodeCode, leafId: l.id }); continue; }
    const where = { nodeCode: l.nodeCode, leafId: l.id };
    const name = l.title || l.fileName || l.id;

    if (seq.status === 'published' && !l.frozenDoc && !isRetireOp(l.operation)) add('LC-06', l.id, `"${name}" changed after sequence ${seq.number} was published.`, where);

    // Lifecycle
    if (v4 && (l.operation === 'delete' || l.operation === 'append')) add('V4-01', l.id, `"${name}" uses "${l.operation}", which eCTD v4.0 does not have.`, where);
    if (inR && l.operation !== 'new') add('IN-07', l.id, `"${name}" uses "${l.operation}"; India CTD filings have no eCTD lifecycle.`, where);
    if (isFirst && l.operation !== 'new') add('LC-04', l.id, `"${name}" uses "${l.operation}" in the first sequence.`, where);
    if (l.operation !== 'new') {
      const t = l.target;
      const tKey = t ? `${t.seq}:${t.leafId}` : null;
      const tEntry = tKey ? before.entries.get(tKey) : null;
      const tSeq = t ? seqByNumber(project, t.seq) : null;
      if (!t || !tEntry) add('LC-02', l.id, `"${name}" (${l.operation}) has no valid target leaf in an earlier sequence.`, where);
      else if (tEntry.status !== 'current') add('LC-02', l.id, `"${name}" targets a leaf that is already ${tEntry.status}.`, where);
      else if (tSeq && tSeq.status !== 'published') add('LC-02', l.id, `"${name}" targets sequence ${t.seq}, which has not been published.`, where);
      else if (tEntry.leaf.nodeCode !== l.nodeCode) add('LC-03', l.id, `"${name}" is in ${dc(l.nodeCode)} but its target is in ${dc(tEntry.leaf.nodeCode)}.`, where);
    }
    // Forms and cover letters are sent new with every sequence, so they are exempt.
    if (l.operation === 'new' && !isFirst && !['1.1', '1.2', 'eu:1.0', 'eu:1.2', 'jp:cover', 'in:1.1', 'cn:1.0', 'cn:1.2'].includes(l.nodeCode)) {
      const dup = (before.byNode[l.nodeCode] ?? []).find((e) => e.status === 'current' && e.leaf.title.trim().toLowerCase() === l.title.trim().toLowerCase());
      if (dup) add('LC-05', l.id, `"${name}" is new but a current leaf with the same title exists from sequence ${dup.seq}.`, where);
    }
    if (l.operation === 'delete' || l.operation === 'suspend') continue;

    // Backbone
    if (!doc) { add('BB-01', l.id, `Leaf "${name}" points to a document that is not in the library.`, where); continue; }
    if (!l.title.trim()) add('BB-04', l.id, `The leaf in ${dc(l.nodeCode)} (${l.fileName}) has no title.`, where);
    else if (/\.pdf$/i.test(l.title.trim()) || l.title.trim().toLowerCase() === l.fileName.toLowerCase()) add('BB-05', l.id, `Leaf title "${l.title}" looks like a file name.`, where);

    // Files and folders
    if (!FILE_RE.test(l.fileName)) add('FF-01', l.id, `File name "${l.fileName}" breaks the naming rule.`, where);
    if (l.fileName.length > 64) add('FF-02', l.id, `File name is ${l.fileName.length} characters.`, where);
    const full = `${seq.number}/${leafPath(project, l)}`;
    if (full.length > 180) add('FF-03', l.id, `Path is ${full.length} characters: ${full}`, where);
    if (node?.notInEctd) add('FF-05', l.id, `"${name}" is placed in ${dc(l.nodeCode)}, which is not used in eCTD.`, where);
    else if (doc.section && !doc.decoy && doc.section !== l.nodeCode) {
      add('FF-04', l.id, `"${name}" belongs in ${dc(doc.section)} but is placed in ${dc(l.nodeCode)}.`, where);
    }

    // PDF
    if (!PDF_OK.has(doc.pdfVersion)) add('PDF-01', l.id, `"${name}" is PDF ${doc.pdfVersion}.`, where);
    if (doc.secured) add('PDF-02', l.id, `"${name}" has document security set.`, where);
    if (!doc.fontsEmbedded) add('PDF-03', l.id, `"${name}" has fonts that are not embedded.`, where);
    if (doc.pages >= 5 && !doc.bookmarks) add('PDF-04', l.id, `"${name}" has ${doc.pages} pages and no bookmarks.`, where);
    const missingTargets = (doc.links ?? []).filter((c) => !currentAfterCodes.has(c));
    if (doc.brokenLinks > 0 || missingTargets.length) {
      const parts = [];
      if (doc.brokenLinks > 0) parts.push(`${doc.brokenLinks} link(s) point to pages that no longer exist`);
      if (missingTargets.length) parts.push(`links to ${missingTargets.map(dc).join(', ')} have no document in the current view`);
      add('PDF-05', l.id, `"${name}": ${parts.join('; ')}.`, where);
    }
    if (!doc.textSearchable) add('PDF-06', l.id, `"${name}" is a scanned image without searchable text.`, where);

    // Module 2 written in the Summary Writer: its claims against Module 3.
    if (doc.m2 && !isRetireOp(l.operation)) {
      const c = checkPlaced(project, doc);
      const RULE = { C0: 'M2-03', C12: 'M2-03', C8: 'M2-03', C1: 'M2-02', C2: 'M2-01', C3: 'M2-01', C4: 'M2-01', C5: 'M2-01', C6: 'M2-01', L2: 'M2-04', W1: 'M2-05', C7: 'M2-07', C9: 'M2-07', C10: 'M2-07', C11: 'M2-07', C13: 'M2-09', Q1: 'M2-03', C15: 'M2-01', C16: 'M2-01', C17: 'M2-01', C18: 'M2-01', B1: 'M2-21', BR2: 'M2-22', J1: 'M2-24', J3: 'M2-24', J2: 'M2-25', K1: 'M2-26' };
      c.findings.forEach((f, i) => { if (RULE[f.code]) add(RULE[f.code], `${l.id}:${i}`, `${dc(l.nodeCode)}${f.heading && f.heading !== l.nodeCode ? `, ${f.heading.replace('.intro', ' introduction')}` : ''}: ${f.message}`, where); });
      if (doc.m2.replaces && l.operation === 'replace' && !changeSummaryOk(project, doc.m2)) add('M2-14', `${l.id}:cs`, `${dc(l.nodeCode)} replaces an earlier version but does not say what changed: add a change summary at the top${['EU', 'CH'].includes(project.region) ? ', or provide a tracked-changes copy' : ''}.`, where);
      if (doc.m2.code === '2.3') for (const t of doc.links ?? []) if (!t.startsWith('3.')) add('M2-06', `${l.id}:${t}`, `${dc(l.nodeCode)} links to ${dc(t)}, outside Module 3.`, where);
    }

    // Study grouping (US v3.2.2 study tagging files)
    if ((project.region === 'US' || v4) && needsStudyTag(l.nodeCode)) {
      if (!l.study?.id?.trim()) add('SG-01', l.id, v4 ? `"${name}" in ${dc(l.nodeCode)} has no study ID keyword.` : `"${name}" in ${dc(l.nodeCode)} has no study ID or file tag.`, where);
      else {
        if (!v4 && !isValidTag(l.nodeCode, l.study.tag)) add('SG-02', l.id, `"${name}" has file tag "${l.study.tag || '(none)'}", which is not valid for Module ${l.nodeCode[0]}.`, where);
        const sug = suggestedStudy(doc);
        if (sug && sug !== l.study.id.trim()) add('SG-03', l.id, `"${name}" reports study ${sug} but is tagged as ${l.study.id}.`, where);
      }
    }

    // China: Module 1 in Chinese; append only for study tagging file content.
    if (cnR && node?.isM1 && doc.lang !== 'zh') add('CN-10', l.id, `"${name}" in ${dc(l.nodeCode)} is not in Chinese.`, where);
    if (cnR && l.operation === 'append' && !needsStudyTag(l.nodeCode)) add('CN-11', l.id, `"${name}" uses append outside study tagging file content; explain it in the cover letter or use replace.`, where);

    // Japan: Modules 1 and 2 in Japanese
    if (jpR && (node?.isM1 || l.nodeCode.startsWith('2.')) && !doc.m2 && doc.lang !== 'ja') add('JP-06', l.id, `"${name}" in ${dc(l.nodeCode)} is not the Japanese version.`, where);

    // EU Module 1 file naming: country folder code first (ema-..., common-...)
    if (eu && node?.isM1 && node.country) {
      const cc = euCountry(node, s, l).split('/')[0];
      if (!l.fileName.startsWith(`${cc}-`)) add('EU-10', l.id, `"${l.fileName}" in ${dc(l.nodeCode)} should start with "${cc}-".`, where);
    }

    // Granularity
    if (doc.decoy === 'coarse') add('GR-01', l.id, `"${name}" bundles several CTD subsections into one file.`, where);
    if (doc.decoy === 'fine') add('GR-02', l.id, `"${name}" splits ${dc(doc.section)} finer than ICH granularity expects.`, where);
  }

  // Module 1 checklist (this sequence only)
  for (const item of m1Checklist(project, seq)) {
    if (!item.rule) continue;
    const ok = leaves.some((l) => {
      if (isRetireOp(l.operation) || l.nodeCode !== item.section) return false;
      if (!item.form) return true;
      const d = docForLeaf(project, l);
      return d?.form === item.form;
    });
    if (!ok) add(item.rule, `${item.section}${item.form ? '/' + item.form : ''}`, `${item.label} is missing from ${dc(item.section)}.`, { nodeCode: item.section });
  }

  if (eu && seq.subType === 'response' && !leaves.some((l) => l.nodeCode === 'eu:responses' && !isRetireOp(l.operation))) {
    add('EU-09', 'responses', 'This response sequence has no responses document.', { nodeCode: 'eu:responses' });
  }

  // Content completeness (current view after this sequence)
  for (const code of requiredFor(project, seq)) {
    if (!currentAfterCodes.has(code)) add('CT-01', code, `${dc(code)} ${INDEX.map[code]?.title ?? ''} has no document.`, { nodeCode: code });
  }

  // Integrated analyses (Module 2, Phase 6C): where the ISS and ISE go, and the pools behind them.
  const cur = [...after.entries.values()].filter((e) => e.status === 'current').map((e) => ({ e, doc: docForLeaf(project, e.leaf) }));
  const sums = cur.filter((x) => ['2.7.3', '2.7.4'].includes(x.e.leaf.nodeCode) && x.doc?.m2).map((x) => x.doc);
  const iss = cur.filter((x) => x.e.leaf.nodeCode === '5.3.5.3' && /integrated summary of (safety|efficacy)|\bIS[SE]\b/i.test(`${x.doc?.title ?? ''} ${x.doc?.study ?? ''} ${x.e.leaf.title ?? ''}`));
  const pooledIn = (d) => Object.values(d.m2.sections).some((s) => !s.na && (/⟦pool\./.test(s.text) || /\b(pooled|integrated analys)/i.test(s.text)));
  if (project.region === 'US' && ['nda', 'bla'].includes(project.appType) && sums.some(pooledIn) && !iss.length) add('M2-08', 'iss', 'Pooled analyses are in 2.7.3 or 2.7.4, but 5.3.5.3 has no ISS or ISE. FDA expects them there; pooled data only in Module 2 can lead to a refusal to file.', { nodeCode: '5.3.5.3' });
  if (project.region === 'US' && iss.length) for (const d of sums) if (pooledIn(d) && !Object.values(d.m2.sections).some((s) => /5\.3\.5\.3|integrated summary/i.test(s.text))) add('M2-10', `ptr:${d.m2.code}`, `${dc(d.m2.code)} uses pooled data but does not point to the integrated summary in 5.3.5.3.`, { nodeCode: d.m2.code });
  const used = new Set(sums.flatMap((d) => Object.values(d.m2.sections).flatMap((s) => [...s.text.matchAll(/⟦pool\.([^.]+)\./g)].map((m) => m[1]))));
  for (const p of pools(project)) if (used.has(p.id)) poolFindings(project, p).forEach((f, i) => add('M2-11', `${p.id}:${i}`, f.message, { nodeCode: '5.3.5.3' }));
  for (const x of declarationFindings(project, seq.number)) add(x.rule, x.key, x.message, { nodeCode: x.node });
  // Module 2 links (Phase 7A): destinations, targets replaced since, 2.7.3 and 2.5 link targets.
  for (const { entry, doc } of placedSummaries(project, seq.number)) {
    if (project.module2?.reviewOn && entry.seq === seq.number && !approvedFor(project, doc.m2.code, { sections: doc.m2.sections, br: doc.m2.br, rounding: doc.m2.rounding })) add('M2-20', `${entry.leaf.id}:approval`, `${dc(doc.m2.code)} is placed without an approval that covers this version.`, { nodeCode: doc.m2.code, leafId: entry.leaf.id });
    for (const x of [...linkFindings(project, doc, seq.number, entry.seq), ...referenceCopyFindings(project, doc, seq.number)]) add(x.rule, `${entry.leaf.id}:${x.key}`, `${dc(doc.m2.code)}: ${x.message}`, { nodeCode: doc.m2.code, leafId: entry.leaf.id });
  }
  // Agency questions (Phase 7D): a response sequence answers each open Module 2 question in Module 2.
  for (const x of questionFindings(project, seq.number, responseLike(project, seq))) add(x.rule, x.key, x.message, { nodeCode: x.node });

  return summarise(findings);
}

function summarise(findings) {
  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.ruleId.localeCompare(b.ruleId));
  const counts = { High: 0, Medium: 0, Low: 0 };
  for (const f of findings) counts[f.severity]++;
  let verdict;
  if (counts.High) verdict = { level: 'reject', text: `Likely technical rejection: ${counts.High} high-severity finding${counts.High > 1 ? 's' : ''} would stop this sequence before review starts.` };
  else if (counts.Medium) verdict = { level: 'warn', text: `Likely to pass the technical check, but ${counts.Medium} medium finding${counts.Medium > 1 ? 's' : ''} may draw agency comments. Fix before sending.` };
  else if (counts.Low) verdict = { level: 'ok', text: 'Technically clean, with minor best-practice notes.' };
  else verdict = { level: 'ok', text: 'Technically clean: no findings.' };
  return { findings, counts, verdict, keys: new Set(findings.map((f) => f.key)) };
}

export function nodeHasFinding(result, code) {
  return result.findings.some((f) => f.nodeCode === code || (f.nodeCode && ancestors(f.nodeCode).some((a) => a.code === code)));
}
