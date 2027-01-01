"""Macht aus Natural-Earth-Daten (gemeinfrei) kompakte Kartendateien für die Bahnkarte.
Aufruf: python3 scripts/build-geo.py <ordner mit out_*.json und populated places>"""
import json, sys, os
src = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '..')
P = 1000
def enc(coords):
    r=[]; px=py=0
    for x,y in coords:
        ix,iy=round(x*P),round(y*P)
        if r and ix==px and iy==py: continue
        r += [ix-px, iy-py]; px,py=ix,iy
    return r
def lines(g):
    t=g['type']; c=g['coordinates']
    return {'LineString':lambda:[c],'MultiLineString':lambda:c,'Polygon':lambda:c,'MultiPolygon':lambda:[r for p in c for r in p]}[t]()
load=lambda n: json.load(open(os.path.join(src,n)))
c=[]
for f in load('out_countries.json')['features']:
    if not f['geometry']: continue
    c.append({'c':f['properties']['c'],'r':[enc(r) for r in lines(f['geometry']) if len(r)>3]})
lakes=[enc(r) for g in (load('out_lakes.json').get('geometries') or [f['geometry'] for f in load('out_lakes.json')['features']]) for r in lines(g) if len(r)>3]
rail={}
for f in load('out_rail.json')['features']:
    rail[str(f['properties']['r'])]=[enc(r) for r in lines(f['geometry']) if len(r)>1]
cities=[]
for f in load('ne_10m_populated_places_simple.geojson')['features']:
    p=f['properties']; x,y=p['longitude'],p['latitude']
    if -25<x<46 and 33<y<72 and p['pop_max']>60000: cities.append([p['name'],round(x,3),round(y,3),p['scalerank'],p['pop_max']//1000])
cities.sort(key=lambda c:(c[3],-c[4]))
cities=[c[:4] for c in cities]
json.dump({'countries':c,'lakes':lakes,'cities':cities},open(out+'/public/geo/base.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump(rail,open(out+'/scripts/geo/rail-base.json','w'),separators=(',',':'))
print(len(cities),'Städte. Danach scripts/build-axes.py aufrufen, es schreibt public/geo/rail.json')
