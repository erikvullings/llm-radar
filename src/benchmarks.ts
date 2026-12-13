export interface Benchmark {
 name:string;dataset:string;metric:string;value:number;unit:string|null;
 bounds:[number,number]|null;direction:'higher'|'lower'|null;settings:Record<string,unknown>;
 comparison_key:string|null;evaluated_repo:string;revision:string|null;date:string|null;source:string;provenance:string;
}
export function ownBenchmarks(model:{id:string;benchmarks:Benchmark[]|Record<string,number>}):Benchmark[]{
 return Array.isArray(model.benchmarks)?model.benchmarks.filter(b=>b.evaluated_repo===model.id&&Number.isFinite(b.value)):[];
}
export function benchmarkScore(result?:Benchmark):number|null{
 if(!result?.comparison_key||!result.bounds||!result.direction)return null;
 const [low,high]=result.bounds;
 if(high<=low||result.value<low||result.value>high)return null;
 const score=100*(result.value-low)/(high-low);
 return result.direction==='lower'?100-score:score;
}
export function comparableResult(model:Parameters<typeof ownBenchmarks>[0],key:string):Benchmark|undefined{
 const results=ownBenchmarks(model).filter(b=>b.comparison_key===key);
 // Conflicting duplicate evaluations cannot safely supply a ranking value.
 return results.length&&results.every(b=>b.value===results[0].value)?results[0]:undefined;
}
export const benchmarkLabel=(b:Benchmark)=>b.dataset+' · '+b.name+' '+b.value+(b.unit?' '+b.unit:' (scale unspecified)');
