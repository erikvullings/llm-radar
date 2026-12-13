"""Preserve explicit performance evaluation metadata without guessing hardware matches."""
import datetime as dt
import math

DENSE_TYPES = {'llama', 'qwen2', 'qwen3', 'gemma', 'gemma2', 'gemma3_text', 'mistral', 'phi3', 'phi', 'gpt2', 'gpt_neox', 'olmo', 'olmo2'}


def inference_config(info):
    config = info.get('_full_config') or info.get('config') or {}
    config = config.get('text_config') or config
    def positive(value):
        return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else None
    heads = positive(config.get('num_attention_heads'))
    hidden = positive(config.get('hidden_size'))
    moe = any(config.get(key) for key in ('num_local_experts', 'num_experts', 'n_routed_experts', 'moe_intermediate_size'))
    adapter = any(s.get('rfilename') == 'adapter_config.json' for s in info.get('siblings') or []) or (info.get('cardData') or {}).get('base_model_relation') == 'adapter'
    return {'dense': config.get('model_type') in DENSE_TYPES and not moe and not adapter,
            'layers': positive(config.get('num_hidden_layers')),
            'kv_heads': positive(config.get('num_key_value_heads')) or heads,
            'head_dim': positive(config.get('head_dim')) or (hidden // heads if hidden and heads and hidden % heads == 0 else None),
            'basis_repo': info['id']}


def performance_results(info):
    entries = (info.get('cardData') or {}).get('model-index') or info.get('model-index') or []
    result = []
    if not isinstance(entries, list):
        return result
    kinds = {'decode_tokens_per_second': ('decode', 'tokens/s', 1),
             'prefill_tokens_per_second': ('prefill', 'tokens/s', 1),
             'decode_ms_per_token': ('decode', 'tokens/s', -1000),
             'time_to_first_token_ms': ('ttft', 'ms', 1),
             'time_to_first_token_seconds': ('ttft', 'ms', 1000),
             'embeddings_per_second': ('embedding', 'items/s', 1),
             'real_time_factor': ('speech', 'RTF', 1),
             'audio_seconds_per_second': ('speech', 'RTF', -1)}
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        # Explicit references to another repository must never become this model's result.
        name = entry.get('name', '')
        if isinstance(name, str) and '/' in name and name != info['id']:
            continue
        evaluations = entry.get('results') or []
        if not isinstance(evaluations, list):
            continue
        for evaluation in evaluations:
            if not isinstance(evaluation, dict):
                continue
            dataset = evaluation.get('dataset') or {}
            metrics = evaluation.get('metrics') or []
            if not isinstance(dataset, dict) or not isinstance(metrics, list):
                continue
            for metric in metrics:
                if not isinstance(metric, dict) or metric.get('type') not in kinds:
                    continue
                args = {**(dataset.get('args') if isinstance(dataset.get('args'), dict) else {}), **(metric.get('args') if isinstance(metric.get('args'), dict) else {})}
                required_strings = ('variant_id', 'hardware_id', 'runtime', 'runtime_version', 'model_revision', 'date')
                required_numbers = ('context_tokens', 'input_tokens', 'output_tokens', 'batch_size')
                if any(not isinstance(args.get(k), str) or not args[k] for k in required_strings):
                    continue
                if any(not isinstance(args.get(k), int) or isinstance(args[k], bool) or args[k] < 1 for k in required_numbers):
                    continue
                try:
                    dt.datetime.fromisoformat(args['date'].replace('Z', '+00:00'))
                    raw = metric['value']
                    if isinstance(raw, bool):
                        continue
                    value = float(raw)
                    if not math.isfinite(value) or value <= 0:
                        continue
                except (KeyError, ValueError, TypeError):
                    continue
                kind, unit, multiplier = kinds[metric['type']]
                value = value * multiplier if multiplier > 0 else -multiplier / value
                result.append({**{k: args[k] for k in required_strings + required_numbers}, 'kind': kind, 'unit': unit, 'value': value,
                               'evaluated_repo': info['id'], 'source': 'https://huggingface.co/' + info['id'] + '/blob/' + str(info.get('sha') or 'main') + '/README.md'})
    return result
