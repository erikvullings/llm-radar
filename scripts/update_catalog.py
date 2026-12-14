#!/usr/bin/env python3
"""Public metadata only. Never reads hardware profiles."""
import datetime as dt
import json
import math
import os
import pathlib
import re
import time
import urllib.parse
import urllib.request
import urllib.error
import threading
from licenses import license_info, annotate_licenses
from performance import inference_config, performance_results
from model_metadata import metadata, inherit_quant_metadata
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/data/catalog.json'
API = 'https://huggingface.co/api/models'
NOW = dt.datetime.now(dt.timezone.utc)
MAX_MODELS = int(os.getenv('MAX_MODELS', '1000'))
MAX_PARENTS = int(os.getenv('MAX_PARENTS', '200'))
QUERY_LIMIT = int(os.getenv('QUERY_LIMIT', '500'))
DAYS = int(os.getenv('DISCOVERY_DAYS', '90'))

_quota_lock = threading.Lock()
_api_pause_until = 0.0

def describe_error(error):
    if isinstance(error, urllib.error.HTTPError):
        reasons = {401: 'repository not publicly accessible', 403: 'access restricted', 404: 'repository unavailable or moved',
                   408: 'request timed out', 429: 'public API rate limit'}
        reason = reasons.get(error.code, 'temporary source server error' if error.code >= 500 else str(error.reason))
        return f'HTTP {error.code}: {reason}'
    if isinstance(error, (TimeoutError, urllib.error.URLError)):
        return 'network error or timeout'
    return type(error).__name__


def fetch(url):
    global _api_pause_until
    headers = {'User-Agent':'llm-radar/0.2', 'Accept':'application/json'}
    for attempt in range(3):
        if url.startswith(API):
            while True:
                with _quota_lock:
                    delay = _api_pause_until - time.monotonic()
                if delay <= 0:
                    break
                time.sleep(min(delay, 30))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=25) as r:
                if url.startswith(API):
                    quota = re.search(r'r=(\d+);t=(\d+)', r.headers.get('RateLimit', ''))
                    if quota and int(quota[1]) < 8:
                        with _quota_lock:
                            _api_pause_until = max(_api_pause_until, time.monotonic()+int(quota[2])+1)
                return json.load(r)
        except urllib.error.HTTPError as error:
            if 400 <= error.code < 500 and error.code not in (408, 429):
                raise
            if error.code == 429 and url.startswith(API):
                quota = re.search(r'r=(\d+);t=(\d+)', error.headers.get('RateLimit', ''))
                delay = int(quota[2])+1 if quota else 60
                with _quota_lock:
                    _api_pause_until = max(_api_pause_until, time.monotonic()+delay)
            if attempt == 2: raise
            time.sleep(2 ** attempt)
        except Exception:
            if attempt == 2: raise
            time.sleep(2 ** attempt)

def query(sort, task):
    return fetch(API+'?'+urllib.parse.urlencode({'pipeline_tag':task,'sort':sort,'direction':-1,'limit':QUERY_LIMIT,'full':'true'}))

def read_model_card(info):
    try:
        url = 'https://huggingface.co/'+urllib.parse.quote(info['id'],safe='/')+'/resolve/'+str(info.get('sha') or 'main')+'/README.md'
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'llm-radar/0.2'}), timeout=20) as response:
            return response.read(262144).decode('utf-8', errors='replace')
    except Exception:
        return ''


def tensor_estimate(info):
    counts=(info.get('safetensors') or {}).get('parameters') or {}
    widths={'F64':8,'F32':4,'F16':2,'BF16':2,'F8_E4M3':1,'F8_E5M2':1,'I8':1,'U8':1,'I16':2,'U16':2,'I32':4,'U32':4,'I64':8,'U64':8,'BOOL':1}
    if not counts or any(k not in widths or not isinstance(v,(int,float)) or v<0 for k,v in counts.items()): return None
    return round(sum(widths[k]*v for k,v in counts.items())/1e9,3)

def file_size(s):
    return s.get('size') or (s.get('lfs') or {}).get('size')

