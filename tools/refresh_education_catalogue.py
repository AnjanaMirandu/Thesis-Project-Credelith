"""Build an attributed reference snapshot from Lithuania's public education registers.

Usage: python tools/refresh_education_catalogue.py --as-of 2026-10-29 [--download]
Cached source files are kept outside the app in .thesis-review/education-registry.
Only current university-sector providers and their university-study programmes are
published. Colleges, schools, historical entities and standalone academic-unit
records are outside the current Lithuania-university scope. No students or staff.
"""
import argparse
import collections
import hashlib
import json
import pathlib
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = ROOT / '.thesis-review' / 'education-registry'
INSTITUTIONS = 'https://get.data.gov.lt/datasets/gov/lsd/svietimo_istaigos/SvietimoIstaiga'
PROGRAMMES = 'https://get.data.gov.lt/datasets/gov/nsa/smpkr/studiju_mokymu_programu_duomenys/StudijuPrograma'
FRAMEWORK = 'https://skvc.lrv.lt/en/education-in-lithuania/higher-education/'
SCHOOL_FRAMEWORK = 'https://skvc.lrv.lt/en/education-in-lithuania/general-education/'
TYPES = {
    'Universitetas': ('university', 'University-sector entry'),
    'Kolegija': ('college', 'College-sector entry'),
    'Gimnazija': ('school', 'Gymnasium'),
    'Progimnazija': ('school', 'Progymnasium'),
    'Pradinė mokykla': ('school', 'Primary school'),
    'Pagrindinė mokykla': ('school', 'Basic / lower-secondary school'),
}
# Explicitly identifiable academic-unit records in the source. Do not infer parents
# from a missing ins_motin_id or treat the register's sector label as a legal entity.
UNIT_CODES = {'3','5','7','11','1672','5528','6880','6887','6888','6984','6992','6993','7017','7027','7028','7198','7369','7409','7413'}

def normalise(value):
    return ''.join(c for c in unicodedata.normalize('NFD', str(value or '')).casefold() if unicodedata.category(c) != 'Mn')

def request_json(url):
    for attempt in range(4):
        try:
            request = urllib.request.Request(url, headers={'Accept':'application/json', 'User-Agent':'PPDACV-public-catalogue/1.0'})
            with urllib.request.urlopen(request, timeout=45) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503) or attempt == 3:
                raise
            retry = error.headers.get('Retry-After', '5')
            delay = min(int(retry), 30) if retry.isdigit() else 5
            print(f'Public service requested a retry; waiting {delay}s.', flush=True)
            time.sleep(delay)

def download(name, endpoint):
    rows, seen, token, pages = [], set(), None, 0
    while True:
        query = '?limit(10000)' + (f'&page({urllib.parse.quote(json.dumps(token))})' if token else '')
        page = request_json(endpoint + query)
        incoming = page.get('_data', [])
        if not incoming:
            break
        if any(row['_id'] in seen for row in incoming):
            raise ValueError('Duplicate registry page; snapshot not published.')
        rows.extend(incoming)
        seen.update(row['_id'] for row in incoming)
        pages += 1
        token = page.get('_page', {}).get('next')
        if not token:
            break
        time.sleep(2)
    expected = request_json(endpoint + '?count()')['_data'][0]['count()']
    if len(rows) != expected:
        raise ValueError(f'{name}: fetched {len(rows)} of {expected}; snapshot not published.')
    CACHE.mkdir(parents=True, exist_ok=True)
    (CACHE / f'{name}.json').write_text(json.dumps({'_data':rows, 'source':endpoint, 'count':expected, 'pages':pages}, ensure_ascii=False), encoding='utf-8')

def read_cache(name, endpoint):
    raw = (CACHE / f'{name}.json').read_bytes()
    data = json.loads(raw)
    rows = data['_data']
    if data.get('source') != endpoint or data.get('count') != len(rows) or len({r['_id'] for r in rows}) != len(rows):
        raise ValueError(f'{name}: incomplete or unverified source cache.')
    return rows, hashlib.sha256(raw).hexdigest()

def registered(row, start_key, end_key, as_of):
    return (not row.get(start_key) or row[start_key] <= as_of) and (not row.get(end_key) or row[end_key] > as_of)

