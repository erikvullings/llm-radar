import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchesMetadata,languageLabel,visibleLanguages} from '../src/model-metadata.ts';
import {defaults,parsePreferenceFile,exportPreferences,makePermalink,readPermalink} from '../src/preferences.ts';
test('Dutch support is explicit; unknown and multilingual are separate',()=>{
 assert.equal(languageLabel('nl'),'Dutch');
 assert.ok(matchesMetadata({types:['tts'],languages:['nl','en']},['nl'],[],'any'));
 assert.equal(matchesMetadata({types:['stt'],languages:['multilingual']},['nl'],[],'any'),false);
 assert.ok(matchesMetadata({},['nl'],[],'any'));
 assert.ok(matchesMetadata({types:['llm'],languages:['en']},['nl'],[],'any'));
 assert.ok(matchesMetadata({types:['embedding'],languages:['en']},['nl'],[],'any'));
 assert.equal(matchesMetadata({types:['stt'],languages:['en']},['nl'],[],'any'),false);
});
test('embedding input filters support any, all, text-only and unknown',()=>{
 const model={types:['embedding'],embedding_modalities:['text','image'],embedding_text_only:false};
 assert.ok(matchesMetadata(model,[],['image','audio'],'any'));
 assert.equal(matchesMetadata(model,[],['image','audio'],'all'),false);
 assert.equal(matchesMetadata(model,[],[],'text-only'),false);
 assert.ok(matchesMetadata({...model,embedding_modalities:['text'],embedding_text_only:true},[],[],'text-only'));
 assert.equal(matchesMetadata({types:['tts'],embedding_modalities:['text']},[],['text'],'any'),false);
});
test('new language/input filters survive JSON and compressed links',async()=>{
 const preferences={...defaults(),selectedLanguages:['nl'],selectedModalities:['image','video'],modalityMatch:'all'};
 const file=exportPreferences(preferences);
 assert.deepEqual(parsePreferenceFile(file).preferences,preferences);
 const link=await makePermalink('https://example.test/',file);
 assert.deepEqual((await readPermalink(new URL(link).searchParams.get('prefs'))).preferences,preferences);
});

test('selected speech languages remain visible on cards with many language badges',()=>{
 const languages=['ar','de','en','es','fr','it','ja','ko','nl','pt'];
 assert.ok(visibleLanguages(languages,['nl']).includes('nl'));
 assert.equal(visibleLanguages(languages,['nl']).length,8);
 assert.equal(languages[0],'ar');
});
