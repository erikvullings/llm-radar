# 0012 Toggle type pills and save models locally

Status: done
Priority: medium
Subsystem: frontend
Depends on: none
Owner: codex
Agent: codex

## Context
Selected model-type pills should toggle off wherever clicked. Add local model stars, an overview of all saved models, inclusion in preference JSON backups, and export as plain repository URLs.

## Acceptance Criteria
- Every type pill toggles its selection, without accidentally toggling a family disclosure.
- Models can be starred/unstarred locally from cards/details, with accessible state and persistence.
- A Saved models overview shows all bookmarks regardless of discovery filters and retains links for entries absent from the current catalog.
- Preference JSON includes validated saved-model snapshots; importing merges by repository ID without removing other saved items.
- Saved-model exports include JSON and a plain one-URL-per-line file.
- Hardware sharing remains opt-in; preference share links do not include saved interests.
- Invalid imports/storage failures have useful messages and preserve valid existing data.
- Unit tests, build, and desktop/mobile browser checks pass; commit/push/deploy.

## Agent Notes
- 2026-12-16: Store compact repository snapshots under a separate versioned localStorage key; no model weights or personal data are sent to the collector.

- 2026-12-16: All model-type pills now toggle. Added validated compact saved-model snapshots/localStorage in `src/saved-models.ts`; star controls appear on cards/details/single-member family rows. The Saved models overview ignores discovery filters, preserves absent-catalog links, supports saved-only JSON import/export and URL-list downloads, and syncs across tabs. Preference JSON includes saves and merges by ID on import; share links omit saves and hardware remains opt-in. JSON backup limit is 2 MiB while link expansion stays bounded at 64 KiB. 30 frontend tests, 34 Python tests, build, and desktop/mobile Chrome checks pass, including actual downloads, fresh-context import, invalid import preservation, preferences preservation, catalog removal, unstar/reload, and cross-tab synchronization.
