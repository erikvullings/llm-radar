import {test} from 'node:test';
import assert from 'node:assert/strict';
import {snapshotModel,validateSavedModels,mergeSavedModels,loadSavedModels,saveSavedModels,savedModelUrls,savedModelsKey,MAX_SAVED_MODELS} from '../src/saved-models.ts';
import {defaults,exportPreferences,parsePreferenceFile,makePermalink,readPermalink,MAX_BACKUP_BYTES} from '../src/preferences.ts';
const model={id:'a/model',name:'Interesting model',types:['llm'],overview:{text:'A useful model description.'}};
const saved=()=>snapshotModel(model,'2026-12-16T10:00:00Z');
test('stars use compact validated snapshots and round trip through local storage',()=>{
 const store=new Map();const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const entry=saved();saveSavedModels(storage,[entry]);
 assert.deepEqual(loadSavedModels(storage).models,[entry]);
 assert.equal(entry.url,'https://huggingface.co/a/model');
 assert.equal(entry.summary,'A useful model description.');
 assert.equal(store.has(savedModelsKey),true);
 assert.equal('variants' in entry,false);
});
test('imports merge by repository ID, preserve other saves, and prefer newer metadata',()=>{
 const existing=saved();const older={...existing,name:'Old name',savedAt:'2026-12-01T10:00:00Z'};
 const other=snapshotModel({...model,id:'a/other'},'2026-12-16T11:00:00Z');
 const merged=mergeSavedModels([existing],[older,other]);
 assert.equal(merged.length,2);assert.equal(merged[0].name,existing.name);
 assert.deepEqual(mergeSavedModels(merged,[]),merged);
 const newer={...existing,name:'New name',savedAt:'2026-12-17T10:00:00Z'};
 assert.equal(mergeSavedModels(merged,[newer])[0].name,'New name');
 assert.equal(existing.name,'Interesting model');
});
test('JSON backups include stars, legacy files remain valid, and share links omit saved interests',async()=>{
 const json=exportPreferences(defaults(),undefined,[saved()]);
 const file=parsePreferenceFile(json);assert.deepEqual(file.savedModels,[saved()]);
 assert.equal(parsePreferenceFile(exportPreferences(defaults())).savedModels,undefined);
 const link=await makePermalink('https://example.test/',json);
 assert.equal((await readPermalink(new URL(link).searchParams.get('prefs'))).savedModels,undefined);
 assert.equal(json.includes('private-hardware'),false);
});
test('URL lists contain one validated repository URL per line',()=>{
 const other=snapshotModel({...model,id:'a/other'});
 assert.equal(savedModelUrls([saved(),other]),'https://huggingface.co/a/model\nhttps://huggingface.co/a/other\n');
 assert.equal(savedModelUrls([]),'');
});
test('invalid imports and storage errors are handled without accepting unsafe links',()=>{
 for(const value of [null,{},[{...saved(),url:'javascript:alert(1)'}],[{...saved(),id:'../model'}],[{...saved(),types:['made-up']}],[saved(),saved()]])assert.throws(()=>validateSavedModels(value));
 assert.throws(()=>validateSavedModels(Array(MAX_SAVED_MODELS+1).fill(saved())));
 assert.throws(()=>parsePreferenceFile(JSON.stringify({version:1,preferences:defaults(),savedModels:[{...saved(),url:'https://example.test'}]})));
 assert.match(loadSavedModels({getItem:()=>'{broken'}).message,/could not/);
 assert.match(loadSavedModels({getItem:()=>{throw Error('blocked');}}).message,/could not/);
 assert.throws(()=>saveSavedModels({setItem:()=>{throw Error('quota');}},[saved()]),/quota/);
});
test('larger saved-model JSON backups are supported while share expansion remains bounded',()=>{
 const entries=Array.from({length:300},(_,i)=>snapshotModel({...model,id:'a/model-'+i,overview:{text:'x'.repeat(160)}}));
 const json=exportPreferences(defaults(),undefined,entries);
 assert.ok(json.length>65536);assert.equal(parsePreferenceFile(json).savedModels.length,300);
 assert.throws(()=>parsePreferenceFile(' '.repeat(MAX_BACKUP_BYTES+1)),/2 MiB/);
});
