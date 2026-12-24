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

API = 'https://stat.hel.fi/pxweb/api/v1/fi'
for path in ['', '/Aluesarjat', '/Aluesarjat/vrm', '/Aluesarjat/vrm/vaerak', '/Aluesarjat/Aluesarjat__vrm__vaerak']:
    attempt('list' + path, lambda p=path: json.loads(get(API + p))[:80])
for path in ['/Aluesarjat/vrm/vaerak', '/Aluesarjat/Aluesarjat__vrm__vaerak']:
    for table in ['alu_vaerak_004p.px', '004p.px']:
        attempt(f'table{path}/{table}', lambda u=f'{API}{path}/{table}': [
            {'code': v['code'], 'n': len(v['values']), 'items': list(zip(v['values'], v['valueTexts']))}
            for v in json.loads(get(u))['variables']])

def wfs(base, layer, count):
    query = urllib.parse.urlencode({'service': 'WFS', 'version': '2.0.0', 'request': 'GetFeature',
        'typeNames': layer, 'count': count, 'outputFormat': 'application/json', 'srsName': 'EPSG:4326'})
    data = json.loads(get(f'{base}?{query}'))
    return {'total': data.get('totalFeatures'), 'features': [
        {'properties': f['properties'], 'geometry': f['geometry']['type'] if f['geometry'] else None}
        for f in data['features']]}

attempt('vr', lambda: wfs('https://kartta.hel.fi/ws/geoserver/avoindata/wfs', 'avoindata:Aluesarjat_vaestorakenne_vr_2025', 4))
for layer in ['seutukartta_pien_2021', 'seutukartta_tila_2021']:
    attempt(layer, lambda l=layer: wfs('https://kartta.hsy.fi/geoserver/wfs', 'taustakartat_ja_aluejaot:' + l, 6))
json.dump(out, open('probe/result.json', 'w'), ensure_ascii=False)
