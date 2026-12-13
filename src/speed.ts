import type {Profile} from './profiles.ts';
export interface SpeedMeasurement {
 kind:'decode'|'prefill'|'ttft'|'embedding'|'speech';value:number;unit:string;
 evaluated_repo:string;variant_id:string;hardware_id:string;runtime:string;runtime_version:string;
 context_tokens:number;input_tokens:number;output_tokens:number;batch_size:number;
 model_revision:string;date:string;source:string;
}
export interface InferenceConfig {
 dense:boolean;layers:number|null;kv_heads:number|null;head_dim:number|null;basis_repo:string;
}
interface SpeedModel {id:string;revision?:string;types?:string[];parameters_b:number|null;inference?:InferenceConfig;performance?:SpeedMeasurement[];parents?:{relation:string}[]}
interface SpeedVariant {id:string;format:string;size_gb:number|null;runtime:string[];source_repo?:string}
export interface SpeedResult {kind:'measured'|'ceiling'|'unavailable';label:string;details:string[];measurements:SpeedMeasurement[];ceiling?:number}
const hardwareKey=(value:string)=>value.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function speedKpi(model:SpeedModel,variant:SpeedVariant|undefined,profile:Profile|undefined,mode='estimates',now=Date.now()):SpeedResult{
 const unavailable=(reason:string):SpeedResult=>({kind:'unavailable',label:'Speed unavailable',details:[reason],measurements:[]});
 if(!profile||!variant)return unavailable('Select hardware and a compatible weight variant.');
 const enabled=new Set(profile.runtimes);
 if(!profile.speedRuntime)for(const family of [['llama.cpp','ollama'],['mlx','omlx','mlx-serve'],['vllm','sglang']])if(family.some(runtime=>enabled.has(runtime)))for(const runtime of family)enabled.add(runtime);
 const supported=variant.runtime.filter(runtime=>enabled.has(runtime)&&(!profile.speedRuntime||runtime===profile.speedRuntime));
 const runtime=profile.speedRuntime??supported.join(' / ');
 if(!supported.length)return unavailable('Selected variant does not support the profile’s speed runtime.');
 const context=profile.contextTokens??2048,input=profile.inputTokens??512,output=profile.outputTokens??128,batch=profile.batchSize??1;
 const types=model.types??[],allowedKinds=new Set<string>();
 if(types.includes('llm'))for(const kind of ['decode','prefill','ttft'])allowedKinds.add(kind);
 if(types.includes('embedding'))allowedKinds.add('embedding');
 if(types.some(type=>['tts','stt','audio-to-audio'].includes(type)))allowedKinds.add('speech');
 const measurements=(model.performance??[]).filter(m=>allowedKinds.has(m.kind)&&m.evaluated_repo===model.id&&m.variant_id===variant.id&&(!variant.source_repo||variant.source_repo===model.id)&&
  !!profile.hardwareId&&hardwareKey(m.hardware_id)===hardwareKey(profile.hardwareId)&&supported.includes(m.runtime)&&(!profile.runtimeVersion||m.runtime_version===profile.runtimeVersion)&&
  !!model.revision&&m.model_revision===model.revision&&m.context_tokens===context&&m.input_tokens===input&&m.output_tokens===output&&m.batch_size===batch&&
  Number.isFinite(m.value)&&m.value>0&&Number.isFinite(Date.parse(m.date))&&now-Date.parse(m.date)<=365*86400000&&Date.parse(m.date)<=now+86400000).sort((a,b)=>a.kind===b.kind?(a.kind==='ttft'||a.kind==='speech'?a.value-b.value:b.value-a.value):Date.parse(b.date)-Date.parse(a.date));
 if(measurements.length){
  const kind=['decode','embedding','speech','prefill','ttft'].find(kind=>measurements.some(m=>m.kind===kind));
  const primary=measurements.filter(m=>m.kind===kind).sort((a,b)=>a.kind==='ttft'||a.kind==='speech'?a.value-b.value:b.value-a.value)[0];
  return {kind:'measured',label:'Measured '+primary.kind+': '+formatSpeed(primary.value)+' '+primary.unit,
   details:[`Matching ${profile.hardwareId} · ${primary.runtime} ${primary.runtime_version} · ${variant.id}`,`Context ${context}, input ${input}, output ${output}, batch ${batch}. Best reported matching runtime among enabled options; results are publisher-reported and at most one year old, not a measurement of this device.`],measurements};
 }
 if(mode==='measured-only')return unavailable('No recent measured result matches this repository revision, exact variant, hardware, runtime version, and workload.');
 if(!(model.types??[]).includes('llm'))return unavailable('No matching measurement. Embedding/speech/vision throughput cannot be inferred from LLM decode arithmetic.');
 if(!model.inference?.dense||model.parents?.some(p=>p.relation==='adapter'))return unavailable('No matching measurement. Dense decoder metadata is required; adapters, MoE, and unknown architectures are unsupported for estimates.');
 if(batch!==1)return unavailable('The decode ceiling supports batch size 1 only.');
 if(!profile.bandwidthGBps)return unavailable('Add memory bandwidth (GB/s) to the hardware profile for a theoretical decode ceiling.');
 if(variant.size_gb===null||!Number.isFinite(variant.size_gb)||variant.size_gb<=0)return unavailable('Weight size is unknown.');
 const {layers,kv_heads,head_dim}=model.inference;
 if(!layers||!kv_heads||!head_dim)return unavailable('Layer, KV-head, and head-dimension metadata are incomplete.');
 const kvGB=2*layers*kv_heads*head_dim*context*2/1e9;
 if(variant.size_gb+kvGB>profile.memory-profile.reserve)return unavailable('Weights plus estimated FP16 KV cache exceed available memory; offloading speed is not estimated.');
 const memoryCeiling=profile.bandwidthGBps/(variant.size_gb+kvGB);
 const computeCeiling=profile.computeTFLOPS&&model.parameters_b?profile.computeTFLOPS*1e12/(2*model.parameters_b*1e9):Infinity;
 const ceiling=Math.min(memoryCeiling,computeCeiling);
 return {kind:'ceiling',label:'Decode ceiling ≤ '+formatSpeed(ceiling)+' tokens/s',ceiling,measurements:[],details:[
  'Theoretical upper bound, not expected throughput or a measured range. Actual speed can be much lower; no guaranteed lower bound.',
  `${variant.id} · ${runtime} · batch 1 · context ${context} tokens · FP16 KV cache ${kvGB.toFixed(2)} GB. Model config from ${model.inference.basis_repo}.`,
  `Memory ceiling = ${profile.bandwidthGBps} GB/s ÷ (${variant.size_gb} GB weights + ${kvGB.toFixed(2)} GB KV cache).`+(Number.isFinite(computeCeiling)?` Compute ceiling uses ${profile.computeTFLOPS} TFLOPS and approximately 2 FLOPs per parameter per token.`:' Compute throughput was not supplied; this is a memory-only ceiling.'),
  'Assumes fully resident dense weights and one complete weight/KV read per decode step. Kernel overhead, compute limits, dequantization, contention, and runtime behavior reduce throughput. Speculation, prefix caching, and multi-device/offloaded configurations are outside this model.',
  'Prompt processing and time to first token are unavailable without matching measurements.'
 ]};
}
export const formatSpeed=(value:number)=>value>=100?Math.round(value).toLocaleString():value<1?Number(value.toPrecision(2)).toString():value.toFixed(1);

export function bestMeasuredVariant<T extends SpeedVariant>(model:SpeedModel,variants:T[],profile:Profile,now=Date.now()):T|undefined{
 if(!model.performance?.length)return undefined;
 const kind=model.types?.includes('llm')?'decode':model.types?.includes('embedding')?'embedding':model.types?.some(t=>['tts','stt','audio-to-audio'].includes(t))?'speech':null;
 if(!kind)return undefined;
 let best:T|undefined,value=kind==='speech'?Infinity:-Infinity;
 for(const variant of variants){
  if(variant.size_gb===null||variant.size_gb>profile.memory-profile.reserve)continue;
  const result=speedKpi(model,variant,profile,'measured-only',now);
  for(const measurement of result.measurements.filter(m=>m.kind===kind))if(kind==='speech'?measurement.value<value:measurement.value>value){best=variant;value=measurement.value;}
 }
 return best;
}
