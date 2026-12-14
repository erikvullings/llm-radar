import {test} from 'node:test';
import assert from 'node:assert/strict';
import {typesFor,matchesAny,toggleValue,familyTypes,compactTypeLabels} from '../src/model-types.ts';
test('multi-type filtering uses OR within selection and unknown stays explicit',()=>{
 assert.deepEqual(typesFor({}),['unknown']);
 assert.ok(matchesAny(['tts','llm'],['stt','tts']));
 assert.ok(matchesAny(['embedding'],[]));
 assert.equal(matchesAny(['embedding'],['llm']),false);
 assert.deepEqual(toggleValue(['tts'],'stt'),['tts','stt']);
 assert.deepEqual(toggleValue(['tts','stt'],'tts'),['stt']);
});

test('collapsed family type pills include every matching type once',()=>{
 assert.deepEqual(familyTypes([{types:['llm','vision-language']},{types:['llm']},{types:['tts']}]),['llm','vision-language','tts']);
 assert.equal(compactTypeLabels['vision-language'],'VLM');
 assert.equal(compactTypeLabels.embedding,'EMBED');
});
