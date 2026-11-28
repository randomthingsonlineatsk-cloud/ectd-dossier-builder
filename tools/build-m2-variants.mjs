// Builds src/data/m2-variants.json: the worked examples and mission texts for Phase 6D: the QbR QOS
// for Talmisartan tablets, Selvanta's comparability-led 2.3 and its 2.5 with and without the
// comparative efficacy study, and Ostrevia's India section. {{id}} becomes a linked field.
// Run: node tools/build-m2-variants.mjs
import { writeFileSync } from 'node:fs';
import { createProject } from '../src/engine/model.js';
import { sources } from '../src/engine/module2.js';

const mk = (productId, region, appType) => createProject({ name: 'x', productId, region, appType, user: { id: 'u' } });
const resolve = (p) => { const src = sources(p); return (t) => t.replace(/\{\{([^}]+)\}\}/g, (_, id) => { const s = src.find((x) => x.id === id); if (!s) throw new Error(`No source ${id}`); return `⟦${s.id}=${s.value}⟧`; }); };
const map = (tok, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tok(v)]));

// ---------------------------------------------------------------- QbR QOS, Talmisartan tablets
const g = resolve(mk('generic-tablet', 'US', 'anda'));
const qbr = {
  '2.3.intro': 'This ANDA is for {{prod-name}}, {{prod-strengths}}, referencing the RLD Corvenza (talmisartan) tablets, 40 mg (NDA 210999). The answers follow the QbR questions.',
  '2.3.S.1': 'Talmisartan is an angiotensin II receptor blocker; its nomenclature, structure, molecular formula and molecular weight are in 3.2.S.1. It is a white crystalline powder, practically insoluble in water at pH 1 to 7, not hygroscopic, with a single polymorph used throughout.',
  '2.3.S.2': 'The drug substance is made by {{s-mfr}} under a Type II DMF, with a letter of authorization in Module 1. The process and its controls are in the DMF; the applicant tests each batch to its own specification, which ensures consistent quality.',
  '2.3.S.3': 'The structure was elucidated by the DMF holder by NMR, mass spectrometry and IR spectroscopy. Potential impurities were identified from the route of synthesis and degradation studies and characterised in the DMF.',
  '2.3.S.4': 'The specification covers the critical attributes: identity, assay {{s-assay}}, total impurities {{s-imp-total}} and particle size {{s-psd}}, which matters for dissolution. The methods are validated (3.2.S.4.3). The acceptance criteria are justified by the USP monograph and batch data.',
  '2.3.S.5': 'The primary reference standard is the USP reference standard; the working standard is certified against it.',
  '2.3.S.6': 'The drug substance is packed in double polyethylene bags in fibre drums, as the DMF holder ships it.',
  '2.3.S.7': 'The DMF holder\'s stability studies support a retest period of {{s-retest}}; the applicant retests before use after that.',
  '2.3.P.1': 'Each tablet contains talmisartan with {{p-excip}}; the function of each excipient is in 3.2.P.1. No excipient exceeds the IIG limit for oral tablets. The formulation differs from the RLD only in inactive ingredients of the same function, which raises no concern about therapeutic equivalence, as the bioequivalence studies confirm.',
  '2.3.P.2.1.1': 'Talmisartan\'s low solubility makes particle size the property that most affects dissolution, so it is controlled in the drug substance specification.',
  '2.3.P.2.1.2': 'Binary mixtures of talmisartan with each excipient, stored at 40°C/75% RH, showed compatibility: no new degradation products.',
  '2.3.P.2.2': 'The target was a product with the RLD\'s strengths, dissolution and stability. The design uses {{p-process}} for content uniformity. Alternative binders were investigated in trial formulations; excipient grades were selected for flow and compressibility, and the final formulation was optimised for dissolution matching the RLD.',
  '2.3.P.2.3': '',
  '2.3.P.2.4': 'The tablets are moisture-sensitive, so the container closure must protect them from moisture; induction-sealed {{p-container}} with a desiccant do this.',
  '2.3.P.3': 'The product is made at {{p-mfr}}. The unit operations are {{p-process}}, drying, blending, compression and film coating, with in-process controls of granule moisture, tablet weight, hardness and disintegration. The batch formula matches the composition, and the exhibit batch of {{p-batchsize}} was reconciled. The commercial batch size and equipment are of the same design and operating principle as for the exhibit batch.',
  '2.3.P.4': 'All excipients are tested to their USP-NF monographs, which suit their function.',
  '2.3.P.5': 'The specification covers the critical attributes: assay {{p-assay}}, dissolution {{p-diss}}, total degradation products {{p-deg-total}} and content uniformity. The methods are validated (3.2.P.5.3). The acceptance criteria are justified by the USP monograph, the RLD and the exhibit batches {{p-batches}}.',
  '2.3.P.6': 'The primary reference standard is the USP reference standard.',
  '2.3.P.7': 'The tablets are packed in {{p-container}} with a desiccant; the components meet the food-contact regulations and are qualified as safe for oral solid dosage forms.',
  '2.3.P.8': 'The stability specification is the same as the release specification. Long-term and accelerated studies at {{p-stab-acc}} support a shelf life of {{p-shelf}}, stored at {{p-storage}}. The post-approval stability protocol and the commitment to place the first commercial batches on stability are in 3.2.P.8.2.',
};
// Mission 33: the drug substance part is drafted; the learner answers the drug product questions.
const qbrSeed = Object.fromEntries(Object.entries(qbr).filter(([k]) => k === '2.3.intro' || k.startsWith('2.3.S')));
const be271 = {
  '2.7.1.1': 'Two bioequivalence studies compared Talmisartan Tablets 40 mg with the RLD: AGL-BE-101 fasting and AGL-BE-102 fed. A biowaiver is requested for the 20 mg strength.',
  '2.7.1.2': 'In AGL-BE-101 ({{AGL-BE-101.k.subjects}} healthy subjects, fasting), the Cmax ratio was {{AGL-BE-101.k.cmax}} and the AUC0-t ratio {{AGL-BE-101.k.auct}}. In AGL-BE-102 ({{AGL-BE-102.k.subjects}} subjects, fed), the Cmax ratio was {{AGL-BE-102.k.cmax}} and the AUC0-t ratio {{AGL-BE-102.k.auct}}. Every 90% CI lies within 80.00–125.00%, so the products are bioequivalent under both conditions.',
  '2.7.1.3': 'The results agree between the fasting and fed studies. The 20 mg strength is proportionally similar to the 40 mg, with similar dissolution in three media (f2 {{biowaiver.f2}}), which supports the biowaiver.',
};

