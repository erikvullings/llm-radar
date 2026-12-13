import unittest
from update_catalog import upstream, group_models, variants, relationships, benchmarks, classify, select_models, DISCOVERY_TASKS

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
        self.assertEqual(len(result),3)
        self.assertEqual(base['variants'],[])
        self.assertEqual(quant['family'],base['family'])
        self.assertNotEqual(unrelated['family'],base['family'])
    def test_missing_parent(self):
        self.assertEqual(len(group_models([{'id':'a/b','quantized_from':'c/d','variants':[]}])),1)
    def test_shards(self):
        info={'id':'a/b','siblings':[{'rfilename':'q4-00001-of-00002.gguf','size':1000000000},{'rfilename':'q4-00002-of-00002.gguf','size':2000000000}]}
        self.assertEqual(variants(info)[0]['size_gb'],3)
        info['siblings'].pop()
        self.assertEqual(variants(info),[])


class FamilyTests(unittest.TestCase):
    def record(self, name, parents=()):
        return {'id':name, 'parents':[{'id':p,'relation':'adaptation'} for p in parents]}

    def test_explicit_relationships(self):
        edges=relationships({'tags':['base_model:adapter:a/base'], 'cardData':{'base_model':['a/base','b/base'],'base_model_relation':'merge'}})
        self.assertEqual(edges,[{'id':'a/base','relation':'adapter'},{'id':'b/base','relation':'merge'}])
        self.assertEqual(relationships({'id':'a/base-GGUF'}),[])

    def test_chain_merge_missing_and_unrelated(self):
        records=[self.record('a/base'),self.record('a/tune',['a/base']),self.record('a/adapter',['a/tune']),self.record('a/merge',['a/adapter','b/missing']),self.record('x/base')]
        group_models(records)
        self.assertEqual(len({r['family'] for r in records[:4]}),1)
        self.assertNotEqual(records[0]['family'],records[-1]['family'])
        self.assertTrue(records[3]['relationship_notes'])
        self.assertEqual(len(records[3]['parents']),2)

    def test_cycles_and_self_parent(self):
        records=[self.record('a/a',['a/b']),self.record('a/b',['a/a']),self.record('a/self',['a/self'])]
        group_models(records)
        self.assertEqual(records[0]['family'],records[1]['family'])
        self.assertTrue(all(any('cycle' in note for note in r['relationship_notes']) for r in records))

    def test_shared_missing_parent(self):
        records=[self.record('a/a',['x/missing']),self.record('a/b',['x/missing'])]
        group_models(records)
        self.assertEqual(records[0]['family'],'x/missing')
        self.assertEqual(records[0]['family'],records[1]['family'])

class BenchmarkTests(unittest.TestCase):
    def info(self, metric, **dataset):
        return {'id':'a/model','sha':'abc','cardData':{'model-index':[{'name':'Model','results':[{'task':{'type':'text-generation'},'dataset':{'type':'mmlu','name':'MMLU','split':'test','revision':'v1',**dataset},'metrics':[metric]}]}]}}

    def test_explicit_scale_and_protocol(self):
        result=benchmarks(self.info({'type':'accuracy','value':'85%'}))[0]
        self.assertEqual(result['value'],85)
        self.assertEqual(result['bounds'],[0,100])
        self.assertTrue(result['comparison_key'])
        self.assertIn('/abc/',result['source'])
        self.assertEqual(result['evaluated_repo'],'a/model')

    def test_unknown_scale_and_missing_protocol(self):
        self.assertIsNone(benchmarks(self.info({'type':'accuracy','value':85}))[0]['comparison_key'])
        self.assertIsNone(benchmarks(self.info({'type':'accuracy','unit':'percent','value':85},revision=None))[0]['comparison_key'])

    def test_malformed_and_absent(self):
        for metric in [{'value':'oops'},{'value':float('nan')},{'value':True},None]:
            self.assertEqual(benchmarks(self.info(metric)),[])
        self.assertEqual(benchmarks({'id':'a/m'}),[])
        self.assertEqual(benchmarks({'id':'a/m','cardData':{'model-index':'bad'}}),[])

    def test_protocol_and_direction(self):
        a=benchmarks(self.info({'type':'wer','value':0.1,'unit':'fraction'}))[0]
        b=benchmarks(self.info({'type':'wer','value':0.1,'unit':'fraction'},revision='v2'))[0]
        self.assertEqual(a['direction'],'lower')
        self.assertNotEqual(a['comparison_key'],b['comparison_key'])


class ModelTypeTests(unittest.TestCase):
    def test_speech_embedding_and_unknown(self):
        for task, expected in [('text-to-speech','tts'),('automatic-speech-recognition','stt'),('feature-extraction','embedding'),('text-ranking','reranker')]:
            types, caps, _, _ = classify({'pipeline_tag':task})
            self.assertEqual(types,[expected])
            self.assertEqual(caps,[])
        self.assertEqual(classify({'id':'agent-in-name'})[0],['unknown'])
        self.assertEqual(classify({'id':'agent-in-name'})[1],[])

    def test_multitype_and_capability_evidence(self):
        types, caps, evidence, cap_evidence=classify({'pipeline_tag':'text-generation','tags':['image-text-to-text','function-calling','agents']})
        self.assertEqual(types,['llm','vision-language'])
        self.assertEqual(set(caps),{'tool-use','agents'})
        self.assertIn('image-text-to-text',evidence)
        self.assertIn('function-calling',cap_evidence)

    def test_balanced_deduplicated_discovery(self):
        import datetime as dt
        cutoff=dt.datetime(2020,1,1,tzinfo=dt.timezone.utc)
        records={}
        for task in DISCOVERY_TASKS:
            for i in range(10):
                key=task+'/'+str(i)
                records[key]={'id':key,'createdAt':'2026-01-01T00:00:00Z','_discovered_tasks':[task],'likes':i}
        records['old']={'id':'old','createdAt':'2019-01-01T00:00:00Z','_discovered_tasks':['text-generation']}
        picked=select_models(records,cutoff,len(DISCOVERY_TASKS))
        self.assertEqual({r['_discovered_tasks'][0] for r in picked},set(DISCOVERY_TASKS))
        multi={'id':'a/multi','createdAt':'2026-01-01T00:00:00Z','_discovered_tasks':list(DISCOVERY_TASKS)}
        self.assertEqual(select_models({'a':multi},cutoff,10),[multi])
        self.assertEqual(select_models(records,cutoff,0),[])

class CanonicalRepositoryTests(unittest.TestCase):
    def test_redirected_repositories_deduplicate_and_resolve_parent_aliases(self):
        records = [
            {'id':'a/canonical','parents':[],'types':['llm']},
            {'id':'a/canonical','parents':[],'aliases':['a/old'],'types':['embedding']},
            {'id':'a/tune','parents':[{'id':'a/old','relation':'fine-tune'}]},
        ]
        result=group_models(records)
        self.assertEqual(len(result),2)
        self.assertEqual(result[0]['types'],['embedding','llm'])
        self.assertEqual(result[1]['parents'][0]['id'],'a/canonical')
        self.assertEqual(result[0]['family'],result[1]['family'])

if __name__=='__main__': unittest.main()
