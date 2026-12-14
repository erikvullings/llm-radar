export interface ModelMetadata {
 types?:string[];overview?:{text:string;source:string;source_repo:string};languages?:string[];language_source?:string;language_evidence?:string[];
 embedding_modalities?:string[];embedding_text_only?:boolean;modality_source?:string;modality_evidence?:string[];
}
export const modalityLabels:Record<string,string>={text:'Text',image:'Images',audio:'Audio',video:'Video',unknown:'Unknown inputs'};
const common:Record<string,string>={nl:'Dutch',en:'English',de:'German',fr:'French',es:'Spanish',zh:'Chinese',ja:'Japanese',multilingual:'Multilingual (languages unspecified)',unknown:'Unknown languages'};
export function languageLabel(code:string){try{return common[code]??new Intl.DisplayNames(['en'],{type:'language'}).of(code)??code;}catch{return common[code]??code;}}
export function matchesMetadata(model:ModelMetadata,languages:string[],modalities:string[],mode:string){
 if(model.types?.some(type=>type==='tts'||type==='stt')&&languages.length&&!languages.some(language=>(model.languages??['unknown']).includes(language)))return false;
 if(mode==='text-only')return !!model.types?.includes('embedding')&&model.embedding_text_only===true;
 if(modalities.length){
  if(!model.types?.includes('embedding'))return false;
  const inputs=model.embedding_modalities??['unknown'];
  if(mode==='all'?!modalities.every(value=>inputs.includes(value)):!modalities.some(value=>inputs.includes(value)))return false;
 }
 return true;
}

export const visibleLanguages=(languages:string[],selected:string[])=>[...languages].sort((a,b)=>Number(selected.includes(b))-Number(selected.includes(a))).slice(0,8);