// ---------------------------------------------------------------- Selvanta: comparability-led 2.3 and the 2.5 variants
const b = resolve(mk('biosimilar-mab', 'US', 'bla-351k'));
const qosB = {
  '2.3.intro': '{{prod-name}} (olvecitamab-kzrt) is a proposed biosimilar to Arventa, supplied as {{p-strength}} concentrate for solution for infusion. This summary leads with the comparative analytical assessment against the reference product (3.2.R).',
  '2.3.SIM': 'The comparative analytical assessment tested 9 lots of Selvanta against 18 lots of Arventa, with attributes ranked by criticality. The amino acid sequence is identical, and the higher-order structure is comparable. Of the high-criticality attributes, target binding ({{sim.binding.result}} against a range of {{sim.binding.range}}), relative potency ({{sim.potency.result}} against {{sim.potency.range}}), ADCC activity ({{sim.adcc.result}} against {{sim.adcc.range}}) and afucosylated glycans ({{sim.afuc.result}} against {{sim.afuc.range}}) were within the similarity ranges. FcRn binding and high molecular weight species were also within range. Acidic charge variants were higher than the range in 4 of 9 lots ({{sim.acidic.result}} against {{sim.acidic.range}}); they come from deamidation at a site outside the binding region, and potency and FcRn binding are not affected, so the difference has no clinical meaning.',
  '2.3.S.1': 'Olvecitamab-kzrt is a humanised IgG1 monoclonal antibody with the same amino acid sequence as the reference product.',
  '2.3.S.2': 'The drug substance is made by {{s-mfr}} in a CHO cell line, with purification by chromatography and viral inactivation and removal steps.',
  '2.3.S.3': 'Structure and function were characterised with orthogonal methods, side by side with the reference product (3.2.R).',
  '2.3.S.4': 'The specification covers identity, purity, charge and size variants, glycans and potency; the methods are validated.',
  '2.3.S.5': 'An in-house primary reference standard was qualified against the reference product.',
  '2.3.S.6': 'The drug substance is stored frozen in single-use bags.',
  '2.3.S.7': 'Stability data for batches {{s-batches}} support the proposed hold time.',
  '2.3.P.1': 'Each vial contains {{p-strength}} of olvecitamab-kzrt with histidine, sucrose and polysorbate 80.',
  '2.3.P.2': 'The formulation matches the reference product\'s, with container closure integrity and compatibility with infusion bags shown.',
  '2.3.P.3': 'The drug product is filled at {{p-mfr}} by aseptic filling, with media fills supporting the process.',
  '2.3.P.4': 'The excipients meet their compendial monographs.',
  '2.3.P.5': 'The specification includes protein content {{p-content}} and relative potency {{p-potency}}.',
  '2.3.P.6': 'The reference standard is the in-house primary standard.',
  '2.3.P.7': 'Type I glass vials with fluoropolymer-coated stoppers are used.',
  '2.3.P.8': 'Real-time data support a shelf life of {{p-shelf}}, stored at {{p-storage}}, protected from light.',
  '2.3.A': 'The appendices cover the facilities and equipment (3.2.A.1), the adventitious agents safety evaluation, including viral clearance (3.2.A.2), and the excipients (3.2.A.3).',
};
const coverWithCes = {
  '2.5.1': 'Selvanta is proposed as a biosimilar to Arventa for the treatment of adults with moderately to severely active ulcerative colitis, the reference product\'s indication. The development followed the agencies\' guidance on biosimilars [1].',
  '2.5.2': 'Selvanta has the same formulation, strength and route as Arventa.',
  '2.5.3': 'In BMB-101 ({{BMB-101.k.subjects}} healthy subjects), the AUC0-inf ratio of Selvanta to US Arventa was {{BMB-101.k.auci}} and the Cmax ratio {{BMB-101.k.cmax}}, within 80.00–125.00%, showing PK similarity. Anti-drug antibodies were similar ({{BMB-101.k.ada}}).',
  '2.5.4': 'The totality of the evidence starts with analytical similarity (2.3) and PK similarity (BMB-101). In the comparative efficacy study BMB-301 ({{BMB-301.k.subjects}} patients), clinical remission at week 8 was {{BMB-301.k.rem}}, a risk difference of {{BMB-301.k.rd}}, within the equivalence margin of ±15%.',
  '2.5.5': 'The safety and immunogenicity of Selvanta were similar to Arventa\'s in BMB-101 and BMB-301; anti-drug antibodies by week 30 were {{BMB-301.k.ada}}.',
  '2.5.6.1': 'Ulcerative colitis is a chronic inflammatory bowel disease; Arventa is an established treatment, and a biosimilar widens access.',
  '2.5.6.2': 'The benefits are those of Arventa, supported by the comparative data.',
  '2.5.6.3': 'The risks are those of Arventa; immunogenicity was similar.',
  '2.5.6.4': 'No clinically meaningful differences were found; the remaining uncertainty is small and does not change the conclusion that Selvanta is biosimilar to Arventa.',
  '2.5.7': '1. Example Author D. Demonstrating biosimilarity: the totality of the evidence. Journal of Example Biologics. 2025;7:12-20 (fictional).',
};
const brWithCes = [
  { type: 'benefit', name: 'Clinical remission at week 8', study: 'BMB-301', measure: 'Proportion in clinical remission', product: '38.9%', comparator: '40.2%', uncertainty: 'The equivalence margin rests on the reference product\'s effect size.', label: '14 Clinical Studies' },
  { type: 'benefit', name: 'PK similarity', study: 'BMB-101', measure: 'AUC0-inf geometric mean ratio', product: '101.3%', comparator: '', uncertainty: 'Healthy subjects, single dose; steady state not studied.', label: '12.3 Pharmacokinetics' },
  { type: 'risk', name: 'Immunogenicity', study: 'BMB-301', measure: 'Anti-drug antibodies by week 30', product: '15.1%', comparator: '16.0%', uncertainty: 'Neutralising antibodies were few, so their effect is uncertain.', label: '6.2 Immunogenicity' },
  { type: 'risk', name: 'Infusion reactions', study: 'BMB-301', measure: 'As for the reference product', product: '', comparator: '', uncertainty: 'Rare events; the study was not sized to compare them.', label: '5.1 Infusion reactions' },
];
const brNoCes = [
  { type: 'benefit', name: 'Analytical similarity', study: '', measure: 'Structure and function, including the mechanisms of action, highly similar (2.3)', product: '', comparator: '', uncertainty: 'Acidic charge variants are higher in some lots, without functional effect.', label: '14 Clinical Studies (reference product)' },
  { type: 'benefit', name: 'PK similarity', study: 'BMB-101', measure: 'AUC0-inf geometric mean ratio', product: '101.3%', comparator: '', uncertainty: 'Healthy subjects, single dose; steady state not studied.', label: '12.3 Pharmacokinetics' },
  { type: 'risk', name: 'Immunogenicity', study: 'BMB-101', measure: 'Anti-drug antibodies by day 85', product: '12.4%', comparator: '13.8%', uncertainty: 'Single dose in healthy subjects; immunogenicity in patients is inferred.', label: '6.2 Immunogenicity' },
  { type: 'risk', name: 'Infusion reactions', study: '', measure: 'As for the reference product', product: '', comparator: '', uncertainty: 'Rare events, known from the reference product.', label: '5.1 Infusion reactions' },
];
// Without the comparative efficacy study: 2.5.4 and 2.5.5 rest on the analytical, PK and immunogenicity data.
const coverNoCes = {
  ...coverWithCes,
  '2.5.4': 'The totality of the evidence rests on analytical similarity (2.3), which shows that structure and function, including the mechanisms of action, are highly similar, and on pharmacokinetic similarity in BMB-101. Immunogenicity was similar. Together these leave no residual uncertainty that a comparative efficacy study would resolve, so none is included.',
  '2.5.5': 'The safety and immunogenicity of Selvanta were similar to Arventa\'s in BMB-101 (anti-drug antibodies {{BMB-101.k.ada}}).',
};

// ---------------------------------------------------------------- India: Ostrevia's local trial waiver
const india = {
  '2.5.IN': 'Ostrevia is approved by the FDA in the United States. A waiver of the local clinical trial is requested under Rule 101 of the New Drugs and Clinical Trials Rules, 2019, as a new drug with a significant therapeutic advance over the current standard of care: there is no approved oral treatment for chronic hand eczema inadequately controlled by topical corticosteroids. Chronic hand eczema is common, so Ostrevia is not an orphan drug. VERDANT-2 enrolled Indian participants, and the ethnic factors in ICH E5 were considered: exposure and response did not differ by region, so the data apply to Indian patients.',
};

writeFileSync(new URL('../src/data/m2-variants.json', import.meta.url), `${JSON.stringify({
  _about: 'Worked examples and mission texts for Phase 6D (QbR QOS, biosimilar summaries, India). Built by tools/build-m2-variants.mjs; all products, studies and people are fictional.',
  qbr: map(g, qbr), qbrSeed: map(g, qbrSeed), be271: map(g, be271),
  qosB: map(b, qosB), coverWithCes: map(b, coverWithCes), coverNoCes: map(b, coverNoCes), brWithCes, brNoCes,
  india,
}, null, 1)}\n`);
console.log('ok');
