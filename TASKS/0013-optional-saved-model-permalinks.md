# 0013 Include saved models in compressed permalinks

Status: done
Priority: medium
Subsystem: frontend
Depends on: none
Owner: codex
Agent: codex

## Context
Allow explicitly sharing/restoring a saved shortlist through the existing compressed preference permalink.

## Acceptance Criteria
- Saved models remain excluded by default; an explicit option includes them.
- Shortlist links are accessible from the saved overview and exclude hardware by default.
- Opening a valid link merges validated saves into local storage without removing existing saves.
- Existing preference-only links remain compatible; invalid/oversized payloads preserve local data and offer JSON fallback.
- Compression expansion and URL-size limits remain enforced.
- Unit tests, build, and fresh-browser restoration checks pass; publish to main.

## Agent Notes
- 2026-12-16: Extend the existing version-1 payload's optional savedModels field and reuse the validated JSON merge behavior.

- 2026-12-16: Added explicit include-saved opt-in to makePermalink() and sharing controls; default links still strip saves. Saved overview offers a direct Copy shortlist link action excluding hardware, with visible copy fallback. restorePreferences() returns validated saved snapshots and startup reuses the non-destructive JSON merge before consuming the URL; invalid/over-capacity restoration preserves local data and shows feedback. Existing expansion/URL bounds and JSON fallback remain. 33 frontend tests, 34 Python tests, build, and fresh-context Chrome checks pass (default privacy, opted payload, merging existing stars, direct sharing, reload persistence, invalid links, mobile).
