"""Ergänzt das leichte Kartennetz um die echten Hauptachsen und die langen Tunnel.
Natural Earth endet um 2010: Koralmbahn, LGV, Direttissima und viele Neubaustrecken fehlen dort.
Hier kommen sie aus den Laufwegen echter Fernzüge (Transitous, gerechnet auf OpenStreetMap, ODbL).
Aufruf: python3 scripts/build-axes.py <ordner mit Antworten von /api/trains>
Je Datei eine Antwort {"trains": […]}, am besten bei zoom=8 für das Netz und zoom=10 rund um die Tunnel.
Genauer geht es mit /api/trip?id=…, so stammt die Koralmbahn aus dem RJX 137."""
import glob, json, math, os, re, subprocess, sys
sys.setrecursionlimit(20000)

# Weitere lange Bahntunnel auf Hauptstrecken, Portale laut Wikipedia. Die Wahrzeichen bringen ihre eigenen mit.
MORE = [
    ('Lainzer Tunnel', (16.2347, 48.2063), (16.3212, 48.1701)), ('Münsterertunnel', (11.9315, 47.4533), (11.7507, 47.3796)), ('Inntaltunnel', (11.5376, 47.2779), (11.3911, 47.2314)),
    ('Bosrucktunnel', (14.3317, 47.6369), (14.3647, 47.6003)),
    ('Zimmerberg-Basistunnel', (8.5186, 47.3757), (8.5595, 47.3003)), ('Hauenstein-Basistunnel', (7.8902, 47.4415), (7.9160, 47.3706)), ('Adlertunnel', (7.6653, 47.5249), (7.7180, 47.4940)),
    ('Grauholztunnel', (7.5215, 47.0244), (7.4657, 46.9865)), ('Rickentunnel', (9.0896, 47.2869), (9.0325, 47.2199)), ('Grenchenbergtunnel', (7.3719, 47.2757), (7.3960, 47.2003)),
    ('Katzenbergtunnel', (7.5601, 47.7422), (7.5755, 47.6584)), ('Landrückentunnel', (9.6508, 50.4061), (9.6631, 50.3097)), ('Mündener Tunnel', (9.7087, 51.4032), (9.5758, 51.3624)),
    ('Dietershantunnel', (9.6684, 50.6426), (9.6919, 50.5803)), ('Mühlbergtunnel', (9.6742, 50.0531), (9.6868, 50.0046)), ('Schlüchterner Tunnel', (9.5478, 50.4008), (9.5165, 50.3721)),
    ('Euerwangtunnel', (11.3062, 49.0599), (11.3558, 49.0033)), ('Tunnel Bleßberg', (10.9958, 50.4983), (11.0208, 50.4250)), ('Finnetunnel', (11.4763, 51.1563), (11.5372, 51.2033)),
    ('Schulwaldtunnel', (8.3358, 50.1317), (8.3567, 50.0939)), ('Boßlertunnel', (9.5640, 48.6305), (9.6449, 48.5724)), ('Albvorlandtunnel', (9.3727, 48.6620), (9.4696, 48.6299)),
    ('Severn-Tunnel', (-2.6577, 51.5659), (-2.7512, 51.5851)),
]
ROOT = os.path.join(os.path.dirname(__file__), '..')
GEO = os.path.join(ROOT, 'public/geo')
KM = 111.2


def dist(a, b):
    return math.hypot((a[0] - b[0]) * math.cos(math.radians((a[1] + b[1]) / 2)), a[1] - b[1]) * KM


def dense(pts, step):
    out = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(dist(a, b) / step))
        out += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return out + [tuple(pts[-1])]


class Grid:
    """Schnelle Frage: Wie weit ist das nächste schon gezeichnete Gleis?"""
    def __init__(self): self.c = {}
    def add(self, pts):
        for p in pts: self.c.setdefault((int(p[0] * 20), int(p[1] * 20)), []).append(p)
    def near(self, p):
        x, y = int(p[0] * 20), int(p[1] * 20)
        best, hit = 99, None
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for q in self.c.get((x + i, y + j), ()):
                    d = dist(p, q)
                    if d < best: best, hit = d, q
        return best, hit


