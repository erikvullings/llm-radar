"""Enrich an existing catalog without repeating weight/config discovery."""
import json
from concurrent.futures import ThreadPoolExecutor
from update_catalog import API, OUT, fetch, read_model_card, group_models, annotate_licenses, write_catalog
import urllib.parse
from model_metadata import metadata, inherit_quant_metadata


def enrich(record):
    notices = []
    try:
        info = fetch(API+'/'+urllib.parse.quote(record['id'], safe='/'))
    except Exception:
        info = {'id':record['id'], 'sha':record.get('revision')}
        notices.append('Model-card metadata unavailable: ' + record['id'])
    readme = read_model_card(info)
    fields = metadata(info, readme)
    if not fields['overview']['text'] and record.get('overview', {}).get('text'):
        fields['overview'] = record['overview']
    for flag, keys in [('languages', ('languages', 'language_evidence', 'language_source')), ('embedding_modalities', ('embedding_modalities', 'embedding_text_only', 'modality_evidence', 'modality_source'))]:
        if fields[flag] == ['unknown'] and record.get(flag) not in (None, ['unknown']):
            for key in keys:
                fields[key] = record[key]
    return {**record, **fields}, notices


def main():
    catalog = json.loads(OUT.read_text())
    records, notices = [], []
    with ThreadPoolExecutor(max_workers=4) as executor:
        for index, (record, warnings) in enumerate(executor.map(enrich, catalog['models']),1):
            records.append(record)
            notices.extend(warnings)
            if index % 100 == 0:
                print(f'Enriched {index}/{len(catalog["models"])} model cards', flush=True)
    catalog['models'] = inherit_quant_metadata(annotate_licenses(group_models(records)))
    catalog['warnings'] = (catalog['warnings'] + notices)[:30]
    write_catalog(catalog)
    print(f'Enriched {len(records)} models', flush=True)


if __name__ == '__main__':
    main()
