# 0010 Right filter drawer and active-filter pills

Status: done
Priority: medium
Subsystem: frontend
Depends on: none
Owner: codex
Agent: codex

## Context
Consolidate preferences under private profile management, put filters in a right drawer with a subtle icon, align count/sort, and make selected filters visible/removable. Replace header Hugging Face link with GitHub. Move catalog notes below results and investigate generic HTTP failures.

## Acceptance Criteria
- Profile selection stays visible with no redundant title; management uses the requested label and contains preferences.
- Right-side filter drawer has accessible open/close controls, keyboard dismissal, and responsive layout.
- Result count/sort share one row; all active filters have removable pills.
- Type pills in results and filters select types without unintentionally toggling family disclosures.
- GitHub icon links to this repository; catalog notes appear below results.
- HTTP diagnostics include status and reason; repair recoverable stale failures without hiding unresolved issues.
- Tests/build/browser checks pass; commit and deploy to main.

## Agent Notes
- 2026-12-14: Existing warnings record only HTTPError, so their original HTTP statuses cannot be reconstructed. Verify current failures before attributing causes.

- 2026-12-14: Consolidated management/preferences, removed redundant title, added right drawer with focus restoration/Escape, GitHub SVG link, inline count/sort, clickable type pills, and keyed removable active-filter pills in `src/main.ts`/`src/active-filters.ts`. Date removal supports unrestricted dates and omits unavailable recency from ranking to avoid NaN. Moved notes below results. All 30 reported URLs returned HTTP 200 on recheck; old statuses were not retained, so original causes remain unproven. `scripts/repair_catalog.py` rechecked 102 records, recovered 97, followed redirects/deduplicated to 1,195 repositories, and retained five explicit anonymous-access HTTP 401 notes. Collector diagnostics now retain statuses/reasons and avoid permanent-error retries. 34 Python tests, 23 frontend tests, build, and desktop/mobile drawer/filter/focus/notes checks pass.
