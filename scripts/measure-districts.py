"""Experiment only: can addresses be tied to the 2023 voting districts?"""
import collections, gzip, json, re, struct, subprocess, sys, urllib.request

BASE = 'http://www.nic.funet.fi/index/geodata/dvv/osoitteet'
TABLE = 'https://pxdata.stat.fi/PXWeb/api/v1/fi/StatFin/evaa/13t2.px'


def get(url):
    subprocess.run(['curl', '-sS', '--fail', '--retry', '3', '-o', url.rsplit('/', 1)[1], url], check=True)
    return url.rsplit('/', 1)[1]


def norm(code):
    match = re.fullmatch(r'0*(\d+)\s*([A-ZÅÄÖ]?)', code.strip())
    return f'{int(match[1]):03d}{match[2]}' if match else code.strip()


def key(name):
    return re.sub(r'[^0-9a-zåäö]+', '', name.casefold())


trusted = {}
meta = json.load(urllib.request.urlopen(TABLE, timeout=60))
area = next(v for v in meta['variables'] if 'nestys' in v['code'])
official = {}
for value, text in zip(area['values'], area['valueTexts']):
    if re.fullmatch(r'\d{5}\w+', value):
        official[(value[2:5], norm(value[5:]))] = key(text.split(None, 2)[2])
print(f'RESULT official districts {len(official)} in {len({m for m, _ in official})} municipalities')


def read(path, encoding):
    with open(path, 'rb') as file:
        head = file.read(32)
        count, header, length = struct.unpack('<IHH', head[4:12])
        layout, offset = {}, 1
        for _ in range((header - 33) // 32):
            field = file.read(32)
            name = field[:11].split(b'\0')[0].decode()
            layout[name] = slice(offset, offset + field[16])
            offset += field[16]
        file.seek(header)
        for _ in range(count):
            row = file.read(length)
            yield {name: row[part].decode(encoding, 'replace').strip() for name, part in layout.items()}


versions = {}
for year in ('2022', '2025'):
    cpg = open(get(f'{BASE}/{year}/osoiteet_{year}.cpg')).read().strip()
    path = get(f'{BASE}/{year}/osoiteet_{year}.dbf')
    addresses, names = {}, {}
    for row in read(path, 'utf-8' if 'UTF' in cpg.upper() else 'latin-1'):
        muni, district = row['sijaintiku'], norm(row['aanestysal'])
        if not (muni and district and row['katunimi_f'] and row['katunumero']):
            continue
        number = re.match(r'\d*', row['katunumero'])[0]
        addresses[(muni, row['katunimi_f'].lower(), number)] = district
        names[(muni, district)] = row['aan_al_fi']
    versions[year] = addresses
    known = sum((m, d) in official for (m, _, _), d in addresses.items())
    same_name = sum(official.get((m, d)) == key(names[(m, d)]) for (m, _, _), d in addresses.items())
    by_muni = collections.defaultdict(set)
    for muni, district in names:
        by_muni[muni].add(district)
    exact = [m for m in {m for m, _ in official} if by_muni[m] == {d for n, d in official if n == m}]
    total = len(addresses)
    good, per = collections.Counter(), collections.Counter()
    for (m, _, _), d in addresses.items():
        per[m] += 1
        good[m] += official.get((m, d)) == key(names[(m, d)])
    trusted[year] = {m for m in per if good[m] / per[m] >= 0.98}
    print(f'RESULT {year} municipalities with at least 98% verified by name: {len(trusted[year])}, holding {sum(per[m] for m in trusted[year]) / total:.2%} of addresses')
    worst = [(m, f'{good[m] / per[m]:.0%}', per[m]) for m, _ in per.most_common() if m not in trusted[year]][:8]
    print(f'RESULT {year} largest unverified: {worst}')
    misses = [(m, d, official.get((m, d)), key(names[(m, d)])) for (m, d) in names if official.get((m, d)) != key(names[(m, d)])]
    print(f'RESULT {year} name mismatch examples: {misses[::max(1, len(misses) // 8)][:8]}')
    print(f'RESULT {year} ({cpg}): addresses {total}, code exists {known / total:.2%}, code and name match {same_name / total:.2%}, municipalities with identical district list {len(exact)}')

    # Size: a street in one district is one entry; others list their numbers.
    streets = collections.defaultdict(lambda: collections.defaultdict(dict))
    for (muni, street, number), district in addresses.items():
        streets[muni][street][number] = district
    sizes = {}
    for muni, items in streets.items():
        compact = {s: (next(iter(n.values())) if len(set(n.values())) == 1 else n) for s, n in items.items()}
        raw = json.dumps(compact, ensure_ascii=False, separators=(',', ':')).encode()
        sizes[muni] = (len(raw), len(gzip.compress(raw)))
    big = max(sizes, key=lambda m: sizes[m][0])
    print(f'RESULT {year} size: total {sum(s[0] for s in sizes.values()) / 2**20:.2f} MiB (gzip {sum(s[1] for s in sizes.values()) / 2**20:.2f}), largest {big} {sizes[big][0] / 2**10:.0f} KiB (gzip {sizes[big][1] / 2**10:.0f})')

totals = collections.Counter(m for m, _, _ in versions['2022'])
either = trusted['2022'] | trusted['2025']
print(f"RESULT verified in either version: {len(either)} municipalities, {sum(totals[m] for m in either) / sum(totals.values()):.2%} of addresses")
both = versions['2022'].keys() & versions['2025'].keys()
print(f"RESULT same district in 2022 and 2025: {sum(versions['2022'][k] == versions['2025'][k] for k in both) / len(both):.2%} of {len(both)}")
for street, number in (('kytömaanpolku', '3'), ('kauppapuistikko', '10'), ('mannerheimintie', '10'), ('hämeenkatu', '5')):
    for muni in ('905', '091', '837'):
        key = (muni, street, number)
        if key in both:
            d = versions['2022'][key]
            print(f"RESULT sample {muni} {street} {number}: 2022 {d} ({official.get((muni, d))}), 2025 {versions['2025'][key]}")
