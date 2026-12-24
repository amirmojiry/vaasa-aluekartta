import json, re, urllib.parse, urllib.request

def get(url, body=None):
    request = urllib.request.Request(url, data=body, headers={'User-Agent': 'vaasa-aluekartta data build'})
    with urllib.request.urlopen(request, timeout=180) as response:
        return response.read().decode('utf-8-sig')

out = {}
def attempt(name, task):
    try:
        out[name] = task()
    except Exception as error:
        out[name] = str(error)

def wfs(base, layer, count):
    query = urllib.parse.urlencode({'service': 'WFS', 'version': '2.0.0', 'request': 'GetFeature',
        'typeNames': layer, 'count': count, 'outputFormat': 'application/json', 'srsName': 'EPSG:4326'})
    data = json.loads(get(f'{base}?{query}'))
    return {'total': data.get('totalFeatures'), 'features': [
        {'properties': f['properties'], 'geometry': f['geometry']['type'] if f['geometry'] else None}
        for f in data['features']]}


API = 'https://stat.hel.fi/api/v1/fi'
def table(name):
    for path in ['/Aluesarjat/vrm/vaerak', '/Aluesarjat/Aluesarjat__vrm__vaerak']:
        try:
            meta = json.loads(get(f'{API}{path}/alu_vaerak_{name}.px'))
            return {'path': path, 'variables': [{'code': v['code'], 'n': len(v['values']),
                'items': list(zip(v['values'], v['valueTexts']))} for v in meta['variables']]}
        except Exception as error:
            last = str(error)
    return last
for name in ['004v', '004x', '004p']:
    attempt(name, lambda n=name: table(n))
for path in ['', '/Aluesarjat', '/Aluesarjat/vrm', '/Aluesarjat/vrm/vaerak']:
    attempt('list' + path, lambda p=path: json.loads(get(API + p))[:60])
try:
    data = wfs('https://kartta.hel.fi/ws/geoserver/avoindata/wfs', 'avoindata:Aluesarjat_vaestorakenne_vr_2025', 1000)
    out['codes'] = [[f['properties']['kokotun'], f['properties']['nimi'], f['properties']['vr_vakiy']] for f in data['features']]
except Exception as error:
    out['codes'] = str(error)
caps = get('https://kartta.hel.fi/ws/geoserver/avoindata/wfs?service=WFS&request=GetCapabilities')
out['layers'] = [n for n in re.findall(r'<(?:wfs:)?Name>([^<]+)</', caps) if re.search('Aluesarjat|Seutu|PKS|_alue_jako|jako', n)]
json.dump(out, open('probe/result.json', 'w'), ensure_ascii=False)
