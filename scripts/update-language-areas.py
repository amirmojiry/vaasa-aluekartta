#!/usr/bin/env python3
"""Mother tongue by neighbourhood for Helsinki, Espoo and Vantaa.

Figures: Helsinki region statistics (Aluesarjat) table 004p. Boundaries: City of Helsinki
open WFS (Seutukartta). Both CC BY 4.0. Writes public/data/language-areas/<municipality>.json.
"""
import json
import pathlib
import re
import urllib.parse
import urllib.request

TABLE = 'https://stat.hel.fi/api/v1/fi/Aluesarjat/vrm/vaerak/alu_vaerak_004p.px'
TABLE_PAGE = 'https://stat.hel.fi/pxweb/fi/Aluesarjat/Aluesarjat__vrm__vaerak/alu_vaerak_004p.px/'
WFS = 'https://kartta.hel.fi/ws/geoserver/avoindata/wfs'
# Finest first: an address takes the smallest area that has figures.
LAYERS = [
    'avoindata:Seutukartta_aluejako_pienalue',
    'avoindata:Seutukartta_aluejako_helsinki_osaalue',
    'avoindata:Seutukartta_aluejako_tilastoalue',
]
MUNICIPALITIES = ('091', '049', '092')
OUTPUT = pathlib.Path('public/data/language-areas')
TOLERANCE = 0.00008  # degrees, a few metres


def get(url, body=None):
    request = urllib.request.Request(
        url, data=body, headers={'User-Agent': 'vaasa-aluekartta data build'}
    )
    with urllib.request.urlopen(request, timeout=300) as response:
        return json.loads(response.read().decode('utf-8-sig'))


def table():
    variables = {v['code']: v for v in get(TABLE)['variables']}
    year = variables['Vuosi']['values'][-1]
    area = variables['Alue']
    names = dict(zip(area['values'], area['valueTexts']))
    wanted = [code for code in names if code[:3] in MUNICIPALITIES]
    selection = {
        'Alue': wanted,
        'Äidinkieli': ['ALL', '1', '2', '3'],
        'Ikä': ['ALL'],
        'Vuosi': [year],
        'Tiedot': ['lkm'],
    }
    body = json.dumps({
        'query': [
            {'code': code, 'selection': {'filter': 'item', 'values': values}}
            for code, values in selection.items()
        ],
        'response': {'format': 'json'},
    }).encode()
    payload = get(TABLE, body)
    keys = [c['code'] for c in payload['columns'] if c['type'] != 'c']
    counts = {}
    for row in payload['data']:
        key = dict(zip(keys, row['key']))
        value = row['values'][0]
        if value.isdigit() or value == '-':
            counts.setdefault(key['Alue'], {})[key['Äidinkieli']] = int(value) if value != '-' else 0
    return int(year), names, counts


def shares(counts):
    if not counts or len(counts) < 4 or not counts['ALL']:
        return None
    return [round(100 * counts[key] / counts['ALL'], 1) for key in ('1', '2', '3')]


def simplify(points):
    """Douglas-Peucker on a ring of [lon, lat] points."""
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    half = len(points) // 2
    keep[half] = True
    stack = [(0, half), (half, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        (ax, ay), (bx, by) = points[first], points[last]
        dx, dy = bx - ax, by - ay
        length = (dx * dx + dy * dy) ** 0.5
        worst, at = 0, None
        for i in range(first + 1, last):
            px, py = points[i]
            distance = (
                abs(dy * px - dx * py + bx * ay - by * ax) / length
                if length else ((px - ax) ** 2 + (py - ay) ** 2) ** 0.5
            )
            if distance > worst:
                worst, at = distance, i
        if at is not None and worst > TOLERANCE:
            keep[at] = True
            stack += [(first, at), (at, last)]
    return [[round(x, 5), round(y, 5)] for (x, y), kept in zip(points, keep) if kept]


def outer_rings(geometry):
    polygons = (
        [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
    )
    rings = [simplify([point[:2] for point in polygon[0]]) for polygon in polygons]
    return [ring for ring in rings if len(ring) >= 4]


def features(layer):
    query = urllib.parse.urlencode({
        'service': 'WFS', 'version': '2.0.0', 'request': 'GetFeature', 'typeNames': layer,
        'outputFormat': 'application/json', 'srsName': 'EPSG:4326',
    })
    found = get(f'{WFS}?{query}')['features']
    print(layer, len(found), found[0]['properties'] if found else None)
    return found


def main():
    year, names, counts = table()
    areas = {code: {} for code in MUNICIPALITIES}
    for level, layer in enumerate(LAYERS):
        for feature in features(layer):
            raw = feature['properties'].get('kokotun')
            if raw is None or not feature['geometry']:
                continue
            code = str(raw).zfill(10)
            share = shares(counts.get(code))
            town = areas.get(code[:3])
            if town is None or share is None or code in town:
                continue
            town[code] = {
                'code': code,
                'name': re.sub(r'^\d{3}( \d+)? ', '', names[code]).strip(),
                'level': level,
                'population': counts[code]['ALL'],
                'shares': share,
                'rings': outer_rings(feature['geometry']),
            }

    OUTPUT.mkdir(parents=True, exist_ok=True)
    for code, town in areas.items():
        city = shares(counts.get(f'{code}0000000'))
        covered = len(town)
        print(code, covered, 'areas', city)
        if covered < 20 or city is None:
            raise SystemExit(f'{code}: too few areas with figures')
        snapshot = {
            'year': year,
            'sourceUrl': TABLE_PAGE,
            'city': city,
            'areas': sorted(town.values(), key=lambda area: area['code']),
        }
        (OUTPUT / f'{code}.json').write_text(
            json.dumps(snapshot, ensure_ascii=False, separators=(',', ':')) + '\n'
        )


if __name__ == '__main__':
    main()
