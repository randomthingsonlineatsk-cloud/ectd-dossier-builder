# eCTD Dossier Builder

A browser-based practice platform for regulatory publishing. You assemble, publish and validate an eCTD dossier for a fictional product, the way a regulatory operations team does: place documents into the CTD tree, complete Module 1, build the XML backbone, clear the validator, and manage lifecycle sequences.

Built for regulatory affairs freshers and students, RAC candidates, and anyone who wants to see how eCTD works from the inside.

> **Training only.** Every product, company, document, study and person in the app is fictional. Section codes, form numbers and XML element names follow the public ICH and FDA specifications, but nothing the app produces is suitable for a real submission.

## What is in this release (Phases 1 to 5, and the Module 2 Summary Writer, Phases 6A to 6E)

**Learn.** Lessons 1–7 (What CTD is; CTD vs eCTD vs NeeS; Granularity; The backbone; Lifecycle; v3.2.2 vs v4.0; Regional differences), each with an interactive exercise and a quiz, eight lifecycle drills, and a searchable glossary.

**Products.** Seven fictional products, each with its own document library and structured facts:
- Ostrevia (lumiravostat) film-coated tablets: a new chemical entity (US NDA or EU MAA), with two granularity decoys.
- Talmisartan tablets: a generic referencing a fictional listed drug (US ANDA), with bioequivalence studies and a biowaiver request.
- Nelvaprox (velnaprozine) solution for injection in vials (US NDA or EU MAA), with sterile-product documents.
- Arventa (olvecitamab) concentrate for infusion: a monoclonal antibody (US BLA under 351(a) or EU MAA), with cell bank, viral safety and immunogenicity documents.
- Selvanta (olvecitamab-kzrt): a proposed biosimilar to Arventa (US 351(k) BLA or EU MAA with 1.5.2), with comparative analytical, PK and efficacy studies.
- Talvera XR (talmisartan) extended-release capsules: a 505(b)(2) NDA relying on a listed drug and literature, bridged by a relative bioavailability study.
- Glyvantra (GLV-12) film-coated tablets for type 2 diabetes (US NDA): clinical modules only, for writing Module 2. Its one study, GLYDE-3 (GLV-12-301), uses the same outputs as the CSR & Narrative Studio.

