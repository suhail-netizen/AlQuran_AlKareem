#!/usr/bin/env python3
"""Build launcher/prayer/cities.json: the regions, countries and cities offered in prayer-times settings.

Sources (pinned):
  - Cities: GeoNames "cities15000" (every place with 15,000+ people: name, coordinates, time zone,
    population, alternate names), CC BY 4.0, https://www.geonames.org/ -- taken from the npm package
    cities-15000-structured 1.0.1, which bundles the GeoNames file unchanged.
  - Country names in Arabic and English: npm i18n-iso-countries 7.14.0 (MIT).

Arabic city names: GeoNames lists alternate names without their language, so the Arabic name is the
first alternate name written only in Arabic letters (not Persian or Urdu ones), preferring one that
begins with "ال". It is used for cities in Arab countries only, where GeoNames' Arabic names are
reliable; other cities show their usual (Latin) name in both languages. The hand-checked names of the app's original city
list (prayer-core.js CITIES) win where they match.

Run: python3 tools/build_cities.py
"""
import io
import json
import math
import os
import re
import tarfile
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'launcher', 'prayer', 'cities.json')
CITIES_TGZ = 'https://registry.npmjs.org/cities-15000-structured/-/cities-15000-structured-1.0.1.tgz'
COUNTRIES_TGZ = 'https://registry.npmjs.org/i18n-iso-countries/-/i18n-iso-countries-7.14.0.tgz'

ARAB = set('SA AE KW QA BH OM YE IQ JO SY LB PS EG SD LY TN DZ MA MR SO DJ KM'.split())
SOUTH_AMERICA = set('AR BO BR CL CO EC FK GF GY PY PE SR UY VE'.split())
REGIONS = [
    ['arab', 'الدول العربية', 'Arab countries'],
    ['asia', 'آسيا', 'Asia'],
    ['africa', 'أفريقيا', 'Africa'],
    ['europe', 'أوروبا', 'Europe'],
    ['namerica', 'أمريكا الشمالية والوسطى', 'North and Central America'],
    ['samerica', 'أمريكا الجنوبية', 'South America'],
    ['oceania', 'أستراليا والمحيط الهادئ', 'Australia and the Pacific'],
]
# The calculation method (and Asr) usually used in a country; offered when the user picks it.
METHOD = {
    'SA': 'UmmAlQura', 'YE': 'UmmAlQura', 'BH': 'UmmAlQura', 'OM': 'UmmAlQura',
    'AE': 'Dubai', 'KW': 'Kuwait', 'QA': 'Qatar',
    'EG': 'Egyptian', 'SD': 'Egyptian', 'LY': 'Egyptian', 'SY': 'Egyptian', 'LB': 'Egyptian', 'IQ': 'Egyptian',
    'JO': 'Egyptian', 'PS': 'Egyptian', 'DZ': 'Egyptian', 'TN': 'Egyptian', 'MA': 'Egyptian', 'MY': 'Singapore',
    'PK': 'Karachi', 'IN': 'Karachi', 'BD': 'Karachi', 'AF': 'Karachi', 'TR': 'Turkey', 'SG': 'Singapore',
    'ID': 'Singapore', 'BN': 'Singapore', 'US': 'NorthAmerica', 'CA': 'NorthAmerica', 'IR': 'Tehran',
    'GB': 'MoonsightingCommittee',
}
HANAFI = set('PK IN BD AF'.split())

ARABIC_ONLY = re.compile('^[ء-غف-ي \\-]+$')


