import json, re, urllib.request

def get(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'vaasa-aluekartta data build'})
    with urllib.request.urlopen(request, timeout=180) as response:
        return response.read().decode('utf-8-sig')

out = {}
for name, url in {
    'table': 'https://stat.hel.fi/pxweb/api/v1/fi/Aluesarjat/vrm/vaerak/alu_vaerak_004p.px',
    'hel': 'https://kartta.hel.fi/ws/geoserver/avoindata/wfs?service=WFS&request=GetCapabilities',
    'hsy': 'https://kartta.hsy.fi/geoserver/wfs?service=WFS&request=GetCapabilities',
}.items():
    try:
        text = get(url)
        if name == 'table':
            out[name] = [
                {'code': v['code'], 'n': len(v['values']),
                 'items': list(zip(v['values'], v['valueTexts']))[: 2000 if len(v['values']) > 60 else 60]}
                for v in json.loads(text)['variables']
            ]
        else:
            out[name] = [n for n in re.findall(r'<(?:wfs:)?Name>([^<]+)</', text)
                         if re.search(r'alue|jako|piiri|tilasto', n, re.I)]
    except Exception as error:
        out[name] = str(error)
json.dump(out, open('probe/result.json', 'w'), ensure_ascii=False)
