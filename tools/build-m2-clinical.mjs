// Builds src/data/m2-clinical.json: the worked examples and mission texts for 2.5 and 2.7, with
// every {{source-id}} resolved to a linked field from the bundled study outputs.
// Run: node tools/build-m2-clinical.mjs
import { writeFileSync } from 'node:fs';
import { createProject } from '../src/engine/model.js';
import { clinicalSources } from '../src/engine/clinical.js';

const ost = createProject({ name: 'x', productId: 'nce-tablet', region: 'US', appType: 'nda', user: { id: 'u' } });
const glv = createProject({ name: 'x', productId: 'glv-tablet', region: 'US', appType: 'nda', user: { id: 'u' } });
const src = [...clinicalSources(ost), ...clinicalSources(glv)];
const tok = (t) => t.replace(/\{\{([^}]+)\}\}/g, (_, id) => { const s = src.find((x) => x.id === id); if (!s) throw new Error(`No source ${id}`); return `⟦${s.id}=${s.value}⟧`; });
const map = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tok(v)]));

const overview = {
  '2.5.1': 'Chronic hand eczema is a common, relapsing inflammatory skin disease. Many adults are not controlled by topical corticosteroids, and there is no approved oral treatment for them. Lumiravostat (Ostrevia), an oral STRK1 inhibitor, is proposed for the treatment of adults with moderate-to-severe chronic hand eczema inadequately controlled with topical corticosteroids. The clinical programme has four clinical pharmacology studies, the dose-ranging study HRP-201, two pivotal phase 3 studies (VERDANT-1 and VERDANT-2) and the open-label extension HRP-303. The development followed FDA advice at the end-of-phase 2 meeting [1].',
  '2.5.2': 'The film-coated tablet used in phase 3 is the proposed commercial formulation. The relative bioavailability and food-effect study HRP-102 supports dosing with or without food (2.7.1, 5.3.1.2).',
  '2.5.3': 'The pharmacokinetics were characterised in healthy subjects (HRP-101) and in subjects with hepatic impairment (HRP-104). A strong CYP3A inhibitor increased exposure in HRP-103, and the proposed label limits co-administration (2.7.2).',
  '2.5.4': 'VERDANT-1 (HRP-301) randomised {{HRP-301.T5.2.3.0}} adults in its first cohorts (45 of 324 planned) to lumiravostat 10 mg, lumiravostat 25 mg or placebo once daily for {{HRP-301.p.weeks}}. In VERDANT-1, IGA-CHE treatment success at Week 16 was {{HRP-301.T3.1.2.1}}% with 25 mg and {{HRP-301.T3.1.1.1}}% with 10 mg, against {{HRP-301.T3.1.0.1}}% with placebo. In VERDANT-1 the difference from placebo with 25 mg was {{HRP-301.T3.3.2.0}} percentage points (p = {{HRP-301.T3.4.2.0}}): the first cohorts are too small to show a difference, and the numbers are consistent with a benefit or with none. In VERDANT-1, HECSI-75 at Week 16 was {{HRP-301.T4.1.2.1}}% with 25 mg and {{HRP-301.T4.1.0.1}}% with placebo, in the same direction as the primary endpoint. The full results of VERDANT-1 and VERDANT-2 will decide whether the 25 mg dose is effective (2.7.3).',
  '2.5.5': 'In VERDANT-1, {{HRP-301.T2.0.2.1}}% of participants on 25 mg, {{HRP-301.T2.0.1.1}}% on 10 mg and {{HRP-301.T2.0.0.1}}% on placebo had at least one treatment-emergent adverse event. In VERDANT-1, infections were reported in {{HRP-301.T2.1.2.1}}% on 25 mg and {{HRP-301.T2.1.0.1}}% on placebo, including one case of herpes zoster on 25 mg. In VERDANT-1, nausea and acne were more common with 25 mg ({{HRP-301.T2.11.2.1}}% and {{HRP-301.T2.13.2.1}}%) than with placebo. No malignancy or thrombosis was reported in the first cohorts, which are too small to rule these class risks out (2.7.4).',
  '2.5.6.1': 'Adults with moderate-to-severe chronic hand eczema that topical corticosteroids do not control have no approved oral option; the alternatives are off-label systemic immunosuppressants with their own risks.',
  '2.5.6.2': 'The key benefits are clearance of hand eczema (IGA-CHE treatment success) and a large improvement in its extent and severity (HECSI-75). The benefits table weighs them with their uncertainties.',
  '2.5.6.3': 'The key risks are those of the STRK1 inhibitor class in the proposed label: serious infections, malignancy and thrombosis. Nausea and acne are common but not serious.',
  '2.5.6.4': 'The first cohorts of VERDANT-1 show effects in the expected direction with the 25 mg dose, and an adverse-event profile in line with the class. The main uncertainty is the size of the benefit: the cohorts are small and the confidence intervals include no effect. The second uncertainty is the class risks, which only the full studies and the extension can measure. The benefit-risk balance can be concluded only when VERDANT-1 and VERDANT-2 are complete.',
  '2.5.7': '1. Sample Author A, Example Author B. Systemic treatment of chronic hand eczema: a review. Journal of Example Dermatology. 2025;12:101-110 (fictional).',
};
const brRows = [
  { type: 'benefit', name: 'IGA-CHE treatment success at Week 16', study: 'HRP-301', measure: 'Proportion with IGA-CHE 0 or 1 and at least a 2-grade improvement', product: '31.3% (25 mg); 21.4% (10 mg)', comparator: '20.0%', uncertainty: 'First cohorts only: the 95% confidence interval of the difference includes no effect.', label: '14 Clinical Studies' },
  { type: 'benefit', name: 'HECSI-75 at Week 16', study: 'HRP-301', measure: 'Proportion with at least 75% improvement in HECSI', product: '50.0% (25 mg); 35.7% (10 mg)', comparator: '26.7%', uncertainty: 'A key secondary endpoint, small numbers, not adjusted for multiplicity.', label: '14 Clinical Studies' },
  { type: 'risk', name: 'Serious infections', study: 'HRP-301', measure: 'Participants with an infection', product: '37.5% (25 mg); 35.7% (10 mg)', comparator: '33.3%', uncertainty: 'No serious infection in the first cohorts; the rate in a larger population is unknown.', label: '5.1 Serious Infections' },
  { type: 'risk', name: 'Malignancy', study: 'HRP-301', measure: 'Participants with a malignancy', product: '0', comparator: '0', uncertainty: 'Too few participants and too short a time to detect it.', label: '5.2 Malignancy' },
  { type: 'risk', name: 'Thrombosis', study: 'HRP-301', measure: 'Participants with a thrombotic event', product: '0', comparator: '0', uncertainty: 'A class risk that needs the extension study to measure.', label: '5.3 Thrombosis' },
  { type: 'risk', name: 'Nausea', study: 'HRP-301', measure: 'Participants with nausea', product: '12.5% (25 mg); 7.1% (10 mg)', comparator: '0', uncertainty: 'Mild in all cases; the duration is not yet summarised.', label: '6.1 Adverse Reactions' },
];
// Mission 29: 2.5.6 with seven planted errors to reconcile with the data and the label.
const brPlanted = {
  rows: [
    { ...brRows[0], id: 'br-iga', product: '36% (25 mg); 21.4% (10 mg)' },
    { ...brRows[1], id: 'br-hecsi', study: '' },
    { ...brRows[2], id: 'br-inf' },
    { ...brRows[3], id: 'br-mal', uncertainty: '' },
    { type: 'risk', id: 'br-hz', name: 'Herpes zoster', study: 'HRP-301', measure: 'Participants with herpes zoster', product: '6.3% (25 mg)', comparator: '0', uncertainty: 'One case in the first cohorts; the true rate is unknown.', label: '' },
    { ...brRows[5], id: 'br-nau' },
  ],
  sections: {
    '2.5.6.2': 'The key benefits are clearance of hand eczema (IGA-CHE treatment success) and a large improvement in its extent and severity (HECSI-75). In VERDANT-1, lumiravostat 25 mg significantly improved both.',
    '2.5.6.4': 'The first cohorts of VERDANT-1 show effects in the expected direction with the 25 mg dose, and an adverse-event profile in line with the class. The benefit-risk balance is positive.',
  },
};
const brIds = ['br-iga', 'br-hecsi', 'br-inf', 'br-mal', 'br-hz', 'br-nau'];

