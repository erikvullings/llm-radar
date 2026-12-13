import {test} from 'node:test';
import assert from 'node:assert/strict';
import {speedKpi,bestMeasuredVariant} from '../src/speed.ts';
import {valid} from '../src/profiles.ts';
import {defaults,validatePreferences,exportPreferences,parsePreferenceFile} from '../src/preferences.ts';
const now=Date.parse('2026-12-13T00:00:00Z');
const profile={id:'gpu',name:'Custom GPU',memory:24,reserve:3,runtimes:['llama.cpp','ollama'],formats:['GGUF'],hardwareId:'GPU 1',bandwidthGBps:500};
const variant={id:'model-q4.gguf',format:'GGUF',size_gb:4,runtime:['llama.cpp','ollama'],source_repo:'a/model'};
const model={id:'a/model',revision:'abc',types:['llm'],parameters_b:8,inference:{dense:true,layers:32,kv_heads:8,head_dim:128,basis_repo:'a/model'}};
const measurement={kind:'decode',unit:'tokens/s',value:55,evaluated_repo:'a/model',variant_id:variant.id,hardware_id:'GPU 1',runtime:'llama.cpp',runtime_version:'1',context_tokens:2048,input_tokens:512,output_tokens:128,batch_size:1,model_revision:'abc',date:'2026-12-01',source:'https://huggingface.co/a/model/blob/abc/README.md'};
test('ceiling uses bandwidth and KV traffic, can be compute bounded, and is never a measured prediction',()=>{
 const result=speedKpi(model,variant,profile,'estimates',now);
 assert.equal(result.kind,'ceiling');assert.ok(result.ceiling<125&&result.ceiling>100);
 assert.match(result.details.join(' '),/upper bound/);
 assert.equal(speedKpi(model,variant,{...profile,computeTFLOPS:0.1},'estimates',now).ceiling,6.25);
 assert.equal(speedKpi(model,variant,{...profile,bandwidthGBps:undefined}).kind,'unavailable');
 assert.equal(speedKpi(model,variant,{...profile,memory:4}).kind,'unavailable');
 assert.equal(speedKpi(model,variant,{...profile,batchSize:2}).kind,'unavailable');
});
test('matching measurements override estimates and automatic runtime picks fastest supported match',()=>{
 const measured={...model,performance:[measurement,{...measurement,runtime:'ollama',runtime_version:'2',value:70}]};
 assert.match(speedKpi(measured,variant,profile,'estimates',now).label,/70/);
 assert.match(speedKpi(measured,variant,{...profile,speedRuntime:'llama.cpp'},'estimates',now).label,/55/);
 assert.equal(speedKpi(measured,variant,{...profile,runtimeVersion:'wrong'},'measured-only',now).kind,'unavailable');
});
test('measurements never cross hardware, variant, model revision, workload, or stale dates',()=>{
 for(const change of [{hardware_id:'GPU 2'},{evaluated_repo:'a/base'},{variant_id:'other.gguf'},{model_revision:'old'},{date:'2020-01-01'},{batch_size:2},{context_tokens:8192},{input_tokens:1000},{runtime:'vllm'}]){
  assert.equal(speedKpi({...model,performance:[{...measurement,...change}]},variant,profile,'measured-only',now).kind,'unavailable');
 }
});
test('speech and embedding KPIs require measurements and preserve task-specific units',()=>{
 for(const [type,kind,unit] of [['embedding','embedding','items/s'],['stt','speech','RTF']]){
  const task={...model,types:[type]};assert.equal(speedKpi(task,variant,profile).kind,'unavailable');
  const result=speedKpi({...task,performance:[{...measurement,kind,unit,value:0.5}]},variant,profile,'estimates',now);
  assert.match(result.label,new RegExp(unit.replace('/','\\/')));assert.equal(result.kind,'measured');
 }
 assert.equal(speedKpi({...model,inference:{...model.inference,dense:false}},variant,profile).kind,'unavailable');
});
test('legacy profiles migrate naturally, new fields validate and portability preserves speed settings',()=>{
 assert.ok(valid({...profile,bandwidthGBps:undefined}));assert.ok(valid(profile));
 assert.equal(valid({...profile,bandwidthGBps:-1}),false);assert.equal(valid({...profile,batchSize:1.5}),false);
 assert.equal(valid({speedRuntime:'mlx'}),false);
 const preferences={...defaults(),speedMode:'measured-only',variantChoices:{'a/model':variant.id}};
 const file=parsePreferenceFile(exportPreferences(preferences,[profile]));assert.deepEqual(file.profiles,[profile]);assert.deepEqual(file.preferences,preferences);
 assert.equal(validatePreferences({...defaults(),speedMode:'conservative'}).speedMode,'estimates');
});

test('automatic variant selection prefers a faster measured fit and stays within memory',()=>{
 const larger={...variant,id:'q8.gguf',size_gb:8};
 const measured={...model,performance:[measurement,{...measurement,variant_id:larger.id,runtime:'ollama',value:90}]};
 assert.equal(bestMeasuredVariant(measured,[variant,larger],profile,now).id,larger.id);
 assert.equal(bestMeasuredVariant(measured,[variant,larger],{...profile,memory:8},now).id,variant.id);
 assert.match(speedKpi(measured,variant,{...profile,runtimes:['llama.cpp']},'estimates',now).label,/55/);
});
