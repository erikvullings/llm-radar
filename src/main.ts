import {licenseLabels,matchesLicense,type LicenseInfo,type EffectiveLicense} from './licenses';
import {typeLabels,capabilityLabels,typesFor,matchesAny,toggleValue} from './model-types';
import {ownBenchmarks,benchmarkScore,comparableResult,benchmarkLabel,type Benchmark} from './benchmarks';
import m from 'mithril';
import { Button, InputCheckbox } from 'mithril-materialized';
import 'mithril-materialized/index.css';
import 'mithril-materialized/presets/compact-minimal.css';
document.documentElement.dataset.mmPreset = 'compact-minimal';
import {Profile,load,save,parse,valid,example,runtimes,formats} from './profiles';
import './style.css';
type Variant={id:string;format:string;size_gb:number|null;size_source?:string;source_repo?:string;url:string;runtime:string[]};
type Model={license_info?:LicenseInfo;effective_license?:EffectiveLicense;types?:string[];capabilities?:string[];type_evidence?:string[];capability_evidence?:string[];parents?:{id:string;relation:string}[];relationship_notes?:string[];id:string;name:string;family:string;creator:string;created_at:string;parameters_b:number|null;likes:number;downloads:number;categories:string[];benchmarks:Benchmark[]|Record<string,number>;variants:Variant[];url:string;license:string;architecture:string};
type Catalog={schema_version:number;generated_at:string|null;models:Model[];warnings:string[]};
let profiles=load(),active=profiles[0]?.id??'',draft:Profile|null=null,selected:Model|null=null,catalog:Catalog|null=null,error='',notice='',loading=true,search='',days=30,sort='score',fitOnly=false;
let groupFamilies=true,groupTypes=false,benchmarkKey='';
let licenseMode='all',excludePaid=false,knownLicensesOnly=false;
let selectedTypes:string[]=[],selectedCapabilities:string[]=[];
let weights={quality:40,fit:30,interest:15,recency:15};
const current=()=>profiles.find(p=>p.id===active);
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
function fit(model:Model,p?:Profile){
 const compatible=p?model.variants.filter(v=>p.formats.includes(v.format)&&v.runtime.some(r=>p.runtimes.includes(r))):[];
 const sized=compatible.filter(v=>v.size_gb!==null&&Number.isFinite(v.size_gb)).sort((a,b)=>a.size_gb!-b.size_gb!);
 const v=sized[0];const headroom=v&&p?p.memory-p.reserve-v.size_gb!:null;
 const ok=headroom!==null&&headroom>=0;
 const status=!p?'Select hardware':!model.variants.length?'Weights not identified':!compatible.length?'No matching format/runtime':ok?'Estimated fit':compatible.some(v=>v.size_gb===null)?'Size unknown':headroom===null?'Size unknown':'Too large';
 return {v,headroom,ok,status};
}
function score(model:Model,p?:Profile){const s=fit(model,p),q=benchmarkScore(comparableResult(model,benchmarkKey)),terms:number[][]=[[clamp(15*Math.log10(1+model.likes)+10*Math.log10(1+model.downloads)),weights.interest],[clamp(100-(Date.now()-Date.parse(model.created_at))/86400000*2),weights.recency]];if(p)terms.push([s.ok?clamp(55+45*s.headroom!/p.memory):0,weights.fit]);if(q!==null)terms.push([q,weights.quality]);return Math.round(terms.reduce((a,[v,w])=>a+v*w,0)/(terms.reduce((a,[,w])=>a+w,0)||1));}
function persist(next:Profile[]){try{save(next);profiles=next;if(!current())active=profiles[0]?.id??'';notice='';}catch{notice='Unable to save profiles in this browser.';}}
function exportProfiles(){const url=URL.createObjectURL(new Blob([JSON.stringify(profiles,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='llm-radar-profiles.json';a.click();URL.revokeObjectURL(url);}
const val=(e:Event)=>(e.target as HTMLInputElement).value;
const btn=(label:string,onclick:()=>void)=>m(Button,{label,onclick});
const chip=(label:string,cls='')=>m('span.radar-pill',{class:cls},label);
function profileEditor(){if(!draft)return null;const p=draft;return m('.radar-overlay',m('.radar-modal',[m('h2','Hardware profile'),m('p.muted','Stored only in this browser. Memory is the total usable GPU or unified memory, before reserve.'),m('label','Name'),m('input',{value:p.name,oninput:(e:Event)=>p.name=val(e)}),...(['memory','reserve'] as const).map(k=>m('div',[m('label',k==='memory'?'Memory (GB)':'Reserved memory (GB)'),m('input[type=number]',{min:0,value:p[k],oninput:(e:Event)=>p[k]=Number(val(e))})])),...(['runtimes','formats'] as const).map(k=>m('div',[m('h3',k),...(k==='runtimes'?runtimes:formats).map(v=>m('label',[m('input[type=checkbox]',{checked:p[k].includes(v),onchange:(e:Event)=>p[k]=(e.target as HTMLInputElement).checked?[...p[k],v]:p[k].filter(x=>x!==v)}),v]))])),m('.actions',[btn('Save',()=>{if(!valid(p)){notice='Check name and memory values.';return;}persist([...profiles.filter(x=>x.id!==p.id),p]);if(profiles.some(x=>x.id===p.id)){active=p.id;draft=null;}}),btn('Cancel',()=>draft=null)]),m('p.warn',notice)]));}
function models(includeTypes=true){return (catalog?.models??[]).filter(x=>Date.parse(x.created_at)>=Date.now()-days*86400000&&(!includeTypes||matchesAny(typesFor(x),selectedTypes))&&matchesAny(x.capabilities??x.categories,selectedCapabilities)&&matchesLicense(x,{mode:licenseMode,excludePaid,knownOnly:knownLicensesOnly})&&(!fitOnly||fit(x,current()).ok)&&[x.name,x.creator,x.family,x.architecture].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==='new'?Date.parse(b.created_at)-Date.parse(a.created_at):sort==='benchmark'?compareBenchmarks(a,b):sort==='likes'?b.likes-a.likes:sort==='downloads'?b.downloads-a.downloads:score(b,current())-score(a,current()));}
function compareBenchmarks(a:Model,b:Model){
 const av=benchmarkScore(comparableResult(a,benchmarkKey)),bv=benchmarkScore(comparableResult(b,benchmarkKey));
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
function card(x:Model){const s=fit(x,current());return m('article',{key:x.id},[m('.score',score(x,current())),m('h3',x.name),m('p.muted',x.creator+' · '+(x.parameters_b??'?')+'B parameters'),m('.radar-chips',(x.parents??[]).map(p=>chip(p.relation))),m('.radar-chips',[chip(s.status,s.ok?'good':'warn'),...typesFor(x).map(t=>chip(typeLabels[t]??t)),...(x.capabilities??x.categories).map(c=>chip(capabilityLabels[c]??c))]),m('p',s.v?s.v.format+' · '+s.v.size_gb+' GB'+(s.v.size_source==='dtype_estimate'?' (estimated)':''):(x.variants.filter(v=>v.size_gb!==null).sort((a,b)=>a.size_gb!-b.size_gb!)[0]?.size_gb!=null?'Smallest listed weights: '+Math.min(...x.variants.filter(v=>v.size_gb!==null).map(v=>v.size_gb!))+' GB':'Weight size unavailable')),m('p.muted',x.likes+' likes · '+x.downloads+' downloads'),licenseBadges(x),m('p.benchmark-summary',ownBenchmarks(x).slice(0,2).map(benchmarkLabel).join(' · ')||'Benchmarks unavailable'),m('.actions',[btn('Details',()=>selected=x),m('a',{href:x.url,target:'_blank',rel:'noopener'},'Hugging Face ↗')])]);}
function details(){const x=selected;if(!x)return null;return m('.radar-overlay',m('.radar-modal',[m('h2',x.name),m('p.muted',x.architecture+' · '+x.license),licenseDetails(x),m('h3','Model types'),m('p',typesFor(x).map(t=>typeLabels[t]??t).join(' · ')),m('p.muted','Classification evidence: '+(x.type_evidence?.join(', ')||'unavailable')),m('p.muted','Agent/tool-use metadata: '+(x.capability_evidence?.join(', ')||'not stated')+'. Runtime agent behavior is not verified.'),m('h3','Model family'),m('p',x.family),m('ul',(x.parents??[]).map(p=>m('li',[p.relation+' of ',m('a',{href:'https://huggingface.co/'+p.id,target:'_blank',rel:'noopener'},p.id)]))),m('ul',(x.relationship_notes??[]).map(note=>m('li.warn',note))),m('h3','Your hardware'),m('table',[m('thead',m('tr',['Profile','Fit','Headroom'].map(v=>m('th',v)))),m('tbody',profiles.map(p=>{const s=fit(x,p);return m('tr',[m('td',p.name),m('td',s.status),m('td',s.headroom===null?'—':s.headroom.toFixed(1)+' GB')]);}))]),m('h3','Variants'),m('ul',x.variants.map(v=>m('li',[m('a',{href:v.url,target:'_blank',rel:'noopener'},v.source_repo??v.id),' · '+v.id+' · '+v.format+' · '+(v.size_gb===null?'Unknown size':v.size_gb+' GB')+(v.size_source==='dtype_estimate'?' (estimated)':'')]))),m('h3','Benchmarks'),benchmarkDetails(x),btn('Close',()=>selected=null)]));}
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
 return [m('h3','License'),m('label',{for:'license-mode'},'Permissions'),m('select#license-mode',{value:licenseMode,onchange:(e:Event)=>licenseMode=val(e)},[
  ...[['all','All licenses'],['permissive','Permissive only'],['commercial','Commercial use allowed / conditional'],['noncommercial','Noncommercial / research only'],['paid','Paid / separate license required']].map(([value,label])=>m('option',{value},label))
 ]),m('label',[m('input#exclude-paid[type=checkbox]',{checked:excludePaid,onchange:(e:Event)=>excludePaid=(e.target as HTMLInputElement).checked}),'Exclude paid / separate commercial licenses']),
 m('label',[m('input#known-licenses[type=checkbox]',{checked:knownLicensesOnly,onchange:(e:Event)=>knownLicensesOnly=(e.target as HTMLInputElement).checked}),'Known permissions only']),
 m('small','Excluding paid licenses keeps unknown terms visible. Known permissions only excludes ambiguous metadata. Filters include upstream obligations.'),
 btn('Reset license filters',()=>{licenseMode='all';excludePaid=false;knownLicensesOnly=false;})];
}
function typeFilters(){
 const available=models(false);
 return [m('h3','Model types'),m('small','Select any matching type. Counts include current search, capability, license and hardware filters.'),
 ...Object.entries(typeLabels).map(([type,label])=>m('label',[m('input[type=checkbox]',{'data-type':type,checked:selectedTypes.includes(type),onchange:()=>selectedTypes=toggleValue(selectedTypes,type)}),label+' ('+available.filter(x=>typesFor(x).includes(type)).length+')'])),
 m('h3','Capabilities'),...Object.entries(capabilityLabels).map(([cap,label])=>m('label',[m('input[type=checkbox]',{'data-capability':cap,checked:selectedCapabilities.includes(cap),onchange:()=>selectedCapabilities=toggleValue(selectedCapabilities,cap)}),label])),
 m('small','Agent and tool-use tags describe publisher metadata, not verified agent runtimes.'),btn('Reset type filters',()=>{selectedTypes=[];selectedCapabilities=[];})];
}
function browseCards(rows:Model[]){
 if(!groupTypes)return familyCards(rows);
 return m('.type-groups',Object.entries(typeLabels).filter(([type])=>!selectedTypes.length||selectedTypes.includes(type)).map(([type,label])=>{
  const members=rows.filter(x=>typesFor(x).includes(type));
  return members.length?m('section.type-group',{key:type},[m('h3',label+' · '+members.length),familyCards(members)]):null;
 }));
}
function familyCards(rows:Model[]){
 if(!groupFamilies)return m('.cards',rows.map(card));
 const groups=new Map<string,Model[]>();
 for(const row of rows){const key=row.family||row.id;groups.set(key,[...(groups.get(key)??[]),row]);}
 return m('.families',[...groups].map(([family,members])=>m('details.family',{key:family,open:groups.size===1},[
  m('summary',[m('strong',family),' · '+members.length+' matching '+(members.length===1?'repository':'repositories'),m('small',' · '+members.filter(x=>fit(x,current()).ok).length+' estimated fit')]),
  m('.cards',members.map(card))
 ])));
}
const select=(values:string[],value:string,change:(s:string)=>void)=>m('select',{value,onchange:(e:Event)=>change(val(e))},values.map(v=>m('option',{value:v},v)));
m.mount(document.getElementById('app')!,{view:()=>{const p=current(),rows=models();return m('div',[m('header',[m('h1','◈ LLM Radar'),m('a',{href:'https://huggingface.co/models',target:'_blank',rel:'noopener'},'Hugging Face ↗')]),m('main',[m('h2','Discover models for your hardware'),m('p.muted',catalog?.generated_at?'Catalog updated '+new Date(catalog.generated_at).toLocaleString():'Catalog not yet updated'),m('.panel',[m('h3','Private hardware profiles'),m('.profiles',profiles.map(p=>m('button',{class:active===p.id?'active':'',onclick:()=>active=p.id},p.name+' · '+p.memory+' GB'))),m('.actions',[btn('Add profile',()=>draft={...example(),name:'New profile'}),p&&btn('Edit',()=>draft=structuredClone(p)),p&&btn('Duplicate',()=>draft={...structuredClone(p),id:crypto.randomUUID(),name:p.name+' copy'}),p&&btn('Delete',()=>{if(confirm('Delete this local profile?'))persist(profiles.filter(x=>x.id!==p.id));}),btn('Export',exportProfiles),m('label',[ 'Import profiles ',m('input[type=file]',{accept:'.json,application/json',onchange:async(e:Event)=>{try{const f=(e.target as HTMLInputElement).files?.[0];if(f&&confirm('Replace local profiles with imported profiles?'))persist(parse(await f.text()));}catch(err){notice=String(err);}m.redraw();}})])]),m('small','Profiles stay in localStorage. Export a backup before clearing browser data.'),m('p.warn',notice)]),m('.layout',{style:'margin-top:20px'},[m('aside',[m('h3','Filters'),m('label',[m('input[type=checkbox]',{checked:groupFamilies,onchange:(e:Event)=>groupFamilies=(e.target as HTMLInputElement).checked}),'Group model families']),m('label',[m('input[type=checkbox]',{checked:groupTypes,onchange:(e:Event)=>groupTypes=(e.target as HTMLInputElement).checked}),'Browse by model type']),m('label','Search'),m('input[type=search]',{value:search,oninput:(e:Event)=>search=val(e)}),m('label','Release window (days)'),select(['7','14','30','90','365','3650'],String(days),v=>days=Number(v)),licenseFilters(),typeFilters(),m(InputCheckbox,{label:'Estimated fit only',checked:fitOnly,onchange:(checked:boolean)=>fitOnly=checked}),m('h3','Benchmarks'),m('label',{for:'benchmark-select'},'Comparable evaluation'),m('select#benchmark-select',{value:benchmarkKey,onchange:(e:Event)=>benchmarkKey=val(e)},[m('option',{value:''},'No benchmark selected'),...benchmarkOptions().map(([key,b])=>m('option',{value:key},b.dataset+' · '+b.name+' · '+JSON.stringify(b.settings)))]),m('small',(benchmarkOptions().length?'':'No complete comparison protocols in this catalog. ')+'Only matching dataset revisions, settings, metrics and stated scales are ranked. Missing or conflicting results are unranked.'),m('h3','Ranking weights'),...Object.keys(weights).map(k=>{const key=k as keyof typeof weights;return m('div',[m('label',k+' · '+weights[key]),m('input[type=range]',{min:0,max:100,step:5,value:weights[key],oninput:(e:Event)=>weights[key]=Number(val(e))})]);}),btn('Reset weights',()=>weights={quality:40,fit:30,interest:15,recency:15})]),m('section',[m('h3',loading?'Loading catalog…':rows.length+' matching models'),select(['score','new','likes','downloads','benchmark'],sort,v=>sort=v),m('p.warn',error),catalog?.warnings?.length?m('details',[m('summary','Catalog notes'),m('ul',catalog.warnings.map(w=>m('li',w)))]):null,browseCards(rows),!loading&&!rows.length?m('p','No matching models. Try wider filters or refresh the catalog.'):null])]),m('footer','Memory estimates are weight-only; actual runtime support, KV cache and speed are not verified. Ranking is heuristic.')]),profileEditor(),details()]);}});
fetch(import.meta.env.BASE_URL+'data/catalog.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then((d:Catalog)=>{if(![1,2].includes(d.schema_version)||!Array.isArray(d.models))throw Error('Invalid catalog');catalog=d;}).catch(e=>error=String(e)).finally(()=>{loading=false;m.redraw();});