Ostrevia can also be built as a US initial IND, a US Type II DMF (from the API maker's side), an EU decentralised or national procedure, an EU ASMF with applicant's and restricted parts, an India clinical trial application (Form CT-04), a Canadian new drug submission and a Swiss new active substance application.

**Regions.** The engine is region-neutral; each region is a data pack.
- US: the full Module 1 heading list from FDA's Comprehensive Table of Contents (v2.3.5), the us-regional.xml metadata, FDA submission types and sub-types (from the Module 1 backbone specification v2.6), checklists for NDA and ANDA applications, supplements, amendments, annual reports and periodic safety reports, and study tagging files for Modules 4 and 5.
- EU: the Module 1 tree, folders and file-naming conventions from the EU M1 specification, the eu-regional.xml envelope (UUID, tracking number, submission type and mode, submission unit, related sequence), centralised MAA, response, variation, renewal and transfer checklists, and an eAF practice form.
- Japan (eCTD v4.0): Module 1 headings 1.1 to 1.13 in English and Japanese, the cover filed outside the XML, Japanese Module 1 and Module 2 documents, and submission unit metadata (reception number, brand name, JAN, applicant, product category).
- India: the CTD Module 1 for the online portal (no backbone XML), Form CT-18 for import and CT-21 for manufacture, the fee receipt, the authorised agent's documents and the request to waive the local clinical trial; and the clinical trial application in Form CT-04 with the protocol, investigator's brochure, informed consent documents and investigators' undertakings.
- Canada: the Canadian Module 1 from Health Canada's placement guidance, ca-regional.xml with the regulatory transaction information (dossier identifier, regulatory activity, sequence description), and NDS checklists (product monograph, labels, CPID, risk management plan, empty 1.2.2 and 1.5).
- Switzerland: the Swiss Module 1 and its folders under m1/ch/<galenic form>/, ch-regional.xml with the Swiss envelope (including article-13-tpa), and checklists for a new active substance.
- China: the China Module 1 (NMPA) with its numbered chapter folders under m1/cn/ (00, 02 to 11), cn-regional.xml (root cn_ectd) with the application, regulatory activity and sequence levels of the envelope, regulatory activity and sequence types with their allowed combinations, and checklists for an imported originator (category 5.1), supplementary applications and filings. Modelled on the NMPA eCTD Technical Specification, Validation Standard and Implementation Guide V1.0 (Announcement 2021 No. 119; scope widened by Announcement 2025 No. 10); eCTD is voluntary in China.
- EU procedures beyond centralised: decentralised, mutual recognition and national, with one envelope per receiving member state, country and language folders for product information, and the procedure number formats; and the ASMF, one sequence with 2.3.S and 3.2.S split into AP and RP.
- US application types beyond NDA, ANDA and BLA: the initial IND (Forms 1571, 1572 and 3674, the general investigational plan in 1.20, the investigator's brochure, the protocol tagged protocol-or-amendment), the 505(b)(2) NDA (patent certification for the listed drug) and the Type II DMF (Form FDA 3938, letters of authorization).

**Builder and publishing.** Drag and drop (or Pick up and Enter) into the CTD tree; misplacement and granularity warnings; required/optional view and a dossier map; real stub PDFs generated with pdf-lib (title page, bookmarks, linked table of contents, cross-document links, key facts, defects built into the file); a publishing tab with a bookmark editor, TOC generator, hyperlink manager, broken-link finder and leaf-title consistency checker.

**Backbone and validation.** index.xml, the regional XML, index-md5.txt and study tagging files, shown raw and rendered, with a folder tree and publishing log; publishing records the MD5 of every file's real bytes. 146 rules across backbone, files and folders, PDF, lifecycle, eCTD v4.0, US, EU, Japan, India, Canada, Switzerland and China Module 1, study grouping, content and granularity, with a verdict line and PDF/CSV report download.

**eCTD v4.0.** One submissionunit.xml per unit, modelled on the ICH and PMDA v4.0 implementation guides: units numbered 1, 2, 3; documents placed by contexts of use with priority numbers; replacementOf for replace; statusCode "suspended" in place of delete; document reuse by reference (the file is not sent again); study keywords in place of study tagging files; SHA-256 checksums and sha256.txt.

**Review simulator.** A mock gateway with staged acknowledgments (technical rejection reopens the sequence with the same number); region review clocks (US filing and goal date, EU Day 120 and Day 180 clock stops, Japan inquiries, India's 90 working days); a questions engine that raises questions from missing sections, contradictions and each product's scientific weaknesses; response checking; and a timeline.

**Planning and tracking.** A content plan per sequence (owner, due date, status, late flags), a dossier timeline with the critical path, a registration tracker, commitments, a correspondence log fed by the review simulator, reuse of Modules 2 to 5 for another country, and CSV exports.

**Lifecycle.** Sequences with new, replace, append and delete; an operation picker with an expert mode; publish-and-freeze; current and cumulative views; per-document history; EU related sequences, grouping and worksharing.

**Cross-module consistency QC.** Every document states structured facts (strengths, dosage form, shelf life, storage, manufacturers, limits, excipients, batches, patient numbers, indication). A matrix compares each fact wherever it is stated and highlights contradictions; reviewer's eye mode hides the highlights so you hunt first; corrections revise a draft document or create a new version to send with replace.

**Missions.** Forty-one missions (25 dossier missions, from Phase 6 missions 26 to 37 on Module 2, and from Phase 7 missions 38 to 41) at guided, standard and expert levels: 1 first NDA; 2 centralised MAA; 3 Japan NDA under v4.0; 4 information request; 5 EU list of questions; 6 new manufacturing site (PAS vs Type IB); 7 safety labelling update (CBE-0 vs Type II); 8 annual report and PADER; 9 DMF support; 10 paper to eCTD baseline; 11 rescue the dossier; 12 generic application; 13 biosimilar application; 14 new drug application in India; 15 renewal and transfer; 16 withdrawal; 17 initial IND; 18 505(b)(2) application; 19 Type II DMF and a letter of authorization; 20 decentralised procedure; 21 active substance master file; 22 clinical trial application in India; 23 new drug submission in Canada; 24 Switzerland under Article 13; 25 China: imported originator. Each is scored on technical validity, lifecycle correctness, cross-module consistency and time.

**Module 2 Summary Writer (Phase 6A).** A Module 2 tab in every project. Learners write the CTD summaries heading by heading from the dossier's own data, with the ICH guidance for each heading (paraphrased) and a length meter.
- 2.2 Introduction and 2.3 Quality Overall Summary in this phase, on the ICH M4Q(R1) layout. The other Module 2 documents follow in Phases 6B to 6E.
- **Linked fields.** Values are inserted from their Module 3 source (for Ostrevia, 36 values across 3.2.S and 3.2.P: limits, conditions, batches, manufacturers, shelf life). Each one carries its source and becomes a hyperlink in the placed PDF; a field whose source changes is marked out of date.
- **Claim checker.** Typed values count too: each claim is found by the words around it and compared with Module 3. It reports C0 empty required headings, C1 numbers with no source, C2 values that differ from their source (or linked fields out of date), C3 conditions that differ, C12 headings marked not applicable without a valid reason, and W1 values typed rather than linked.
- **Placing and validating.** A summary is placed as a new version of its leaf (replacing it in a later sequence). Six validator rules (M2-01 to M2-06) report its claims, and the consistency matrix now reads shelf life, storage, strengths, assay, dissolution, batches and the drug substance manufacturer from the placed QOS.
- **Missions 26 and 27:** write the 2.2 introduction; fix a QOS with 15 planted errors against Module 3. Lesson 11, "Module 2: what each part is for", has a where-does-it-go exercise and a quiz.
- The completion certificate still covers missions 1 to 25 and lessons 1 to 10, so a certificate already earned stays earned. Module 2 gets its own badge in Phase 6E.
- Ostrevia's study numbers now match the other apps: VERDANT-1 is a first cohort of 45 of 324 planned, and VERDANT-2 a first cohort of 48.

**Module 2 Summary Writer (Phase 6B): the clinical overview and summaries.**
- 2.5 Clinical Overview (2.5.1 to 2.5.7, with the 2.5.6 benefit-risk headings of M4E(R2)) and 2.7.1 to 2.7.6. 2.7.6 has one synopsis heading for each study of the product.
- **Study data.** Each result in a study's tables (the TLF Programming Lab's reference outputs for HRP-301 and GLV-12-301) and its design facts from the protocol (duration, planned size, ages, arms, primary endpoint, registration) can be inserted as a linked field: choose the table, then the result. Learners can bring their own: an analysis package or reporting event from the [TLF Programming Lab](https://randomthingsonlineatsk-cloud.github.io/tlf-programming-lab/) redraws each table cell from their results, and a project file from the [Protocol Builder](https://randomthingsonlineatsk-cloud.github.io/protocol-builder/) replaces the design facts. Linked fields that change are marked out of date.
- **Clinical checks.** Each sentence is read for the study it names. C4 durations, doses and planned size against the protocol; C5 the number randomised against the disposition table; C6 every statistic against the study's outputs (C1 when no study is named); C7 "significant" or "demonstrated" where no comparison reached p < 0.05; C8 a study not covered in its 2.7 summary; C9 the 2.5.6 key risks and the indication against the proposed label; C10 citations and reference lists (2.5.7, and 2.7.5 for all of 2.7); C11 sentences of the overview copied from 2.7.3 or 2.7.4.
- **Benefits and risks table (2.5.6).** Each key benefit and risk with its measure, the values for the product and the comparator, its study, what is uncertain about it and the label section, checked against the outputs and the proposed label shown beside it.
- **Validation.** C4 to C6 report under M2-01, C8 under M2-03, and the new Low rule M2-07 covers C7, C9, C10 and C11.
- **Missions 28 and 29:** write Ostrevia's clinical overview and the VERDANT-1 synopsis; reconcile a 2.5.6 with seven planted problems against the outputs and the label. Worked examples: Ostrevia's 2.5 and 2.7.6, and Glyvantra's 2.7.3 with 2.7.5.

**Module 2 Summary Writer (Phase 6C): integrated analyses and nonclinical.**
- **VERDANT-2.** A fictional first cohort of 48 (16 per arm, of 324 planned) in the same table layout as VERDANT-1, with every percentage, difference, confidence interval and Fisher's exact p-value computed from the counts (`tools/build-hrp-302.py`).
- **Pooling workspace** (2.7.3 and 2.7.4). Choose the studies, say why each one is pooled, and explain how they differ. The app computes pooled exposure (participants and participant-years by dose), adverse event rates by term, and each binary endpoint's difference from placebo by study with an inverse-variance weighted estimate, 95% CI and I². Every pooled number can be inserted as a linked field that points to 5.3.5.3. The checks flag a pool of one study, a study with no outputs, a study with no reason, designs that differ (duration, control, population, phase) or results that disagree without an explanation, and a study with no placebo group in an efficacy pool.
- **ISS and ISE by region.** For each pool, choose where the integrated summary goes for the US and the EU (and the project's own region): full ISS and ISE in 5.3.5.3, narrative in 2.7 with tables in 5.3.5.3, or 2.7.3 and 2.7.4 only. The US needs the ISS and ISE in 5.3.5.3; elsewhere there is no separate ISS or ISE. For India this is checked against the NDCT Rules, 2019 (Second Schedule, Table 1: a summary for each phase of trials and an assessment of risk versus benefit, no integrated summary) and CDSCO's Guidance for Industry (Biologicals), whose Module 5 is laid out by trial phase.
- **Structured Module 4 facts** on Ostrevia's 14 nonclinical studies: type, species or test system, route, duration, NOAEL and exposure margin (with a second species where there is one), and the human exposure the margins use.
- **2.4 and 2.6.1 to 2.6.7** on the ICH M4S headings, with each NOAEL, margin and duration insertable from its study. The checker compares typed NOAELs, margins and durations with the study each sentence names, finds Module 4 studies not covered, checks the M4S order (in vitro before in vivo, then species, route and duration) and the brief-summary lengths. The tabulated summaries (2.6.3, 2.6.5, 2.6.7) are generated from Module 4 in M4S order.
- **Validation.** Four new rules: M2-08 (High) a US NDA or BLA with pooled analyses in 2.7 and no ISS or ISE in 5.3.5.3; M2-09 (Low) nonclinical studies out of M4S order; M2-10 (Low) 2.7.3 or 2.7.4 not pointing to the integrated summary; M2-11 (Medium) a pooled analysis that is not justified.
- **Missions 30 and 36:** pool VERDANT-1 and VERDANT-2 and place the ISE and ISS for the US and the EU; write 2.4 and fix a toxicology written summary with four planted problems. Worked examples: Ostrevia's 2.4, 2.6.1, 2.6.2, 2.6.4 and 2.6.6, and the pooled parts of 2.7.3 and 2.7.4.

**Module 2 Summary Writer (Phase 6D): variants and the EU.**
- **QbR QOS for the generic.** An ANDA's 2.3 follows FDA's Office of Generic Drugs QbR Quality Overall Summary outline (the FDA page is dated "content current as of 22 May 2018"): each 2.3.S and 2.3.P heading shows its questions, paraphrased, and the checker names any question left unanswered (Q1). Talmisartan tablets now have 19 Module 3 source values, the key results of its two bioequivalence studies and the 20 mg biowaiver; a bioequivalence claim with a 90% CI outside 80.00–125.00% is an error (C15).
- **Biosimilar.** Selvanta's 2.3 leads with "Comparability with the reference product", built on 3.2.R: ten quality attributes ranked by criticality, with the similarity range from 18 reference lots and the result over 9 Selvanta lots. The checker (C16) wants every high-criticality attribute discussed, the one attribute outside its range (acidic charge variants) explained, never "all within range", and typed ranges equal to 3.2.R. A switch builds the summaries without the comparative efficacy study (EMA's reflection paper of 27 March 2026; FDA's draft of 29 October 2025): BMB-301 then leaves the dossier, and 2.5 must rest on analytical similarity, PK and immunogenicity and say why no residual uncertainty remains (C18).
- **India.** An India project's 2.5 gets "India: the local clinical trial or its waiver" (C17): where the product is approved, which of the five categories in the DCGI order of 7 August 2024 under Rule 101 of the New Drugs and Clinical Trials Rules, 2019 applies (the order names the US, the UK, Japan, Australia, Canada and the EU), and how the data apply to Indian patients (ICH E5). CDSCO's draft guidance on Subject Expert Committee procedures confirms that the committee's briefing material carries a detailed justification for waiving the local trial and the regulatory status in other countries. The countries and categories are checked against the order itself (File No. DC-DT-15011(11)/85/2024), which covers the waiver for new drug approval (Chapter X) and for clinical trial permission (Chapter V).
- **EU expert sign-off (Module 1.4).** For EU and Swiss projects, a qualified expert reviews each placed overview (2.3, 2.4, 2.5) and signs; the declaration (background, relationship to the applicant, and the duties in Article 12 and Annex I of Directive 2001/83/EC) is placed in 1.4.1, 1.4.2 or 1.4.3. An expert cannot sign while the overview has claim errors, and a replaced overview puts the declaration out of date. Fictional experts are provided, and in classroom mode a classmate or the instructor can be added as the expert. Rules M2-12 (High, no current declaration) and M2-13 (Medium, an expert not qualified for the area or with no relationship declared).
- **Missions 33, 34, 35 and 37:** the QbR QOS for Talmisartan tablets; Selvanta's 2.3 and 2.5 without a comparative efficacy study; the EU expert sign-off for 2.3, 2.4 and 2.5; and the India section on the local trial waiver. Worked examples for each.

**Module 2 Summary Writer (Phase 6E): lifecycle and connections.**
- **After a change.** A sequence started from a Variations Classifier change package (or carrying new Module 3 to 5 leaves) shows which Module 2 parts it touches: a new drug product site touches 2.3.P.3, 2.3.P.8 and 2.3.A. A source whose Module 3 leaf is replaced follows the new document (manufacturers, shelf life, strengths), so the fields linked to the old value go out of date until they are updated.
- **After new data.** Data cuts of a study's outputs (HRP-303, the open-label extension, at 26 and 52 weeks) can be applied in Study data; the fields that change go stale, and the banner lists 2.7.4, 2.5.5 and 2.5.6.3.
- **Replacing a summary.** Placing a Module 2 document over one from an earlier sequence replaces it; the new version must say what changed (a change summary at the top, or in the EU and Switzerland a tracked-changes copy). Rule M2-14 (Medium). An EU expert declaration goes out of date with the old version (M2-12). Typed clinical results now get the same "insert it from its source" warning as typed Module 3 values.
- **M4Q(R2) what-if.** The QOS written in the Module 2 tab is shown re-cut into the R2 layout, heading by heading, with 2.3.5.1 drafted from the sequences that change quality documents and their change summaries.
- **The Ostrevia journey.** The Module 2 tab of an Ostrevia US NDA project downloads a hand-off (`ectd-dossier-builder/module2-handoff`) for step 9 of the pharmolecule journey, "Write the Module 2 summaries": 2.2, 2.3, 2.5 and 2.7.1 to 2.7.6 placed, no claim errors, nothing typed or out of date, the 2.5.6 table in line with the label, the ISS and ISE in 5.3.5.3, and VERDANT-1 (45 of 324 planned) from the learner's own analysis package. "File the NDA" now needs that step first.
- **Module 2 writer badge.** A separate badge (missions 26 to 30 and lessons 11 and 12 at 80% or more) with an M2- verification code and a passport record for the Skills Passport. The completion certificate is unchanged.
- **Lesson 12, "Writing claims a reviewer can trust"**, with a sort-the-claims exercise and a quiz, and 30 Module 2 questions in the quiz bank.
- **Phase 7 missions.** 38: answer FDA's information request in Module 2 (the thrombosis cases, the 2.7.4 tables, the Benefit-Risk Framework and the 2.3.P.8 shelf life) and publish the amendment. 39: complete and correct the translator's Japanese 2.5 (two headings missing, two figures changed) and file it in Japanese. 40: answer the Subject Expert Committee's waiver question in 2.5.IN, add the regulatory status in 1.5 and complete the briefing material. 41: route a new drug not approved anywhere to the IND Division. Lesson 13, "Answering the agency, in its own format", and 12 more quiz-bank questions. The Module 2 writer badge is awarded with distinction when missions 38 to 41 and lesson 13 are at 80% or more; the distinction is part of the verified basis and shows in the Skills Passport. All four missions can be assigned in classroom mode.
- **Missions 31 and 32:** update 2.7.4 after the 52-week data cut and replace it in the 120-day safety update; update the QOS after a new manufacturing site from a change package and replace it in a prior approval supplement. All Module 2 missions (26 to 37) can be assigned in classroom mode; the classroom server needed no change, since it accepts mission numbers up to 99.

**Phase 7A: links and the consistency matrix.**
- **Link map.** Every Module 2 document lists its links (each linked value and each cross-reference in the text) with the target leaf, the named destination in the target PDF (for a study report, its output tables, protocol and key results) and a status: works, value out of date, target replaced since, destination missing, target missing or deleted.
- **Four link rules:** M2-15 (Medium) a destination missing from the target document; M2-16 (Low) a target replaced after the summary was placed; M2-17 (Low) a 2.7.3 efficacy claim linking outside Module 5; M2-18 (Low) a 2.5 that does not link to the 2.7 summaries it interprets. 137 rules in all.
- **Module 2 in the consistency matrix.** The Consistency tab shows every value the placed Module 2 documents quote, linked or typed, beside its source in Module 3, 4 or 5, with one column per Module 2 document; a value that differs or is out of date is flagged.

**Phase 7B: benefit-risk extras, smaller checks and the label.**
- **2.5.6 table:** an absolute difference column (product against comparator, dose by dose), and a value tree drawn from the rows (the decision, key benefits, key risks, each with its difference).
- **Frequency bands:** each key risk's rate, dose by dose, must fall in the same band as the label's (very common, common, uncommon, rare, very rare); a different band is a C9 warning.
- **References:** each reference in 2.5.7 and 2.7.5 needs its copy in 5.4, or a collective literature references document (rule M2-19, Low; 138 rules in all).
- **Exposure totals:** a total across named studies ("93 participants in total across VERDANT-1 and VERDANT-2") must equal the sum of the studies' exposure tables (C5).
- **Rounding rule:** each Module 2 document states how inserted values are rounded (as in the source, one decimal or whole numbers). A field inserted under the rule is current while it equals the source rounded the same way, and typed results rounded the same way pass.
- **Label follow-through:** after a new data cut, the Module 2 tab lists the adverse events that are new or moved band since the previous cut, each with a labelling signal file (`pv-app/labelling-signal`) that the Labelling Workbench loads on its Changes tab to start the label change.

**Phase 7C: QC, review and approval, and the content library.**
- **QC source verification.** For each Module 2 document, every number is listed with how it got there (linked or typed), its source (leaf, table and row), the source value and a result: pass, fail (with the checker's reason) or to check by hand. Download it as HTML or CSV, with a column for the QC initials.
- **Review and approval.** Each document goes draft, in review, in QC, awaiting approval, approved. Every step is signed with the full name typed twice, the meaning of the signature, the time and a hash of the content signed; reviewers' comments must be resolved, QC cannot pass with a failing number or a claim error, and the author cannot approve their own document. Any edit after a signature sends the document back to draft. Every action goes into a hash-chained audit trail (checked for changes, downloadable as CSV), in the style of 21 CFR Part 11. Once a project uses the workflow, placing a version that is not the approved one is M2-20 (Low).
- **Content library.** Approved text blocks (for Ostrevia: the indication, the mechanism, the key safety statement and the VERDANT design; for Glyvantra: the indication) are inserted where needed and remember the version they took. A newer version in the library, or a local edit of the reused text, is flagged (B1, rule M2-21, Low; 140 rules in all), with an update button.

**Phase 7D: agency questions, safety tables, structured methods and Japan.**
- **Answering agency questions.** The Module 2 tab lists the review's questions with the Module 2 headings each one touches. Once the review clock runs, Module 2 questions can be raised, labelled by region (an FDA information request, an EU Day 120 list of questions, a PMDA inquiry). Ostrevia has four: the deep vein thrombosis cases at the HRP-303 52-week cut, the 2.7.4 tables, a structured benefit-risk and the shelf life in 2.3.P.8 (plus the committee's waiver question for India). Talmisartan has three (the dissolution criterion, the d90 limit and the fed bioequivalence CIs in 2.7.1), Selvanta three (the acidic charge variants in 2.3.SIM, immunogenicity in 2.5.5, the shelf life) and Glyvantra two (the HbA1c result in 2.7.3, the cardiovascular events in 2.7.4). A question is met when the updated summary, placed after it was raised, says what it asks for; the review simulator resolves it, the response letter quotes the new text, and a response sequence that leaves one open is M2-23 (Medium).
- **Generated safety tables for 2.7.4.** From a safety pool: the extent of exposure by duration (2.7.4.1) and the treatment-emergent adverse events by system class and preferred term (2.7.4.2), with every number a linked field to the pool, so a new data cut makes the table out of date until it is generated again.
- **Structured benefit-risk.** In 2.5.6.4, FDA's Benefit-Risk Framework for the US (Analysis of Condition, Current Treatment Options, Benefit, Risk and Risk Management, Conclusions, each with its evidence and uncertainties and its conclusions and reasons; final guidance, October 2023), or PrOACT-URL for the EU and the others (EMA Benefit-Risk Methodology Project), with the alternatives, the effects table and the value tree filled from the 2.5.6 rows. Start it from the 2.5 text, download it as HTML; a started framework with gaps is M2-22 (Low).
- **Structured quality data.** For 2.3: every Module 3 value as a data element with its place under the M4Q(R2) draft (in the spirit of FDA's PQ/CMC structured data; the export is this app's JSON, not the HL7 FHIR format), and a risk view of the critical quality attributes scored severity × occurrence × detectability and tied to their controls, in the way FDA's KASA assessment works. A high-risk attribute the QOS does not discuss, or one with no control, is K1 (M2-26, Low).
- **Japan's Module 2.** For a Japan project each heading has its Japanese text beside the English (sample fictional translations for 2.2, every 2.5 heading, the key 2.3 headings and 2.7.4, and the Japanese heading titles). The checker requires Japanese for each written heading (J1, M2-24, High) and the same linked values and numbers with units in both (J2, M2-25, High). The English-language trial of the MHLW notice of 6 September 2024 (a foreign company with no office in Japan, certain product categories, after consulting PMDA) can be chosen per document with its conditions (J3). A placed Module 2 is filed as Japanese or English accordingly. 145 rules in all.

- **India: which CDSCO division.** The India settings ask whether the drug is approved in any country and, if not, whether phase III global clinical trials with Indian subjects support it. Under CDSCO's circular of 10 August 2026 (F. No. ND-11011(13)/2/2026-eoffice), such an application to import and market a new drug goes to the IND Division at CDSCO (HQ), New Delhi: the generated covering letter is addressed there, and rule IN-13 (Medium) flags a missing status or a covering letter that is not (146 rules in all).
- **India: the Subject Expert Committee.** For an India project, a briefing panel lists the material a CDSCO division prepares for the Subject Expert Committee (paraphrased from CDSCO's draft guidance on SEC procedures) with where each part comes from in the dossier (2.5.1, 2.4 and 2.6, 2.7.3 and 2.7.4, the adverse event table, 2.5.6.4, the protocols, Module 1 sections 1.3 and 1.5, 2.5.IN and 2.5.7) and whether it is ready. Ostrevia gets a committee question on the local trial waiver, answered when 2.5.IN placed in a query response passes C17.

**Region comparison.** The same Module 1 items side by side for the US, EU, Japan, India, Canada and Switzerland; "Where does it go?" and "One document, six regions" exercises; and a CTD to ASEAN ACTD conversion exercise.

**Quiz bank.** Over 120 RAC-style questions tied to every lesson and mission (the written bank plus every lesson quiz, mission quiz and lifecycle drill): practice by topic, or a 30-question, 40-minute mock exam with a topic breakdown.

**Exports.** A zipped eCTD folder per sequence or for every published sequence, with the backbone XML (or the v4.0 submission unit) and watermarked stub PDFs whose checksums match the backbone; plus the project file, the validation report and the planning CSVs.

**Certificate.** A completion certificate PDF, labelled as a portfolio exercise and not an accreditation, once every lesson, every mission, the mock exam and the region comparison exercises are passed (with distinction for 8 or more missions at expert level), with a verification code and a record of results. A statement of progress is available at any time.

**Classroom mode (optional).** An instructor creates a class and shares a join code; students join, start assigned missions with deadlines, and submit their project files; the instructor sees scores and validation results, re-scores each submission in their own browser, comments, and sees a leaderboard; optional email reminders go out through Brevo. It runs on a Cloudflare Worker and a D1 database from the `worker/` folder: add two Cloudflare secrets to the repository and run the "Deploy classroom server" action, which deploys it and rebuilds the site with it built in (see [worker/README.md](worker/README.md)). Without it, the app stays fully browser-only.

**Progress.** Career levels (Associate, Specialist, Senior Specialist, Lead), ten badges, strengths and weak areas, and mission and lesson history.

**Change packages from the Variations Classifier.** The [Variations Classifier](https://github.com/randomthingsonlineatsk-cloud/variations-classifier), a separate app, classifies post-approval changes and exports a `change-package.json`. On the Sequences tab, **Import change package** starts a draft sequence of the right submission type, uses the package's cover letter, and lists the leaves to add with their operations as a to-do list. Packages come for the US, EU, India, Canada (Level III notices, notifiable changes, SNDS and SANDS), Switzerland (Type IA to II), Japan (partial change applications and change plans) and China (supplementary applications, filings and report changes); the classroom server also hosts that app's classes under `/vc/v1`.

**Labelling packages from the Labelling Workbench.** The [Labelling Workbench](https://github.com/randomthingsonlineatsk-cloud/labelling-workbench) exports a `labelling-package.json`. On the Sequences tab, **Import labelling package** adds the labels to the draft sequence (or starts one of the package's submission type) in the Module 1 labelling node of their region: US 1.14, EU 1.3.1 (one combined product information document), India 1.3, Canada and Switzerland 1.3.1 and 1.3.2, and Japan 1.8 (the Workbench's insert is an English practice text, so the import warns that Japan expects Module 1 in Japanese).

**IND packages from the Clinical Trial Simulator.** The [Clinical Trial Simulator](https://github.com/randomthingsonlineatsk-cloud/clinical-trial-simulator) exports an `ind-package.json` from its US IND step. In a US project, **Import IND package** on the Sequences tab places the initial IND (21 CFR 312.23) in the draft sequence, or in a new original application: Forms FDA 1571, 1572 and 3674 in 1.1, the cover letter in 1.2, the general investigational plan in 1.20, the investigator's brochure in 1.14.4.1, the investigational labels in 1.14.4.2, the quality and nonclinical summaries in 2.3 and 2.4, and the protocol in 5.3.3.1 (healthy volunteers) or 5.3.3.2 (patients). It warns if the project is not an IND.

**Investigator's Brochures from the Protocol Builder.** The [Protocol Builder](https://github.com/randomthingsonlineatsk-cloud/protocol-builder)'s Brochure Output tab exports an IB file (`protocol-builder/ib`). In a US project, **Import IB file** on the Sequences tab places it in 1.14.4.1 (21 CFR 312.23(a)(5)). A new edition replaces the IB leaf that is current there, so the lifecycle shows edition 3 replaced by edition 4; otherwise it is a new leaf. It goes into the selected draft sequence, or into a new IND amendment. It warns when the IB still has high findings or when the protocol cites a different edition.

**Periodic safety reports from the Aggregate Report Planner.** The [Aggregate Report Planner](https://github.com/randomthingsonlineatsk-cloud/aggregate-report-planner) exports a report file (`aggregate-planner/report`) from any report. **Import report file** on the Sequences tab places it as a new document: a US PADER or PBRER in 5.3.6 of a periodic safety report sequence, a US DSUR in 1.13.15 of an IND annual report, an EU PSUR in 5.3.6 of a PSUR sequence. An EU DSUR (CTIS) and an India PSUR (CDSCO portal) are refused with the reason; a report that is not signed off or still has high findings is placed with a warning.

**Clinical study reports from the CSR & Narrative Studio.** The [CSR & Narrative Studio](https://github.com/randomthingsonlineatsk-cloud/csr-narrative-studio) exports a report for Module 5.3.5.1 (`csr-studio/ectd-5-3-5`, JSON): seven documents split as eCTD granularity expects: the synopsis, the report body, the section 14 tables, the protocol and amendments (16.1.1), signatures (16.1.5), statistical methods (16.1.9) and adverse event listings (16.2.7). On the Sequences tab, **Import clinical study report** places the seven documents in 5.3.5.1 of the selected draft sequence (or a new one), each tagged with the study ID and its ICH study tagging file tag (synopsis, study-report-body, protocol-or-amendment, signatures-investigators, statistical-methods-interim-analysis-plan, adverse-event-listings; the full set of E3 16.x tags is available), so a US project builds the study tagging file. A report that is not yet approved is placed with a warning.

**eCTD v4.0 for the US and EU, and the v4.0 Migration Lab.** A new US application or EU centralised MAA can be built in v3.2.2 or v4.0. A v4.0 unit is written as `submissionunit.xml` and `sha256.txt` with contexts of use and keywords; in the EU, Module 1 is one `m1` folder with country and language keywords, under an `ema…` top folder, and the unit, application, procedure, territory and authority codes are EMA's published ones (codes the guidance does not show are written with a TRAINING code system and a comment saying so). The **v4.0 Migration Lab** tab on a US or EU centralised v3.2.2 project plans forward compatibility: it lists every current leaf with its v4.0 context of use, keywords (study, document type from the file tag, sender-defined substance, product and indication, EU country and language) and path, flags what blocks the move (MIG-01 to MIG-09: missing study IDs, invalid file tags, duplicate titles, clashing EU Module 1 file names, open drafts, non-centralised EU procedures), scores readiness, downloads the inventory as CSV, and creates a new v4.0 project with the published sequences kept read-only as v3.2.2 history and the first unit numbered as the next whole number, carrying the last v3.2.2 sequence. Replacing a v3.2.2 leaf from v4.0 writes a leaf reference. Validation rule V4-03 checks the forward-compatibility numbering. Lesson 8 teaches the move.

**ICH M4Q(R2) what-if.** Every project has an M4Q(R2) what-if tab. ICH M4Q(R2), the revised CTD quality structure, is a Step 2 draft (endorsed 14 May 2025; consultation closed March 2026; Step 4 targeted June 2027 in the ICH work plan of July 2026), so nothing is changed and no region accepts R2 dossiers yet. The tab lists every current Module 2.3 and Module 3 document, and as a preview the product's library documents not placed yet (with a Place it button; decoys are left out, and in a standard or expert mission the preview opens only after submission so it does not give away the placements), with the R2 places each would go to: moved as it is, split between the core quality information in 2.3 and the supporting data in Module 3, rewritten (the Quality Overall Summary and 3.2.P.2 Pharmaceutical Development become 2.3.2 and 2.3.4), or with no place in the draft (3.2.R). Learners write the new R2 content that has no R1 heading: the quality target product profile (2.3.2.1, with CQAs ticked), the overall control strategy representation (2.3.2.3: material, process and in-process controls and the specification for each CQA), a change summary built from the dossier's own sequences (2.3.5.1), established conditions with reporting categories (2.3.5.2) and change management protocols (2.3.5.3). Drafts start from the product's facts as suggestions, are saved with the project, and are checked (a CQA controlled only by end-product testing is flagged). A material-by-material view shows each R2 material (DS, SI, SM, RM, EX, RS, IM, DP, PI, MD, AP, FA), its Description, Manufacture, Control and Storage parts, what goes in each and which of the dossier's documents feed it. The mapping and the drafts download as CSV, and the drafts as a printable HTML page. Module 3 in R2 is organised by material (3.2.DS, 3.2.DP, 3.2.AP, 3.2.FA, 3.2.IM and others) in the Description, Manufacture, Control, Storage pattern. The mapping is the app's own, drawn from the section descriptions in the draft; ICH publishes its own mapping for real work. Lesson 9 and three quiz questions explain it.

**Project files.** Export and import as JSON. Every project and attempt carries a user ID and class ID, so classroom mode (Phase 4) needs no migration.


## How it works

The app is fully static. There is no server and no account: projects are stored in the browser's IndexedDB, and the project file is the way to move work between devices or hand it to a mentor. Classroom mode is the one exception, and it is opt-in: it talks to the small API in `worker/`.

Content lives in data files so it can grow without code changes:

| File | What it holds |
| --- | --- |
| `src/data/ctd-tree.json` | ICH Modules 2–5 headings, element names and folder names |
| `src/data/us-m1.json` | US Module 1 headings, submission types, forms and checklists |
| `src/data/eu-m1.json` | EU Module 1 headings, folders, envelope values and checklists |
| `src/data/jp-m1.json` | Japan Module 1 headings (English and Japanese), controlled vocabulary codes and checklists |
| `src/data/in-m1.json` | India Module 1 headings, forms and checklists |
| `src/data/ca-m1.json` | Canada Module 1 headings, transaction values and checklists |
| `src/data/ch-m1.json` | Swiss Module 1 headings, folders, envelope values and checklists |
| `src/data/compare.json` | Module 1 items across six regions, and the CTD to ACTD map |
| `src/data/quizbank.json` | The written quiz bank, by topic, linked to lessons and missions |
| `src/data/review.json` | Gateway stages, review clocks and product weaknesses for the review simulator |
| `src/data/consistency.json` | Facts compared across modules and the headings that state them |
| `src/data/drills.json` | Lifecycle drills |
| `src/data/products/*.json` | The fictional products, their facts and document libraries |
| `src/data/rules.json` | Validation rule library and required headings |
| `src/data/missions.json` | Mission briefs, steps, hints and checks |
| `src/data/lessons.json` | Lesson text and quizzes |
| `src/data/ectd-status.json` | Where eCTD v3.2.2 and v4.0 stand by region (dated) |
| `src/data/glossary.json` | Glossary terms |

The engine (`src/engine/`) is plain JavaScript with no UI dependencies: `tree.js` (heading index and paths), `model.js` (project model and lifecycle state), `ops.js` (placement, fixes, publishing), `validate.js` (rule engine), `backbone.js` (XML and checksums), `stf.js` (study tagging files), `v4.js` and `sha256.js` (eCTD v4.0 submission unit and checksums), `review.js` (gateway, clock and questions), `planning.js` (content plan, critical path, trackers, reuse), `compare.js` (region comparison), `quiz.js` (quiz bank), `certpdf.js` (certificate), `zipexport.js` (zipped folders), `classroom.js` (classroom client), `regiondocs.js` (generated regional Module 1 documents), `consistency.js` (cross-module QC), `progress.js` (levels and badges), `pdfgen.js` and `pdfmeta.js` (stub PDFs, loaded only when a PDF is built), `report.js` (validation report), `missions.js` (seeds and scoring), `db.js` (IndexedDB) and `io.js` (export and import).

## Run it locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine and mission tests
node tests/pdf-sample.mjs out/   # write sample stub PDFs to inspect
npm run build      # production build in dist/
npm run preview    # serve the build at http://localhost:4173
```

## Publish to GitHub Pages

The build uses relative paths, so it works from `https://<user>.github.io/<repo>/` without configuration.

1. Create a public repository, for example `ectd-dossier-builder`, under your account and push this source to `main`.
2. Build locally: `npm run build`.
3. Push the contents of `dist/` to a `gh-pages` branch, for example with `npx gh-pages -d dist --dotfiles`.
4. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, and select `gh-pages` / root.

The site appears at `https://<user>.github.io/ectd-dossier-builder/` after a minute or two. Repeat steps 2 and 3 for each update.

## Accessibility

Every drag-and-drop action has a keyboard path, tree headings are reachable with Tab and arrow keys, status is never shown by colour alone (dots have outlines and labels, severities have words), and the layout works from phone width up, in light and dark themes.

## Sources for the status table

- PMDA eCTD v4.0 mandate guide — meddeviceguide.com
- ProductLife Group, global eCTD v4.0 adoption
- EMA eSubmission, EU eCTD v4.0 validation criteria
- GMP-Compliance, Swissmedic eCTD v4.0
- Freyr, India and SUGAM
- FDA, Electronic Common Technical Document (eCTD) v4.0 (new applications since 16 September 2024; forward compatibility since 16 October 2026): https://www.fda.gov/drugs/electronic-submissions-cder/electronic-common-technical-document-ectd-v40
- FDA, eCTD v4.0 Technical Conformance Guide, revision 1.5, section 2.1 (forward compatibility rules), via https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v40-and-regional-m1
- EMA, EU eCTD v4.0 Practical Guidance v1 and the eCTD v4.0 roadmap: https://www.ema.europa.eu/en/documents/other/ectd-v40-eursnext-roadmap_en.pdf

## Sources for the Phase 3 packs

- PMDA, eCTD v4.0 implementation guide and Japanese Module 1 code lists (pmda.go.jp)
- Japan Generic Medicines Association, CTD Module 1 structure (jga.gr.jp)
- CDSCO, draft guidance on procedures for evaluation of applications by the Subject Expert Committees, and draft policy on vaccine approval (CTD in five modules)
- CDSCO, Circular F. No. ND-11011(13)/2/2026-eoffice (10 August 2026) on applications for new drugs not approved anywhere, with phase III global clinical trials including Indian subjects
- New Drugs and Clinical Trials Rules, 2019 (G.S.R. 227(E), 19 March 2019), Second Schedule
- CDSCO, Guidance for Industry (Biologicals): Doc. Nos. CT/032024, MA/032024 and QI/032024, version 1.2
- DCGI, Order under Rule 101 of the New Drugs and Clinical Trials Rules, 2019 specifying names of countries (File No. DC-DT-15011(11)/85/2024, 7 August 2024)
- CDSCO, guidance on the CTD format for India, and the New Drugs and Clinical Trials Rules, 2019 (Forms CT-18 and CT-21, Rule 101, the Sixth Schedule)
- EU eCTD harmonised technical guidance (technical validation and resubmission with the same sequence number)
- FDA, eCTD Module 1 backbone specification and comprehensive table of contents; 21 CFR 314.65 (withdrawal without prejudice to refiling)
- Health Canada, guidance on organization and document placement for Canadian Module 1
- Swissmedic, Swiss Module 1 specification for eCTD, version 1.6
- ASEAN, Common Technical Dossier: organization of the dossier

The review clocks are simplified teaching models of the public procedures, not a statement of any agency's current timelines.

## Licence

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). If you reuse or adapt this code, keep the NOTICE file so the author stays credited.

Built by **Khan Gulrez Shagufa Fazal Ahmed** · ORCID [0009-0009-6195-0329](https://orcid.org/0009-0009-6195-0329)