def variants(info):
    repo=info['id']
    url='https://huggingface.co/'+repo
    siblings=info.get('siblings') or []
    gguf=[s for s in siblings if s.get('rfilename','').lower().endswith('.gguf')]
    tensors=[s for s in siblings if s.get('rfilename','').lower().endswith('.safetensors')]
    result=[]
    groups={}
    for s in gguf:
        name=s['rfilename']
        if 'mmproj' in name.lower(): continue
        match=re.match(r'(.+)-([0-9]{5})-of-([0-9]{5})\.gguf$',name)
        key=match[1]+'.gguf' if match else name
        groups.setdefault(key,[]).append((s,match))
    for name,parts in groups.items():
        expected=int(parts[0][1][3]) if parts[0][1] else 1
        if len(parts)!=expected: continue
        size=round(sum(file_size(p[0]) for p in parts)/1e9,3) if all(file_size(p[0]) for p in parts) else None
        result.append({'id':name,'format':'GGUF','size_gb':size,'size_source':'file_bytes' if size is not None else 'unknown','url':url,'runtime':['llama.cpp','ollama']})
    if tensors or (info.get('safetensors') or {}).get('parameters'):
        measured=bool(tensors) and all(file_size(s) for s in tensors)
        size=round(sum(file_size(s) for s in tensors)/1e9,3) if measured else tensor_estimate(info)
        low=repo.lower()+' '+' '.join(info.get('tags') or []).lower()
        fmt=next((f for f in ['NVFP4','MXFP4','FP8','AWQ','GPTQ','MLX'] if f.lower() in low),'Safetensors')
        result.append({'id':repo,'format':fmt,'size_gb':size,'size_source':'file_bytes' if measured else 'dtype_estimate' if size is not None else 'unknown','url':url,'runtime':['mlx','omlx','mlx-serve'] if fmt=='MLX' else ['vllm','sglang','transformers']})
    return result

def upstream(info):
    """Only explicit quantization ancestry; fine-tunes remain separate."""
    tags=info.get('tags') or []
    explicit={t.split(':',2)[2] for t in tags if t.startswith('base_model:quantized:') and t.count(':')>=2}
    if len(explicit)==1: return next(iter(explicit))
    if explicit: return None
    card=info.get('cardData') or {}
    relation=card.get('base_model_relation')
    if relation!='quantized': return None
    base=card.get('base_model')
    if isinstance(base,list) and len(base)==1: base=base[0]
    return base if isinstance(base,str) and re.fullmatch(r'[^/\s]+/[^/\s]+',base) else None

def relationships(info):
    """Keep every explicit edge; names are never ancestry evidence."""
    card = info.get('cardData') or {}
    edges = set()
    aliases = {'quantized': 'quantization', 'finetune': 'fine-tune',
               'adapter': 'adapter', 'merge': 'merge'}
    for tag in info.get('tags') or []:
        match = re.fullmatch(r'base_model:(quantized|finetune|adapter|merge):([^/\s]+/[^/\s]+)', tag)
        if match:
            edges.add((match[2], aliases[match[1]]))
    bases = card.get('base_model') or []
    if isinstance(bases, str):
        bases = [bases]
    relation = aliases.get(card.get('base_model_relation'), 'adaptation')
    if isinstance(bases, list):
        for base in bases:
            if isinstance(base, str) and re.fullmatch(r'[^/\s]+/[^/\s]+', base):
                if not any(parent == base for parent, _ in edges):
                    edges.add((base, relation))
    return [{'id': parent, 'relation': relation} for parent, relation in sorted(edges)]


