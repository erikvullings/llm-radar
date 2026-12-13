# 0004 Show license permissions and filters

Status: done
Priority: medium
Subsystem: catalog
Depends on: none
Owner: codex
Agent: codex

## Context

Make license permissiveness easy to scan and filter. Users want to distinguish permissive licenses such as Apache/MIT from restricted or paid commercial terms and exclude commercial-only models. Currently the catalog stores a single license string and only shows it in model details.

## Acceptance Criteria

- Show the original license identifier and a concise permission badge on cards and details, with a link to source terms when available.
- Distinguish permissive, copyleft/conditional open-source, custom/restricted, noncommercial/research-only, paid/commercial-license-required, and unknown/ambiguous terms. Preserve multiple licenses and their stated alternatives/conditions.
- Track commercial-use permission separately from payment or commercial-license requirements: commercial use allowed must not be interpreted as commercial-only.
- Provide a dedicated option to exclude models requiring a paid/separate commercial license, plus filters for permissive licenses and commercial-use eligibility. Explain what each filter includes.
- Keep unknown or conflicting terms explicit; offer a strict verified-permissions filter and never silently treat unknown terms as permissive.
- Evaluate the selected repository/variant's terms, including documented upstream obligations. Do not copy a base model's permissive badge onto a differently licensed adaptation.
- Apply filters within families and show only eligible variants; family counts and hardware-fit summaries must reflect eligible members.
- Test representative permissive, conditional, noncommercial, paid-license, multi-license, custom, missing, and conflicting metadata using fixtures. Document mapping evidence and avoid unsupported legal conclusions.

## Implementation Notes

- Extend license extraction in `scripts/update_catalog.py`, tests in `scripts/test_catalog.py`, and card/detail/filter UI in `src/main.ts`.
- Use explicit metadata and reviewed mappings, retain provenance, and show custom terms without guessing. Verify current authoritative terms when adding mappings.
- Can start independently of 0001; coordinate the eventual member-level filtering and schema. Run collector tests, `npm run build`, and manually verify exclusion behavior.

## Agent Notes

- 2026-12-13: Planned from the user request; implementation has not started. Treat “commercial-only” as requiring a paid/separate commercial license, distinct from allowing commercial use; expose noncommercial restrictions separately.

- 2026-12-13: Implemented conservative declared-license mappings, explicit alternatives/obligations, upstream constraints, badges, source links, paid-license exclusion, and strict/permission filters in `scripts/licenses.py`, `src/licenses.ts`, and `src/main.ts`. Refreshed schema-2 catalog: 200 repositories, 99 families, 35 publisher-reported results, no collection warnings. No current benchmark has sufficient protocol/scale metadata for ranking; raw results remain visible. Fixed framework CSS collisions that hid native selects and modal panels. 23 Python tests (including served-artifact integrity), 5 Node tests, build, synthetic license/filter checks, and real-catalog desktop/mobile checks pass. Browser check reduced 127 results to 83 permissive results, then 11 TTS results, with no runtime errors or mobile overflow. Tasks 0005 and 0006 record the requested follow-up work.