def classification(row):
    """Cycle/family mapping only. This never fabricates an exact awarded title."""
    cycle, study_type = row.get('stud_pakopa_en'), row.get('prg_lygmuo_en')
    if cycle == 'First cycle studies':
        return ('Professional bachelor', 'Professional bachelor degree', 6) if study_type == 'College studies' else ('Bachelor', 'Bachelor degree', 6)
    if cycle == 'Second cycle studies': return ('Master', 'Master degree', 7)
    if cycle == 'Integrated studies': return ('Integrated master', 'Master degree (integrated studies)', 7)
    if cycle == 'Short qualification studies': return ('Short cycle', 'Short-cycle higher education qualification', 5)
    if cycle and 'Professional studies' in cycle: return ('Professional / non-degree', 'Professional qualification; not a doctoral degree', None)
    if study_type == 'Vocational training': return ('Vocational', 'Vocational qualification; exact title and level require a programme source', None)
    if study_type == 'General education':
        name = normalise(row.get('prg_pavad_lt'))
        if 'individualiz' in name or 'socialiniu igudziu' in name: return ('General education (individualised)', 'Consult the specific curriculum', None)
        if 'vidurinio' in name: return ('Upper secondary', 'Maturity Certificate (Brandos atestatas)', 4)
        if 'pagrindinio' in name: return ('Basic / lower secondary', 'Basic Education Certificate', 3)
        if 'pradinio' in name: return ('Primary education', 'Primary Education Certificate', None)
        return ('General education', 'Consult the specific curriculum', None)
    return ('Not classified', 'Not supplied by the register', None)

