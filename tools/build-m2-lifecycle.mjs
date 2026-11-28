// Builds src/data/m2-lifecycle.json: the 2.7.4 written at HRP-303's 26-week data cut (mission 31),
// and its update at 52 weeks. Run: node tools/build-m2-lifecycle.mjs
import { writeFileSync } from 'node:fs';
import { createProject } from '../src/engine/model.js';
import { sources } from '../src/engine/module2.js';
import { applyDataCut } from '../src/engine/lifecycle2.js';

const make = (cut) => { const p = createProject({ name: 'x', productId: 'nce-tablet', region: 'US', appType: 'nda', user: { id: 'u' } }); applyDataCut(p, 'HRP-303', cut); return p; };
const tok = (p) => { const src = sources(p); return (t) => t.replace(/\{\{([^}]+)\}\}/g, (_, id) => { const s = src.find((x) => x.id === id); if (!s) throw new Error(`No source ${id}`); return `⟦${s.id}=${s.value}⟧`; }); };
const map = (f, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
const base = (weeks) => ({
  '2.7.4.1': `The safety database is VERDANT-1, VERDANT-2 and the open-label extension HRP-303, here at its ${weeks}-week data cut. In HRP-303, {{HRP-303.T6.1.2.0}} participants took lumiravostat, for {{HRP-303.T6.3.2.0}} participant-years.`,
  '2.7.4.2': `In HRP-303 at the ${weeks}-week data cut, {{HRP-303.T2.0.1.1}}% of participants on 25 mg and {{HRP-303.T2.0.0.1}}% on 10 mg had at least one treatment-emergent adverse event. In HRP-303, herpes zoster was reported in {{HRP-303.T2.3.1.1}}% on 25 mg and {{HRP-303.T2.3.0.1}}% on 10 mg.`,
  '2.7.4.3': 'No clinically important laboratory changes were seen apart from those expected from the mechanism.',
  '2.7.4.4': 'Vital signs did not change with treatment.',
  '2.7.4.5': 'Few participants were aged 65 or older; no other special group was studied.',
});
const w26 = map(tok(make('wk26')), base(26));
const w52 = map(tok(make('wk52')), { ...base(52), '2.7.4.2': `${base(52)['2.7.4.2']} One participant on 25 mg had a deep vein thrombosis in HRP-303, a class risk already in the label.` });
writeFileSync(new URL('../src/data/m2-lifecycle.json', import.meta.url), `${JSON.stringify({
  _about: 'Mission 31: 2.7.4 at the 26-week data cut of HRP-303, and the worked update at 52 weeks. Built by tools/build-m2-lifecycle.mjs; fictional.',
  s274wk26: w26, s274wk52: w52,
  changeSummary: 'Updated for the 52-week data cut of HRP-303: exposure and adverse event rates in 2.7.4.1 and 2.7.4.2, and one deep vein thrombosis added.',
}, null, 1)}\n`);
console.log('ok');
