import {validateSavedModels,type SavedModel} from './saved-models.ts';
import {valid,type Profile} from './profiles.ts';
import {typeLabels,capabilityLabels} from './model-types.ts';
export const preferenceKey='llm-radar.preferences.v1';
export const MAX_JSON_BYTES=65536,MAX_BACKUP_BYTES=2*1024*1024,MAX_LINK_LENGTH=8000;
export interface Preferences {
 version:1;modelView:'discover'|'saved';activeProfile:string;search:string;days:number;sort:string;fitOnly:boolean;
 groupFamilies:boolean;groupTypes:boolean;filtersOpen:boolean;profileToolsOpen:boolean;benchmarkKey:string;licenseMode:string;
 excludePaid:boolean;knownLicensesOnly:boolean;selectedTypes:string[];selectedCapabilities:string[];
 weights:{quality:number;fit:number;interest:number;recency:number};
 speedMode:'estimates'|'measured-only';variantChoices:Record<string,string>;selectedLanguages:string[];selectedModalities:string[];modalityMatch:string;
}
export interface PreferenceFile {version:1;preferences:Preferences;profiles?:Profile[];savedModels?:SavedModel[]}
export const defaults=():Preferences=>({version:1,modelView:'discover',activeProfile:'',search:'',days:30,sort:'score',fitOnly:false,
 groupFamilies:true,groupTypes:false,filtersOpen:false,profileToolsOpen:false,benchmarkKey:'',licenseMode:'all',excludePaid:false,knownLicensesOnly:false,
 selectedTypes:[],selectedCapabilities:[],weights:{quality:40,fit:30,interest:15,recency:15},speedMode:'estimates',variantChoices:{},selectedLanguages:[],selectedModalities:[],modalityMatch:'any'});
