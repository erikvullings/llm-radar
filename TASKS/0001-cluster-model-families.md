# 0001 Cluster related model families

Status: done
Priority: medium
Subsystem: catalog
Depends on: none
Owner: codex
Agent: codex

## Context

Group models of the same family, including quantizations, fine-tunes, adapters, and other explicitly related adaptations. Currently `upstream()` recognizes only quantization ancestry, and `group_models()` folds direct quants into parent variants. Fine-tunes remain separate, and the final family field is the repository ID.

## Acceptance Criteria

- A family view groups related repositories under an expandable summary, with an option to browse individual models.
- Distinguish base models, quantizations, fine-tunes, adapters, and merges using explicit relationship metadata; name similarity alone must not establish ancestry.
- Preserve repository identity, variant provenance, hardware fit, license, and benchmark attribution for every member.
- Support multi-level ancestry and multiple parents without loops, duplicate cards, or silently discarding models. Missing or ambiguous ancestry remains visible with an explanation.
- Family summaries reflect matching members when search, type, hardware, or license filters are active; unrelated models remain independently discoverable.
- Tests cover direct and chained relationships, adapters, multi-parent merges, cycles, unavailable parents, ambiguous metadata, and unrelated similarly named models.

## Implementation Notes

- Update `scripts/update_catalog.py`, `scripts/test_catalog.py`, catalog types and rendering in `src/main.ts`, and `src/style.css`.
- Prefer a relationship graph plus a deterministic display-family rule; preserve multiple parent links even when choosing one display group.
- Bound parent discovery requests and retain the existing failure behavior that preserves the previous catalog.
- Coordinate schema changes with 0002–0004; document compatibility or migration. Run collector tests, `npm run build`, and manually inspect grouped filtering.

## Agent Notes

- 2026-12-13: Planned from the user request; implementation has not started.

- 2026-12-13: Implemented explicit relationship graph and bounded recursive parent discovery in `scripts/update_catalog.py`; repositories remain separate to preserve scores and licenses. Schema 2 retains schema 1 UI compatibility. Grouped/flat UI and ancestry details added in `src/main.ts`; 10 collector tests and build pass. Headless Chrome checked family cards, flat toggle, and details with no runtime errors. Fresh catalog regeneration is deferred until all four tasks are integrated.