def group_models(records):
    """Assign connected families without merging repository-specific metadata."""
    by_id = {}
    for record in records:
        previous = by_id.get(record['id'])
        if previous is None:
            by_id[record['id']] = record
        else:
            previous['aliases'] = sorted(set(previous.get('aliases', [])) | set(record.get('aliases', [])))
            for key in ('types', 'type_evidence', 'capabilities', 'capability_evidence'):
                previous[key] = sorted(set(previous.get(key, [])) | set(record.get(key, [])))
    records = list(by_id.values())
    aliases = {alias: record['id'] for record in records for alias in record.get('aliases', [])}
    for record in records:
        for parent in record.get('parents', []):
            seen = set()
            while parent['id'] in aliases and parent['id'] not in seen:
                seen.add(parent['id'])
                parent['id'] = aliases[parent['id']]
    links = {}
    for record in records:
        parents = record.setdefault('parents', [])
        if not parents and record.get('quantized_from'):
            parents.append({'id': record['quantized_from'], 'relation': 'quantization'})
        links.setdefault(record['id'], set())
        record['relationship_notes'] = []
        for parent in parents:
            links[record['id']].add(parent['id'])
            links.setdefault(parent['id'], set()).add(record['id'])
            if parent['id'] not in by_id:
                record['relationship_notes'].append('Parent unavailable: ' + parent['id'])
        if len({p['id'] for p in parents}) > 1:
            record['relationship_notes'].append('Multiple parents; all ancestry links preserved')
    visited = set()
    for node in sorted(links):
        if node in visited:
            continue
        component, pending = set(), [node]
        while pending:
            current = pending.pop()
            if current in component:
                continue
            component.add(current)
            pending.extend(links[current] - component)
        visited.update(component)
        roots = sorted(n for n in component if n not in by_id or not by_id[n]['parents'])
        family = (roots or sorted(component))[0]
        for member in component & by_id.keys():
            by_id[member]['family'] = family
    # Detect directed cycles independently of connected-component grouping.
    state, cyclic, trail = {}, set(), []
    def visit(node):
        if state.get(node) == 1:
            cyclic.update(trail[trail.index(node):])
            return
        if state.get(node) == 2 or node not in by_id:
            return
        state[node] = 1
        trail.append(node)
        for parent in by_id[node]['parents']:
            visit(parent['id'])
        trail.pop()
        state[node] = 2
    for node in by_id:
        visit(node)
    for node in cyclic:
        by_id[node]['relationship_notes'].append('Ancestry cycle; family is a display group only')
    return records


def benchmarks(info):
    """Read publisher-supplied model-index; never infer scores from prose."""
    card = info.get('cardData') or {}
    entries = card.get('model-index') or info.get('model-index') or []
    if not isinstance(entries, list):
        return []
    results = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        evaluated = entry.get('name', '')
        evaluated = evaluated if isinstance(evaluated, str) and re.fullmatch(r'[^/\s]+/[^/\s]+', evaluated) else info['id']
        evaluations = entry.get('results') or []
        if not isinstance(evaluations, list):
            continue
        for evaluation in evaluations:
            if not isinstance(evaluation, dict):
                continue
            dataset, task = evaluation.get('dataset') or {}, evaluation.get('task') or {}
            metrics = evaluation.get('metrics') or []
            if not isinstance(dataset, dict) or not isinstance(task, dict) or not isinstance(metrics, list):
                continue
            for metric in metrics:
                if not isinstance(metric, dict):
                    continue
                raw = metric.get('value')
                if isinstance(raw, bool) or not isinstance(raw, (int, float, str)):
                    continue
                try:
                    value = float(raw.rstrip('%')) if isinstance(raw, str) else float(raw)
                except ValueError:
                    continue
                if not math.isfinite(value):
                    continue
                unit = metric.get('unit') or ('percent' if isinstance(raw, str) and raw.endswith('%') else None)
                bounds = {'percent': [0, 100], '%': [0, 100], 'fraction': [0, 1]}.get(unit) if isinstance(unit, str) else None
                kind = str(metric.get('type') or 'unknown')
                direction = metric.get('direction')
                if direction not in ('higher', 'lower'):
                    direction = 'lower' if kind.lower() in ('wer', 'cer', 'perplexity', 'loss') else 'higher' if kind.lower() in ('accuracy', 'acc', 'f1', 'exact_match', 'bleu', 'rouge') else None
                settings = {k: dataset[k] for k in ('config', 'split', 'revision', 'args') if k in dataset}
                settings['metric_args'] = metric.get('args')
                comparable = bool(bounds and direction and dataset.get('type') and dataset.get('split') and dataset.get('revision') and task.get('type') and 0 <= value <= bounds[1])
                key = json.dumps([dataset.get('type'), task.get('type'), kind, metric.get('name'), settings, bounds, direction], sort_keys=True)
                results.append({'name': str(metric.get('name') or kind), 'dataset': str(dataset.get('name') or dataset.get('type') or 'Unknown dataset'),
                                'dataset_id': dataset.get('type'), 'metric': kind, 'value': value, 'unit': unit,
                                'bounds': bounds, 'direction': direction, 'settings': settings,
                                'comparison_key': key if comparable else None, 'evaluated_repo': evaluated,
                                'revision': entry.get('revision'), 'date': evaluation.get('date'),
                                'source': 'https://huggingface.co/' + info['id'] + '/blob/' + str(info.get('sha') or 'main') + '/README.md',
                                'provenance': 'Publisher-reported model-card metadata'})
    return results


