// Makes the hub's test fixtures for journey step 9 (pharmolecule/tests/fixtures/module2-handoff*.json)
// with this app's own engine: Ostrevia US NDA, VERDANT-1 results from the learner's analysis package,
// every journey document written and placed in sequence 0000. Run: node tools/make-m2-handoff-fixture.mjs <hub dir>
import { readFileSync, writeFileSync } from 'node:fs';
import { createProject } from '../src/engine/model.js';
import { buildComplete } from '../src/engine/missions.js';
import { importOutputs } from '../src/engine/clinical.js';
import { getDoc, placeSummary, sources, fieldToken, FIELD } from '../src/engine/module2.js';
import { newPool, fillPooled } from '../src/engine/pooling.js';
import { module2Handoff } from '../src/engine/m2handoff.js';
import ost from '../src/data/m2-ostrevia.json' with { type: 'json' };
import cl from '../src/data/m2-clinical.json' with { type: 'json' };
import nc from '../src/data/m2-nonclinical.json' with { type: 'json' };

const hub = process.argv[2] ?? '../pharmolecule';
const make = (opts = {}) => {
  const p = createProject({ name: 'Ostrevia NDA', productId: 'nce-tablet', region: 'US', appType: 'nda', user: { id: 'u-journey' } });
  buildComplete(p);
  if (opts.own !== false) importOutputs(p, 'hrp301_analysis_package.zip', new Uint8Array(readFileSync(`${hub}/tests/fixtures/hrp301_analysis_package.zip`)));
  p.module2 = { docs: {}, pools: [] };
  for (const purpose of ['efficacy', 'safety']) { const x = newPool(p, purpose); x.studies = ['HRP-301', 'HRP-302']; x.justification = { ...nc.justification }; x.heterogeneity = nc.heterogeneity; x.placement = { US: 'separate', EU: 'module2' }; p.module2.pools.push(x); }
  const fill = (code, src) => { const d = getDoc(p, code); for (const [k, v] of Object.entries(src)) if (d.sections[k]) d.sections[k].text = fillPooled(p, v); return d; };
  fill('2.2', ost.introModel);
  const q = fill('2.3', ost.qosModel); Object.assign(q.sections['2.3.A'], { na: true, reason: 'Not applicable: a chemically synthesised small molecule with no adventitious agents or novel excipients.' });
  const c = fill('2.5', cl.overview); c.br.rows = cl.brRows.map((r, i) => ({ id: `r${i}`, ...r }));
  fill('2.7.1', { '2.7.1.1': 'The film-coated tablet used in phase 3 is the commercial formulation. One biopharmaceutic study, HRP-102, compared it with the earlier formulation and studied the effect of food.', '2.7.1.2': 'The report of HRP-102 is in 5.3.1.2; the bioanalytical methods are in 5.3.1.4.', '2.7.1.3': 'With one study, there is no comparison across studies; HRP-102 supports dosing with or without food.' });
  fill('2.7.2', { '2.7.2.1': 'The clinical pharmacology programme has HRP-101 (single and multiple ascending doses), HRP-103 (a strong CYP3A inhibitor) and HRP-104 (hepatic impairment).', '2.7.2.2': 'The reports are in 5.3.3.1, 5.3.3.4 and 5.3.3.3.', '2.7.2.3': 'Exposure rose with dose in HRP-101; HRP-103 and HRP-104 set the dose advice in the label.' });
  fill('2.7.3', { ...nc.drafts273, '2.7.3.3': nc.pooled['2.7.3.3'] });
  fill('2.7.4', { ...nc.drafts274, '2.7.4.2': nc.pooled['2.7.4.2'] });
  fill('2.7.5', { '2.7.5': '1. Sample Author A, Example Author B. Systemic treatment of chronic hand eczema: a review. Journal of Example Dermatology. 2025;12:101-110 (fictional).' });
  fill('2.7.6', { ...Object.fromEntries(Object.entries(cl.synopsesOther).map(([k, v]) => [`2.7.6.${k}`, v])), '2.7.6.HRP-301': cl.synopsisHrp301 });
  // the learner's own outputs may differ from the reference: bring every linked field up to date
  const list = sources(p);
  for (const d of Object.values(p.module2.docs)) for (const s of Object.values(d.sections)) s.text = s.text.replace(FIELD, (m, id) => { const x = list.find((y) => y.id === id); return x ? fieldToken(x) : m; });
  for (const code of opts.only ?? ['2.2', '2.3', '2.5', '2.7.1', '2.7.2', '2.7.3', '2.7.4', '2.7.5', '2.7.6']) placeSummary(p, '0000', code);
  return module2Handoff(p);
};
const out = (name, h) => { h.exportedUtc = '2026-11-29T00:00:00Z'; writeFileSync(`${hub}/tests/fixtures/${name}`, `${JSON.stringify(h, null, 1)}\n`); console.log(name, JSON.stringify(Object.fromEntries(Object.entries(h.docs).filter(([, d]) => d.placed).map(([k, d]) => [k, [d.errors, d.unlinked, d.stale, d.codes.join(' ')]])))); };
const full = make();
out('module2-handoff.json', full);
console.log(full.benefitRisk, full.integrated, full.verdant1);
out('module2-handoff-start.json', make({ only: ['2.2', '2.3'] }));
out('module2-handoff-reference.json', make({ own: false }));