def slim(pts, eps):
    """Douglas-Peucker in Kilometern"""
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]
    k = math.cos(math.radians(a[1]))
    dx, dy = (b[0] - a[0]) * k, b[1] - a[1]
    n = math.hypot(dx, dy)
    far, at = 0, 0
    for i in range(1, len(pts) - 1):
        px, py = (pts[i][0] - a[0]) * k, pts[i][1] - a[1]
        d = (abs(px * dy - py * dx) / n if n else math.hypot(px, py)) * KM
        if d > far: far, at = d, i
    return [a, b] if far <= eps else slim(pts[:at + 1], eps)[:-1] + slim(pts[at:], eps)


def enc(pts, grid=1000):
    r, px, py = [], 0, 0
    for x, y in pts:
        ix, iy = round(x * grid), round(y * grid)
        if r and (ix, iy) == (px, py): continue
        r += [ix - px, iy - py]
        px, py = ix, iy
    return r


def dec(a):
    x = y = 0
    out = []
    for i in range(0, len(a), 2):
        x += a[i]; y += a[i + 1]
        out.append((x / 1000, y / 1000))
    return out


def length(p): return sum(dist(a, b) for a, b in zip(p, p[1:]))


def polyline(s):
    """Google-Polyline mit vorangestellter Genauigkeit, so wie sie /api/trip liefert"""
    digits, s = s.split(':', 1)
    out, i, lat, lon = [], 0, 0, 0
    while i < len(s):
        v = []
        for _ in range(2):
            shift = n = 0
            while True:
                b = ord(s[i]) - 63; i += 1
                n |= (b & 31) << shift; shift += 5
                if b < 32: break
            v.append(~(n >> 1) if n & 1 else n >> 1)
        lat += v[0]; lon += v[1]
        out.append((lon / 10 ** int(digits), lat / 10 ** int(digits)))
    return out


def load(folder):
    seen = {}
    for f in sorted(glob.glob(os.path.join(folder, '*'))):
        try:
            d = json.load(open(f))
            d = json.loads(d['text']) if 'text' in d else d
        except (ValueError, KeyError, UnicodeDecodeError): continue
        if isinstance(d, dict) and d.get('trip', {}).get('polyline'):
            # Ein ganzer Zuglauf von /api/trip ist auf den Meter genau und damit die beste Vorlage für einen Tunnel
            t = d['trip']
            d = {'trains': [{'id': t['tripId'], 'name': t['line']['name'], 'mode': t['line']['mode'], 'from': t['calls'][0]['name'], 'to': t['calls'][-1]['name'], 'path': polyline(t['polyline'])}]}
        for t in (d.get('trains', []) if isinstance(d, dict) else []):
            if t['mode'] == 'coach': continue
            p = [tuple(q) for q in t['path']]
            if len(p) < 3: continue
            # Ohne echten Laufweg steht dort nur Luftlinie von Halt zu Halt
            if max(dist(a, b) for a, b in zip(p, p[1:])) > 42 or length(p) / len(p) > 14: continue
            k = (t['id'], t['from'], t['to'])
            if k not in seen or len(p) > len(seen[k]['path']): seen[k] = {**t, 'path': p}
    return list(seen.values())


