# 0011 Clear all filters and dismiss drawer outside

Status: done
Priority: medium
Subsystem: frontend
Depends on: none
Owner: codex
Agent: codex

## Context
Add Clear all filters alongside active pills and close the filter drawer when the user clicks outside it.

## Acceptance Criteria
- Clear all removes every filtering restriction, including release date, while preserving sorting, ranking, hardware, and display preferences.
- It appears alongside active pills and disappears when none remain; changes persist.
- Outside clicks close the drawer without consuming the clicked action or stealing focus.
- Drawer controls and the toggle remain usable; Escape behavior stays intact.
- Regression tests, build, and browser checks pass.

## Agent Notes
- 2026-12-14: Created from user follow-up.

- 2026-12-14: Added clearAllFilters() alongside the active-pill builder and a keyed Clear all filters control. It clears actual restrictions (date to unrestricted) while retaining ranking/sort/hardware/display settings. A capture-phase outside pointer handler excludes the drawer/toggle and closes without focus restoration or consuming the outside action; explicit close/Escape keep their existing focus behavior. 24 frontend tests, 34 Python tests, build, and desktop/mobile Chrome checks pass, including persistence, inside clicks, and outside actions.
