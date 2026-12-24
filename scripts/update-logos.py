"""
Party and shop logos from Wikimedia Commons, for public/logos. The output is committed.

A logo is found through the organisation's Wikidata item (property P154) and kept only
when Commons states a free licence. Logos stay trademarks of their owners.
"""
import json
import os
import re
import time
import urllib.parse
import urllib.request

OUTPUT = os.path.join('public', 'logos')
AGENT = {'User-Agent': 'logo-snapshot/1.0 (static site build)'}
FREE = re.compile(r'^(public domain|cc0|cc by( |-sa)|pd\b)', re.IGNORECASE)
# Key → Finnish Wikipedia article.
PARTIES = {
    'RKP': 'Suomen ruotsalainen kansanpuolue',
    'SDP': 'Suomen Sosialidemokraattinen Puolue',
    'KOK': 'Kansallinen Kokoomus',
    'PS': 'Perussuomalaiset',
    'VIHR': 'Vihreä liitto',
    'VAS': 'Vasemmistoliitto',
    'KESK': 'Suomen Keskusta',
    'KD': 'Suomen Kristillisdemokraatit',
    'LIIK': 'Liike Nyt',
    'LIB': 'Liberaalipuolue – Vapaus valita',
    'VL': 'Vapauden liitto',
    'VKK': 'Valta kuuluu kansalle',
    'PIR': 'Piraattipuolue (Suomi)',
    'KRIP': 'Kristallipuolue',
    'SKP': 'Suomen kommunistinen puolue (1997)',
}
SHOPS = {
    's-market': 'S-market',
    'sale': 'Sale (myymäläketju)',
    'alepa': 'Alepa',
    'prisma': 'Prisma (kauppaketju)',
    'k-market': 'K-Market',
    'k-supermarket': 'K-Supermarket',
    'k-citymarket': 'K-Citymarket',
    'lidl': 'Lidl',
    'tokmanni': 'Tokmanni',
    'halpahalli': 'HalpaHalli',
    'minimani': 'Minimani',
}


def fetch(url):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 4:
                raise
            time.sleep(20)


def api(host, **params):
    params['format'] = 'json'
    return json.loads(fetch(f'https://{host}/w/api.php?{urllib.parse.urlencode(params)}'))


def logo_file(title):
    """The Commons file name of the article subject's current logo."""
    query = {'action': 'wbgetentities', 'props': 'claims', 'sites': 'fiwiki', 'titles': title}
    entity = next(iter(api('www.wikidata.org', **query).get('entities', {}).values()), {})
    claims = [claim for claim in entity.get('claims', {}).get('P154', [])
              if claim['rank'] != 'deprecated' and 'P582' not in claim.get('qualifiers', {})
              and 'datavalue' in claim['mainsnak']]
    claims.sort(key=lambda claim: claim['rank'] != 'preferred')
    return claims[0]['mainsnak']['datavalue']['value'] if claims else None


def search():
    """Probe: free files on Commons that might be the logos Wikidata does not name."""
    for term in ['S-market logo', 'Sale kauppa logo', 'Alepa logo', 'Tokmanni logo', 'HalpaHalli logo',
                 'Minimani logo', 'Vapauden liitto logo', 'Valta kuuluu kansalle logo',
                 'Piraattipuolue logo', 'Suomen kommunistinen puolue logo', 'Kristallipuolue logo']:
        time.sleep(1)
        pages = api('commons.wikimedia.org', action='query', generator='search', gsrsearch=term,
                    gsrnamespace='6', gsrlimit='8', prop='imageinfo', iiprop='extmetadata').get('query', {}).get('pages', {})
        for page in pages.values():
            meta = page.get('imageinfo', [{}])[0].get('extmetadata', {})
            print(f'CANDIDATE {term}: {page["title"]} [{meta.get("LicenseShortName", {}).get("value")}]')


def main():
    os.makedirs(OUTPUT, exist_ok=True)
    manifest = {}
    for key, title in [*PARTIES.items(), *SHOPS.items()]:
        time.sleep(1)
        name = logo_file(title)
        if not name:
            print(f'{key}: no logo on Wikidata ({title})')
            continue
        pages = api('commons.wikimedia.org', action='query', titles=f'File:{name}',
                    prop='imageinfo', iiprop='url|extmetadata', iiurlwidth='250')['query']['pages']
        info = next(iter(pages.values())).get('imageinfo', [None])[0]
        licence = (info or {}).get('extmetadata', {}).get('LicenseShortName', {}).get('value', '')
        if not info or not FREE.match(licence):
            print(f'{key}: skipped, licence "{licence}" ({name})')
            continue
        data = fetch(info.get('thumburl') or info['url'])
        if not data.startswith(b'\x89PNG'):
            print(f'{key}: skipped, not a PNG rendering ({name})')
            continue
        file = f'{key.lower()}.png'
        with open(os.path.join(OUTPUT, file), 'wb') as output:
            output.write(data)
        author = re.sub(r'<[^>]+>', '', info['extmetadata'].get('Artist', {}).get('value', '')).strip()
        manifest[key] = {'file': file, 'licence': licence, 'author': author, 'sourceUrl': info['descriptionurl']}
        print(f'{key}: {name} [{licence}] {len(data)} bytes')
    with open(os.path.join(OUTPUT, 'manifest.json'), 'w', encoding='utf-8') as output:
        json.dump(manifest, output, ensure_ascii=False, indent=2)
        output.write('\n')


if __name__ == '__main__':
    search()
