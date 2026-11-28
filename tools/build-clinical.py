# Builds src/data/clinical/<study>.json from the CSR & Narrative Studio's bundled study files:
# the study outputs (from the TLF Programming Lab's reference programs, without the datasets) and
# the protocol facts (from the Protocol Builder project). Run: python3 tools/build-clinical.py <csr-studio data dir>
import json, sys, os
src = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'clinical')
for study, f in [('HRP-301', 'hrp-301'), ('GLV-12-301', 'glv-12-301')]:
    o = json.load(open(os.path.join(src, f + '.json')))
    p = json.load(open(os.path.join(src, 'protocol-' + f + '.json')))['project']['versions'][0]['data']
    outputs = [x for x in o['outputs'] if x['kind'] != 'dataset']
    for x in outputs:
        if x['kind'] == 'figure': x.pop('frame', None)
    t = p['title']
    proto = {
        'title': t.get('Full Title'), 'acronym': t.get('Trial Acronym'), 'id': t.get('Sponsor Protocol Identifier'),
        'phase': t.get('Trial Phase'), 'nct': (t.get('NCT Number') or '').replace(' (fictional)', ''),
        'population': p['design'].get('Population Diagnosis or Condition'), 'control': p['design'].get('Control Description'),
        'randomisation': p['design'].get('Randomisation Type'), 'facts': p['facts'],
        'arms': [{'name': a['name'], 'intervention': a['intervention'], 'ratio': a.get('ratio')} for a in p['arms']],
        'endpoints': [{'level': e['level'], 'text': e['text']} for e in p['endpoints']],
        'interventions': [f"{i['name']}: {i['dose']}" for i in p.get('interventions', [])],
    }
    data = {'format': 'ectd-dossier-builder/clinical-study', 'schema': 1, 'study': study, 'title': o['title'], 'short': o.get('short'),
            'groups': o['groups'], 'source': o.get('source'), 'protocol': proto, 'outputs': outputs}
    json.dump(data, open(os.path.join(out, f + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(study, len(outputs), os.path.getsize(os.path.join(out, f + '.json')))