def main(folder):
    trains = load(folder)
    rail = json.load(open(os.path.join(ROOT, 'scripts/geo/rail-base.json')))
    old = {k: [dec(a) for a in rail.get(k, [])] for k in ('1', '2', '3')}
    fast = sorted((t for t in trains if t['mode'] in ('highspeed', 'longdistance', 'night')), key=lambda t: -length(t['path']))
    print(len(trains), 'Züge,', len(fast), 'davon Fernverkehr')

    grid, axes = Grid(), []
    for t in fast:
        p = dense(t['path'], .4)
        run, runs = [], []
        for q in p:
            if grid.near(q)[0] > .9: run.append(q)
            elif run: runs.append(run); run = []
        if run: runs.append(run)
        for r in runs:
            if length(r) < 4: continue
            # Enden an das vorhandene Netz anschließen, sonst bleibt eine Lücke
            d, h = grid.near(r[0]); e, g = grid.near(r[-1])
            line = ([h] if h and d < 2.5 else []) + r + ([g] if g and e < 2.5 else [])
            axes.append(line)
        grid.add(p)
    # Wo die echte Achse länger daneben liegt, fällt die grobe alte Linie weg. Kurze Berührungen bleiben, sonst zerfällt sie in Striche.
    kept = {k: [] for k in old}
    for k, lines in old.items():
        for l in lines:
            p = dense(l, .8)
            close = [grid.near(q)[0] <= 3.2 for q in p]
            i = 0
            while i < len(p):
                j = i
                while j < len(p) and close[j] == close[i]: j += 1
                if close[i] and length(p[i:j]) < 14: close[i:j] = [False] * (j - i)
                i = j
            i = 0
            while i < len(p):
                j = i
                while j < len(p) and close[j] == close[i]: j += 1
                if not close[i] and length(p[i:j]) > 9:
                    head = [grid.near(p[i - 1])[1]] if i else []
                    tail = [grid.near(p[j])[1]] if j < len(p) else []
                    kept[k].append([q for q in head + p[i:j] + tail if q])
                i = j
    out = {'0': [enc(slim(l, .18)) for l in axes]}
    for k, lines in kept.items(): out[k] = [enc(slim(l, .25)) for l in lines]
    print({k: (len(v), round(sum(length(dec(a)) for a in v))) for k, v in out.items()}, 'Linien, km')

    marks = json.loads(subprocess.check_output(['node', '--experimental-strip-types', '--no-warnings', '-e',
        "import('./shared/landmarks.ts').then(m=>console.log(JSON.stringify(m.ALL_MARKS.filter(x=>x.kind==='tunnel'&&x.b).map(({id,name,a,b,km,year})=>({id,name,a,b,km,year})))))"], cwd=ROOT))
    marks += [{'id': re.sub(r'\W+', '-', n.lower()), 'name': n, 'a': a, 'b': b, 'km': 0, 'year': 0} for n, a, b in MORE]
    tunnels = []
    for m in marks:
        if (m.get('year') or 0) > 2027: continue
        best = None
        for t in trains:
            if not any(abs(q[0] - m['a'][0]) < .5 and abs(q[1] - m['a'][1]) < .4 for q in t['path']): continue
            p = dense(t['path'], .1)
            i = min(range(len(p)), key=lambda n: dist(p[n], m['a']))
            j = min(range(len(p)), key=lambda n: dist(p[n], m['b']))
            off = max(dist(p[i], m['a']), dist(p[j], m['b']))
            if off > 1.6 or i == j: continue
            cut = p[min(i, j):max(i, j) + 1]
            if not .85 < length(cut) / (m['km'] or dist(m['a'], m['b']) * 1.08) < 1.2: continue
            score = off * .2 + length(t['path']) / len(t['path'])
            if not best or score < best[0]: best = (score, cut, t['name'])
        line = slim(best[1], .008) if best else [tuple(m['a']), tuple(m['b'])]
        tunnels.append({'id': m['id'], 'name': m['name'], 'km': m['km'] or round(length(line), 1), 'l': enc(line, 10000)})
        print(f"{m['name']:34} {m['km']:5} km", f"aus {best[2]}, {length(line):.1f} km" if best else 'gerade Linie')
    out['t'] = tunnels
    json.dump(out, open(os.path.join(GEO, 'rail.json'), 'w'), separators=(',', ':'))
    print(os.path.getsize(os.path.join(GEO, 'rail.json')) // 1024, 'KB')


main(sys.argv[1])
