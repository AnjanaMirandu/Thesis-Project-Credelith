import importlib.util
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('catalogue_importer', ROOT/'tools/refresh_education_catalogue.py')
importer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(importer)

class EducationDataTests(unittest.TestCase):
    def test_degree_families_follow_cycles_not_occupational_names(self):
        self.assertEqual(importer.classification({'stud_pakopa_en':'Integrated studies','prg_lygmuo_en':'University studies','prg_pavad_en':'Medicine'}),('Integrated master','Master degree (integrated studies)',7))
        self.assertEqual(importer.classification({'stud_pakopa_en':'First cycle studies','prg_lygmuo_en':'College studies'})[0],'Professional bachelor')
        self.assertEqual(importer.classification({'stud_pakopa_en':'Short qualification studies','prg_lygmuo_en':'College studies'})[2],5)
        self.assertEqual(importer.classification({'stud_pakopa_en':'Professional studies (residency)','prg_lygmuo_en':'University studies'})[0],'Professional / non-degree')

    def test_school_and_vocational_qualifications_are_not_bachelor_degrees(self):
        self.assertEqual(importer.classification({'prg_lygmuo_en':'General education','prg_pavad_lt':'Vidurinio ugdymo programa'})[2],4)
        self.assertEqual(importer.classification({'prg_lygmuo_en':'General education','prg_pavad_lt':'Pagrindinio ugdymo individualizuota programa'})[2],None)
        self.assertEqual(importer.classification({'prg_lygmuo_en':'Vocational training'})[2],None)

    def test_record_registration_cutoffs(self):
        self.assertFalse(importer.registered({'start':'2026-11-01'},'start','end','2026-10-29'))
        self.assertFalse(importer.registered({'end':'2026-10-29'},'start','end','2026-10-29'))
        self.assertTrue(importer.registered({'start':'2001-01-01','end':None},'start','end','2026-10-29'))

    def test_partial_or_duplicate_source_download_cannot_be_published(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(importer,'CACHE',pathlib.Path(directory)):
            target=pathlib.Path(directory)/'institutions.json'
            for payload in [{'_data':[{'_id':'one'}],'source':importer.INSTITUTIONS,'count':2},{'_data':[{'_id':'one'},{'_id':'one'}],'source':importer.INSTITUTIONS,'count':2}]:
                target.write_text(json.dumps(payload),encoding='utf-8')
                with self.assertRaises(ValueError): importer.read_cache('institutions',importer.INSTITUTIONS)

    def test_enriched_faculties_join_by_programme_code_and_institution(self):
        data=json.loads((ROOT/'frontend/public/reference/education-catalogue.json').read_text(encoding='utf-8'))
        by_code={record['code']:record for record in data['programmes']}
        mappings=json.loads((ROOT/'frontend/src/data/programme-faculties.json').read_text(encoding='utf-8'))
        for code,record in mappings['programmes'].items():
            self.assertEqual(record['institutionCode'],by_code[code]['institutionCode'])
            self.assertTrue(record['facultySource'].startswith('https://'))
        self.assertEqual(mappings['ambiguousExcluded'],3)

    def test_published_scope_contains_only_current_universities_and_their_university_studies(self):
        data=json.loads((ROOT/'frontend/public/reference/education-catalogue.json').read_text(encoding='utf-8'))
        self.assertEqual(set(data['metadata']['summary']['institutionGroups']),{'university'})
        self.assertEqual(data['metadata']['scope'],'Lithuanian universities')
        self.assertEqual(len(data['institutions']),17)
        self.assertEqual(len(data['programmes']),975)
        codes={record['code'] for record in data['institutions']}
        self.assertTrue(all(record['entryRole'] in {'Institution','Foreign university branch'} for record in data['institutions']))
        self.assertTrue(all(record['studyType']=='University studies' and record['institutionCode'] in codes for record in data['programmes']))
        self.assertTrue(all(record['studyTypeLt'] for record in data['programmes']))
        self.assertTrue(all(record['nameLt'] for record in data['programmes']))

if __name__ == '__main__': unittest.main()
