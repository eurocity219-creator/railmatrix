"""Bahnhöfe für die große Karte aus dem offenen Datensatz trainline-eu/stations (ODbL).
Aufruf: python3 -I scripts/build-stations.py stations.csv public/geo/stations.json public/geo/base.json"""
import csv, json, re, sys
EU = set('AT DE CH LI IT FR ES PT BE NL LU GB IE DK NO SE FI PL CZ SK HU SI HR RS BA ME MK AL GR BG RO LT LV EE TR MC UA MD'.split())
RAIL = ['sncf','db','cff','obb','trenitalia','ntv','renfe','atoc','benerail','westbahn','entur']
BUS = re.compile(r'\b(bus|busbahnhof|zob|gare routi|autostazione|coach|airport|flughafen(?! wien)|ferry|port$|hafen f|metro|u-bahn|tram)\b', re.I)
rows = []
with open(sys.argv[1], encoding='utf-8') as f:
    for r in csv.DictReader(f, delimiter=';'):
        if r['country'] not in EU or not r['latitude'] or r['is_airport'] == 't' or r['is_city'] == 't' and not r['uic']: continue
        n = sum(r.get(k + '_is_enabled') == 't' for k in RAIL)
        if not n or not r['uic'] or BUS.search(r['name']): continue
        rows.append((r['name'], float(r['longitude']), float(r['latitude']), r['is_main_station'] == 't', n, r['country']))
# Der wichtigste Bahnhof jeder größeren Stadt zählt als Knoten
cities = json.load(open(sys.argv[3], encoding='utf-8'))['cities']
BIG = re.compile(r'(hbf|hauptbahnhof|\bhb\b|central|centraal|centrale|hl\.|hlavn|keleti|głów|główna|termini|nord$|st pancras|gare de lyon|midi|atocha|sants|santa apol|c\.?$)', re.I)
hub = {}
for name, lo, la, main, n, c in rows:
    for cn, clo, cla, cr in cities:
        d = ((lo - clo) * .68) ** 2 + (la - cla) ** 2
        if d < .012:
            score = (3 if BIG.search(name) else 0) + (1 if cn[:4].lower() in name.lower() else 0) + (1 if main else 0) + n / 5 - d * 60
            if score > hub.get(cn, (0,))[0]: hub[cn] = (score, name, lo, la, cr)
KNOT = {(h[1], h[2], h[3]): h[4] for h in hub.values()}
seen, out = {}, []
for name, lo, la, main, n, c in sorted(rows, key=lambda x: ((x[0], x[1], x[2]) not in KNOT, not x[3], -x[4])):
    k = (round(lo, 2), round(la, 2))
    if any((k[0] + dx / 100, k[1] + dy / 100, name[:5]) in seen for dx in (-1, 0, 1) for dy in (-1, 0, 1)): continue
    seen[(k[0], k[1], name[:5])] = 1
    cr = KNOT.get((name, lo, la))
    rank = 1 if cr is not None and cr <= 4 else 2 if cr is not None else 3 if main or n >= 4 else 4
    out.append([name, round(lo, 4), round(la, 4), rank])
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print(len(out), Counter(x[3] for x in out)); print([x[0] for x in out if x[3] == 1][:60])
