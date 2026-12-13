import {test} from 'node:test';
import assert from 'node:assert/strict';
import {benchmarkScore,ownBenchmarks,comparableResult} from '../src/benchmarks.ts';
const b={evaluated_repo:'a/model',comparison_key:'test',bounds:[0,1],direction:'higher',value:0.8};
test('ranking respects scales and direction',()=>{
 assert.equal(benchmarkScore(b),80);
 assert.equal(Math.round(benchmarkScore({...b,direction:'lower'})),20);
 assert.equal(benchmarkScore({...b,bounds:null}),null);
 assert.equal(benchmarkScore({...b,value:90}),null);
});
test('results are never inherited and conflicts are unranked',()=>{
 assert.deepEqual(ownBenchmarks({id:'b/quant',benchmarks:[b]}),[]);
 assert.equal(comparableResult({id:'a/model',benchmarks:[b,{...b,value:0.9}]},'test'),undefined);
 assert.equal(comparableResult({id:'a/model',benchmarks:[b]},'different'),undefined);
 assert.equal(comparableResult({id:'a/model',benchmarks:[b]},'test').value,0.8);
});
