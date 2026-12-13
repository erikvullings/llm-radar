# 0007 Fix import layout and collapse preferences

Status: done
Priority: medium
Subsystem: frontend
Depends on: none
Owner: codex
Agent: codex

## Context
The user supplied screenshots showing misaligned native import inputs and an overly prominent preference panel.

## Acceptance Criteria
- Profile and preference import controls align with action buttons on desktop and wrap cleanly on mobile.
- Preferences are collapsed by default and remain easy to expand; status/errors stay visible.
- Keyboard and file-input accessibility remain intact.

## Implementation Notes
- Use a labeled button-style file input and disclosure for preference controls in `src/main.ts` and `src/style.css`.
- Validate desktop/mobile screenshots and actual file upload behavior.

## Agent Notes
- 2026-12-13: Added from follow-up during task 0006 implementation.

- 2026-12-13: Replaced visible native file fields with aligned, accessible button-style labels for profile/preferences imports. Preference controls use a closed-by-default disclosure; errors/status remain visible outside it. Chrome verified desktop alignment, collapsed initial state, JSON upload behavior, and mobile overflow. Source: `src/main.ts`, `src/style.css`.
