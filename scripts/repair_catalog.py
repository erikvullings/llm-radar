"""Retry stale/missing catalog details without repeating discovery."""
import datetime as dt
import json
import re
from concurrent.futures import ThreadPoolExecutor
from update_catalog import OUT, collect_model, group_models, annotate_licenses, write_catalog
from model_metadata import inherit_quant_metadata


def main():
    catalog = json.loads(OUT.read_text())
    listed = set()
    for note in catalog.get('warnings', []):
        match = re.match(r'Detail unavailable: (.*?) \(', note)
        if match:
            listed.add(match[1])
    candidates = [r for r in catalog['models'] if not r.get('revision') or r['id'] in listed or set(r.get('aliases', [])) & listed or r.get('collection_warnings')]
    repaired, remaining = {}, []
    def retry(record):
        fresh, warnings = collect_model({'id': record['id'], '_discovered_tasks': record.get('type_evidence', [])})
        if warnings:
            return record['id'], record, warnings
        # Preserve evidence when an optional card/config endpoint is unavailable.
        if not fresh['overview']['text']:
            fresh['overview'] = record.get('overview', fresh['overview'])
        if not fresh['inference']['dense'] and record.get('inference', {}).get('dense'):
            fresh['inference'] = record['inference']
        return record['id'], fresh, []
    with ThreadPoolExecutor(max_workers=4) as executor:
        for index, (old_id, fresh, warnings) in enumerate(executor.map(retry, candidates), 1):
            repaired[old_id] = fresh
            remaining.extend(warnings)
            if index % 20 == 0:
                print(f'Rechecked {index}/{len(candidates)} repositories', flush=True)
    models = [repaired.get(r['id'], r) for r in catalog['models']]
    catalog['models'] = inherit_quant_metadata(annotate_licenses(group_models(models)))
    resolved = set(repaired)
    for record in candidates:
        resolved.update(record.get('aliases', []))
    retained = []
    for note in catalog.get('warnings', []):
        match = re.match(r'Detail unavailable: (.*?) \(', note)
        if not match or match[1] not in resolved:
            retained.append(note)
    catalog['warnings'] = retained + remaining
    catalog['warning_count'] = len(catalog['warnings'])
    catalog['details_rechecked_at'] = dt.datetime.now(dt.timezone.utc).isoformat()
    write_catalog(catalog)
    print(f'Rechecked {len(candidates)} records; {len(remaining)} detail failures remain', flush=True)


if __name__ == '__main__':
    main()
