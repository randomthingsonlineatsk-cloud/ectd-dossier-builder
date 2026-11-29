// Japan's Module 2 (Phase 7D): Module 2 is written in Japanese for PMDA, with the English kept
// alongside while it is translated. Since the MHLW notice of 6 September 2024, a trial lets a
// foreign company with no office in Japan submit the whole application in English for certain
// products, after consulting PMDA. Checks: J1 a heading with no Japanese, J2 linked values or
// numbers that differ between the two versions, J3 the English trial chosen without its conditions.
import d7 from '../data/m2-7d.json' with { type: 'json' };
import { renderText, plainOf, fieldsIn, headingsFor } from './module2.js';

export const JA = d7.japan;
export const jaTitle = (code) => JA.titles[code] ?? JA.titles[code.split('.').slice(0, 3).join('.')] ?? null;
export const sampleFor = (code) => JA.samples[code] ?? null;
/** The language a Japanese Module 2 document is filed in. */
export const jpLanguage = (doc) => (doc.jp?.english ? 'en' : 'ja');
export const trialOk = (doc) => JA.englishTrial.conditions.every((c) => doc.jp?.conditions?.[c.id]);

// Numbers that must match in both versions: those with a unit (%, mg, weeks), and every linked field.
// "16 weeks", "52-week", "Week 16" and 「16週」「第16週」 all count as 16 weeks.
const UNIT = /(\d+(?:\.\d+)?)\s*-?\s*(%|mg|weeks?|週)|\bWeek\s+(\d+)/g;
const unitNumbers = (t) => [...plainOf(t ?? '').matchAll(UNIT)].map((m) => (m[3] ? `${m[3]} weeks` : `${m[1]} ${/^(weeks?|週)$/.test(m[2]) ? 'weeks' : m[2]}`)).sort();
const fieldList = (t) => fieldsIn(t ?? '').map((f) => `${f.id}=${f.value}`).sort();
const diff = (a, b) => { const left = [...a], out = []; for (const x of b) { const i = left.indexOf(x); if (i >= 0) left.splice(i, 1); else out.push(`+${x}`); } return [...left.map((x) => `-${x}`), ...out]; };

/** The Japanese checks for a Module 2 document of a Japan project. */
export function japanFindings(project, doc) {
  if (project.region !== 'JP') return [];
  const f = [];
  const add = (code, heading, message) => f.push({ code, heading, severity: 'error', message });
  if (doc.jp?.english) {
    if (!trialOk(doc)) add('J3', null, `English filing chosen, but not every condition of the English-language trial is confirmed: ${JA.englishTrial.conditions.filter((c) => !doc.jp?.conditions?.[c.id]).map((c) => c.label.replace(/\.$/, '').replace(/^The /, 'the ')).join('; ')}.`);
    return f;
  }
  for (const h of headingsFor(project, doc.code)) {
    const sec = doc.sections[h.code]; if (!sec || sec.na) continue;
    const en = sec.text ?? '', ja = sec.ja ?? '';
    if (!renderText(en).trim()) continue;
    if (!renderText(ja).trim()) { add('J1', h.code, `${jaTitle(h.code) ?? h.title} (${h.code}) has no Japanese text. Module 2 is filed in Japanese.`); continue; }
    const d1 = diff(fieldList(en), fieldList(ja));
    if (d1.length) add('J2', h.code, `The linked values differ between the English and the Japanese: ${d1.slice(0, 4).map((x) => (x.startsWith('-') ? `missing in Japanese ${x.slice(1)}` : `only in Japanese ${x.slice(1)}`)).join('; ')}.`);
    const d2 = diff(unitNumbers(en), unitNumbers(ja));
    if (d2.length) add('J2', h.code, `The numbers differ between the English and the Japanese: ${d2.slice(0, 4).map((x) => (x.startsWith('-') ? `${x.slice(1)} only in English` : `${x.slice(1)} only in Japanese`)).join('; ')}.`);
  }
  return f;
}
/** How much of the document is translated. */
export function translated(project, doc) {
  const hs = headingsFor(project, doc.code).filter((h) => !doc.sections[h.code]?.na && renderText(doc.sections[h.code]?.text ?? '').trim());
  return { done: hs.filter((h) => renderText(doc.sections[h.code]?.ja ?? '').trim()).length, total: hs.length };
}
