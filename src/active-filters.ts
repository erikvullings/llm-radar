import type {Preferences} from './preferences.ts';
import {compactTypeLabels,capabilityLabels} from './model-types.ts';
import {languageLabel,modalityLabels} from './model-metadata.ts';
export interface ActiveFilter {id:string;label:string;clear:()=>void}
export function activeFilters(p:Preferences):ActiveFilter[]{
 const pills:ActiveFilter[]=[];
 const list=(key:'selectedTypes'|'selectedLanguages'|'selectedCapabilities'|'selectedModalities',label:(value:string)=>string)=>{
  for(const value of p[key])pills.push({id:key+':'+value,label:label(value),clear:()=>{p[key]=p[key].filter(item=>item!==value);}});
 };
 list('selectedTypes',value=>compactTypeLabels[value]??value);
 list('selectedLanguages',languageLabel);
 list('selectedCapabilities',value=>capabilityLabels[value]??value);
 list('selectedModalities',value=>'Input: '+(modalityLabels[value]??value));
 if(p.search)pills.push({id:'search',label:'Search: '+p.search,clear:()=>{p.search='';}});
 if(p.days>0)pills.push({id:'days',label:'Last '+p.days+' days',clear:()=>{p.days=0;}});
 const licenses:Record<string,string>={permissive:'Permissive licenses',commercial:'Commercial use allowed',noncommercial:'Noncommercial only',paid:'Paid license required'};
 if(p.licenseMode!=='all')pills.push({id:'licenseMode',label:licenses[p.licenseMode]??p.licenseMode,clear:()=>{p.licenseMode='all';}});
 for(const [key,label] of [['excludePaid','Exclude paid licenses'],['knownLicensesOnly','Known permissions'],['fitOnly','Fits selected hardware']] as const)
  if(p[key])pills.push({id:key,label,clear:()=>{p[key]=false;}});
 if(p.modalityMatch==='text-only'||p.modalityMatch==='all'&&p.selectedModalities.length)
  pills.push({id:'modalityMatch',label:p.modalityMatch==='text-only'?'Text-only embeddings':'All selected inputs',clear:()=>{p.modalityMatch='any';}});
 return pills;
}

export function clearAllFilters(p:Preferences){
 for(const filter of activeFilters(p))filter.clear();
 p.modalityMatch='any';
}
