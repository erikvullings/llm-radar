export interface Profile {id:string;name:string;memory:number;reserve:number;runtimes:string[];formats:string[];hardwareId?:string;bandwidthGBps?:number;computeTFLOPS?:number;speedRuntime?:string;runtimeVersion?:string;contextTokens?:number;inputTokens?:number;outputTokens?:number;batchSize?:number}
const key='llm-radar.profiles.v1';
export const runtimes=['llama.cpp','ollama','vllm','sglang','mlx','omlx','mlx-serve','transformers'];
export const formats=['GGUF','Safetensors','FP8','NVFP4','AWQ','GPTQ','MLX','MXFP4'];
export const example=():Profile=>({id:crypto.randomUUID(),name:'Example GPU (16 GB)',memory:16,reserve:3,runtimes:['llama.cpp'],formats:['GGUF']});
function validSpeed(p:Profile){
 for(const key of ['hardwareId','runtimeVersion'] as const)if(p[key]!==undefined&&(typeof p[key]!=='string'||p[key]!.length>200))return false;
 for(const key of ['bandwidthGBps','computeTFLOPS'] as const)if(p[key]!==undefined&&(!Number.isFinite(p[key])||p[key]!<=0||p[key]!>1000000))return false;
 for(const key of ['contextTokens','inputTokens','outputTokens','batchSize'] as const)if(p[key]!==undefined&&(!Number.isInteger(p[key])||p[key]!<1||p[key]!>10000000))return false;
 return p.speedRuntime===undefined||runtimes.includes(p.speedRuntime)&&p.runtimes.includes(p.speedRuntime);
}
export function valid(x:unknown):x is Profile {if(!x||typeof x!=='object')return false;const p=x as Profile;return typeof p.id==='string'&&typeof p.name==='string'&&!!p.name.trim()&&Number.isFinite(p.memory)&&p.memory>0&&Number.isFinite(p.reserve)&&p.reserve>=0&&p.reserve<p.memory&&Array.isArray(p.runtimes)&&p.runtimes.every(r=>runtimes.includes(r))&&Array.isArray(p.formats)&&p.formats.every(f=>formats.includes(f))&&validSpeed(p);}
export function parse(s:string):Profile[]{const a:unknown=JSON.parse(s);if(!Array.isArray(a)||!a.every(valid)||new Set(a.map(p=>p.id)).size!==a.length)throw Error('Invalid profile file');return a;}
export function load():Profile[]{try{const s=localStorage.getItem(key);return s===null?[example()]:parse(s);}catch{return [example()];}}
export function save(p:Profile[]){localStorage.setItem(key,JSON.stringify(p));}
