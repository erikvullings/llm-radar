# 0009 Compact panels and scope speech-language filtering

Status: done
Priority: medium
Subsystem: frontend
Depends on: none
Owner: codex
Agent: codex

## Context
Keep hardware selection visible while collapsing management controls. Make filters a collapsed-by-default sidepanel, scope languages to TTS/STT, and show compact model-type pills on family rows. Assess whether measured speed coverage justifies a ranking weight.

## Acceptance Criteria
- Profile selection stays visible; management controls are collapsed by default.
- Filter sidepanel expands/collapses accessibly, defaults closed, and uses available width on mobile.
- New panel states persist and round-trip with preferences.
- Language selections affect only TTS/STT; non-speech models remain eligible.
- Collapsed family rows expose all matching member types with compact pills.
- Speed stays outside ranking while measured coverage is absent; the UI explains why.
- Unit tests, build, and desktop/mobile browser checks pass.

## Agent Notes
- 2026-12-14: Catalog inspection found zero structured measured performance results. Keep theoretical ceilings separate from ranking to avoid misleading comparisons.

- 2026-12-14: Kept selection visible and moved management into a native disclosure; filters are a collapsed-by-default sidepanel with persisted/exported panel state. Scoped language matching/counts to TTS/STT, preserving generic models, and added matching-family type pills. Ranking explains measured speed coverage and keeps ceilings separate. 32 Python tests, 21 frontend tests, build, and desktop/mobile Chrome fixtures pass, including native toggle persistence, all five type pills, and Dutch filtering that retains non-speech models.
