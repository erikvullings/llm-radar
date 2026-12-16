import {typeLabels} from './model-types.ts';
export const savedModelsKey='llm-radar.saved-models.v1';
export const MAX_SAVED_MODELS=1000;
export interface SavedModel {id:string;name:string;url:string;types:string[];summary:string;savedAt:string}
export function modelUrl(id:string){
 if(typeof id!=='string'||id.length>200||!/^[-\w.]+\/[-\w.]+$/.test(id)||id.split('/').some(part=>part==='.'||part==='..'))throw Error('Invalid saved model repository ID.');
 return 'https://huggingface.co/'+id;
}
export function validateSavedModels(input:unknown):SavedModel[]{
 if(!Array.isArray(input)||input.length>MAX_SAVED_MODELS)throw Error('Saved models must be a list of at most 1,000 repositories.');
 const result:SavedModel[]=input.map(value=>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid saved model.');
  const id=value.id,url=modelUrl(id);
  if(value.url!==url||typeof value.name!=='string'||!value.name.trim()||value.name.length>120||typeof value.summary!=='string'||value.summary.length>160||typeof value.savedAt!=='string'||value.savedAt.length>40||!Number.isFinite(Date.parse(value.savedAt)))throw Error('Invalid saved model metadata or URL.');
  if(!Array.isArray(value.types)||!value.types.length||value.types.length>Object.keys(typeLabels).length||value.types.some((type:unknown)=>typeof type!=='string'||!Object.hasOwn(typeLabels,type)))throw Error('Invalid saved model types.');
  return {id,name:value.name,url,types:[...new Set<string>(value.types)],summary:value.summary,savedAt:value.savedAt};
 });
 if(new Set(result.map(model=>model.id)).size!==result.length)throw Error('Duplicate saved model repositories.');
 return result;
}
export function snapshotModel(model:{id:string;name:string;types?:string[];overview?:{text:string}},now=new Date().toISOString()):SavedModel{
 const types=(model.types??[]).filter(type=>Object.hasOwn(typeLabels,type));
 return validateSavedModels([{id:model.id,url:modelUrl(model.id),name:model.name.slice(0,120),types:types.length?types:['unknown'],summary:(model.overview?.text??'').slice(0,160),savedAt:now}])[0];
}
export function mergeSavedModels(existing:SavedModel[],incoming:SavedModel[]):SavedModel[]{
 const merged=new Map(validateSavedModels(existing).map(model=>[model.id,model]));
 for(const model of validateSavedModels(incoming)){
  const current=merged.get(model.id);
  if(!current||Date.parse(model.savedAt)>=Date.parse(current.savedAt))merged.set(model.id,model);
 }
 return validateSavedModels([...merged.values()]);
}
export function loadSavedModels(storage:Pick<Storage,'getItem'>):{models:SavedModel[];message:string}{
 try{
  const raw=storage.getItem(savedModelsKey);if(!raw)return {models:[],message:''};
  const file=JSON.parse(raw);if(file?.version!==1)throw Error('Unsupported saved-model version.');
  return {models:validateSavedModels(file.models),message:''};
 }catch{return {models:[],message:'Saved models could not be read from browser storage. Import a JSON backup to restore them.'};}
}
export function saveSavedModels(storage:Pick<Storage,'setItem'>,models:SavedModel[]){storage.setItem(savedModelsKey,JSON.stringify({version:1,models:validateSavedModels(models)}));}
export const savedModelUrls=(models:SavedModel[])=>validateSavedModels(models).map(model=>model.url).join('\n')+(models.length?'\n':'');
