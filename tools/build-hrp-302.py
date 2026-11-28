# Builds src/data/clinical/hrp-302.json: a fictional first cohort of VERDANT-2 (48 of 324 planned,
# 16 per arm), in the same table layout as VERDANT-1's TLF outputs. Every percentage, difference,
# confidence interval and p-value is computed here from the counts.
# Run: python3 tools/build-hrp-302.py
import json, os, math, copy
from math import comb

here = os.path.dirname(__file__)
data = os.path.join(here, '..', 'src', 'data', 'clinical')
ref = json.load(open(os.path.join(data, 'hrp-301.json')))
G = ['Placebo', 'Lumiravostat 10 mg', 'Lumiravostat 25 mg']
N = {'Placebo': 16, 'Lumiravostat 10 mg': 16, 'Lumiravostat 25 mg': 16}
TOT = sum(N.values())

def r(v, d=1):
    return f"{math.floor(v * 10 ** d + 0.5 + 1e-9) / 10 ** d:.{d}f}"
def npct(n, d):
    return '0' if n == 0 else f"{n} ({r(100 * n / d)})"
def fisher(a, n1, c, n2):
    # two-sided Fisher's exact test for a/n1 against c/n2
    m, t = a + c, n1 + n2
    p = lambda k: comb(n1, k) * comb(n2, m - k) / comb(t, m)
    obs = p(a)
    return min(1.0, sum(p(k) for k in range(max(0, m - n2), min(n1, m) + 1) if p(k) <= obs * (1 + 1e-7)))
def diff(a, n1, c, n2):
    p1, p0 = a / n1, c / n2
    se = math.sqrt(p1 * (1 - p1) / n1 + p0 * (1 - p0) / n2)
    d = 100 * (p1 - p0)
    return f"{r(d)} ({r(d - 196 * se)}, {r(d + 196 * se)})", f"{fisher(a, n1, c, n2):.3f}"
cell = lambda t: {'text': t}
def row(label, cells, indent=None):
    x = {'label': label, 'cells': [cell(c) for c in cells]}
    if indent is not None: x['indent'] = indent
    return x
head_n = [f"{g} (N={N[g]})" for g in G] + [f"Total (N={TOT})"]

def binary(resp, missing, name):
    rows = [row('N', [str(N[g]) for g in G]), row(f'{name}, n (%)', [npct(resp[g], N[g]) for g in G]),
            row('Missing, imputed as non-response, n', [str(missing[g]) for g in G])]
    ds = [diff(resp[g], N[g], resp['Placebo'], N['Placebo']) for g in G[1:]]
    rows.append(row('Difference from placebo, % (95% CI)', [''] + [d[0] for d in ds]))
    rows.append(row("p-value (Fisher's exact test)", [''] + [d[1] for d in ds]))
    return rows

out = []
def output(oid, src_id, rows, head):
    o = copy.deepcopy(next(x for x in ref['outputs'] if x['id'] == src_id))
    o['kind'] = 'table'
    o.pop('frame', None); o.pop('shell', None)
    o['display']['head'] = head
    o['display']['rows'] = rows
    o['display']['footnotes'] = ['Fictional first cohort of VERDANT-2 (48 of 324 planned), for training.']
    out.append(o)

# Table 14.1.2 demographics
ages = {'Placebo': ('43.8 (12.91)', '44.5', '21, 66'), 'Lumiravostat 10 mg': ('46.1 (14.02)', '47.0', '19, 71'), 'Lumiravostat 25 mg': ('44.7 (13.37)', '46.5', '22, 69')}
old = {'Placebo': 1, 'Lumiravostat 10 mg': 2, 'Lumiravostat 25 mg': 1}
fem = {'Placebo': 9, 'Lumiravostat 10 mg': 8, 'Lumiravostat 25 mg': 10}
t = lambda f: [f(g) for g in G]
total = lambda d: sum(d.values())
output('T1', 'T1', [
    row('Age (years)', ['', '', '', '']), row('n', t(lambda g: str(N[g])) + [str(TOT)]),
    row('Mean (SD)', t(lambda g: ages[g][0]) + ['44.9 (13.26)']), row('Median', t(lambda g: ages[g][1]) + ['46.0']),
    row('Min, Max', t(lambda g: ages[g][2]) + ['19, 71']),
    row('Age group, n (%)', ['', '', '', '']),
    row('<65', t(lambda g: npct(N[g] - old[g], N[g])) + [npct(TOT - total(old), TOT)]),
    row('>=65', t(lambda g: npct(old[g], N[g])) + [npct(total(old), TOT)]),
    row('Sex, n (%)', ['', '', '', '']),
    row('F', t(lambda g: npct(fem[g], N[g])) + [npct(total(fem), TOT)]),
    row('M', t(lambda g: npct(N[g] - fem[g], N[g])) + [npct(TOT - total(fem), TOT)]),
], head_n)

# Table 14.3.1 adverse events: system class, then preferred terms
AE = [('Infections', [('Upper respiratory tract infection', [4, 4, 5]), ('Folliculitis', [0, 1, 1]), ('Cold sore', [1, 1, 0]), ('Herpes zoster', [0, 0, 1])]),
      ('Brain and nerves', [('Head pain', [3, 4, 4])]),
      ('Digestive system', [('Nausea', [1, 2, 3])]),
      ('Skin', [('Acne', [0, 1, 2])]),
      ('Muscles, bones and joints', [('Back pain', [1, 1, 0])])]
