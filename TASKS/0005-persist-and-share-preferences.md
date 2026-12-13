# 0005 Persist and share app preferences

Status: done
Priority: medium
Subsystem: frontend
Depends on: none
Owner: codex
Agent: codex

## Context

Persist all user-controlled settings, including ranking weights, model-type/capability and license exclusions, search/release window, hardware-fit filtering, sort and benchmark selection, grouping, and active hardware profile. Hardware profiles already use localStorage, but discovery preferences currently reset on reload. Users need portable preferences across browsers and devices.

## Acceptance Criteria

- Restore every applicable preference from versioned localStorage on reload; reset controls persist their changes too.
- Provide JSON export/import for preferences with schema validation, bounded input sizes, migrations, and useful error messages. Invalid imports must leave existing preferences intact.
- Offer a share action that serializes preferences into a compressed LZ string, encodes it safely in a URL query parameter, and copies a permalink. Decode and apply the link on another browser/device.
- Define precedence explicitly: validated URL preferences override saved preferences, which override defaults. Ignore unavailable benchmark/profile references gracefully.
- Keep hardware profiles private by default: preference links/exports exclude hardware details unless the user explicitly includes them. Clearly show what will be shared; an absent active profile falls back predictably.
- Handle corrupt or oversized compressed strings, unsupported schema versions, blocked storage, and URLs exceeding a documented practical limit; offer JSON export when a link is too large.
- Tests cover reload persistence, JSON and permalink round trips, validation failures, URL precedence, migrations, and privacy boundaries.

## Implementation Notes

- Inspect state in `src/main.ts` and profile persistence in `src/profiles.ts`; centralize serializable preferences rather than maintaining separate export lists in each feature.
- Prefer a small maintained browser-compatible LZ codec with a URL-safe encoding. Verify its current API before adding the dependency.
- Include settings introduced by 0001–0004; coordinate future KPI preferences from 0006. No backend or account is required.

## Agent Notes

- 2026-12-13: Added from the user's follow-up while 0004 was in progress. This is additional work beyond the original request to implement 0001–0004; not started.

- 2026-12-13: Centralized all controls in `src/preferences.ts` and integrated automatic lifecycle persistence, versioned JSON import/export, and bounded DEFLATE/base64url links. Native compression provides LZ77 without a new dependency. Exports redact hardware by default; explicit inclusion merges profiles by ID. Valid link parameters are consumed after application so subsequent edits survive reload. Unknown fields are discarded, legacy version 0 migrates, unavailable references fall back, and blocked storage is reported. Nine frontend tests, 23 Python tests, build, and fresh-context Chrome tests pass (reload, weights, exclusions, link privacy/opt-in, JSON import).
