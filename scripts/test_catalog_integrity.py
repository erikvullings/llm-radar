"""Check the artifact served by Pages, alongside collector fixture tests."""
import json
from pathlib import Path
import unittest


class PublishedCatalogTests(unittest.TestCase):
    def test_repository_provenance_and_schema(self):
        catalog = json.loads((Path(__file__).resolve().parents[1] / 'public/data/catalog.json').read_text())
        self.assertEqual(catalog['schema_version'], 2)
        models = catalog['models']
        self.assertTrue(models)
        self.assertEqual(len(models), len({model['id'] for model in models}))
        for model in models:
            with self.subTest(repository=model['id']):
                self.assertTrue(model['family'])
                self.assertTrue(model['types'])
                self.assertIn('effective_license', model)
                self.assertIn('license_info', model)
                self.assertIn('languages', model)
                self.assertIn('embedding_modalities', model)
                self.assertIn('overview', model)
                self.assertTrue(model['overview']['source'].startswith('https://huggingface.co/'))
                for variant in model['variants']:
                    self.assertEqual(variant['source_repo'], model['id'])
                    if variant['size_gb'] is not None:
                        self.assertGreaterEqual(variant['size_gb'], 0)
                for benchmark in model['benchmarks']:
                    self.assertTrue(benchmark['source'].startswith('https://huggingface.co/' + model['id'] + '/blob/'))
                if model['effective_license']['permissive'] is True:
                    self.assertTrue(model['license_info']['permissive'])
                    self.assertTrue(all(parent['permissive'] is True for parent in model['effective_license']['upstream']))

if __name__ == '__main__':
    unittest.main()