def fetch_tgz(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'cities-build'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return tarfile.open(fileobj=io.BytesIO(r.read()))


def arabic_name(alternates):
    names = [n.strip() for n in alternates if ARABIC_ONLY.match(n.strip())]
    names = [n for n in names if not any(ch in w[:-1] for w in n.split() for ch in 'ىة')]  # ى and ة end words
    # Prefer the form with the article (الرياض over رياض), then one not ending in ى (Egyptian spelling).
    names.sort(key=lambda n: (not n.startswith('ال'), n.endswith('ى')))
    return names[0] if names else ''


def original_list():
    """The app's own hand-checked cities: [id, ar, en, lat, lng, tz]."""
    src = open(os.path.join(ROOT, 'launcher', 'prayer', 'prayer-core.js'), encoding='utf-8').read()
    return [(m[1], m[2], float(m[3]), float(m[4])) for m in
            re.finditer(r"\['[a-z]+', '([^']+)', '([^']+)', ([\d.]+), ([\d.]+), '[^']+'\]", src)]


def km(a, b, c, d):
    p = math.pi / 180
    x = (d - b) * p * math.cos((a + c) / 2 * p)
    return 6371 * math.hypot(x, (c - a) * p)


def main():
    with fetch_tgz(COUNTRIES_TGZ) as t:
        ar = json.load(t.extractfile('package/langs/ar.json'))['countries']
        en = json.load(t.extractfile('package/langs/en.json'))['countries']
    with fetch_tgz(CITIES_TGZ) as t:
        rows = t.extractfile('package/dist/cities15000.txt').read().decode('utf-8').splitlines()

    first = name = lambda v: v if isinstance(v, str) else v[0]
    originals = original_list()
    tzs, tz_index, by_country, tz_count = [], {}, {}, {}
    for line in rows:
        f = line.split('\t')
        if len(f) < 18 or f[6] != 'P':
            continue
        gid, nm, ascii_nm, alts, lat, lng, cc, pop, tz = f[0], f[1], f[2], f[3], float(f[4]), float(f[5]), f[8], int(f[14] or 0), f[17]
        if not tz or cc not in en:
            continue
        nar = ''
        for oar, oen, olat, olng in originals:
            close = km(lat, lng, olat, olng)
            if close < 30 and (oen.lower() in nm.lower() or nm.lower() in oen.lower() or oen.lower() in alts.lower() or close < 3):
                nar, nm = oar, oen
                break
        if not nar and cc in ARAB:
            nar = arabic_name(alts.split(','))
        if tz not in tz_index:
            tz_index[tz] = len(tzs)
            tzs.append(tz)
        tz_count.setdefault(cc, {}).setdefault(tz.split('/')[0], 0)
        tz_count[cc][tz.split('/')[0]] += 1
        by_country.setdefault(cc, []).append((pop, [int(gid), nm, nar, round(lat, 3), round(lng, 3), tz_index[tz]]))

    countries = {}
    for cc, items in by_country.items():
        items.sort(key=lambda x: -x[0])
        area = max(tz_count[cc], key=tz_count[cc].get)
        region = ('arab' if cc in ARAB else 'samerica' if cc in SOUTH_AMERICA else
                  {'Asia': 'asia', 'Africa': 'africa', 'Europe': 'europe', 'America': 'namerica',
                   'Australia': 'oceania', 'Pacific': 'oceania', 'Indian': 'africa', 'Atlantic': 'europe',
                   'Antarctica': 'oceania', 'Arctic': 'europe'}.get(area, 'asia'))
        if area == 'Indian' and cc in ('MV', 'IO', 'CX', 'CC'):
            region = 'asia'
        countries[cc] = {
            'n': [first(ar.get(cc, en[cc])), first(en[cc])], 'r': region,
            'm': METHOD.get(cc, 'MuslimWorldLeague'), 'a': 'hanafi' if cc in HANAFI else 'shafi',
            'c': [x[1] for x in items],
        }
    data = {
        'about': 'Cities: GeoNames cities15000 (CC BY 4.0, geonames.org). Country names: i18n-iso-countries (MIT). '
                 'Built by tools/build_cities.py. City rows: [geonameid, name, Arabic name or "", lat, lng, tz index].',
        'regions': REGIONS, 'tz': tzs, 'countries': countries,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    n = sum(len(c['c']) for c in countries.values())
    print(f'{len(countries)} countries, {n} cities, {os.path.getsize(OUT):,} bytes')


if __name__ == '__main__':
    main()
