"""
Ties street addresses to the voting districts of the 2023 parliamentary election and
writes public/data/districts/<municipality>.json. The output is committed.

Addresses: DVV "Rakennusten osoitetiedot ja äänestysalue" (CC BY 4.0), no longer
distributed by DVV; the CSC Funet archive keeps extracts from before and after the
election. Results: Statistics Finland table 13t2 (CC BY 4.0).

A district is used only when its code and name in an extract both match the results,
and a municipality only when at least 98 % of an extract's addresses do.

Each district also gets a point: the median position of its buildings, for maps. There
are no open boundaries of the voting districts, so none are drawn.

Usage: python3 scripts/update-district-data.py (downloads about 1.7 GB to a temporary folder)
"""
import collections
import datetime
import json
import math
import os
import statistics
import re
import struct
import subprocess
import tempfile
import urllib.request

ARCHIVE = 'https://www.nic.funet.fi/index/geodata/dvv/osoitteet'
TABLE = 'https://pxdata.stat.fi/PXWeb/api/v1/{}/StatFin/evaa/13t2.px'
OUTPUT = os.path.join('public', 'data', 'districts')
# The extract taken before the election wins where both are trusted.
EXTRACTS = ('2025', '2022')
TRUSTED_SHARE = 0.98


def request(url, body=None):
    data = json.dumps(body).encode() if body else None
    with urllib.request.urlopen(urllib.request.Request(url, data), timeout=120) as response:
        return json.load(response)


def district_code(text):
    match = re.fullmatch(r'0*(\d+)\s*([A-ZÅÄÖ]?)', text.strip())
    return f'{int(match[1]):03d}{match[2]}' if match else text.strip()


def name_key(name):
    return re.sub(r'[^0-9a-zåäö]+', '', name.casefold())


def variable(meta, part):
    return next(item for item in meta['variables'] if part in item['code'])


def results():
    """{(municipality, district): {name, parties}} from the official results."""
    fi = request(TABLE.format('fi'))
    en = request(TABLE.format('en'))
    area = variable(fi, 'nestys')
    districts = {}
    for value, text in zip(area['values'], area['valueTexts']):
        if re.fullmatch(r'\d{5}\w+', value):
            key = (value[2:5], district_code(value[5:]))
            districts[key] = {'value': value, 'name': text.split(None, 2)[2].strip(), 'parties': []}
    party = variable(en, 'puolue')
    parties = dict(zip(party['values'], party['valueTexts']))
    by_value = {item['value']: item for item in districts.values()}
    values = list(by_value)
    for start in range(0, len(values), 300):
        selection = {
            area['code']: values[start:start + 300],
            variable(en, 'sukupuoli')['code']: ['SSS'],
            party['code']: [code for code in parties if code != 'SSS'],
            'contentscode': ['evaa_osuus_aanista'],
        }
        payload = request(TABLE.format('en'), {
            'query': [{'code': code, 'selection': {'filter': 'item', 'values': chosen}}
                      for code, chosen in selection.items()],
            'response': {'format': 'json'},
        })
        keys = [column['code'] for column in payload['columns'] if column['type'] != 'c']
        for row in payload['data']:
            cell = dict(zip(keys, row['key']))
            try:
                percent = float(row['values'][0])
            except ValueError:
                continue  # None, or not published.
            if percent:
                by_value[cell[area['code']]]['parties'].append(
                    {'code': parties[cell[party['code']]], 'percent': percent})
    for item in districts.values():
        item['parties'].sort(key=lambda result: -result['percent'])
        del item['value']
    return {key: item for key, item in districts.items() if item['parties']}


def to_wgs84(easting, northing):
    """ETRS-TM35FIN (EPSG:3067) to [latitude, longitude]."""
    a, f, k0 = 6378137.0, 1 / 298.257222101, 0.9996
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    mu = northing / k0 / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256))
    foot = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu)
            + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
            + 151 * e1 ** 3 / 96 * math.sin(6 * mu))
    c = ep2 * math.cos(foot) ** 2
    t = math.tan(foot) ** 2
    root = 1 - e2 * math.sin(foot) ** 2
    n = a / math.sqrt(root)
    r = a * (1 - e2) / root ** 1.5
    d = (easting - 500000) / (n * k0)
    lat = foot - n * math.tan(foot) / r * (
        d ** 2 / 2 - (5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * ep2) * d ** 4 / 24
        + (61 + 90 * t + 298 * c + 45 * t ** 2 - 252 * ep2 - 3 * c ** 2) * d ** 6 / 720)
    lon = (d - (1 + 2 * t + c) * d ** 3 / 6
           + (5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * ep2 + 24 * t ** 2) * d ** 5 / 120
           ) / math.cos(foot)
    return [math.degrees(lat), 27 + math.degrees(lon)]


