# 0003 Group and filter by model type

Status: open
Priority: medium
Subsystem: catalog
Depends on: none
Owner: unassigned
Agent: unassigned

## Context

Let users browse clusters such as LLMs/agent-capable models, embeddings, text-to-speech (TTS), and speech-to-text (STT). Discovery currently queries only text-generation, image-text-to-text, and feature-extraction; category labels mix use cases with model types and default every record to general.

## Acceptance Criteria

- Discover and classify text/chat LLMs, embeddings, TTS, STT, and relevant additional types such as vision-language and rerankers where source metadata supports them.
- Separate primary model types from capability tags such as coding, reasoning, and tool use/agent suitability. Agent suitability must have metadata evidence and must not imply a verified agent runtime.
- Support multiple types/capabilities per model and an explicit unknown/other category without defaulting speech or embedding models to general LLMs.
- Provide type-grouped browsing and multi-select filters with clear labels, counts, and reset controls; retain existing search and hardware filters.
- Keep type metadata on individual family members; mixed families appear only with matching members when filtered.
- Bound and balance discovery across types so a large LLM pool does not consume the entire catalog budget. Preserve partial-source warnings and previous-catalog safeguards.
- Test task mappings, multi-type and unknown models, capability evidence, and discovery budget behavior. Manually verify speech and embedding models are discoverable with suitable filters.

## Implementation Notes

- Extend query selection and `normalize()` in `scripts/update_catalog.py`; update `Model`, filters, and rendering in `src/main.ts` and styles as needed.
- Display unavailable hardware estimates honestly for formats/runtimes outside current support; classification alone must not assert compatibility.
- Coordinate with 0001 family filtering and 0002 benchmark relevance. Run collector tests and `npm run build`.

## Agent Notes

- 2026-12-13: Planned from the user request; implementation has not started.
