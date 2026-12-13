# Repository Guidelines

## Project Structure & Module Organization

LLM Radar is a static Mithril + TypeScript dashboard built with Vite, with no backend.

- `src/main.ts`: UI, filtering, ranking, and catalog loading.
- `src/profiles.ts`, `src/preferences.ts`: profile/settings validation and localStorage persistence.
- `src/style.css`: application styles.
- `scripts/update_catalog.py`: public Hugging Face metadata collector.
- `scripts/test_*.py`, `scripts/test_*.mjs`: collector, artifact, and frontend regression tests.
- `public/data/catalog.json`: generated catalog served as a static asset.
- `.github/workflows/pages.yml`: testing, catalog refresh, and GitHub Pages deployment.

## Build, Test, and Development Commands

- `npm install`: install frontend dependencies; CI uses Node.js 24.
- `npm run dev`: start the Vite development server.
- `npm run build`: run strict TypeScript checking and build into `dist/`.
- `npm run preview`: serve the production build locally.
- `npm run update:data`: fetch public metadata and regenerate the catalog; requires network access. Adjust discovery with `MAX_MODELS` and `DISCOVERY_DAYS` environment variables.
- `python3 -m unittest discover -s scripts -p 'test_*.py'`: run collector tests, matching CI. CI uses Python 3.12.

## Coding Style & Naming Conventions

Use TypeScript ES modules, explicit data types, and Mithril components. Follow surrounding formatting: existing TypeScript uses compact statements and single quotes; Python uses four-space indentation. Use camelCase for TypeScript functions and variables, PascalCase for types, and snake_case for Python functions. No formatter or linter is configured. Keep changes focused and avoid incidental reformatting.

## Testing Guidelines

Use Python's standard-library `unittest`; name test files `test_*.py` and methods `test_*`. Add regression cases for collector changes, especially ancestry grouping, variant provenance, and incomplete shards. Frontend logic tests use Node's built-in test runner via `npm test` (Node.js 24). No coverage threshold is configured. Run collector tests, `npm test`, and `npm run build` before submitting; manually check affected browser interactions for UI changes.

## Commit & Pull Request Guidelines

History uses short imperative subjects, issue references such as `(#3)`, and `data: refresh model catalog` for generated updates. Follow these patterns. Describe the change, validation performed, and linked issues in PRs; include screenshots for visible UI changes. Use `[refresh catalog]` in a commit subject only when intentionally requesting a deployment-time refresh.

## Privacy & Data Boundaries

Keep hardware profiles browser-local. Never send them to the collector or commit exported profiles. Preserve catalog schema compatibility and distinguish unknown sizes from estimated fit; weight sizes do not establish runtime compatibility or total memory requirements.
