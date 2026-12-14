import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeFilters} from '../src/active-filters.ts';
import {defaults,validatePreferences,exportPreferences,parsePreferenceFile} from '../src/preferences.ts';
test('type and language pills remove only their corresponding selection',()=>{
 const p={...defaults(),selectedTypes:['llm','vision-language'],selectedLanguages:['nl','en']};
 const filters=activeFilters(p);
 assert.equal(filters.find(f=>f.id==='selectedTypes:vision-language').label,'VLM');
 assert.equal(filters.find(f=>f.id==='selectedLanguages:nl').label,'Dutch');
 filters.find(f=>f.id==='selectedTypes:vision-language').clear();
 filters.find(f=>f.id==='selectedLanguages:nl').clear();
 assert.deepEqual(p.selectedTypes,['llm']);assert.deepEqual(p.selectedLanguages,['en']);
});
test('all filtering controls have removable pills; date removal actually removes the date filter',()=>{
 const p={...defaults(),search:'qwen',excludePaid:true,knownLicensesOnly:true,fitOnly:true,licenseMode:'permissive',selectedCapabilities:['reasoning'],selectedModalities:['image'],modalityMatch:'all'};
 const filters=activeFilters(p);
 for(const id of ['search','days','excludePaid','knownLicensesOnly','fitOnly','licenseMode','selectedCapabilities:reasoning','selectedModalities:image','modalityMatch'])assert.ok(filters.some(f=>f.id===id));
 for(const filter of filters)filter.clear();
 assert.equal(p.days,0);assert.deepEqual(activeFilters(p),[]);
 assert.equal(validatePreferences(p).days,0);
 assert.equal(parsePreferenceFile(exportPreferences(p)).preferences.days,0);
});
