"""Extract attributed model-card text and explicit language/input-modality evidence."""
import re

LANGUAGE_NAMES = {
    'en': 'English', 'nl': 'Dutch', 'de': 'German', 'fr': 'French', 'es': 'Spanish',
    'pt': 'Portuguese', 'it': 'Italian', 'zh': 'Chinese', 'ja': 'Japanese', 'ko': 'Korean',
    'ar': 'Arabic', 'ru': 'Russian', 'uk': 'Ukrainian', 'hi': 'Hindi', 'pl': 'Polish',
    'tr': 'Turkish', 'sv': 'Swedish', 'da': 'Danish', 'no': 'Norwegian', 'fi': 'Finnish',
    'th': 'Thai', 'vi': 'Vietnamese', 'id': 'Indonesian', 'he': 'Hebrew', 'fa': 'Persian',
}
ALIASES = {name.lower(): code for code, name in LANGUAGE_NAMES.items()}
ALIASES.update({'nld': 'nl', 'dut': 'nl', 'nederlands': 'nl', 'eng': 'en', 'deu': 'de', 'ger': 'de',
                'fra': 'fr', 'fre': 'fr', 'spa': 'es', 'por': 'pt', 'ita': 'it', 'zho': 'zh', 'jpn': 'ja', 'kor': 'ko'})


def canonical_language(value):
    value = value.strip().lower().replace('_', '-')
    if value in ALIASES:
        return ALIASES[value]
    if value in ('multilingual', 'unknown'):
        return value
    root = value.split('-')[0]
    return ALIASES.get(root, root) if re.fullmatch(r'[a-z]{2,3}(?:-[a-z0-9]{2,8})*', value) else None


def plain_text(text):
    text = re.sub(r'!\[[^\]]*\]\([^)]*\)', '', text)
    text = re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', text)
    text = re.sub(r'<[^>]+>', ' ', text)
    text = re.sub(r'[`*_#|]', '', text)
    return re.sub(r'\s+', ' ', text).strip(' -')


