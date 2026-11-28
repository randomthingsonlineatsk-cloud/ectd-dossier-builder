// Builds src/data/m2-nonclinical.json: the worked examples and mission texts for 2.4, 2.6 and the
// pooled parts of 2.7.3 and 2.7.4 (Phase 6C). {{id}} becomes a linked field from Module 4;
// {{pool:efficacy:key}} and {{pool:safety:key}} are resolved when the text is loaded, against the
// learner's own pools. Run: node tools/build-m2-nonclinical.mjs
import { writeFileSync } from 'node:fs';
import { createProject } from '../src/engine/model.js';
import { nonclinicalSources } from '../src/engine/nonclinical.js';

const p = createProject({ name: 'x', productId: 'nce-tablet', region: 'US', appType: 'nda', user: { id: 'u' } });
const src = nonclinicalSources(p);
const tok = (t) => t.replace(/\{\{(?!pool:)([^}]+)\}\}/g, (_, id) => { const s = src.find((x) => x.id === id); if (!s) throw new Error(`No source ${id}`); return `⟦${s.id}=${s.value}⟧`; });
const map = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tok(v)]));

const overview = {
  '2.4.1': 'The nonclinical programme for lumiravostat followed ICH M3(R2), S7A, S7B, S2(R1), S1B(R1) and S5(R3). The rat and the dog were the toxicology species: both form the main human metabolite, and STRK1 in both is inhibited at concentrations close to those in people. The pivotal studies were done to GLP. A transgenic mouse study replaced the 2-year mouse study, as S1B(R1) allows.',
  '2.4.2': 'Lumiravostat inhibits STRK1 and reduces skin inflammation in a mouse contact dermatitis model (HRN-0101, 4.2.1.1), which supports its use in chronic hand eczema. In telemetered dogs (HRN-0130), single oral doses up to {{HRN-0130.noael}} had no effect on blood pressure, heart rate or the QTc interval, a margin of {{HRN-0130.margin}} over the human Cmax; no clinical cardiovascular effect is expected.',
  '2.4.3': 'The bioanalytical methods were validated in rat and dog plasma (HRN-0201). Hepatocytes from all species, including people, form the same metabolites, and the main human metabolite M3 is formed in the rat and the dog (HRN-0240), so the toxicology species saw it.',
  '2.4.4': 'The target organs were the lymphoid tissues and the blood, as expected from STRK1 inhibition. In the 26-week rat study (HRN-0326) the NOAEL was {{HRN-0326.noael}}, a margin of {{HRN-0326.margin}} over the human AUC at 25 mg; the findings at higher doses reversed. In the 39-week dog study (HRN-0339) the NOAEL was {{HRN-0339.noael}}, a margin of {{HRN-0339.margin}}; skin infections, lymphoid depletion and one thrombosis occurred at higher doses. Lumiravostat was not genotoxic (HRN-0410, HRN-0420) and not carcinogenic in the rat (HRN-0510, margin {{HRN-0510.margin}}) or the transgenic mouse (HRN-0520, margin {{HRN-0520.margin}}). There was no effect on fertility (HRN-0610); in the embryo-fetal study (HRN-0620) the rat NOAEL was {{HRN-0620.noael}}, a margin of {{HRN-0620.margin}}, but the rabbit margin was only {{HRN-0620.rabbit.margin}}.',
  '2.4.5': 'The margins over the human exposure at 25 mg are 4-fold or more in the pivotal repeat-dose studies, and there is no genotoxic or carcinogenic concern. The infections, lymphoid depletion and thrombosis in dogs match the class risks in the proposed label (serious infections, thrombosis), and are monitored in the clinical studies. The small rabbit margin supports the advice in the label to avoid pregnancy during treatment.',
};
const s261 = { '2.6.1.1': 'Lumiravostat is an oral STRK1 inhibitor proposed for adults with moderate-to-severe chronic hand eczema, at 10 mg or 25 mg once daily. This summary covers the pharmacology, pharmacokinetics and toxicology studies in Module 4.' };
const s262 = {
  '2.6.2.1': 'Lumiravostat inhibits STRK1 potently and selectively, reduces skin inflammation in mice, and has no cardiovascular effect in dogs at single doses up to {{HRN-0130.noael}}.',
  '2.6.2.2': 'In enzyme assays and human keratinocytes, lumiravostat inhibited STRK1 (HRN-0101). In the mouse contact dermatitis model in the same study, oral doses reduced ear swelling and inflammatory cytokines.',
  '2.6.2.4': 'In telemetered beagle dogs (HRN-0130), single oral doses up to {{HRN-0130.noael}} had no effect on blood pressure, heart rate, ECG intervals or QTc, a margin of {{HRN-0130.margin}} over the human Cmax.',
  '2.6.2.6': 'The pharmacology supports the proposed use, and the safety pharmacology shows no cardiovascular signal.',
};
const s264 = {
  '2.6.4.1': 'Lumiravostat is well absorbed in the rat and the dog, and its metabolites in people are all formed in the toxicology species.',
  '2.6.4.2': 'Lumiravostat and M3 were measured by validated LC-MS/MS methods in rat and dog plasma (HRN-0201).',
  '2.6.4.3': 'Exposure rose with dose in the rat and the dog; the toxicokinetics are in each toxicology study.',
  '2.6.4.4': 'Plasma protein binding was high in all species.',
  '2.6.4.5': 'Hepatocytes from the mouse, rat, rabbit, dog and people formed the same metabolites; M3 was the main human metabolite and was formed in the rat and the dog (HRN-0240).',
  '2.6.4.6': 'Lumiravostat is excreted mainly in the faeces as metabolites.',
  '2.6.4.9': 'The rat and the dog are suitable toxicology species, and the margins in 2.6.6 use the human AUC of 1.9 µg·h/mL at 25 mg.',
};
const s266 = {
  '2.6.6.1': 'The target organs were the lymphoid tissues and the blood. The NOAELs give margins of {{HRN-0326.margin}} in the rat and {{HRN-0339.margin}} in the dog over the human exposure at 25 mg. Lumiravostat is not genotoxic or carcinogenic.',
  '2.6.6.2': 'A single oral dose of 2000 mg/kg caused no deaths in rats (HRN-0301).',
  '2.6.6.3': 'In the 26-week oral study in rats (HRN-0326), the NOAEL was {{HRN-0326.noael}}, a margin of {{HRN-0326.margin}}; lymphoid depletion and fewer neutrophils at higher doses reversed after treatment stopped. In the 39-week oral study in dogs (HRN-0339), the NOAEL was {{HRN-0339.noael}}, a margin of {{HRN-0339.margin}}; skin infections, lymphoid depletion and one thrombosis occurred at higher doses.',
  '2.6.6.4': 'Lumiravostat was negative in the bacterial reverse mutation assay (HRN-0410) and in the rat micronucleus assay at up to 2000 mg/kg (HRN-0420).',
  '2.6.6.5': 'There were no drug-related tumours in the 2-year rat study (HRN-0510; NOAEL {{HRN-0510.noael}}, margin {{HRN-0510.margin}}) or in the 26-week transgenic mouse study (HRN-0520; NOAEL {{HRN-0520.noael}}, margin {{HRN-0520.margin}}).',
  '2.6.6.6': 'Fertility was not affected in rats (HRN-0610; NOAEL {{HRN-0610.noael}}, margin {{HRN-0610.margin}}). In the embryo-fetal studies (HRN-0620), the rat NOAEL was {{HRN-0620.noael}} (margin {{HRN-0620.margin}}); the rabbit NOAEL of {{HRN-0620.rabbit.noael}} gave a margin of only {{HRN-0620.rabbit.margin}}. In the pre- and postnatal study (HRN-0630), the NOAEL was {{HRN-0630.noael}}, a margin of {{HRN-0630.margin}}.',
  '2.6.6.9': 'The findings are consistent with STRK1 inhibition, occur with margins of 4-fold or more, and match the class risks in the label. The small rabbit margin is reflected in the pregnancy advice.',
};
// Mission 36: a toxicology draft with four planted problems (order, a NOAEL, a margin, a missing study).
const s266Planted = {
  ...s266,
  '2.6.6.3': 'In the 39-week oral study in dogs (HRN-0339), the NOAEL was 10 mg/kg/day, a margin of 6-fold; skin infections, lymphoid depletion and one thrombosis occurred at higher doses. In the 26-week oral study in rats (HRN-0326), the NOAEL was 50 mg/kg/day, a margin of 12-fold; lymphoid depletion and fewer neutrophils at higher doses reversed after treatment stopped.',
  '2.6.6.5': 'There were no drug-related tumours in the 2-year rat study (HRN-0510; NOAEL 30 mg/kg/day, margin 9-fold).',
};
// Mission 30: the pooled parts of 2.7.3 and 2.7.4, resolved against the learner's pools.
const pooled = {
  '2.7.3.3': 'The integrated analysis of efficacy pools the first cohorts of VERDANT-1 and VERDANT-2, which have the same design, population, doses and 16-week duration. The pooled difference from placebo in IGA-CHE treatment success was {{pool:efficacy:eff.T3.25mg.diff}} percentage points with 25 mg (95% CI {{pool:efficacy:eff.T3.25mg.lcl}} to {{pool:efficacy:eff.T3.25mg.ucl}}) and {{pool:efficacy:eff.T3.10mg.diff}} with 10 mg. The full analysis is in the Integrated Summary of Efficacy in 5.3.5.3.',
  '2.7.4.2': 'In the pooled placebo-controlled studies (VERDANT-1 and VERDANT-2), {{pool:safety:ae.0.25mg.pct}}% of participants on 25 mg, {{pool:safety:ae.0.10mg.pct}}% on 10 mg and {{pool:safety:ae.0.Placebo.pct}}% on placebo had at least one treatment-emergent adverse event. Infections were reported in {{pool:safety:ae.1.25mg.pct}}% on 25 mg and {{pool:safety:ae.1.Placebo.pct}}% on placebo. The full analysis is in the Integrated Summary of Safety in 5.3.5.3.',
};
const justification = {
  'HRP-301': 'Same 16-week randomised placebo-controlled design, population, doses and endpoints as VERDANT-2.',
  'HRP-302': 'Same 16-week randomised placebo-controlled design, population, doses and endpoints as VERDANT-1.',
};
const drafts273 = {
  '2.7.3.1': 'The efficacy of lumiravostat in chronic hand eczema comes from the phase 2 dose-ranging study HRP-201, the two phase 3 studies VERDANT-1 (HRP-301) and VERDANT-2 (HRP-302), and the open-label extension HRP-303.',
  '2.7.3.2': 'The results of each study are in its report in 5.3.5.1 and 5.3.5.2, and in the synopses in 2.7.6.',
  '2.7.3.4': 'The phase 2 study HRP-201 selected the 10 mg and 25 mg doses for phase 3.',
  '2.7.3.5': 'The persistence of the effect is being studied in the extension HRP-303.',
};
const drafts274 = {
  '2.7.4.1': 'The safety data come from the placebo-controlled studies VERDANT-1 and VERDANT-2, the dose-ranging study HRP-201 and the extension HRP-303.',
  '2.7.4.3': 'No clinically important laboratory changes were seen apart from those expected from the mechanism.',
  '2.7.4.4': 'Vital signs did not change with treatment.',
  '2.7.4.5': 'Few participants were aged 65 or older; no other special group was studied.',
};

writeFileSync(new URL('../src/data/m2-nonclinical.json', import.meta.url), `${JSON.stringify({
  _about: 'Worked examples and mission texts for 2.4, 2.6 and the pooled parts of 2.7 (Phase 6C). Built by tools/build-m2-nonclinical.mjs from the Module 4 facts; all studies are fictional.',
  overview: map(overview), s261, s262: map(s262), s264, s266: map(s266), s266Planted,
  planted36: ['order', 'noael', 'margin', 'coverage'],
  pooled, justification, heterogeneity: 'No differences in design, population, dose or duration; the two first cohorts differ only in size and in when they enrolled.',
  drafts273, drafts274,
}, null, 1)}\n`);
console.log('ok');
