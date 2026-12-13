import unittest
from licenses import license_info, annotate_licenses
from update_catalog import group_models


class LicenseTests(unittest.TestCase):
    def info(self, value=None, **extra):
        card = {'license': value, **extra} if value is not None else extra
        return license_info({'id': 'a/model', 'cardData': card})

    def test_known_categories(self):
        for value in ('mit', 'apache-2.0'):
            info = self.info(value)
            self.assertTrue(info['permissive'])
            self.assertEqual(info['commercial_use'], 'allowed')
            self.assertFalse(info['requires_commercial_license'])
        self.assertEqual(self.info('gpl-3.0')['category'], 'conditional')
        self.assertEqual(self.info('cc-by-nc-4.0')['commercial_use'], 'disallowed')
        self.assertTrue(self.info('other', license_name='commercial-license-required')['requires_commercial_license'])

    def test_custom_missing_and_conflicting(self):
        for value in (None, 'other', 'proprietary', 'commercial'):
            self.assertEqual(self.info(value)['commercial_use'], 'unknown')
        info = license_info({'id':'a/model','tags':['license:mit'],'cardData':{'license':'apache-2.0'}})
        self.assertEqual(info['commercial_use'], 'unknown')
        self.assertIn('Conflicting', info['notes'][0])

    def test_multilicense(self):
        ambiguous = self.info(['mit','gpl-3.0'])
        self.assertEqual(ambiguous['combination'], 'unspecified')
        self.assertIsNone(ambiguous['permissive'])
        self.assertTrue(self.info('MIT OR GPL-3.0')['permissive'])
        self.assertFalse(self.info('MIT AND GPL-3.0')['permissive'])
        self.assertEqual(self.info('MIT AND CC-BY-NC-4.0')['commercial_use'], 'disallowed')
        self.assertEqual(self.info('(MIT OR GPL-3.0) AND Apache-2.0')['commercial_use'], 'unknown')

    def test_upstream_restrictions_and_missing_parents(self):
        records = [
            {'id':'a/base','parents':[],'license_info':self.info('cc-by-nc-4.0')},
            {'id':'a/tune','parents':[{'id':'a/base','relation':'fine-tune'}],'license_info':self.info('mit')},
            {'id':'a/unknown','parents':[{'id':'x/missing','relation':'adaptation'}],'license_info':self.info('mit')},
        ]
        annotate_licenses(group_models(records))
        self.assertTrue(records[1]['license_info']['permissive'])
        self.assertFalse(records[1]['effective_license']['permissive'])
        self.assertEqual(records[1]['effective_license']['commercial_use'], 'disallowed')
        self.assertEqual(records[2]['effective_license']['commercial_use'], 'unknown')
        self.assertIsNone(records[2]['effective_license']['permissive'])

    def test_cycles_and_terms_links(self):
        record = {'id':'a/model','parents':[{'id':'a/model','relation':'adaptation'}],'license_info':self.info('mit')}
        annotate_licenses(group_models([record]))
        self.assertTrue(record['effective_license']['ancestry_incomplete'])
        self.assertEqual(record['effective_license']['commercial_use'], 'unknown')
        self.assertIn('/blob/main/LICENSE',self.info('other',license_link='LICENSE')['terms_source'])
        self.assertTrue(self.info('other',license_link='javascript:alert(1)')['terms_source'].endswith('README.md'))

if __name__ == '__main__':
    unittest.main()
