import {test} from 'node:test';
import assert from 'node:assert/strict';
import {typesFor,matchesAny,toggleValue} from '../src/model-types.ts';
test('multi-type filtering uses OR within selection and unknown stays explicit',()=>{
 assert.deepEqual(typesFor({}),['unknown']);
 assert.ok(matchesAny(['tts','llm'],['stt','tts']));
 assert.ok(matchesAny(['embedding'],[]));
 assert.equal(matchesAny(['embedding'],['llm']),false);
 assert.deepEqual(toggleValue(['tts'],'stt'),['tts','stt']);
 assert.deepEqual(toggleValue(['tts','stt'],'tts'),['stt']);
});