def metadata(info, readme=''):
    card = info.get('cardData') or {}
    tags = [t.lower() for t in info.get('tags') or [] if isinstance(t, str)]
    source = 'https://huggingface.co/' + info['id'] + '/blob/' + str(info.get('sha') or 'main') + '/README.md'
    body = re.sub(r'\A---\s*\n.*?\n---\s*\n', '', readme, count=1, flags=re.S)
    body = re.sub(r'```.*?```', '', body, flags=re.S)
    sections = re.split(r'(?m)^#{1,6}\s+', body)
    overview = ''
    for section in sections:
        heading, _, content = section.partition('\n')
        if re.search(r'(?i)^(?:model (?:overview|description|details)|overview|description|highlights|key features|features|strengths|capabilities)\b', heading):
            overview = plain_text(content)[:2400]
            if len(overview) >= 60:
                break
    if not overview:
        declared = card.get('description')
        if isinstance(declared, str):
            overview = plain_text(declared)[:2400]
    if not overview:
        paragraphs = []
        for paragraph in re.split(r'\n\s*\n', body):
            if paragraph.lstrip().startswith(('#', '|', '[!', '![')):
                continue
            text = plain_text(paragraph)
            if len(text) >= 60 and not re.search(r'(?i)^(?:license|citation|pip install|from transformers|import |@article|@misc)', text):
                paragraphs.append(text)
            if len(paragraphs) == 3:
                break
        overview = ' '.join(paragraphs)[:2400]
    declared = card.get('language') or card.get('languages') or []
    if isinstance(declared, str):
        declared = [declared]
    if not isinstance(declared, list):
        declared = []
    evidence = [v for v in declared if isinstance(v, str)]
    evidence += [t.split(':', 1)[1] if t.startswith('language:') else t for t in tags if t.startswith('language:') or t in LANGUAGE_NAMES or t == 'multilingual']
    # Only an explicitly labeled support section establishes prose-based language support.
    for section in sections:
        heading, _, content = section.partition('\n')
        if re.search(r'(?i)^(?:supported languages|language support|languages supported|languages)\b', heading) and not re.search(r'(?i)not supported|unsupported|excluded', heading):
            for code, name in LANGUAGE_NAMES.items():
                if any(re.search(r'\b' + re.escape(name) + r'\b', line, re.I) and not re.search(r'\b(?:not|unsupported|except|excluding)\b',line,re.I) for line in content.splitlines()):
                    evidence.append(name)
    languages = sorted({canonical_language(v) for v in evidence} - {None}) or ['unknown']
    modalities, modality_evidence = set(), []
    supplied = card.get('input_modalities') or card.get('supported_modalities')
    if isinstance(supplied, str):
        supplied = [supplied]
    aliases = {'images': 'image', 'speech': 'audio', 'videos': 'video'}
    if isinstance(supplied, list):
        for value in supplied:
            if isinstance(value, str):
                value = aliases.get(value.lower(), value.lower())
                if value in ('text', 'image', 'audio', 'video'):
                    modalities.add(value)
                    modality_evidence.append('Model-card input_modalities: ' + value)
    tag_inputs = {'text': {'text-embeddings-inference', 'text-embedding', 'text-embeddings', 'sentence-similarity'},
                  'image': {'image-feature-extraction', 'image-embedding', 'image-embeddings', 'visual-document-retrieval'},
                  'audio': {'audio-embedding', 'audio-embeddings'}, 'video': {'video-embedding', 'video-embeddings'}}
    for modality, tokens in tag_inputs.items():
        matching = set(tags) & tokens
        if matching:
            modalities.add(modality)
            modality_evidence.extend(sorted(matching))
    architecture = (info.get('config') or {}).get('model_type') or ''
    if architecture in ('clip', 'siglip', 'siglip2', 'clap'):
        native = {'text', 'audio' if architecture == 'clap' else 'image'}
        modalities.update(native)
        modality_evidence.append('Architecture: ' + architecture)
    # Explicit embedding/encoder input statements; broad "multimodal" claims are insufficient.
    for sentence in re.split(r'[.!?\n]', body):
        if re.search(r'\b(?:not|unsupported|future|unlike|without)\b', sentence, re.I):
            continue
        for modality, noun in [('text', 'text'), ('image', 'image'), ('audio', 'audio'), ('video', 'video')]:
            if re.search(r'\b(?:supports?|accepts?)\b', sentence, re.I) and re.search(r'\b(?:inputs?|embeddings?|encoders?)\b', sentence, re.I) and re.search(r'\b'+noun+r's?\b', sentence, re.I):
                modalities.add(modality)
                modality_evidence.append(plain_text(sentence)[:250])
            if re.search(r'\b' + noun + r'(?:s)?[- ](?:embedding|encoder)s?\b|\bembed(?:ding|s)?\s+(?:for\s+)?' + noun + r'(?:s)?\b', sentence, re.I):
                modalities.add(modality)
                modality_evidence.append(plain_text(sentence)[:250])
    text_only = modalities == {'text'} and (isinstance(supplied, list) and [str(v).lower() for v in supplied] == ['text'] or bool(re.search(r'\btext[- ]only\s+(?:embedding|encoder)', body, re.I)))
    return {'overview': {'text': overview, 'source': source, 'source_repo': info['id']},
            'languages': languages, 'language_evidence': sorted(set(evidence)), 'language_source': source,
            'embedding_modalities': sorted(modalities) or ['unknown'], 'embedding_text_only': text_only,
            'modality_evidence': sorted(set(modality_evidence)), 'modality_source': source}


def inherit_quant_metadata(records):
    by_id = {r['id']: r for r in records}
    for _ in range(10):
        changed = False
        for record in records:
            parents = record.get('parents', [])
            if len(parents) != 1 or parents[0]['relation'] != 'quantization':
                continue
            parent = by_id.get(parents[0]['id'])
            if not parent:
                continue
            if record.get('languages') == ['unknown'] and parent.get('languages') != ['unknown']:
                for key in ('languages', 'language_evidence', 'language_source'):
                    record[key] = parent[key]
                changed = True
            if record.get('embedding_modalities') == ['unknown'] and parent.get('embedding_modalities') != ['unknown']:
                for key in ('embedding_modalities', 'embedding_text_only', 'modality_evidence', 'modality_source'):
                    record[key] = parent[key]
                changed = True
        if not changed:
            break
    return records