const synopsisHrp301 = 'Title: VERDANT-1, a randomised, double-blind, placebo-controlled phase 3 study of lumiravostat 10 mg and 25 mg once daily in adults with moderate to severe chronic hand eczema ({{HRP-301.p.nct}}). Design: participants were randomised 1:1:1, stratified by baseline IGA-CHE and region, to lumiravostat 10 mg, lumiravostat 25 mg or placebo for {{HRP-301.p.weeks}}, with 4 weeks of follow-up. Participants: 324 were planned; {{HRP-301.T5.2.3.0}} were randomised in the first cohorts and all were treated. Diagnosis: chronic hand eczema inadequately controlled with topical corticosteroids, aged 18 to 75 years. Primary endpoint: {{HRP-301.p.primary}}. Results: IGA-CHE treatment success was {{HRP-301.T3.1.2.1}}% with 25 mg, {{HRP-301.T3.1.1.1}}% with 10 mg and {{HRP-301.T3.1.0.1}}% with placebo (p = {{HRP-301.T3.4.2.0}} for 25 mg). At least one treatment-emergent adverse event: {{HRP-301.T2.0.2.1}}% on 25 mg, {{HRP-301.T2.0.1.1}}% on 10 mg and {{HRP-301.T2.0.0.1}}% on placebo. Conclusion: the first cohorts are too small to show a difference; the study continues to its planned size. Report: 5.3.5.1.';
const synopsesOther = {
  'HRP-101': 'A randomised, double-blind, placebo-controlled single and multiple ascending dose study in healthy subjects, to describe safety, tolerability and pharmacokinetics. The report is in 5.3.3.1.',
  'HRP-102': 'An open-label, randomised, crossover study of the relative bioavailability of the phase 3 tablet and the effect of food. The report is in 5.3.1.2.',
  'HRP-103': 'An open-label, fixed-sequence study of the effect of a strong CYP3A inhibitor on lumiravostat exposure in healthy subjects. The report is in 5.3.3.4.',
  'HRP-104': 'An open-label, parallel-group study of lumiravostat pharmacokinetics in subjects with mild or moderate hepatic impairment and matched healthy subjects. The report is in 5.3.3.3.',
  'HRP-201': 'A randomised, double-blind, placebo-controlled phase 2 dose-ranging study in adults with chronic hand eczema, which selected the phase 3 doses. The report is in 5.3.5.1.',
  'HRP-302': 'VERDANT-2, the second randomised, double-blind, placebo-controlled phase 3 study, with the same design as VERDANT-1; it is ongoing. The report of its first cohorts is in 5.3.5.1.',
  'HRP-303': 'An open-label long-term extension for participants who completed VERDANT-1 or VERDANT-2; it is ongoing. The interim report is in 5.3.5.2.',
};

