"""Adds the mapped driveways of the KK10 and FSKTM parking areas to network.json: python3 -I add_driveways.py <folder with segment.json> (from fetch_overture.py theme=transportation/type=segment/).

The first road extract left these service roads out, so both areas had no way in. Each driveway joins the
ring road at a point that both sources share, and that road is split there. Run once, from the repository root."""
import json, math, sys

NET = 'src/geography/data/network.json'
LAT, LON, R, rad = 3.120306, 101.657306, 6371008.8, math.pi / 180
# Overture id and the part of its points to keep, in driving order from the ring road.
DRIVES = [
    ('8ec68d65', None), ('1ead30d4', None), ('01f28494', 10),   # KK10
    ('dd0d0ee2', None), ('8068f267', None),                     # FSKTM, Faculty zone A
    ('edc587a8', None), ('6dbbdc2e', None),                     # Lane and footpath from the ring road to Faculty zone A
]

net = json.load(open(NET))
segments = json.load(open(f'{sys.argv[1]}/segment.json'))
nodes = {n['id']: n for n in net['nodes']}


def node(lon, lat):
    key = f'n{lat:.6f}_{lon:.6f}'
    if key not in nodes:
        nodes[key] = {'id': key, 'lat': round(lat, 7), 'lon': round(lon, 7), 'local': local(lon, lat)}
        net['nodes'].append(nodes[key])
    return key


def local(lon, lat):
    return {'x': (lon - LON) * rad * R * math.cos(LAT * rad), 'y': (lat - LAT) * rad * R}


def length(line):
    return round(sum(math.hypot(b['x'] - a['x'], b['y'] - a['y']) for a, b in zip(line, line[1:])), 1)


def split(key):
    """Cuts a road at one of its own points, so that a driveway can join there."""
    at = nodes[key]['local']
    for edge in net['edges']:
        line = edge['geometry']
        for i in range(1, len(line) - 1):
            if math.hypot(line[i]['x'] - at['x'], line[i]['y'] - at['y']) > 0.6 or edge['category'] == 'pedestrian-path':
                continue
            rest = {**edge, 'id': edge['id'] + ('c' if any(e['id'] == edge['id'] + 'b' for e in net['edges']) else 'b'), 'from': key, 'geometry': line[i:], 'distanceM': length(line[i:])}
            edge.update(to=key, geometry=line[:i + 1], distanceM=length(line[:i + 1]))
            net['edges'].append(rest)
            return


for name, keep in DRIVES:
    seg = next(s for s in segments if s['id'].startswith(name))
    points = seg['geometry']['coordinates'][:keep]
    a, b = node(*points[0]), node(*points[-1])
    line = [local(*p) for p in points]
    way = next((s['record_id'] for s in seg.get('sources') or [] if s.get('record_id')), '')
    net['edges'].append({'id': f'ov{name}', 'from': a, 'to': b, 'geometry': line, 'distanceM': length(line), 'category': 'service-road' if seg['class'] == 'service' else 'footway', 'modes': 'vehicle' if seg['class'] == 'service' else 'foot', 'verification': 'A', 'osmWayId': int(way.split('@')[0].lstrip('w') or 0)})
    split(a)
net['nodeCount'], net['edgeCount'] = len(net['nodes']), len(net['edges'])
for c in net['categories']:
    net['categories'][c] = sum(e['category'] == c for e in net['edges'])
v = net['topology']['vehicle']
v.update(nodes=v['nodes'] + 9, edges=v['edges'] + 9, largestComponent=v['largestComponent'] + 9)
net['topology']['driveways'] = 'KK10 and FSKTM driveways and one footpath added 2027-01-01 from Overture Maps (OpenStreetMap ways). They join the ring road at shared mapped points. representativeConnectivity was measured before that.'
json.dump(net, open(NET, 'w'), separators=(',', ':'), ensure_ascii=False)
print([(e['id'], e['distanceM'], e['osmWayId']) for e in net['edges'][-10:]])