MODEL_TYPES = {
    'text-generation': 'llm', 'text2text-generation': 'llm',
    'image-text-to-text': 'vision-language', 'visual-question-answering': 'vision-language',
    'feature-extraction': 'embedding', 'sentence-similarity': 'embedding', 'image-feature-extraction': 'embedding',
    'text-to-speech': 'tts', 'text-to-audio': 'tts',
    'automatic-speech-recognition': 'stt', 'text-ranking': 'reranker',
    'audio-to-audio': 'audio-to-audio',
}
DISCOVERY_TASKS = ('text-generation', 'image-text-to-text', 'feature-extraction',
                   'text-to-speech', 'automatic-speech-recognition', 'text-ranking', 'audio-to-audio', 'image-feature-extraction')


def classify(info):
    card = info.get('cardData') or {}
    tags = {t.lower() for t in info.get('tags') or [] if isinstance(t, str)}
    evidence = tags | {str(info.get('pipeline_tag') or ''), str(card.get('pipeline_tag') or '')}
    evidence.update(info.get('_discovered_tasks') or [])
    types = sorted({MODEL_TYPES[t] for t in evidence if t in MODEL_TYPES}) or ['unknown']
    capabilities = []
    for capability, tokens in {'coding': {'code', 'coding', 'coder'}, 'reasoning': {'reasoning', 'thinking'},
                               'tool-use': {'tool-use', 'tool-calling', 'function-calling'},
                               'agents': {'agent', 'agents', 'agentic'}}.items():
        if tags & tokens:
            capabilities.append(capability)
    return types, capabilities, sorted(evidence & MODEL_TYPES.keys()), sorted(tags & {'agent','agents','agentic','tool-use','tool-calling','function-calling'})


def select_models(found, cutoff, limit):
    """Round-robin task pools, deduplicating repositories across pools."""
    pools = {task: [] for task in DISCOVERY_TASKS}
    for model in found.values():
        try:
            date = dt.datetime.fromisoformat((model.get('createdAt') or model.get('lastModified')).replace('Z', '+00:00'))
            if date < cutoff:
                continue
        except (ValueError, AttributeError, TypeError):
            continue
        for task in model.get('_discovered_tasks') or [model.get('pipeline_tag')]:
            if task in pools:
                pools[task].append(model)
    for pool in pools.values():
        pool.sort(key=lambda x: (x.get('trendingScore') or 0, x.get('likes') or 0), reverse=True)
    selected, seen = [], set()
    while len(selected) < max(0, limit):
        added = False
        for pool in pools.values():
            while pool and pool[0]['id'] in seen:
                pool.pop(0)
            if pool and len(selected) < limit:
                model = pool.pop(0)
                selected.append(model)
                seen.add(model['id'])
                added = True
        if not added:
            break
    return selected


def normalize(info):
    repo=info['id']
    name=repo.split('/')[-1]
    tags=info.get('tags') or []
    types, capabilities, type_evidence, capability_evidence = classify(info)
    cats = capabilities
    family=re.sub(r'(?i)[-_](?:gguf|mlx|nvfp4|mxfp4|fp8|awq|gptq|int4|int8)(?:[-_].*)?$','',name).lower()
    total=(info.get('safetensors') or {}).get('total')
    card=info.get('cardData') or {}
    license_name=card.get('license') or next((t.split(':',1)[1] for t in tags if t.startswith('license:')),'unknown')
    return {'revision':info.get('sha'),'inference':inference_config(info),'performance':performance_results(info),'license_info':license_info(info),'parents':relationships(info),'quantized_from':upstream(info),'id':repo,'name':name,'family':family,'creator':repo.split('/')[0],'created_at':info.get('createdAt') or info.get('lastModified'),'parameters_b':round(total/1e9,2) if isinstance(total,(int,float)) else None,'likes':info.get('likes') or 0,'downloads':info.get('downloads') or 0,'types':types,'type_evidence':type_evidence,'capabilities':capabilities,'capability_evidence':capability_evidence,'categories':cats,'benchmarks':benchmarks(info),'variants':[{**v,'source_repo':repo} for v in variants(info)],'url':'https://huggingface.co/'+repo,'license':license_name if isinstance(license_name,str) else 'unknown','architecture':(info.get('config') or {}).get('model_type') or 'unknown'}

