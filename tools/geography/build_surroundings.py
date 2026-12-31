"""Turns map data into src/geography/data/surroundings.json.

Run fetch_overture.py for buildings, water and land use first, then:
    python3 tools/geography/build_surroundings.py <folder with the three JSON files>

Source: Overture Maps Foundation (OpenStreetMap contributors, Google Open
Buildings, Microsoft ML Buildings), Open Database Licence 1.0. Outlines are
mapped. Heights are illustrative wherever the source has no number of floors.
"""
import json, math, sys
from shapely.geometry import LineString, Polygon, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

SRC, R, rad = sys.argv[1], 6371008.8, math.pi / 180
LAT, LON = 3.120306, 101.657306
MARGIN = 330
WIDTH = {'primary-road': 9, 'secondary-road': 6.5, 'service-road': 4.5}
load = lambda path: json.load(open(path))
rows = lambda data, *names: data if isinstance(data, list) else next(data[n] for n in names if n in data)


def local(ring):
    return [((p[0] - LON) * rad * R * math.cos(LAT * rad), (p[1] - LAT) * rad * R) for p in ring]


def parts(geometry):
    g = geometry
    rings = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
    return [Polygon(local(r[0])).buffer(0) for r in rings if len(r[0]) > 3]


network = load('src/geography/data/network.json')
landmarks = rows(load('src/geography/data/landmarks.json'), 'landmarks')
parking = rows(load('src/geography/data/parking.json'), 'facilities', 'parking')
poly = lambda points: Polygon([(p['x'], p['y']) for p in points]).buffer(0)
points = [p for e in network['edges'] for p in e['geometry']]
box = (min(p['x'] for p in points) - MARGIN, min(p['y'] for p in points) - MARGIN, max(p['x'] for p in points) + MARGIN, max(p['y'] for p in points) + MARGIN)
inside = lambda c: box[0] < c.x < box[2] and box[1] < c.y < box[3]
roads = unary_union([LineString([(p['x'], p['y']) for p in e['geometry']]).buffer(WIDTH[e['category']] / 2 + 0.9) for e in network['edges'] if e['category'] in WIDTH and len(e['geometry']) > 1])
known = [poly(l['footprint']) for l in landmarks if l.get('footprint')] + [poly(b['polygon']) for l in landmarks for b in l.get('buildings') or []]
known += [poly(p['boundary']) for p in parking if p.get('boundary')]
tree = STRtree(known)

CAMPUS = {'university', 'library', 'college', 'dormitory', 'school', 'hospital', 'stadium', 'sports_centre', 'sports_hall', 'office', 'public', 'civic', 'government', 'mosque'}
FSKTM = {'M15 - Blok B', 'Dewan Kuliah'}
buildings, dropped = [], {'known': 0, 'road': 0, 'small': 0}
for row in load(f'{SRC}/building.json'):
    name = (row.get('names') or {}).get('primary') or ''
    for p in parts(row['geometry']):
        if p.is_empty or not inside(p.centroid): continue
        if any(p.intersection(known[i]).area > 0.2 * min(p.area, known[i].area) for i in tree.query(p)): dropped['known'] += 1; continue
        size = p.area
        if p.intersects(roads):
            p = p.difference(roads)
            if p.geom_type == 'MultiPolygon': p = max(p.geoms, key=lambda g: g.area)
            if p.area < 0.7 * size: dropped['road'] += 1; continue
        p = p.simplify(0.6)
        if p.area < 28 or p.geom_type != 'Polygon': dropped['small'] += 1; continue
        c, kind = p.centroid, row.get('class')
        near = math.hypot(c.x + 790, c.y - 905) < 60
        floors = row.get('num_floors') or (round(row['height'] / 3.2) if row.get('height') else 0)
        # 0 house, 1 block, 2 campus building, 3 open roof, 4 part of FSKTM, 5 bus shelter at UM Central
        if near and name in FSKTM: k = 4
        elif kind == 'shelter' and math.hypot(c.x + 410, c.y - 85) < 45: k = 5
        elif kind in ('roof', 'shelter', 'carport'): k = 3
        elif kind in CAMPUS or name: k = 2
        elif p.area < 420: k = 0
        else: k = 1
        guess = 2 if k == 0 else 1 if k in (3, 5) else 3 if k == 4 else max(2, min(6, round(math.sqrt(p.area) / 9)))
        ring = list(p.exterior.coords)[:-1]
        flat = [round(v * 10) for q in ring for v in q]
        buildings.append([k, int(floors or guess), 1 if floors else 0, flat])

ring = lambda p: [round(v, 1) for q in list(p.exterior.coords)[:-1] for v in q]
water = [ring(p.simplify(0.8)) for row in load(f'{SRC}/water.json') for p in parts(row['geometry']) if row['class'] in ('water', 'pond', 'lake', 'swimming_pool') and inside(p.centroid) and 150 < p.area < 60000 and p.geom_type == 'Polygon']
pitches = [ring(p.simplify(0.5)) for row in load(f'{SRC}/land_use.json') for p in parts(row['geometry']) if row['class'] == 'pitch' and inside(p.centroid) and p.area > 200 and p.geom_type == 'Polygon' and not p.intersects(roads)]
land = load(f'{SRC}/land.json')
woods = [w for row in land if row['class'] in ('wood', 'forest', 'scrub') for p in parts(row['geometry']) for w in [p.intersection(shape({'type': 'Polygon', 'coordinates': [[(box[0], box[1]), (box[2], box[1]), (box[2], box[3]), (box[0], box[3])]]}))] if w.area > 150 and w.geom_type == 'Polygon']
trees = [round(v, 1) for row in land if row['class'] == 'tree' for q in local([row['geometry']['coordinates']]) if box[0] < q[0] < box[2] and box[1] < q[1] < box[3] for v in q]
buildings.sort(key=lambda b: (b[3][0] // 3000, b[3][1] // 3000))
json.dump({'source': 'Overture Maps 2026-12-16 (OpenStreetMap contributors, Google, Microsoft), ODbL 1.0', 'buildings': buildings, 'water': water, 'pitches': pitches, 'woods': [ring(w.simplify(2)) for w in woods], 'trees': trees}, open('src/geography/data/surroundings.json', 'w'), separators=(',', ':'))
from collections import Counter
print(len(buildings), Counter(b[0] for b in buildings), dropped, len(water), len(pitches), sum(len(b[3]) // 2 for b in buildings), len(woods), sum(w.area for w in woods) / 1e4, 'ha of wood', len(trees) // 2, 'trees')
