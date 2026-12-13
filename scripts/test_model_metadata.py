import unittest
from model_metadata import metadata, inherit_quant_metadata


class ModelMetadataTests(unittest.TestCase):
    def info(self, **card):
        return {'id':'a/model','sha':'abc','tags':[],'cardData':card}

    def test_dutch_aliases_and_explicit_support_sections(self):
        self.assertEqual(metadata(self.info(language=['nld','en-US','Dutch']))['languages'],['en','nl'])
        result=metadata(self.info(), '# Model\n\n## Supported languages\nEnglish, Dutch, German\n\n## Usage\nExample')
        self.assertEqual(result['languages'],['de','en','nl'])
        self.assertIn('/abc/',result['language_source'])

    def test_multilingual_is_not_a_dutch_claim_and_negatives_do_not_imply_support(self):
        result=metadata(self.info(language='multilingual'),'This model was trained using Dutch data.')
        self.assertEqual(result['languages'],['multilingual'])
        result=metadata(self.info(),'## Languages\nDutch is not supported.\nEnglish\n')
        self.assertEqual(result['languages'],['en'])
        self.assertEqual(metadata(self.info())['languages'],['unknown'])

    def test_explicit_multimodal_and_text_only_embedding_inputs(self):
        result=metadata(self.info(input_modalities=['text','images','audio','video']))
        self.assertEqual(result['embedding_modalities'],['audio','image','text','video'])
        self.assertFalse(result['embedding_text_only'])
        self.assertTrue(metadata(self.info(input_modalities=['text']))['embedding_text_only'])
        self.assertEqual(metadata(self.info())['embedding_modalities'],['unknown'])
        self.assertEqual(metadata(self.info(),'We do not support image embeddings.')['embedding_modalities'],['unknown'])
        self.assertEqual(metadata(self.info(),'The model supplies audio embeddings and image embeddings.')['embedding_modalities'],['audio','image'])
        self.assertEqual(metadata(self.info(),'The embedding model accepts text, images, audio and video as inputs.')['embedding_modalities'],['audio','image','text','video'])

    def test_overview_is_sourced_plain_text_with_no_code_images_or_markup(self):
        body='---\nlanguage: nl\n---\n# Model\n\n## Highlights\nThis model provides accurate Dutch speech recognition with robust punctuation and strong handling of conversational speech. [Details](https://example.test) ![image](https://example.test/p.png)\n\n```python\nprint("secret")\n```'
        result=metadata(self.info(),body)
        self.assertIn('Dutch speech recognition',result['overview']['text'])
        self.assertNotIn('secret',result['overview']['text'])
        self.assertNotIn('https://example.test',result['overview']['text'])
        self.assertEqual(result['overview']['source_repo'],'a/model')

    def test_only_explicit_quantizations_inherit_support_and_preserve_sources(self):
        base={'id':'a/base','parents':[],**metadata({'id':'a/base','cardData':{'language':'nl','input_modalities':['text','image']}})}
        quant={'id':'a/quant','parents':[{'id':'a/base','relation':'quantization'}],**metadata({'id':'a/quant'})}
        tune={'id':'a/tune','parents':[{'id':'a/base','relation':'fine-tune'}],**metadata({'id':'a/tune'})}
        inherit_quant_metadata([base,quant,tune])
        self.assertEqual(quant['languages'],['nl'])
        self.assertEqual(quant['language_source'],base['language_source'])
        self.assertEqual(tune['languages'],['unknown'])
        self.assertEqual(quant['overview']['source_repo'],'a/quant')

if __name__ == '__main__':
    unittest.main()
