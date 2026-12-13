# 0006 Show hardware-aware model speed KPI

Status: done
Priority: medium
Subsystem: catalog
Depends on: none
Owner: codex
Agent: codex

## Context

Give users an impression of how fast a model will run on their selected hardware, alongside fit and quality indicators. Weight-only size and model popularity do not establish throughput. Current hardware profiles contain memory, reserve, formats, and runtimes but lack compute/bandwidth information needed for credible estimates.

## Acceptance Criteria

- Show a compact speed KPI on cards and detailed evidence in the model view for the selected hardware, runtime, and variant.
- Prefer sourced measured results for matching hardware/configurations; explicitly separate measurements from estimates and show unavailable when evidence is insufficient.
- For generation, distinguish decode tokens/second, prompt processing, and time to first token where data supports them. State batch size, context/input/output lengths, quantization, runtime/version, and hardware assumptions when available.
- Use task-appropriate speed units for embeddings and speech, such as items/second or real-time factor. Do not compare unlike units as a single throughput score.
- Extend hardware profiles only with inputs required by the chosen method. Explain any estimation method, uncertainty/range, and unsupported cases; memory fit alone must not produce an asserted speed.
- Preserve source links, dates, evaluated model/variant, and hardware identity; never silently inherit base-model measurements for adaptations.
- If offering speed sorting/ranking, compare compatible measurements or clearly labeled estimates only, with missing results unranked.
- Tests cover matching/mismatching hardware and variants, missing data, unit conversion, uncertainty, and stale/incompatible configurations. Manually verify KPI states across LLM, embedding, and speech models.

## Implementation Notes

- Investigate public throughput datasets or reproducible local calibration before selecting an estimation approach. Document data access and coverage limits.
- Relevant files: `scripts/update_catalog.py`, `src/main.ts`, `src/profiles.ts`, benchmark helpers and regression tests from 0002.
- Coordinate any new profile/preferences fields with persistence and sharing in 0005. Preserve the static-site architecture and local hardware privacy.

## Agent Notes

- 2026-12-13: Added from the user's follow-up while 0004 was in progress. Planned separately from quality benchmarks; implementation has not started.

- 2026-12-13: Added optional profile bandwidth/compute, hardware identity and workload fields; legacy profiles remain valid. `scripts/performance.py` ingests fully attributed speed metrics with conversions; `src/speed.ts` matches exact variants/revisions/hardware/workloads and recent results, selects best compatible runtime/variant measurements, and otherwise provides explicitly theoretical dense-LLM decode ceilings. Speech and embedding units stay separate and unsupported cases are unavailable. Added Ollama/oMLX/mlx-serve runtime families. Speed/variant preferences persist and share. Expanded discovery to 1,000 + 200 parent budgets, four workers, quota pacing, and visible catalog counts. Artifact tests caught canonical redirects; grouping now deduplicates aliases. Final catalog has 1,197 unique repositories. Unit tests and desktop/mobile speed fixtures pass.