const efficacyGlv = {
  '2.7.3.1': 'GLV-12 (Glyvantra) is proposed as an adjunct to diet and exercise to improve glycaemic control in adults with type 2 diabetes inadequately controlled on metformin. The efficacy evidence is one phase 3 study, GLYDE-3 (GLV-12-301, {{GLV-12-301.p.nct}}), a randomised, double-blind, placebo-controlled add-on study of GLV-12 5 mg and 10 mg once daily for {{GLV-12-301.p.weeks}}. The primary endpoint was the {{GLV-12-301.p.primary}}, analysed by ANCOVA, with an MMRM analysis and a placebo-based multiple imputation as sensitivity analyses [1].',
  '2.7.3.2': 'GLYDE-3 planned 90 participants; {{GLV-12-301.T4.2.3.0}} were randomised, {{GLV-12-301.T4.2.1.0}} to each group, on a stable dose of metformin of at least 1500 mg a day. In GLYDE-3, the mean baseline HbA1c was {{GLV-12-301.T3.2.0.0}}% with placebo, {{GLV-12-301.T3.2.1.0}}% with 5 mg and {{GLV-12-301.T3.2.2.0}}% with 10 mg. In GLYDE-3, the least-squares mean change in HbA1c at Week 26 was {{GLV-12-301.T3.6.1.0}}% with 5 mg and {{GLV-12-301.T3.6.2.0}}% with 10 mg, against {{GLV-12-301.T3.6.0.0}}% with placebo. In GLYDE-3, the difference from placebo was {{GLV-12-301.T3.7.1.0}}% (95% CI {{GLV-12-301.T3.7.1.1}} to {{GLV-12-301.T3.7.1.2}}) with 5 mg and {{GLV-12-301.T3.7.2.0}}% (95% CI {{GLV-12-301.T3.7.2.1}} to {{GLV-12-301.T3.7.2.2}}) with 10 mg, both statistically significant (p {{GLV-12-301.T3.8.1.0}}).',
  '2.7.3.3': 'In GLYDE-3, the MMRM analysis gave the same result at Week 26: a difference from placebo of {{GLV-12-301.T9.10.1.0}}% with 5 mg and {{GLV-12-301.T9.10.2.0}}% with 10 mg. In GLYDE-3, the placebo-based multiple imputation, which assumes that participants who stopped treatment lose its effect, gave {{GLV-12-301.T10.0.0.0}}% and {{GLV-12-301.T10.0.1.0}}%. The effect is robust to the handling of missing data. With one study, there is no comparison across studies.',
  '2.7.3.4': 'In GLYDE-3, the 10 mg dose lowered HbA1c a little more than 5 mg, with overlapping confidence intervals, and light-headedness was more common with 10 mg (2.7.4). The proposed starting dose is 5 mg, increased to 10 mg if more glycaemic control is needed.',
  '2.7.3.5': 'In GLYDE-3, the effect was seen at Week 4 ({{GLV-12-301.T9.2.1.0}}% with 5 mg against placebo) and was kept to Week 26. Persistence beyond 26 weeks has not been studied.',
  '2.7.3.6': '',
};
const efficacyRefs = { '2.7.5': '1. Example Author C. Estimands in diabetes trials. Journal of Example Endocrinology. 2024;8:55-63 (fictional).' };

writeFileSync(new URL('../src/data/m2-clinical.json', import.meta.url), `${JSON.stringify({
  _about: 'Worked examples and mission texts for 2.5 and 2.7 (Phase 6B). Built by tools/build-m2-clinical.mjs from the bundled study outputs; all products, studies and authors are fictional.',
  overview: map(overview), brRows, brPlanted, brIds,
  synopsisHrp301: tok(synopsisHrp301), synopsesOther,
  efficacyGlv: map(efficacyGlv), efficacyRefs,
}, null, 1)}\n`);
console.log('ok');
