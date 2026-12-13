"""Conservative metadata summaries; license text and upstream terms remain authoritative."""
import re
from urllib.parse import urljoin, urlparse

# Identifier rules, not an assertion that publishers chose the correct license.
PERMISSIVE = {'mit', 'apache-2.0', 'bsd-2-clause', 'bsd-3-clause', 'isc', 'cc0-1.0', 'unlicense'}
COPYLEFT = {'gpl-2.0', 'gpl-3.0', 'agpl-3.0', 'lgpl-2.1', 'lgpl-3.0', 'mpl-2.0',
            'gpl-2.0-only', 'gpl-2.0-or-later', 'gpl-3.0-only', 'gpl-3.0-or-later',
            'agpl-3.0-only', 'agpl-3.0-or-later'}
NONCOMMERCIAL = {'cc-by-nc-4.0', 'cc-by-nc-sa-4.0', 'cc-by-nc-nd-4.0'}
# Exact publisher declarations only; "commercial" or "proprietary" alone is ambiguous.
PAID = {'commercial-only', 'commercial-license-required', 'paid-commercial-license'}


def rule(identifier):
    value = identifier.lower()
    if value in PERMISSIVE:
        return {'category': 'permissive', 'commercial_use': 'allowed', 'requires_commercial_license': False, 'permissive': True}
    if value in COPYLEFT or value in {'cc-by-4.0', 'cc-by-sa-4.0'}:
        return {'category': 'conditional', 'commercial_use': 'conditional', 'requires_commercial_license': False, 'permissive': False}
    if value in NONCOMMERCIAL:
        return {'category': 'noncommercial', 'commercial_use': 'disallowed', 'requires_commercial_license': False, 'permissive': False}
    if value in PAID:
        return {'category': 'paid-commercial', 'commercial_use': 'conditional', 'requires_commercial_license': True, 'permissive': False}
    return {'category': 'custom' if value not in ('unknown', '') else 'unknown', 'commercial_use': 'unknown', 'requires_commercial_license': None, 'permissive': None}


def combine(summaries, alternative=False):
    """All obligations apply unless the publisher explicitly states OR alternatives."""
    if not summaries:
        return rule('unknown')
    if alternative:
        # One known permissive alternative is sufficient; otherwise prefer a known usable option.
        for category in ('permissive', 'conditional', 'noncommercial', 'paid-commercial'):
            candidates = [s for s in summaries if s['category'] == category]
            if candidates:
                # Unknown alternatives do not invalidate an explicitly available known license.
                return dict(candidates[0])
        return rule('unknown')
    commercial = [s['commercial_use'] for s in summaries]
    use = next((v for v in ('disallowed', 'unknown', 'conditional') if v in commercial), 'allowed')
    paid = [s['requires_commercial_license'] for s in summaries]
    permissive = [s['permissive'] for s in summaries]
    categories = {s['category'] for s in summaries}
    return {'category': next(iter(categories)) if len(categories) == 1 else 'mixed',
            'commercial_use': use,
            'requires_commercial_license': True if True in paid else None if None in paid else False,
            'permissive': False if False in permissive else None if None in permissive else True}


def license_info(info):
    card = info.get('cardData') or {}
    tagged = sorted({t.split(':', 1)[1] for t in info.get('tags') or [] if isinstance(t, str) and t.startswith('license:')})
    raw = card.get('license') or tagged or 'unknown'
    notes = []
    combination = 'single'
    if isinstance(raw, list):
        identifiers = [v for v in raw if isinstance(v, str)]
        combination = 'unspecified' if len(identifiers) > 1 else 'single'
        expression = ', '.join(identifiers)
    elif isinstance(raw, str):
        expression = raw
        if ' OR ' in raw and ' AND ' not in raw and not re.search(r'[()]', raw):
            identifiers, combination = raw.split(' OR '), 'or'
        elif ' AND ' in raw and ' OR ' not in raw and not re.search(r'[()]', raw):
            identifiers, combination = raw.split(' AND '), 'and'
        else:
            identifiers = [raw]
    else:
        expression, identifiers = 'unknown', ['unknown']
    identifiers = [v.strip() for v in identifiers] or ['unknown']
    declared_name = card.get('license_name')
    terms = [rule(v) for v in identifiers]
    if identifiers == ['other'] and isinstance(declared_name, str):
        terms = [rule(declared_name.strip())]
    summary = combine(terms, alternative=combination == 'or')
    if combination == 'unspecified':
        summary = rule('unknown')
        notes.append('Multiple licenses; alternatives versus combined obligations not specified')
    if card.get('license') and tagged and {v.lower() for v in identifiers} != {v.lower() for v in tagged}:
        summary = rule('unknown')
        notes.append('Conflicting card and tag license metadata')
    source = 'https://huggingface.co/' + info['id'] + '/blob/' + str(info.get('sha') or 'main') + '/README.md'
    supplied_link = card.get('license_link')
    link = urljoin(source, supplied_link) if isinstance(supplied_link, str) else source
    if urlparse(link).scheme not in ('https', 'http'):
        link = source
    if summary['commercial_use'] == 'unknown':
        notes.append('Custom, missing, or ambiguous terms; review the original license')
    return {**summary, 'identifiers': identifiers, 'expression': expression, 'declared_name': declared_name if isinstance(declared_name, str) else None,
            'combination': combination, 'tagged_identifiers': tagged, 'source': source, 'terms_source': link, 'notes': notes}


def annotate_licenses(records):
    by_id = {r['id']: r for r in records}
    for record in records:
        pending = [p['id'] for p in record.get('parents', [])]
        visited, upstream, summaries = {record['id']}, [], [record['license_info']]
        incomplete = False
        while pending:
            parent = pending.pop()
            if parent == record['id']:
                incomplete = True
            if parent in visited:
                continue
            visited.add(parent)
            item = by_id.get(parent)
            summary = item['license_info'] if item else rule('unknown')
            upstream.append({'id': parent, **{k: summary[k] for k in ('category', 'commercial_use', 'requires_commercial_license', 'permissive')},
                             'expression': summary.get('expression', 'unavailable'), 'source': summary.get('source', 'https://huggingface.co/' + parent)})
            summaries.append(summary)
            if item:
                pending.extend(p['id'] for p in item.get('parents', []))
                incomplete = incomplete or any('cycle' in note for note in item.get('relationship_notes', []))
        if incomplete:
            summaries.append(rule('unknown'))
        record['effective_license'] = {**combine(summaries), 'upstream': sorted(upstream, key=lambda x: x['id']), 'ancestry_incomplete': incomplete}
    return records
