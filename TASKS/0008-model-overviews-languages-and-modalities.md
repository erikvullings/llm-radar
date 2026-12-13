# 0008 Explain models and filter languages and modalities

Status: done
Priority: medium
Subsystem: catalog
Depends on: none
Owner: codex
Agent: codex

## Context
Model details lack an overview of model strengths. Users need to select Dutch-capable TTS/STT models and distinguish embedding inputs including text, images, audio, and video.

## Acceptance Criteria
- Cards show a short sourced model overview; details expose a fuller description/strength summary and its model-card source.
- Speech models display supported languages and allow multi-select filtering, including Dutch.
- Embedding models display supported input modalities and allow multi-select filtering for text/image/audio/video.
- Explicit support, multilingual-but-unspecified, and unknown metadata remain distinct; no assumed Dutch or multimodal support from generic labels.
- New filters persist and round-trip through JSON and compressed links.
- Tests cover source extraction, Dutch aliases, unsupported/unknown languages, text versus multimodal embedding evidence, combined filters, and mobile layout.

## Implementation Notes
- Extend collector metadata and source attribution; render extracted text safely without remote HTML or media.
- Coordinate catalog refresh with expanded discovery budget from 0006.

## Agent Notes
- 2026-12-13: Added from follow-up during task 0006 implementation.

- 2026-12-13: Added bounded publisher README extraction and explicit language/modality provenance in `scripts/model_metadata.py`, integrated into collection and an existing-catalog enrichment command. UI cards/details show source-attributed overviews, speech languages, embedding input badges, Dutch/other language filters, and any/all/explicit-text-only modality matching. Filters persist and round-trip via JSON/links. Quantization support inheritance preserves parent attribution; fine-tunes do not inherit claims. Enriched catalog: 1,187 overviews, 65 Dutch-capable speech repositories, and embedding inputs including 22 image, 27 audio, and 8 video records. Unknown/multilingual-only support remains separate. Parser, filter, portability and browser fixtures pass.

- 2026-12-13: Live filtering found 18 Dutch TTS repositories, but cards with many language badges could hide Dutch beyond the eight-badge limit. Prioritized selected language badges in `visibleLanguages()` and added a regression test so the selected support remains visible.