def build(as_of):
    institutions, institution_hash = read_cache('institutions', INSTITUTIONS)
    programmes, programme_hash = read_cache('programmes', PROGRAMMES)
    details = json.loads((ROOT / 'frontend/src/data/institution-details.json').read_text(encoding='utf-8'))
    profiles, enrichment = details['profiles'], details['programmeDetails']
    faculty_path = ROOT / 'frontend/src/data/programme-faculties.json'
    faculty_enrichment = json.loads(faculty_path.read_text(encoding='utf-8'))['programmes'] if faculty_path.exists() else {}
    aikos_path = CACHE / 'aikos-programmes.json'
    aikos = json.loads(aikos_path.read_text(encoding='utf-8')) if aikos_path.exists() else None
    output_institutions, excluded_by_preference = [], 0
    for row in institutions:
        if row.get('ins_pagr_tipas') not in TYPES or not registered(row, 'ins_ireg_smir_data', 'ins_isreg_smir_data', as_of) or not row.get('ins_pavad_lt'):
            continue
        # Preserve the user's earlier exclusion of one unrelated school's identity.
        if 'didzdvar' in normalise(row['ins_pavad_lt']):
            excluded_by_preference += 1
            continue
        code = str(row.get('ins_kodas') or '')
        profile = profiles.get(code, {})
        group, kind = TYPES[row['ins_pagr_tipas']]
        role = 'Academic unit / branch' if code in UNIT_CODES else 'Registry entry'
        if code in profiles: role = 'Institution'
        if code == '300975749': role = 'Foreign university branch'
        if code == '302296985': role = 'Associated training centre'
        if profile.get('notice'): role = 'Historical / incorporated institution'
        if group != 'university' or role not in {'Institution', 'Foreign university branch'}:
            continue
        output_institutions.append({'id':row['_id'], 'registryId':row.get('ins_id'), 'code':code, 'name':row['ins_pavad_lt'], 'alias':profile.get('alias',''),
          'group':group, 'kind':kind, 'originalType':row['ins_pagr_tipas'], 'entryRole':role, 'municipality':row.get('sav_pav') or '', 'locality':row.get('gyv_pav') or '',
          'registeredOn':row.get('ins_ireg_smir_data'), 'website':profile.get('website'), 'units':profile.get('units',[]), 'unitsSource':profile.get('unitsSource'),
          'notice':profile.get('notice'), 'noticeSource':profile.get('noticeSource'), 'source':f"{INSTITUTIONS}/{row['_id']}"})
    university_codes = {record['code'] for record in output_institutions}
    output_programmes = []
    for row in programmes:
        if not registered(row, 'prg_ireg_data', 'prg_isreg_data', as_of): continue
        if row.get('prg_lygmuo_en') != 'University studies': continue
        code, institution_code = row['prg_valst_kodas'], str(row.get('prg_reg_inst_kodas') or '')
        if institution_code not in university_codes: continue
        extra = {**faculty_enrichment.get(code, {}), **enrichment.get(code, {})}
        live = aikos['programmes'].get(code,{}) if aikos else {}
        # Codes are stable identifiers, but a changed title may indicate a revision.
        # Enrich only exact title matches; do not silently merge renamed programmes.
        if live and normalise(row['prg_pavad_lt']) not in {normalise(name) for name in live['namesLt']}: live = {}
        if live:
            extra.setdefault('award', live.get('award'))
            if extra.get('award') and not extra.get('awardSource'): extra['awardSource'] = live['source']
            extra['languages'] = live['languages']
            extra['languageSource'] = live['source']
        if extra.get('institutionCode') and extra['institutionCode'] != institution_code:
            raise ValueError(f'Programme {code}: institution mismatch in verified details.')
        level, award_family, eqf = classification(row)
        credits = row.get('prg_apimtis_kred')
        output_programmes.append({'id':row['_id'], 'code':code, 'name':row.get('prg_pavad_en') or row['prg_pavad_lt'], 'nameLt':row['prg_pavad_lt'],
          'institution':row.get('prg_reg_inst_en') or row.get('prg_reg_inst_lt') or '', 'institutionLt':row.get('prg_reg_inst_lt') or '', 'institutionCode':institution_code,
          'studyType':row.get('prg_lygmuo_en'), 'cycle':row.get('stud_pakopa_en'), 'level':level, 'awardFamily':award_family, 'eqf':eqf,
          'studyTypeLt':row.get('prg_lygmuo_lt'), 'cycleLt':row.get('stud_pakopa_lt'),
          'credits':credits if credits and credits > 0 else None, 'field':row.get('stud_sritis_en') or row.get('stud_sritis_lt'), 'subfield':row.get('stud_posritis_en') or row.get('stud_posritis_lt'),
          'fieldLt':row.get('stud_sritis_lt'), 'subfieldLt':row.get('stud_posritis_lt'),
          'faculty':extra.get('faculty'), 'facultySource':extra.get('facultySource'), 'award':extra.get('award'), 'awardSource':extra.get('awardSource'),
          'languages':extra.get('languages',[]), 'duration':extra.get('duration'),
          'languageSource':extra.get('languageSource') or extra.get('awardSource') if extra.get('languages') else None,
          'creditNote':f"AIKOS lists {live['credits']:g} credits; the SMPKR snapshot lists {credits:g}. Check the institutional programme source." if live and live.get('credits') and credits and live['credits'] != credits else None,
          'registeredOn':row.get('prg_ireg_data'), 'recordUpdatedOn':row.get('duom_paskut_redag'), 'source':f"{PROGRAMMES}/{row['_id']}",
          'levelSource':SCHOOL_FRAMEWORK if row.get('prg_lygmuo_en') == 'General education' else FRAMEWORK})
    output_institutions.sort(key=lambda r: normalise(r['name']))
    output_programmes.sort(key=lambda r: (normalise(r['name']), normalise(r['institution'])))
    summary = {'institutionEntries':len(output_institutions), 'programmeEntries':len(output_programmes),
      'institutionGroups':dict(collections.Counter(r['group'] for r in output_institutions)), 'programmeLevels':dict(collections.Counter(r['level'] for r in output_programmes)),
      'verifiedUnitLists':sum(bool(r['units']) for r in output_institutions), 'verifiedAcademicUnits':sum(len(r['units']) for r in output_institutions),
      'verifiedProgrammeFaculties':sum(bool(r['faculty']) for r in output_programmes), 'verifiedExactAwards':sum(bool(r['award']) for r in output_programmes)}
    summary['verifiedLanguageEntries'] = sum(bool(r['languages']) for r in output_programmes)
    payload = {'metadata':{'version':1, 'retrievedOn':as_of, 'sourceCounts':{'institutions':len(institutions),'programmes':len(programmes)}, 'summary':summary,
      'scope':'Lithuanian universities', 'scopeVersion':1, 'scopeUpdatedOn':'2026-10-30',
      'preferenceExclusions':excluded_by_preference, 'sourceHashes':{'institutions':institution_hash,'programmes':programme_hash},
      'sources':[{'title':'Education and research institutions (ŠMIR)', 'url':'https://data.gov.lt/datasets/2024/', 'api':INSTITUTIONS, 'publisher':'State Data Agency', 'publishedOn':'2026-05-15', 'licence':'CC BY 4.0'},
                 {'title':'Study and training programmes (SMPKR)', 'url':'https://data.gov.lt/datasets/3918/', 'api':PROGRAMMES, 'publisher':'State Data Agency / National Agency for Education', 'publishedOn':'2026-08-01', 'licence':'CC BY 4.0'}]},
      'institutions':output_institutions, 'programmes':output_programmes}
    if aikos:
        payload['metadata']['aikosExport'] = {key:aikos[key] for key in ['retrievedOn','source','sourceSha256','exportRows','uniqueCodes','ambiguousAwardsExcluded']}
    destination = ROOT / 'frontend/public/reference/education-catalogue.json'
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_suffix('.tmp')
    temporary.write_text(json.dumps(payload, ensure_ascii=False, separators=(',',':')), encoding='utf-8')
    temporary.replace(destination)
    print(json.dumps(summary, ensure_ascii=True, indent=2))
    print(f'Snapshot saved: {destination.relative_to(ROOT)} ({destination.stat().st_size:,} bytes)')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--as-of', required=True)
    parser.add_argument('--download', action='store_true')
    args = parser.parse_args()
    import datetime
    datetime.date.fromisoformat(args.as_of)
    if args.download:
        download('institutions', INSTITUTIONS)
        time.sleep(2)
        download('programmes', PROGRAMMES)
    build(args.as_of)