const fail=():never=>{throw Error('Invalid preferences or unsupported version.');};
export function validatePreferences(input:unknown):Preferences{
 if(!input||typeof input!=='object'||Array.isArray(input))return fail();
 const value=input as Record<string,unknown>;
 // Version 0 was the partial-settings prototype; migrate through current defaults.
 if(value.version!==0&&value.version!==1)return fail();
 const p={...defaults(),...value,version:1} as Preferences;
 if(value.speedMode==='conservative'||value.speedMode==='optimistic')p.speedMode='estimates';
 if(typeof p.activeProfile!=='string'||p.activeProfile.length>200||typeof p.search!=='string'||p.search.length>2000||typeof p.benchmarkKey!=='string'||p.benchmarkKey.length>12000)return fail();
 if(!['discover','saved'].includes(p.modelView))return fail();
 if(![0,7,14,30,90,365,3650].includes(p.days)||!['score','new','likes','downloads','benchmark'].includes(p.sort)||!['all','permissive','commercial','noncommercial','paid'].includes(p.licenseMode)||!['estimates','measured-only'].includes(p.speedMode))return fail();
 for(const field of ['fitOnly','groupFamilies','groupTypes','filtersOpen','profileToolsOpen','excludePaid','knownLicensesOnly'] as const)if(typeof p[field]!=='boolean')return fail();
 for(const [values,allowed] of [[p.selectedTypes,Object.keys(typeLabels)],[p.selectedCapabilities,Object.keys(capabilityLabels)]] as const){
  if(!Array.isArray(values)||values.length>allowed.length||values.some(v=>typeof v!=='string'||!allowed.includes(v))||new Set(values).size!==values.length)return fail();
 }
 if(!p.weights||typeof p.weights!=='object')return fail();
 for(const key of ['quality','fit','interest','recency'] as const)if(typeof p.weights[key]!=='number'||!Number.isFinite(p.weights[key])||p.weights[key]<0||p.weights[key]>100)return fail();
 if(!p.variantChoices||typeof p.variantChoices!=='object'||Array.isArray(p.variantChoices)||Object.keys(p.variantChoices).length>500||Object.entries(p.variantChoices).some(([k,v])=>k.length>200||typeof v!=='string'||v.length>500))return fail();
 if(!Array.isArray(p.selectedLanguages)||p.selectedLanguages.length>128||p.selectedLanguages.some(v=>typeof v!=='string'||!/^([a-z]{2,3}(-[a-z0-9]{2,8})*|multilingual|unknown)$/.test(v)))return fail();
 if(!Array.isArray(p.selectedModalities)||p.selectedModalities.length>5||p.selectedModalities.some(v=>!['text','image','audio','video','unknown'].includes(v))||!['any','all','text-only'].includes(p.modalityMatch))return fail();
 // Reconstruct rather than retaining unrecognized or prototype-related fields.
 return {version:1,modelView:p.modelView,activeProfile:p.activeProfile,search:p.search,days:p.days,sort:p.sort,fitOnly:p.fitOnly,
  groupFamilies:p.groupFamilies,groupTypes:p.groupTypes,filtersOpen:p.filtersOpen,profileToolsOpen:p.profileToolsOpen,benchmarkKey:p.benchmarkKey,licenseMode:p.licenseMode,
  excludePaid:p.excludePaid,knownLicensesOnly:p.knownLicensesOnly,selectedTypes:[...p.selectedTypes],selectedCapabilities:[...p.selectedCapabilities],
  weights:{quality:p.weights.quality,fit:p.weights.fit,interest:p.weights.interest,recency:p.weights.recency},speedMode:p.speedMode,variantChoices:Object.fromEntries(Object.entries(p.variantChoices)),selectedLanguages:[...new Set(p.selectedLanguages)],selectedModalities:[...new Set(p.selectedModalities)],modalityMatch:p.modalityMatch};
}
export function parsePreferenceFile(text:string):PreferenceFile{
 if(new TextEncoder().encode(text).length>MAX_BACKUP_BYTES)throw Error('JSON backup exceeds the 2 MiB limit.');
 const input=JSON.parse(text);
 if(input?.version!==1||!input.preferences)return fail();
 const preferences=validatePreferences(input.preferences);
 if(input.profiles!==undefined&&(!Array.isArray(input.profiles)||input.profiles.length>30||!input.profiles.every(valid)||new Set(input.profiles.map((p:Profile)=>p.id)).size!==input.profiles.length))throw Error('Invalid included hardware profiles.');
 const savedModels=input.savedModels===undefined?undefined:validateSavedModels(input.savedModels);
 return {version:1,preferences,...(input.profiles?{profiles:input.profiles}:{}),...(savedModels===undefined?{}:{savedModels})};
}
export function exportPreferences(preferences:Preferences,profiles?:Profile[],savedModels?:SavedModel[]):string{
 return JSON.stringify({version:1,preferences:{...validatePreferences(preferences),activeProfile:profiles?preferences.activeProfile:''},...(profiles?{profiles}:{}),...(savedModels===undefined?{}:{savedModels:validateSavedModels(savedModels)})},null,2);
}
export function loadPreferences(storage:Pick<Storage,'getItem'>):{preferences:Preferences;message:string}{
 try{const raw=storage.getItem(preferenceKey);return {preferences:raw?validatePreferences(JSON.parse(raw)):defaults(),message:''};}
 catch{return {preferences:defaults(),message:'Saved preferences could not be read. Defaults were loaded.'};}
}
export function savePreferences(storage:Pick<Storage,'setItem'>,preferences:Preferences){storage.setItem(preferenceKey,JSON.stringify(validatePreferences(preferences)));}
async function boundedBytes(stream:ReadableStream<Uint8Array>):Promise<Uint8Array>{
 const reader=stream.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_JSON_BYTES)throw Error('Expanded preferences exceed the 64 KiB limit.');chunks.push(value);}}
 finally{await reader.cancel();reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;
}
export async function makePermalink(base:string,text:string,includeSavedModels=false):Promise<string>{
 const file=parsePreferenceFile(text);
 // Saved interests are included only after an explicit sharing choice.
 text=JSON.stringify({version:1,preferences:file.preferences,...(file.profiles?{profiles:file.profiles}:{}),...(includeSavedModels&&file.savedModels!==undefined?{savedModels:file.savedModels}:{})});
 if(new TextEncoder().encode(text).length>MAX_JSON_BYTES)throw Error('Shared preferences exceed 64 KiB. Download JSON instead.');
 const bytes=await boundedBytes(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate')));
 const encoded=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const url=new URL(base);url.searchParams.set('prefs','d1.'+encoded);
 if(url.href.length>MAX_LINK_LENGTH)throw Error('Share link exceeds 8,000 characters. Download preferences as JSON instead.');
 return url.href;
}
export async function readPermalink(value:string):Promise<PreferenceFile>{
 if(value.length>MAX_LINK_LENGTH||!/^d1\.[A-Za-z0-9_-]+$/.test(value))throw Error('Invalid or oversized preference link.');
 try{
  const encoded=value.slice(3).replaceAll('-','+').replaceAll('_','/');
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const expanded=await boundedBytes(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')));
  return parsePreferenceFile(new TextDecoder('utf-8',{fatal:true}).decode(expanded));
 }catch(error){throw Error('Unable to read shared preferences: '+(error instanceof Error?error.message:'invalid compressed data'));}
}
export async function restorePreferences(storage:Pick<Storage,'getItem'>,url:string):Promise<{preferences:Preferences;profiles?:Profile[];savedModels?:SavedModel[];message:string}>{
 const saved=loadPreferences(storage),encoded=new URL(url).searchParams.get('prefs');
 if(!encoded)return saved;
 try{const shared=await readPermalink(encoded);return {preferences:shared.preferences,profiles:shared.profiles,savedModels:shared.savedModels,message:'Shared preferences applied'+(shared.savedModels!==undefined?' and '+shared.savedModels.length+(shared.savedModels.length===1?' saved model merged':' saved models merged'):'')+(shared.profiles?' (includes hardware profiles).':'.')};}
 catch(error){return {...saved,message:error instanceof Error?error.message:'Invalid preference link.'};}
}