def write_catalog(catalog):
    # One repository per line keeps generated diffs reviewable without indent bloat.
    compact = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    lines = ['{']
    lines.extend('  '+json.dumps(key)+': '+compact(value)+',' for key, value in catalog.items() if key != 'models')
    lines.append('  "models": [')
    lines.append(',\n'.join('    '+compact(model) for model in catalog['models']))
    lines.extend(['  ]', '}'])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUT.with_suffix('.tmp')
    temp.write_text('\n'.join(lines)+'\n')
    temp.replace(OUT)


def collect_model(x):
    notices = []
    try:
        detail = fetch(API+'/'+urllib.parse.quote(x['id'],safe='/')+'?blobs=true')
        merged = {**x, **detail}
    except Exception as e:
        notices.append(f"Detail unavailable: {x['id']} ({describe_error(e)})")
        merged = x
    # The model-info API only returns a subset of config.json.
    types = classify(merged)[0]
    if 'llm' in types:
        try:
            config = fetch('https://huggingface.co/'+urllib.parse.quote(x['id'],safe='/')+'/resolve/'+str(merged.get('sha') or 'main')+'/config.json')
            if isinstance(config, dict):
                merged['_full_config'] = config
        except Exception:
            # Missing/gated configs do not invalidate otherwise useful public metadata.
            pass
    record = {**normalize(merged), **metadata(merged, read_model_card(merged))}
    if x['id'] != record['id']:
        record['aliases'] = [x['id']]
    record['collection_warnings'] = notices
    return record, notices


def main():
    warnings=[]
    found={}
    successes=0
    for task in DISCOVERY_TASKS:
        for sort in ('createdAt','trendingScore'):
            try:
                for x in query(sort,task):
                    if x.get('id'):
                        previous = found.get(x['id'], {})
                        x['_discovered_tasks'] = sorted(set(previous.get('_discovered_tasks', [])) | {task})
                        found[x['id']] = x
                successes+=1
            except Exception as e: warnings.append(f'{task}/{sort}: {describe_error(e)}')
    if not successes: raise RuntimeError('Discovery failed; preserving existing catalog')
    cutoff=NOW-dt.timedelta(days=DAYS)
    selected = select_models(found, cutoff, MAX_MODELS)
    records = []
    with ThreadPoolExecutor(max_workers=4) as executor:
        for index, (record, notices) in enumerate(executor.map(collect_model, selected), 1):
            records.append(record)
            warnings.extend(notices)
            if index % 100 == 0:
                print(f'Collected {index}/{len(selected)} repositories', flush=True)
    # Resolve multi-level explicit ancestry with a shared request budget.
    known = {r['id'] for r in records}
    attempted = set(known)
    for _ in range(MAX_PARENTS):
        missing = sorted({p['id'] for r in records for p in r['parents']} - attempted)
        if not missing:
            break
        parent = missing[0]
        attempted.add(parent)
        try:
            record, notices = collect_model({'id': parent})
            records.append(record)
            warnings.extend(notices)
        except Exception as e:
            warnings.append(f'Parent unavailable: {parent} ({describe_error(e)})')
    records=annotate_licenses(group_models(records))
    by_id = {r['id']: r for r in records}
    # Quantization preserves architecture; this is config provenance, never speed inheritance.
    for _ in range(10):
        changed = False
        for record in records:
            parents = record['parents']
            if record['inference']['dense'] or len(parents) != 1 or parents[0]['relation'] != 'quantization':
                continue
            parent = by_id.get(parents[0]['id'])
            if parent and parent['inference']['dense']:
                record['inference'] = dict(parent['inference'])
                record['parameters_b'] = record['parameters_b'] or parent['parameters_b']
                changed = True
        if not changed:
            break
    records = inherit_quant_metadata(records)
    if not records: raise RuntimeError('Empty catalog; preserving previous data')
    write_catalog({'schema_version':2,'generated_at':NOW.isoformat(),'models':records,'warnings':warnings[:200],'warning_count':len(warnings),'discovery':{'max_models':MAX_MODELS,'max_parents':MAX_PARENTS,'query_limit':QUERY_LIMIT,'window_days':DAYS,'candidate_count':len(found),'selected_count':len(selected)}})
    print(f'Wrote {len(records)} models')

if __name__=='__main__': main()
