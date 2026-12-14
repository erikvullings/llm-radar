import {languageLabel,visibleLanguages,modalityLabels,matchesMetadata,type ModelMetadata} from './model-metadata';
import {speedKpi,bestMeasuredVariant,formatSpeed,type InferenceConfig,type SpeedMeasurement} from './speed';
import {defaults,restorePreferences,savePreferences,exportPreferences,parsePreferenceFile,makePermalink,MAX_JSON_BYTES} from './preferences';
import {licenseLabels,matchesLicense,type LicenseInfo,type EffectiveLicense} from './licenses';
import {typeLabels,compactTypeLabels,familyTypes,capabilityLabels,typesFor,matchesAny,toggleValue} from './model-types';
import {ownBenchmarks,benchmarkScore,comparableResult,benchmarkLabel,type Benchmark} from './benchmarks';
import m from 'mithril';
import { Button, InputCheckbox } from 'mithril-materialized';
import 'mithril-materialized/index.css';
import 'mithril-materialized/presets/compact-minimal.css';
document.documentElement.dataset.mmPreset = 'compact-minimal';
import {Profile,load,save,parse,valid,example,runtimes,formats} from './profiles';
import './style.css';
type Variant={id:string;format:string;size_gb:number|null;size_source?:string;source_repo?:string;url:string;runtime:string[]};
type Model=ModelMetadata&{revision?:string;inference?:InferenceConfig;performance?:SpeedMeasurement[];license_info?:LicenseInfo;effective_license?:EffectiveLicense;types?:string[];capabilities?:string[];type_evidence?:string[];capability_evidence?:string[];parents?:{id:string;relation:string}[];relationship_notes?:string[];id:string;name:string;family:string;creator:string;created_at:string;parameters_b:number|null;likes:number;downloads:number;categories:string[];benchmarks:Benchmark[]|Record<string,number>;variants:Variant[];url:string;license:string;architecture:string};
type Catalog={discovery?:{max_models:number;max_parents:number;selected_count:number;candidate_count:number;window_days:number};schema_version:number;generated_at:string|null;models:Model[];warnings:string[]};
let profiles=load(),draft:Profile|null=null,selected:Model|null=null,catalog:Catalog|null=null,error='',notice='',loading=true;
const preferenceStorage={getItem:(key:string)=>localStorage.getItem(key),setItem:(key:string,value:string)=>localStorage.setItem(key,value)};
let preferences=defaults(),preferenceNotice='',includeHardware=false,shareLink='',lastPreferenceAttempt='';
function reconcileProfile(){if(!profiles.some(p=>p.id===preferences.activeProfile))preferences.activeProfile=profiles[0]?.id??'';}
function persistSettings(){
 const serialized=JSON.stringify(preferences);if(serialized===lastPreferenceAttempt)return;lastPreferenceAttempt=serialized;
 try{savePreferences(preferenceStorage,preferences);}catch{if(!preferenceNotice.includes('cannot be saved')){preferenceNotice='Preferences cannot be saved in this browser. Use JSON export or a share link.';m.redraw();}}
}
function applyPreferenceFile(file:ReturnType<typeof parsePreferenceFile>){
 if(file.profiles){
  const merged=new Map(profiles.map(p=>[p.id,p]));for(const p of file.profiles)merged.set(p.id,p);profiles=[...merged.values()];
  try{save(profiles);}catch{preferenceNotice='Hardware profiles could not be saved in this browser.';}
 }
 preferences=file.preferences;reconcileProfile();
 if(catalog&&!benchmarkOptions().some(([key])=>key===preferences.benchmarkKey))preferences.benchmarkKey='';
 shareLink='';
}
function downloadPreferences(){
 try{
  const text=exportPreferences(preferences,includeHardware?profiles:undefined);parsePreferenceFile(text);
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='llm-radar-preferences.json';a.click();URL.revokeObjectURL(url);
  preferenceNotice='Preferences downloaded'+(includeHardware?' including hardware profiles.':'; hardware details excluded.');
 }catch(error){preferenceNotice=String(error);}
}
async function sharePreferences(){
 try{
  shareLink=await makePermalink(location.href,exportPreferences(preferences,includeHardware?profiles:undefined));
  try{await navigator.clipboard.writeText(shareLink);preferenceNotice='Preference link copied.';}catch{preferenceNotice='Copy the preference link below.';}
 }catch(error){preferenceNotice=String(error);}m.redraw();
}
function preferenceControls(){return m('.preferences-wrap',[m('details.panel.preferences',[
 m('summary','Your preferences'),m('p.muted','Filters, ranking weights, grouping, and hardware selection are saved automatically in this browser.'),
 m('label',[m('input#include-hardware[type=checkbox]',{checked:includeHardware,onchange:(e:Event)=>{includeHardware=(e.target as HTMLInputElement).checked;shareLink='';}}),'Include hardware profiles in downloads and links']),
 m('small',includeHardware?'Sharing includes profile names, hardware details, and active profile.':'Sharing includes discovery preferences only; hardware details and profile identifiers are excluded.'),
 m('.actions',[btn('Download preferences',downloadPreferences),btn('Copy preference link',()=>{void sharePreferences();}),
 m('label.file-import',['Import preferences',m('input#import-preferences[type=file]',{accept:'.json,application/json',onchange:async(e:Event)=>{
  try{const file=(e.target as HTMLInputElement).files?.[0];if(!file)return;if(file.size>MAX_JSON_BYTES)throw Error('Preferences exceed the 64 KiB limit.');const parsed=parsePreferenceFile(await file.text());applyPreferenceFile(parsed);preferenceNotice='Preferences imported'+(parsed.profiles?' with included hardware profiles.':'.');}catch(error){preferenceNotice=String(error);}m.redraw();
 }})]),btn('Reset all preferences',()=>{preferences=defaults();reconcileProfile();shareLink='';preferenceNotice='Preferences reset.';})]),
 shareLink?m('textarea#preference-link',{readonly:true,value:shareLink,'aria-label':'Preference permalink'}):null
 ]),preferenceNotice?m('p.warn.preference-status',{'role':'status'},preferenceNotice):null]);}
