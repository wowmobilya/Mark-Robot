"""Refresh optional multilingual labels without rewriting canonical names or alias keys.
Usage: python scripts/build-city-locales.py DIRECTORY
DIRECTORY contains cities500.zip, cities15000.zip (or cities.zip), admin1CodesASCII.txt (or regions.txt), alternateNamesV2.zip.
Source: https://download.geonames.org/export/dump/ (GeoNames CC BY 4.0).
"""
import json
import re
import sys
from collections import defaultdict, Counter
from pathlib import Path
from zipfile import ZipFile

source = Path(sys.argv[1])
directory = Path(__file__).resolve().parents[1] / 'data' / 'cities'
regions = source / 'admin1CodesASCII.txt'
if not regions.exists():
    regions = source / 'regions.txt'
region_names, region_ids, ids = {}, {}, {}
for line in regions.read_text(encoding='utf8').splitlines():
    code, name, _, identifier = line.split('\t')
    region_names[code] = name
    region_ids[code[:2], name] = identifier

with ZipFile(source/'cities500.zip') as archive, archive.open('cities500.txt') as stream:
    for line in stream:
        row = line.decode().split('\t')
        if row[7] in {'PPLX','PPLQ','PPLH','PPLW'}:
            continue
        country = row[8]
        area = region_names.get(country + '.' + row[10], '')
        ids.setdefault((country, row[1].strip(), area), row[0])

wanted = {s.encode() for s in (*region_ids.values(), *ids.values())}
languages = ('ar','ru','tr','fr','en')
labels = defaultdict(dict)
with ZipFile(source/'alternateNamesV2.zip') as archive, archive.open('alternateNamesV2.txt') as stream:
    for raw in stream:
        if raw.split(b'\t', 2)[1] not in wanted:
            continue
        _, identifier, lang, label, preferred, short, colloquial, historic, _, end = raw.decode().rstrip('\r\n').split('\t')
        if lang not in languages or historic or colloquial or end:
            continue
        label = label.strip()
        if not label or len(label)>100 or re.search(r'[|<>\x00-\x1f\u202a-\u202e\u2066-\u2069]',label):
            continue
        score = (bool(preferred), not short)
        if lang not in labels[identifier] or score > labels[identifier][lang][0]:
            labels[identifier][lang] = (score,label)

def pack(identifier, name):
    names = labels.get(identifier,{})
    return '|'.join(value if value != name else '' for value in
                    (names.get(lang, (None, ''))[1] for lang in languages)).rstrip('|')

totals = Counter()
for file in sorted(directory.glob('??.json')):
    code, areas, rows = json.loads(file.read_text(encoding='utf8'))[:3]
    area_labels = [pack(region_ids.get((code, area)),area) for area in areas]
    for row in rows:
        del row[3:]
        name, index = row[:2]
        packed = pack(ids.get((code,name,areas[index])),name)
        if packed:
            row.append(packed)
            totals.update(lang for lang, label in zip(languages,packed.split('|')) if label)
    text = json.dumps([code,areas,rows,area_labels],ensure_ascii=False,separators=(',',':'))
    file.write_bytes((text+'\n').encode())
print('Added city labels distinct from canonical names:',totals)

# The small initial list must also be searchable while offline, without
# inserting a second option for an Arabic alias of the same city.
def rebuild_fallback():
    cities = source/'cities15000.zip'
    if not cities.exists():
        cities = source/'cities.zip'
    localized = defaultdict(dict)
    for file in directory.glob('??.json'):
        code, _, rows, _ = json.loads(file.read_text(encoding='utf8'))
        for row in rows:
            localized[code].setdefault(row[0],row[3] if len(row)>3 else '')
    initial = defaultdict(list)
    with ZipFile(cities) as archive, archive.open('cities15000.txt') as stream:
        for line in stream:
            row=line.decode().split('\t')
            code,name=row[8],row[1].strip()
            if not code or code=='TR' or row[7] in {'PPLX','PPLQ','PPLH','PPLW'} or not name or '|' in name:
                continue
            alias = next((a.strip() for a in row[3].split(',') if re.fullmatch(r'[\u0621-\u064a\u0660-\u0669 \-]{2,40}',a)), '')
            packed=localized[code].get(name,'')
            if alias==name or alias in packed.split('|'):
                alias=''
            initial[code].append((int(row[14]),name,packed,alias))
    countries={}
    for code,entries in sorted(initial.items()):
        unique={}
        for _,name,packed,alias in sorted(entries,reverse=True):
            value=name+'|'+packed
            if alias:
                value+='|'*(6-value.count('|'))+alias
            unique.setdefault(name,value.rstrip('|'))
        countries[code]='\n'.join(unique.values())
    path=directory.parents[1]/'location-data.js'
    original=path.read_text(encoding='utf8')
    prefix=original.split('\ncountries:',1)[0].replace('cities15000 (CC','cities15000 + alternateNamesV2 (CC')
    suffix=original.split(',\ndial:',1)[1]
    payload=json.dumps(countries,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    path.write_bytes((prefix+'\ncountries:'+payload+',\ndial:'+suffix).encode())
rebuild_fallback()