anyae = [9, 10, 11]
soc = {'Infections': [5, 6, 7], 'Brain and nerves': [3, 4, 4], 'Digestive system': [1, 2, 3], 'Skin': [0, 1, 2], 'Muscles, bones and joints': [1, 1, 0]}
rows = [row('Participants with at least one TEAE', [npct(anyae[i], N[g]) for i, g in enumerate(G)] + [npct(sum(anyae), TOT)])]
for s, terms in AE:
    rows.append(row(s, [npct(soc[s][i], N[g]) for i, g in enumerate(G)] + [npct(sum(soc[s]), TOT)], 0))
    for term, c in terms:
        assert all(c[i] <= soc[s][i] for i in range(3))
        rows.append(row(term, [npct(c[i], N[g]) for i, g in enumerate(G)] + [npct(sum(c), TOT)], 1))
output('T2', 'T2', rows, head_n)

# Table 14.2.1 and 14.2.2
output('T3', 'T3', binary({'Placebo': 2, 'Lumiravostat 10 mg': 5, 'Lumiravostat 25 mg': 7}, {'Placebo': 1, 'Lumiravostat 10 mg': 1, 'Lumiravostat 25 mg': 1}, 'IGA-CHE treatment success'), G)
output('T4', 'T4', binary({'Placebo': 3, 'Lumiravostat 10 mg': 6, 'Lumiravostat 25 mg': 9}, {'Placebo': 1, 'Lumiravostat 10 mg': 1, 'Lumiravostat 25 mg': 1}, 'HECSI-75 response'), G)

# Table 14.1.1 disposition
comp = {'Placebo': 15, 'Lumiravostat 10 mg': 15, 'Lumiravostat 25 mg': 14}
output('T5', 'T5', [
    row('Screened', ['', '', '', '51']), row('Screen failures', ['', '', '', '3']),
    row('Randomised', t(lambda g: str(N[g])) + [str(TOT)]),
    row('Treated', t(lambda g: npct(N[g], N[g])) + [npct(TOT, TOT)]),
    row('Completed the study', t(lambda g: npct(comp[g], N[g])) + [npct(total(comp), TOT)]),
    row('Discontinued from the study', t(lambda g: npct(N[g] - comp[g], N[g])) + [npct(TOT - total(comp), TOT)]),
    row('Primary reason for discontinuation', ['', '', '', '']),
    row('Adverse event', ['0', npct(1, 16), npct(1, 16), npct(2, TOT)]),
    row('Withdrawal by subject', [npct(1, 16), '0', npct(1, 16), npct(2, TOT)]),
], G + ['Total'])

# Table 14.3.5 exposure: days on treatment for each participant, so the summaries add up
days = {'Placebo': [112] * 15 + [41], 'Lumiravostat 10 mg': [113] * 15 + [63], 'Lumiravostat 25 mg': [111] * 14 + [35, 88]}
alld = sum(days.values(), [])
mean = lambda x: sum(x) / len(x)
sd = lambda x: math.sqrt(sum((v - mean(x)) ** 2 for v in x) / (len(x) - 1))
med = lambda x: (sorted(x)[len(x) // 2 - 1] + sorted(x)[len(x) // 2]) / 2
cat = lambda x, lo, hi: sum(1 for v in x if lo <= v <= hi)
py = lambda x: sum(x) / 365.25
c4 = lambda f: [f(days[g]) for g in G] + [f(alld)]
output('T6', 'T6', [
    row('Duration of treatment (days)', ['', '', '', '']), row('n', c4(lambda x: str(len(x)))),
    row('Mean (SD)', c4(lambda x: f"{r(mean(x))} ({r(sd(x), 2)})")), row('Median', c4(lambda x: r(med(x)))),
    row('Min, Max', c4(lambda x: f"{min(x)}, {max(x)}")),
    row('Duration category, n (%)', ['', '', '', '']),
    row('1-28 days', c4(lambda x: npct(cat(x, 1, 28), len(x)))), row('29-56 days', c4(lambda x: npct(cat(x, 29, 56), len(x)))),
    row('57-84 days', c4(lambda x: npct(cat(x, 57, 84), len(x)))), row('>84 days', c4(lambda x: npct(cat(x, 85, 999), len(x)))),
    row('Total exposure (participant-years)', c4(lambda x: r(py(x)))),
], head_n)

p = copy.deepcopy(ref['protocol'])
p.update({'title': p['title'].replace('VERDANT-1', 'VERDANT-2'), 'acronym': 'VERDANT-2', 'id': 'HRP-302', 'nct': 'NCT99930102'})
res = {'format': 'ectd-dossier-builder/clinical-study', 'schema': 1, 'study': 'HRP-302',
       'title': ref['title'].replace('VERDANT-1', 'VERDANT-2'), 'short': ref.get('short'), 'groups': G,
       'source': 'Fictional first-cohort outputs for VERDANT-2, built in the eCTD Dossier Builder (tools/build-hrp-302.py)',
       'protocol': p, 'outputs': out}
json.dump(res, open(os.path.join(data, 'hrp-302.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
for o in out:
    print(o['id'], o['title'][:40])
    for x in o['display']['rows']: print('   ', x['label'], [c['text'] for c in x['cells']])
