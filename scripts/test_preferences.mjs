import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,validatePreferences,parsePreferenceFile,exportPreferences,makePermalink,readPermalink,restorePreferences,loadPreferences,savePreferences,preferenceKey,MAX_JSON_BYTES} from '../src/preferences.ts';
const profile={id:'private-hardware',name:'Private GPU',memory:24,reserve:3,runtimes:['llama.cpp'],formats:['GGUF']};
const prefs=()=>({...defaults(),search:'日本語 voice',excludePaid:true,selectedTypes:['tts'],activeProfile:profile.id,weights:{quality:15,fit:25,interest:35,recency:45}});
test('all preferences round trip through storage; older partial prototype migrates',()=>{
 const store=new Map();const storage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)??null};
 savePreferences(storage,prefs());assert.deepEqual(loadPreferences(storage).preferences,prefs());
 assert.equal(validatePreferences({version:0,excludePaid:true}).excludePaid,true);
 assert.equal(validatePreferences({version:0}).days,30);
 assert.equal(loadPreferences({getItem:()=>'{broken'}).preferences.days,30);
 assert.match(loadPreferences({getItem:()=>{throw Error('blocked');}}).message,/could not/);
});
test('JSON and permalink exports exclude hardware by default and include it only explicitly',async()=>{
 const json=exportPreferences(prefs());assert.ok(!json.includes(profile.id));assert.ok(!json.includes(profile.name));
 assert.equal(parsePreferenceFile(json).preferences.activeProfile,'');
 const full=exportPreferences(prefs(),[profile]);assert.equal(parsePreferenceFile(full).profiles[0].name,profile.name);
 for(const source of [json,full]){
  const link=await makePermalink('https://example.test/llm-radar/?keep=yes',source);
  assert.match(link,/keep=yes/);assert.ok(link.length<8000);
  const parsed=await readPermalink(new URL(link).searchParams.get('prefs'));
  assert.deepEqual(parsed,parsePreferenceFile(source));
 }
});
test('valid URL overrides storage; corrupt links keep saved settings; works when storage is blocked',async()=>{
 const stored={...prefs(),search:'stored'};const storage={getItem:k=>k===preferenceKey?JSON.stringify(stored):null};
 const link=await makePermalink('https://example.test/',exportPreferences({...prefs(),search:'shared'}));
 assert.equal((await restorePreferences(storage,link)).preferences.search,'shared');
 assert.equal((await restorePreferences(storage,'https://example.test/?prefs=invalid')).preferences.search,'stored');
 assert.equal((await restorePreferences({getItem:()=>{throw Error('blocked');}},link)).preferences.search,'shared');
});
test('invalid imports and oversized or corrupt compressed data fail validation',async()=>{
 for(const value of [{...prefs(),version:99},{...prefs(),days:-1},{...prefs(),excludePaid:'false'},{...prefs(),selectedTypes:['not-a-type']},{...prefs(),weights:{quality:NaN}}])assert.throws(()=>validatePreferences(value));
 assert.throws(()=>parsePreferenceFile(JSON.stringify({version:1,preferences:prefs(),profiles:[{}]})));
 assert.throws(()=>parsePreferenceFile(' '.repeat(MAX_JSON_BYTES+1)));
 await assert.rejects(readPermalink('d1.invalid'));
 const bomb=await new Response(new Blob(['x'.repeat(MAX_JSON_BYTES*5)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
 const encoded=Buffer.from(bomb).toString('base64url');
 await assert.rejects(readPermalink('d1.'+encoded),/64 KiB/);
});

test('panel visibility defaults closed and persists through portable preferences',()=>{
 assert.equal(defaults().filtersOpen,false);assert.equal(defaults().profileToolsOpen,false);
 const settings={...defaults(),filtersOpen:true,profileToolsOpen:true};
 assert.deepEqual(parsePreferenceFile(exportPreferences(settings)).preferences,settings);
 const legacy={...defaults()};delete legacy.filtersOpen;delete legacy.profileToolsOpen;
 assert.equal(validatePreferences(legacy).filtersOpen,false);
});
