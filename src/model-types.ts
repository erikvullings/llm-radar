export const typeLabels:Record<string,string>={llm:'Text / chat LLMs',embedding:'Embeddings',tts:'Text-to-speech (TTS)',stt:'Speech-to-text (STT)','vision-language':'Vision-language',reranker:'Rerankers','audio-to-audio':'Audio-to-audio',unknown:'Other / unknown'};
export const capabilityLabels:Record<string,string>={coding:'Coding',reasoning:'Reasoning','tool-use':'Tool use / function calling',agents:'Agent suitability (metadata)'};
export const typesFor=(model:{types?:string[]})=>model.types?.length?model.types:['unknown'];
export const matchesAny=(available:string[],selected:string[])=>!selected.length||selected.some(value=>available.includes(value));
export const toggleValue=(values:string[],value:string)=>values.includes(value)?values.filter(v=>v!==value):[...values,value];
