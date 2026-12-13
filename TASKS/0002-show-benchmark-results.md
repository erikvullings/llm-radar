# 0002 Show sourced benchmark results

Status: done
Priority: medium
Subsystem: catalog
Depends on: none
Owner: codex
Agent: codex

## Context

Expose available benchmark results so users can quickly judge model relevance. The collector currently emits empty `benchmarks` objects. The UI can list numeric results, but ranking averages arbitrary benchmark values without accounting for scales or evaluation settings.

## Acceptance Criteria

- Ingest available structured public evaluation metadata from model cards and/or a documented public benchmark source; document initial source coverage and limitations.
- Store benchmark name/version, score, scale or unit, direction, source link, evaluated repository/revision when available, and evaluation settings/date when supplied.
- Show a compact benchmark summary on cards and detailed sourced results in the model view. Missing scores display as unavailable, never zero.
- Keep results attached to the evaluated model or variant; do not silently transfer base-model results to fine-tunes or quantizations. Clearly label any reference-only base results.
- Allow selection of an available benchmark for sorting/comparison. Compare compatible evaluations only; distinguish incompatible settings and place missing results predictably.
- Replace arbitrary raw-score averaging with documented normalization for comparable results, or exclude unsupported results from ranking.
- Add fixtures for valid, absent, malformed, conflicting, differently scaled, and incompatible evaluations; source failure must not discard otherwise valid model records.

## Implementation Notes

- Update normalization in `scripts/update_catalog.py`, regression tests in `scripts/test_catalog.py`, and `score()`, `card()`, and `details()` in `src/main.ts`.
- Verify source formats and access constraints during implementation; avoid adding a backend or requiring private credentials.
- Coordinate attribution with family grouping in 0001 and task-specific benchmarks with 0003. Run collector tests, `npm run build`, and inspect card/detail/sort behavior.

## Agent Notes

- 2026-12-13: Planned from the user request; implementation has not started.

- 2026-12-13: Added model-index ingestion with source/revision, scales, settings, and repository attribution. `src/benchmarks.ts` rejects incomparable/conflicting results for ranking; cards/details and protocol selector expose results without inheritance. README documents coverage. CI now runs `npm test`; 14 collector tests, 2 Node tests, build, and browser fixture checks pass. Prose-only scores remain unavailable by design.