const current=()=>profiles.find(p=>p.id===preferences.activeProfile);
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
function fit(model:Model,p?:Profile){
 const compatible=p?model.variants.filter(v=>p.formats.includes(v.format)&&v.runtime.some(r=>p.runtimes.includes(r))):[];
 const sized=compatible.filter(v=>v.size_gb!==null&&Number.isFinite(v.size_gb)).sort((a,b)=>a.size_gb!-b.size_gb!);
 const v=compatible.find(v=>v.id===preferences.variantChoices[model.id])??(p?bestMeasuredVariant(model,compatible,p):undefined)??sized[0];const headroom=v&&p&&v.size_gb!==null?p.memory-p.reserve-v.size_gb:null;
 const ok=headroom!==null&&headroom>=0;
 const status=!p?'Select hardware':!model.variants.length?'Weights not identified':!compatible.length?'No matching format/runtime':ok?'Estimated fit':compatible.some(v=>v.size_gb===null)?'Size unknown':headroom===null?'Size unknown':'Too large';
 return {v,headroom,ok,status};
}
function score(model:Model,p?:Profile){const s=fit(model,p),q=benchmarkScore(comparableResult(model,preferences.benchmarkKey)),terms:number[][]=[[clamp(15*Math.log10(1+model.likes)+10*Math.log10(1+model.downloads)),preferences.weights.interest],[clamp(100-(Date.now()-Date.parse(model.created_at))/86400000*2),preferences.weights.recency]];if(p)terms.push([s.ok?clamp(55+45*s.headroom!/p.memory):0,preferences.weights.fit]);if(q!==null)terms.push([q,preferences.weights.quality]);return Math.round(terms.reduce((a,[v,w])=>a+v*w,0)/(terms.reduce((a,[,w])=>a+w,0)||1));}
function persist(next:Profile[]){try{save(next);profiles=next;if(!current())preferences.activeProfile=profiles[0]?.id??'';notice='';}catch{notice='Unable to save profiles in this browser.';}}
function exportProfiles(){const url=URL.createObjectURL(new Blob([JSON.stringify(profiles,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='llm-radar-profiles.json';a.click();URL.revokeObjectURL(url);}
const val=(e:Event)=>(e.target as HTMLInputElement).value;
const btn=(label:string,onclick:()=>void)=>m(Button,{label,onclick});
const chip=(label:string,cls='')=>m('span.radar-pill',{class:cls},label);
function profileEditor(){if(!draft)return null;const p=draft;return m('.radar-overlay',m('.radar-modal',[m('h2','Hardware profile'),m('p.muted','Stored only in this browser. Memory is the total usable GPU or unified memory, before reserve.'),m('label','Name'),m('input',{value:p.name,oninput:(e:Event)=>p.name=val(e)}),...(['memory','reserve'] as const).map(k=>m('div',[m('label',k==='memory'?'Memory (GB)':'Reserved memory (GB)'),m('input[type=number]',{min:0,value:p[k],oninput:(e:Event)=>p[k]=Number(val(e))})])),...(['runtimes','formats'] as const).map(k=>m('div',[m('h3',k),...(k==='runtimes'?runtimes:formats).map(v=>m('label',[m('input[type=checkbox]',{checked:p[k].includes(v),onchange:(e:Event)=>{p[k]=(e.target as HTMLInputElement).checked?[...p[k],v]:p[k].filter(x=>x!==v);if(p.speedRuntime&&!p.runtimes.includes(p.speedRuntime))delete p.speedRuntime;}}),v]))])),speedProfileFields(p),m('.actions',[btn('Save',()=>{if(!valid(p)){notice='Check name, memory, runtime, and speed inputs.';return;}persist([...profiles.filter(x=>x.id!==p.id),p]);if(profiles.some(x=>x.id===p.id)){preferences.activeProfile=p.id;draft=null;}}),btn('Cancel',()=>draft=null)]),m('p.warn',notice)]));}
function models(includeTypes=true,includeMetadata=true){return (catalog?.models??[]).filter(x=>Date.parse(x.created_at)>=Date.now()-preferences.days*86400000&&(!includeTypes||matchesAny(typesFor(x),preferences.selectedTypes))&&matchesAny(x.capabilities??x.categories,preferences.selectedCapabilities)&&matchesLicense(x,{mode:preferences.licenseMode,excludePaid:preferences.excludePaid,knownOnly:preferences.knownLicensesOnly})&&(!includeMetadata||matchesMetadata(x,preferences.selectedLanguages,preferences.selectedModalities,preferences.modalityMatch))&&(!preferences.fitOnly||fit(x,current()).ok)&&[x.name,x.creator,x.family,x.architecture].join(' ').toLowerCase().includes(preferences.search.toLowerCase())).sort((a,b)=>preferences.sort==='new'?Date.parse(b.created_at)-Date.parse(a.created_at):preferences.sort==='benchmark'?compareBenchmarks(a,b):preferences.sort==='likes'?b.likes-a.likes:preferences.sort==='downloads'?b.downloads-a.downloads:score(b,current())-score(a,current()));}
function compareBenchmarks(a:Model,b:Model){
 const av=benchmarkScore(comparableResult(a,preferences.benchmarkKey)),bv=benchmarkScore(comparableResult(b,preferences.benchmarkKey));
 return av===null?(bv===null?0:1):bv===null?-1:bv-av;
}
function benchmarkOptions(){
 const options=new Map<string,Benchmark>();
 for(const row of catalog?.models??[])for(const b of ownBenchmarks(row))if(b.comparison_key)options.set(b.comparison_key,b);
 return [...options];
}
function benchmarkDetails(x:Model){
 const results=ownBenchmarks(x);
 return [m('p.muted','Publisher-reported results for this repository only. Settings and scales may differ.'),results.length?m('ul',results.map(b=>m('li',[
  m('strong',benchmarkLabel(b)),m('p.muted',b.comparison_key?'Comparable only within the selected evaluation protocol.':'Not used for ranking: scale or evaluation protocol is incomplete.'),
  m('small','Settings: '+JSON.stringify(b.settings)+' · model revision: '+(b.revision??'not stated')+' · date: '+(b.date??'not stated')),
  m('p',m('a',{href:b.source,target:'_blank',rel:'noopener'},'Model-card source'))
 ]))):m('p','Benchmark results unavailable.')];
}
function card(x:Model){const s=fit(x,current()),speed=speedKpi(x,s.v,current(),preferences.speedMode);return m('article',{key:x.id},[m('.score',score(x,current())),m('h3',x.name),m('p.model-overview',x.overview?.text?'Publisher overview: '+x.overview.text.slice(0,240)+(x.overview.text.length>240?'…':''):'Model-card overview unavailable.'),metadataBadges(x),m('p.muted',x.creator+' · '+(x.parameters_b??'?')+'B parameters'),m('.radar-chips',(x.parents??[]).map(p=>chip(p.relation))),m('.radar-chips',[chip(s.status,s.ok?'good':'warn'),...typesFor(x).map(t=>chip(typeLabels[t]??t)),...(x.capabilities??x.categories).map(c=>chip(capabilityLabels[c]??c))]),m('p',s.v?s.v.format+' · '+s.v.size_gb+' GB'+(s.v.size_source==='dtype_estimate'?' (estimated)':''):(x.variants.filter(v=>v.size_gb!==null).sort((a,b)=>a.size_gb!-b.size_gb!)[0]?.size_gb!=null?'Smallest listed weights: '+Math.min(...x.variants.filter(v=>v.size_gb!==null).map(v=>v.size_gb!))+' GB':'Weight size unavailable')),m('p.muted',x.likes+' likes · '+x.downloads+' downloads'),licenseBadges(x),m('p.speed-kpi',{class:speed.kind==='measured'?'good':speed.kind==='ceiling'?'warn':'muted',title:speed.details.join('\n')},speed.label),m('p.benchmark-summary',ownBenchmarks(x).slice(0,2).map(benchmarkLabel).join(' · ')||'Benchmarks unavailable'),m('.actions',[btn('Details',()=>selected=x),m('a',{href:x.url,target:'_blank',rel:'noopener'},'Hugging Face ↗')])]);}
function details(){const x=selected;if(!x)return null;return m('.radar-overlay',m('.radar-modal',[m('h2',x.name),modelOverview(x),m('p.muted',x.architecture+' · '+x.license),licenseDetails(x),m('h3','Model types'),m('p',typesFor(x).map(t=>typeLabels[t]??t).join(' · ')),m('p.muted','Classification evidence: '+(x.type_evidence?.join(', ')||'unavailable')),m('p.muted','Agent/tool-use metadata: '+(x.capability_evidence?.join(', ')||'not stated')+'. Runtime agent behavior is not verified.'),m('h3','Model family'),m('p',x.family),m('ul',(x.parents??[]).map(p=>m('li',[p.relation+' of ',m('a',{href:'https://huggingface.co/'+p.id,target:'_blank',rel:'noopener'},p.id)]))),m('ul',(x.relationship_notes??[]).map(note=>m('li.warn',note))),speedDetails(x),m('h3','Your hardware'),m('table',[m('thead',m('tr',['Profile','Fit','Headroom'].map(v=>m('th',v)))),m('tbody',profiles.map(p=>{const s=fit(x,p);return m('tr',[m('td',p.name),m('td',s.status),m('td',s.headroom===null?'—':s.headroom.toFixed(1)+' GB')]);}))]),m('h3','Variants'),m('ul',x.variants.map(v=>m('li',[m('a',{href:v.url,target:'_blank',rel:'noopener'},v.source_repo??v.id),' · '+v.id+' · '+v.format+' · '+(v.size_gb===null?'Unknown size':v.size_gb+' GB')+(v.size_source==='dtype_estimate'?' (estimated)':'')]))),m('h3','Benchmarks'),benchmarkDetails(x),btn('Close',()=>selected=null)]));}
function metadataBadges(x:Model){
 return m('.radar-chips',[
 ...((x.types??[]).some(t=>['tts','stt'].includes(t))?visibleLanguages(x.languages??['unknown'],preferences.selectedLanguages).map(code=>chip(languageLabel(code))):[]),
 (x.languages?.length??0)>8&&(x.types??[]).some(t=>['tts','stt'].includes(t))?chip('+'+(x.languages!.length-8)+' languages'):null,
 ...(x.types?.includes('embedding')?(x.embedding_modalities??['unknown']).map(input=>chip(input==='unknown'?'Inputs unknown':'Input: '+(modalityLabels[input]??input))):[]),
 x.types?.includes('embedding')&&x.embedding_text_only?chip('Explicitly text-only'):null
 ]);
}
function modelOverview(x:Model){return [m('h3','Model overview and strengths'),
 x.overview?.text?m('p.model-overview-full',x.overview.text):m('p.muted','No usable model-card description is available.'),
 x.overview?.text?m('p',m('a',{href:x.overview.source,target:'_blank',rel:'noopener'},'Publisher model-card overview')):null,
 m('h3','Supported languages'),m('p',(x.languages??['unknown']).map(languageLabel).join(' · ')),
 x.language_source?m('p',m('a',{href:x.language_source,target:'_blank',rel:'noopener'},'Language support source')):null,
 x.types?.includes('embedding')?[m('h3','Embedding input modalities'),metadataBadges(x),m('ul',(x.modality_evidence??[]).map(line=>m('li',line))),m('p.muted',x.embedding_text_only?'The source explicitly declares text-only inputs.':'Only declared or evidenced inputs are listed; other inputs are unconfirmed.'),x.modality_source?m('a',{href:x.modality_source,target:'_blank',rel:'noopener'},'Input modality source'):null]:null];}
function metadataFilters(){
 const available=models(false,false).filter(x=>x.types?.some(type=>type==='tts'||type==='stt')),languages=[...new Set(['nl','en',...available.flatMap(x=>x.languages??['unknown']),...preferences.selectedLanguages])].sort((a,b)=>a==='nl'?-1:b==='nl'?1:languageLabel(a).localeCompare(languageLabel(b)));
 return [m('h3','Speech languages'),m('small','Filters TTS and STT only; other model types stay eligible. Multilingual alone does not establish Dutch support.'),
 m('div.language-options',languages.map(code=>m('label',[m('input[type=checkbox]',{'data-language':code,checked:preferences.selectedLanguages.includes(code),onchange:()=>preferences.selectedLanguages=toggleValue(preferences.selectedLanguages,code)}),languageLabel(code)+' ('+available.filter(x=>(x.languages??['unknown']).includes(code)).length+')']))),
 m('h3','Embedding inputs'),...Object.entries(modalityLabels).map(([input,label])=>m('label',[m('input[type=checkbox]',{'data-modality':input,checked:preferences.selectedModalities.includes(input),onchange:()=>preferences.selectedModalities=toggleValue(preferences.selectedModalities,input)}),label])),
 m('label',{for:'modality-match'},'Input matching'),m('select#modality-match',{value:preferences.modalityMatch,onchange:(e:Event)=>preferences.modalityMatch=val(e)},[
 m('option',{value:'any'},'Any selected input'),m('option',{value:'all'},'All selected inputs'),m('option',{value:'text-only'},'Explicitly text-only')]),
 m('small','Input filters select embedding models. Unknown inputs remain separate from text-only models.'),btn('Reset language/input filters',()=>{preferences.selectedLanguages=[];preferences.selectedModalities=[];preferences.modalityMatch='any';})];}
function speedDetails(x:Model){
 const p=current(),f=fit(x,p),result=speedKpi(x,f.v,p,preferences.speedMode);
 return [m('h3','Speed on your hardware'),
 m('label',{for:'variant-choice'},'Weight variant'),m('select#variant-choice',{value:preferences.variantChoices[x.id]??'',onchange:(e:Event)=>{const value=val(e);if(value)preferences.variantChoices[x.id]=value;else delete preferences.variantChoices[x.id];}},[
  m('option',{value:''},'Automatic: best measured match, else smallest weights'),...x.variants.filter(v=>p&&p.formats.includes(v.format)&&v.runtime.some(r=>p.runtimes.includes(r))).map(v=>m('option',{value:v.id},v.id+' · '+v.format))]),
 m('p.speed-kpi',result.label),m('ul',result.details.map(line=>m('li',line))),
 ...result.measurements.map(measurement=>m('p',[m('strong',measurement.kind+': '+formatSpeed(measurement.value)+' '+measurement.unit),' · '+measurement.date+' · ',m('a',{href:measurement.source,target:'_blank',rel:'noopener'},'Measurement source')])),
 result.kind==='ceiling'?m('p',m('a',{href:'https://arxiv.org/abs/2211.05102',target:'_blank',rel:'noopener'},'Inference arithmetic reference')):null];
}
function speedProfileFields(p:Profile){return [m('h3','Speed inputs (optional)'),m('p.muted','Enter bandwidth from your hardware specification. These values stay local unless you explicitly share hardware profiles.'),
 ...([['hardwareId','Hardware identifier (match measurement source)'],['runtimeVersion','Runtime version (optional match)']] as const).map(([key,label])=>m('label',[label,m('input',{value:p[key]??'',oninput:(e:Event)=>{const value=val(e);if(value)p[key]=value;else delete p[key];}})])),
 m('label',['Pin speed runtime (optional)',m('select',{value:p.speedRuntime??'',onchange:(e:Event)=>{const value=val(e);if(value)p.speedRuntime=value;else delete p.speedRuntime;}},[m('option',{value:''},'Automatic: best matching runtime'),...p.runtimes.map(runtime=>m('option',{value:runtime},runtime))])]),
 ...([['bandwidthGBps','Memory bandwidth (GB/s)',undefined],['computeTFLOPS','Peak compute at weight precision (TFLOPS)',undefined],['contextTokens','Context tokens (KV cache)',2048],['inputTokens','Prompt input tokens (measurement match)',512],['outputTokens','Generated tokens (measurement match)',128],['batchSize','Batch size',1]] as const).map(([key,label,fallback])=>m('label',[label,m('input[type=number]',{min:0,step:'any',value:p[key]??'',placeholder:fallback===undefined?'Not specified':String(fallback),oninput:(e:Event)=>{const value=val(e);if(value)p[key]=Number(value);else delete p[key];}})])),
 m('small','Ceilings support fully resident dense LLM decode at batch 1 with FP16 KV cache. They are upper bounds, not predicted speed. Speech and embedding speed requires matching measurements.')];}
function licenseBadges(x:Model){
 const info=x.license_info,effective=x.effective_license;
 return m('.radar-chips.license-badges',[
  chip(info?.expression??x.license),chip(licenseLabels[info?.category??'unknown']??'Unknown / ambiguous',info?.category==='permissive'?'good':'warn'),
  effective?.requires_commercial_license===true?chip('Paid / separate commercial license','warn'):null,
  effective?.commercial_use==='disallowed'?chip('No commercial use','warn'):null,
  effective?.commercial_use==='unknown'?chip('Permissions uncertain','warn'):null,
  effective?.upstream.length?chip('Includes upstream obligations'):null
 ]);
}
function licenseDetails(x:Model){
 const info=x.license_info,effective=x.effective_license;
 return [m('h3','License permissions'),licenseBadges(x),
  m('p','Declared name: '+(info?.declared_name??'not stated')+' · combination: '+(info?.combination??'unknown')),
  m('p','Including upstream — commercial use: '+(effective?.commercial_use??'unknown')+'; paid/separate commercial license: '+(effective?.requires_commercial_license===true?'required':effective?.requires_commercial_license===false?'not indicated by mapped terms':'unknown')),
  info?m('p',m('a',{href:info.terms_source,target:'_blank',rel:'noopener'},'Original license / model-card terms')):null,
  m('ul',(info?.notes??[]).map(note=>m('li.warn',note))),
  m('ul',(effective?.upstream??[]).map(parent=>m('li',[m('a',{href:parent.source,target:'_blank',rel:'noopener'},parent.id),' · '+parent.expression+' · '+parent.commercial_use]))),
  m('small','Summaries follow declared metadata and known identifier mappings. Custom terms, conditions, and upstream obligations need review.')];
}
function licenseFilters(){
 return [m('h3','License'),m('label',{for:'license-mode'},'Permissions'),m('select#license-mode',{value:preferences.licenseMode,onchange:(e:Event)=>preferences.licenseMode=val(e)},[
  ...[['all','All licenses'],['permissive','Permissive only'],['commercial','Commercial use allowed / conditional'],['noncommercial','Noncommercial / research only'],['paid','Paid / separate license required']].map(([value,label])=>m('option',{value},label))
 ]),m('label',[m('input#exclude-paid[type=checkbox]',{checked:preferences.excludePaid,onchange:(e:Event)=>preferences.excludePaid=(e.target as HTMLInputElement).checked}),'Exclude paid / separate commercial licenses']),
 m('label',[m('input#known-licenses[type=checkbox]',{checked:preferences.knownLicensesOnly,onchange:(e:Event)=>preferences.knownLicensesOnly=(e.target as HTMLInputElement).checked}),'Known permissions only']),
 m('small','Excluding paid licenses keeps unknown terms visible. Known permissions only excludes ambiguous metadata. Filters include upstream obligations.'),
 btn('Reset license filters',()=>{preferences.licenseMode='all';preferences.excludePaid=false;preferences.knownLicensesOnly=false;})];
}
function typeFilters(){
 const available=models(false);
 return [m('h3','Model types'),m('small','Select any matching type. Counts include current search, capability, license and hardware filters.'),
 ...Object.entries(typeLabels).map(([type,label])=>m('label',[m('input[type=checkbox]',{'data-type':type,checked:preferences.selectedTypes.includes(type),onchange:()=>preferences.selectedTypes=toggleValue(preferences.selectedTypes,type)}),label+' ('+available.filter(x=>typesFor(x).includes(type)).length+')'])),
 m('h3','Capabilities'),...Object.entries(capabilityLabels).map(([cap,label])=>m('label',[m('input[type=checkbox]',{'data-capability':cap,checked:preferences.selectedCapabilities.includes(cap),onchange:()=>preferences.selectedCapabilities=toggleValue(preferences.selectedCapabilities,cap)}),label])),
 m('small','Agent and tool-use tags describe publisher metadata, not verified agent runtimes.'),btn('Reset type filters',()=>{preferences.selectedTypes=[];preferences.selectedCapabilities=[];})];
}
function browseCards(rows:Model[]){
 if(!preferences.groupTypes)return familyCards(rows);
 return m('.type-groups',Object.entries(typeLabels).filter(([type])=>!preferences.selectedTypes.length||preferences.selectedTypes.includes(type)).map(([type,label])=>{
  const members=rows.filter(x=>typesFor(x).includes(type));
  return members.length?m('section.type-group',{key:type},[m('h3',label+' · '+members.length),familyCards(members)]):null;
 }));
}
function familyCards(rows:Model[]){
 if(!preferences.groupFamilies)return m('.cards',rows.map(card));
 const groups=new Map<string,Model[]>();
 for(const row of rows){const key=row.family||row.id;groups.set(key,[...(groups.get(key)??[]),row]);}
 return m('.families',[...groups].map(([family,members])=>m('details.family',{key:family,open:groups.size===1},[
  m('summary',[m('strong',family),m('span.family-type-pills',familyTypes(members).map(type=>m('span.radar-pill.type-pill',{title:typeLabels[type]??type,'data-model-type':type},compactTypeLabels[type]??type))),' · '+members.length+' matching '+(members.length===1?'repository':'repositories'),m('small',' · '+members.filter(x=>fit(x,current()).ok).length+' estimated fit')]),
  m('.cards',members.map(card))
 ])));
}
const select=(values:string[],value:string,change:(s:string)=>void)=>m('select',{value,onchange:(e:Event)=>change(val(e))},values.map(v=>m('option',{value:v},v)));
async function start(){
 try{const restored=await restorePreferences(preferenceStorage,location.href);preferences=restored.preferences;preferenceNotice=restored.message;if(restored.message.startsWith('Shared preferences applied')){const clean=new URL(location.href);clean.searchParams.delete('prefs');history.replaceState(null,'',clean.href);}if('profiles' in restored&&restored.profiles)applyPreferenceFile({version:1,preferences,profiles:restored.profiles});}catch{preferenceNotice='Browser storage is unavailable. Preferences apply only for this session.';}
 reconcileProfile();
 m.mount(document.getElementById('app')!,{oncreate:persistSettings,onupdate:persistSettings,view:()=>{const p=current(),rows=models();return m('div',[m('header',[m('h1','◈ LLM Radar'),m('a',{href:'https://huggingface.co/models',target:'_blank',rel:'noopener'},'Hugging Face ↗')]),m('main',[m('h2','Discover models for your hardware'),catalog?m('p.muted',catalog.models.length+' repositories · '+new Set(catalog.models.map(x=>x.family)).size+' families'+(catalog.discovery?' · discovery budget '+catalog.discovery.max_models+' + '+catalog.discovery.max_parents+' parents · '+catalog.discovery.window_days+'-day catalog window':'')):null,m('p.muted',catalog?.generated_at?'Catalog updated '+new Date(catalog.generated_at).toLocaleString():'Catalog not yet updated'),m('.panel',[m('h3','Private hardware profiles'),m('.profiles',profiles.map(p=>m('button',{class:preferences.activeProfile===p.id?'active':'',onclick:()=>preferences.activeProfile=p.id},p.name+' · '+p.memory+' GB'))),m('details.profile-tools',{open:preferences.profileToolsOpen,ontoggle:(e:Event)=>{const open=(e.target as HTMLDetailsElement).open;if(open!==preferences.profileToolsOpen){preferences.profileToolsOpen=open;m.redraw();}}},[m('summary','Manage profiles'),m('.actions',[btn('Add profile',()=>draft={...example(),name:'New profile'}),p&&btn('Edit',()=>draft=structuredClone(p)),p&&btn('Duplicate',()=>draft={...structuredClone(p),id:crypto.randomUUID(),name:p.name+' copy'}),p&&btn('Delete',()=>{if(confirm('Delete this local profile?'))persist(profiles.filter(x=>x.id!==p.id));}),btn('Export',exportProfiles),m('label.file-import',[ 'Import profiles',m('input#import-profiles[type=file]',{accept:'.json,application/json',onchange:async(e:Event)=>{try{const f=(e.target as HTMLInputElement).files?.[0];if(f&&confirm('Replace local profiles with imported profiles?'))persist(parse(await f.text()));}catch(err){notice=String(err);}m.redraw();}})])]),m('small','Profiles stay in localStorage. Export a backup before clearing browser data.')]),m('p.warn',notice)]),preferenceControls(),m('.layout',{style:'margin-top:20px',class:preferences.filtersOpen?'filters-open':'filters-closed'},[m('details#filter-panel.filter-panel',{open:preferences.filtersOpen,ontoggle:(e:Event)=>{const open=(e.target as HTMLDetailsElement).open;if(open!==preferences.filtersOpen){preferences.filtersOpen=open;m.redraw();}}},[m('summary','Filters'),m('aside',[m('label',[m('input[type=checkbox]',{checked:preferences.groupFamilies,onchange:(e:Event)=>preferences.groupFamilies=(e.target as HTMLInputElement).checked}),'Group model families']),m('label',[m('input[type=checkbox]',{checked:preferences.groupTypes,onchange:(e:Event)=>preferences.groupTypes=(e.target as HTMLInputElement).checked}),'Browse by model type']),m('label','Search'),m('input[type=search]',{value:preferences.search,oninput:(e:Event)=>preferences.search=val(e)}),m('label','Release window (days)'),select(['7','14','30','90','365','3650'],String(preferences.days),v=>preferences.days=Number(v)),licenseFilters(),typeFilters(),metadataFilters(),m(InputCheckbox,{label:'Estimated fit only',checked:preferences.fitOnly,onchange:(checked:boolean)=>preferences.fitOnly=checked}),m('h3','Speed KPI'),m('small','Hardware comes from your profile. Automatic mode prefers the fastest matching measurement among compatible runtime families. Add memory bandwidth in Edit profile for a theoretical ceiling.'),m('label',{for:'speed-mode'},'Speed evidence'),m('select#speed-mode',{value:preferences.speedMode,onchange:(e:Event)=>preferences.speedMode=val(e) as typeof preferences.speedMode},[m('option',{value:'estimates'},'Measurements or theoretical ceilings'),m('option',{value:'measured-only'},'Matching measurements only')]),m('h3','Benchmarks'),m('label',{for:'benchmark-select'},'Comparable evaluation'),m('select#benchmark-select',{value:preferences.benchmarkKey,onchange:(e:Event)=>preferences.benchmarkKey=val(e)},[m('option',{value:''},'No benchmark selected'),...benchmarkOptions().map(([key,b])=>m('option',{value:key},b.dataset+' · '+b.name+' · '+JSON.stringify(b.settings)))]),m('small',(benchmarkOptions().length?'':'No complete comparison protocols in this catalog. ')+'Only matching dataset revisions, settings, metrics and stated scales are ranked. Missing or conflicting results are unranked.'),m('h3','Ranking weights'),m('small',(catalog?.models.some(model=>model.performance?.length)?'Speed stays outside ranking because measured results depend on hardware and workload.':'Speed is not ranked: no measured speed data is available in this catalog.')+' Theoretical ceilings remain a separate KPI.'),...Object.keys(preferences.weights).map(k=>{const key=k as keyof typeof preferences.weights;return m('div',[m('label',k+' · '+preferences.weights[key]),m('input[type=range]',{min:0,max:100,step:5,value:preferences.weights[key],oninput:(e:Event)=>preferences.weights[key]=Number(val(e))})]);}),btn('Reset weights',()=>preferences.weights={quality:40,fit:30,interest:15,recency:15})])]),m('section',[m('h3',loading?'Loading catalog…':rows.length+' matching models'),select(['score','new','likes','downloads','benchmark'],preferences.sort,v=>preferences.sort=v),m('p.warn',error),catalog?.warnings?.length?m('details',[m('summary','Catalog notes'),m('ul',catalog.warnings.map(w=>m('li',w)))]):null,browseCards(rows),!loading&&!rows.length?m('p','No matching models. Try wider filters or refresh the catalog.'):null])]),m('footer','Memory estimates are weight-only; actual runtime support, KV cache and speed are not verified. Ranking is heuristic.')]),profileEditor(),details()]);}});
fetch(import.meta.env.BASE_URL+'data/catalog.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then((d:Catalog)=>{if(![1,2].includes(d.schema_version)||!Array.isArray(d.models))throw Error('Invalid catalog');catalog=d;for(const [id,variant] of Object.entries(preferences.variantChoices))if(!d.models.some(model=>model.id===id&&model.variants.some(v=>v.id===variant)))delete preferences.variantChoices[id];if(!benchmarkOptions().some(([key])=>key===preferences.benchmarkKey))preferences.benchmarkKey='';}).catch(e=>error=String(e)).finally(()=>{loading=false;m.redraw();});

}
void start();
