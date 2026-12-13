import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchesLicense} from '../src/licenses.ts';
const filters={mode:'all',excludePaid:false,knownOnly:false};
const model=(commercial_use,requires_commercial_license,permissive)=>({effective_license:{commercial_use,requires_commercial_license,permissive}});
test('paid license exclusion preserves permissive and unknown terms unless strict',()=>{
 assert.equal(matchesLicense(model('conditional',true,false),{...filters,excludePaid:true}),false);
 assert.equal(matchesLicense(model('allowed',false,true),{...filters,excludePaid:true}),true);
 assert.equal(matchesLicense(model('unknown',null,null),{...filters,excludePaid:true}),true);
 assert.equal(matchesLicense(model('unknown',null,null),{...filters,knownOnly:true}),false);
 assert.equal(matchesLicense({}, {...filters,knownOnly:true}),false);
});
test('permission filtering accounts for effective upstream restrictions',()=>{
 assert.equal(matchesLicense(model('disallowed',false,false),{...filters,mode:'commercial'}),false);
 assert.equal(matchesLicense(model('conditional',false,false),{...filters,mode:'commercial'}),true);
 assert.equal(matchesLicense(model('conditional',true,false),{...filters,mode:'commercial'}),false);
 assert.equal(matchesLicense(model('allowed',false,true),{...filters,mode:'permissive'}),true);
 assert.equal(matchesLicense(model('unknown',null,null),{...filters,mode:'permissive'}),false);
});
