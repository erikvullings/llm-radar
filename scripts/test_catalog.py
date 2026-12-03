import unittest
from update_catalog import upstream, group_models, variants

class CatalogTests(unittest.TestCase):
    def test_explicit_quantization(self):
        self.assertEqual(upstream({'tags':['base_model:quantized:org/model']}),'org/model')
    def test_finetune_not_quantization(self):
        self.assertIsNone(upstream({'tags':['base_model:finetune:org/model'],'cardData':{'base_model':'org/model'}}))
    def test_ambiguous(self):
        self.assertIsNone(upstream({'tags':['base_model:quantized:a/b','base_model:quantized:c/d']}))
    def test_group(self):
        base={'id':'org/model','variants':[]}
        quant={'id':'other/model-GGUF','quantized_from':'org/model','variants':[{'id':'q4.gguf','source_repo':'other/model-GGUF'}]}
        unrelated={'id':'third/model','variants':[]}
        result=group_models([base,quant,unrelated])
        self.assertEqual(len(result),2)
        self.assertEqual(base['variants'][0]['source_repo'],'other/model-GGUF')
    def test_missing_parent(self):
        self.assertEqual(len(group_models([{'id':'a/b','quantized_from':'c/d','variants':[]}])),1)
    def test_shards(self):
        info={'id':'a/b','siblings':[{'rfilename':'q4-00001-of-00002.gguf','size':1000000000},{'rfilename':'q4-00002-of-00002.gguf','size':2000000000}]}
        self.assertEqual(variants(info)[0]['size_gb'],3)
        info['siblings'].pop()
        self.assertEqual(variants(info),[])

if __name__=='__main__': unittest.main()
