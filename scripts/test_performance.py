import unittest
from performance import inference_config, performance_results


class PerformanceTests(unittest.TestCase):
    def info(self, metric='decode_tokens_per_second', value=50, **overrides):
        args = {'variant_id':'q4.gguf','hardware_id':'gpu','runtime':'ollama','runtime_version':'1','model_revision':'abc','date':'2026-12-01',
                'context_tokens':2048,'input_tokens':512,'output_tokens':128,'batch_size':1,**overrides}
        return {'id':'a/model','sha':'abc','cardData':{'model-index':[{'name':'Model','results':[{'dataset':{'args':args},'metrics':[{'type':metric,'value':value}]}]}]}}

    def test_exact_metadata_and_unit_conversions(self):
        a=performance_results(self.info())[0]
        self.assertEqual(a['evaluated_repo'],'a/model')
        self.assertEqual(a['value'],50)
        self.assertEqual(performance_results(self.info('decode_ms_per_token',20))[0]['value'],50)
        self.assertEqual(performance_results(self.info('time_to_first_token_seconds',0.5))[0]['value'],500)
        self.assertEqual(performance_results(self.info('audio_seconds_per_second',2))[0]['value'],0.5)

    def test_missing_invalid_or_different_model_is_not_a_measurement(self):
        self.assertEqual(performance_results(self.info(runtime_version=None)),[])
        self.assertEqual(performance_results(self.info(value=float('nan'))),[])
        self.assertEqual(performance_results(self.info(date='not-a-date')),[])
        info=self.info();info['cardData']['model-index'][0]['name']='other/model'
        self.assertEqual(performance_results(info),[])

    def test_dense_metadata_and_moe_unknown_gating(self):
        info={'id':'a/model','_full_config':{'model_type':'llama','num_hidden_layers':32,'num_attention_heads':32,'num_key_value_heads':8,'hidden_size':4096}}
        config=inference_config(info)
        self.assertTrue(config['dense']);self.assertEqual(config['head_dim'],128)
        info['_full_config']['num_local_experts']=8
        self.assertFalse(inference_config(info)['dense'])
        self.assertFalse(inference_config({'id':'a/model'})['dense'])
        info['_full_config'].pop('num_local_experts')
        info['siblings']=[{'rfilename':'adapter_config.json'}]
        self.assertFalse(inference_config(info)['dense'])

if __name__ == '__main__':
    unittest.main()
