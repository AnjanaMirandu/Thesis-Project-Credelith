"""Read the unmodified public AIKOS XLSX export into a keyed JSON source cache.

No workbook values, styles or formulas are changed. Blank award cells remain blank;
conflicting nonblank awards for one programme code are not resolved by guessing.
"""
import collections
import hashlib
import json
import re
import xml.etree.ElementTree as ET
import zipfile
from refresh_education_catalogue import CACHE

SOURCE = 'https://www.aikos.smm.lt/Registrai/Studiju-programos/SitePages/Pagrindinis.aspx'
LANGUAGES = {'anglų':'English','lietuvių':'Lithuanian','rusų':'Russian','lenkų':'Polish','baltarusių':'Belarusian','vokiečių':'German','prancūzų':'French','ispanų':'Spanish','italų':'Italian','ukrainiečių':'Ukrainian','latvių':'Latvian','danų':'Danish','norvegų':'Norwegian','suomių':'Finnish','švedų':'Swedish'}

def main():
    path = CACHE / 'aikos-programmes.xlsx'
    ns = {'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
    rows = []
    with zipfile.ZipFile(path) as archive:
        strings = []
        if 'xl/sharedStrings.xml' in archive.namelist():
            strings = [''.join(node.itertext()) for node in ET.fromstring(archive.read('xl/sharedStrings.xml')).findall('s:si',ns)]
        sheets = [name for name in archive.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+\.xml',name)]
        if len(sheets) != 1: raise ValueError('Unexpected export sheet structure.')
        for row in ET.fromstring(archive.read(sheets[0])).findall('.//s:sheetData/s:row',ns):
            values = {}
            for cell in row.findall('s:c',ns):
                value = cell.find('s:v',ns)
                inline = cell.find('s:is',ns)
                value = value.text if value is not None else ''.join(inline.itertext()) if inline is not None else None
                if cell.attrib.get('t') == 's' and value is not None: value = strings[int(value)]
                values[re.sub(r'\d+$','',cell.attrib['r'])] = value
            rows.append(values)
    if rows[0].get('C') != 'Programos valstybinis kodas' or rows[0].get('F') != 'Suteikiamos kvalifikacijos':
        raise ValueError('Unexpected AIKOS columns; no enrichment published.')
    grouped = collections.defaultdict(list)
    for row in rows[1:]:
        code = (row.get('C') or '').strip()
        if not code: raise ValueError('Missing programme code in export.')
        grouped[code].append(row)
    records = {}
    ambiguous = 0
    for code, variants in grouped.items():
        awards = {' '.join(row['F'].split()) for row in variants if row.get('F') and row['F'].strip()}
        if len(awards) > 1: ambiguous += 1
        names = sorted({row.get('E','').strip() for row in variants})
        languages = sorted({LANGUAGES.get(value.strip(),value.strip()) for row in variants for value in (row.get('H') or '').split(',') if value.strip()})
        credits = sorted({float(row['G']) for row in variants if row.get('G')})
        records[code] = {'namesLt':names, 'award':next(iter(awards)) if len(awards) == 1 else None, 'languages':languages, 'credits':credits[0] if len(credits) == 1 else None, 'source':SOURCE}
    payload = {'retrievedOn':'2026-10-29','source':SOURCE,'sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(), 'exportRows':len(rows)-1, 'uniqueCodes':len(records), 'ambiguousAwardsExcluded':ambiguous,'programmes':records}
    (CACHE/'aikos-programmes.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2),encoding='utf-8')
    print(f'AIKOS: {len(rows)-1} export rows; {len(records)} unique codes; {sum(bool(r["award"]) for r in records.values())} unambiguous exact awards; {ambiguous} conflicting awards withheld.')

if __name__ == '__main__': main()