def columns_of(path):
    """The field names of a dBASE file."""
    with open(path, 'rb') as file:
        header = struct.unpack('<IHH', file.read(32)[4:12])[1]
        return [file.read(32)[:11].split(b'\0')[0].decode() for _ in range((header - 33) // 32)]


def position(row):
    """The building's [latitude, longitude], or None where the extract gives none."""
    columns = {name.casefold(): value for name, value in row.items()}
    try:
        first = float(columns['coordx'].replace(',', '.'))
        second = float(columns['coordy'].replace(',', '.'))
    except (KeyError, ValueError):
        return None
    # Northings are millions of metres and eastings are not, whichever column is which.
    easting, northing = sorted((first, second))
    if not (20_000 < easting < 800_000 and 6_600_000 < northing < 7_800_000):
        return None
    return to_wgs84(easting, northing)


def rows(path, encoding):
    """Records of a dBASE file as dictionaries."""
    with open(path, 'rb') as file:
        count, header, length = struct.unpack('<IHH', file.read(32)[4:12])
        layout, offset = {}, 1
        for _ in range((header - 33) // 32):
            field = file.read(32)
            name = field[:11].split(b'\0')[0].decode()
            layout[name] = slice(offset, offset + field[16])
            offset += field[16]
        file.seek(header)
        for _ in range(count):
            row = file.read(length)
            yield {name: row[part].decode(encoding, 'replace').strip()
                   for name, part in layout.items()}


def download(url, folder):
    path = os.path.join(folder, url.rsplit('/', 1)[1])
    subprocess.run(['curl', '-sS', '--fail', '--retry', '4', '-o', path, url], check=True)
    return path


def addresses(records, official):
    """Addresses and district building positions of the trusted municipalities."""
    found, verified, total = {}, collections.Counter(), collections.Counter()
    positions = collections.defaultdict(lambda: collections.defaultdict(list))
    for row in records:
        municipality, district = row['sijaintiku'], district_code(row['aanestysal'])
        number = re.match(r'\d*', row['katunumero'])[0]
        if not (municipality and district and number and row['postinumer']):
            continue
        match = official.get((municipality, district))
        good = bool(match) and name_key(match['name']) == name_key(row['aan_al_fi'])
        total[municipality] += 1
        verified[municipality] += good
        point = good and position(row)
        if point:
            positions[municipality][district].append(point)
        for street in {row['katunimi_f'].casefold(), row['katunimi_s'].casefold()} - {''}:
            key = (street, row['postinumer'], number)
            entry = found.setdefault(municipality, {})
            value = district if good else None
            # Buildings that disagree about an address make it unknown.
            entry[key] = value if entry.get(key, value) == value else None
    trusted = {
        municipality
        for municipality in found
        if verified[municipality] / total[municipality] >= TRUSTED_SHARE
    }
    return (
        {m: {key: value for key, value in found[m].items() if value} for m in trusted},
        {
            m: {
                district: [round(statistics.median(axis), 5) for axis in zip(*points)]
                for district, points in positions[m].items()
            }
            for m in trusted
        },
    )


def compact(entry):
    """street → postcode → district, or → number → district where the street is split."""
    streets = collections.defaultdict(lambda: collections.defaultdict(dict))
    for (street, postcode, number), district in entry.items():
        streets[street][postcode][number] = district
    return {
        street: {
            postcode: next(iter(numbers.values())) if len(set(numbers.values())) == 1 else numbers
            for postcode, numbers in sorted(postcodes.items())
        }
        for street, postcodes in sorted(streets.items())
    }


def main():
    official = results()
    merged = collections.defaultdict(dict)
    points = collections.defaultdict(dict)
    with tempfile.TemporaryDirectory() as folder:
        for year in EXTRACTS:
            base = f'{ARCHIVE}/{year}/osoiteet_{year}'
            with open(download(f'{base}.cpg', folder)) as file:
                encoding = 'utf-8' if 'UTF' in file.read().upper() else 'latin-1'
            path = download(f'{base}.dbf', folder)
            print(year, columns_of(path), flush=True)
            records = rows(path, encoding)
            found, located = addresses(records, official)
            for municipality, entry in found.items():
                merged[municipality].update(entry)
                # Extracts are read newest first; an older one only fills gaps.
                points[municipality] = located[municipality] | points[municipality]
            os.remove(path)

    assert sum(map(len, points.values())) > 1000, 'building positions are missing'
    assert len(merged) >= 270, f'only {len(merged)} municipalities'
    os.makedirs(OUTPUT, exist_ok=True)
    generated = datetime.datetime.now(datetime.timezone.utc).isoformat()
    for municipality, entry in sorted(merged.items()):
        used = set(entry.values())
        districts = {code: official[(municipality, code)] for code in sorted(used)}
        for code, district in districts.items():
            total = sum(result['percent'] for result in district['parties'])
            assert 98 < total < 102, f'{municipality} {code} shares add up to {total}'
        with open(os.path.join(OUTPUT, f'{municipality}.json'), 'w', encoding='utf-8') as file:
            json.dump({
                'generatedAt': generated,
                'licence': 'CC BY 4.0',
                'year': 2023,
                'sourceUrl': TABLE.format('en'),
                'districts': districts,
                'points': {code: points[municipality][code]
                           for code in districts if code in points[municipality]},
                'streets': compact(entry),
            }, file, ensure_ascii=False, separators=(',', ':'))
            file.write('\n')
    print(f'{len(merged)} municipalities, {sum(map(len, merged.values()))} street addresses')


if __name__ == '__main__':
    main()
