# LLM Radar

Discover recent Hugging Face models for your hardware. Static Mithril + TypeScript + Vite dashboard; no backend.

## Deploy
In Settings → Pages, select GitHub Actions as the source. In Actions, run **Build and deploy LLM Radar** manually to populate the catalog and deploy. The same workflow refreshes and deploys daily at 04:23 UTC. Pushes build the existing catalog. GitHub Actions needs contents write, Pages write and id-token write permissions.

## Local development
```sh
npm install
npm run update:data
npm run dev
npm run build
```

## Privacy
One generic example profile is supplied. Add, edit, duplicate or delete profiles in the browser; localStorage is the only persistence. Import/export JSON for backup or moving profiles between browsers. No profile data is sent to the collector or committed to GitHub. Exported files contain hardware details; keep them private.

## Limitations
Catalog discovery is bounded and based on public Hugging Face metadata. File sizes are weight-only estimates; runtime compatibility, context memory and throughput are not verified. Families use explicit ancestry, not name similarity. Benchmark coverage depends on structured publisher metadata. The UI combines custom CSS, Mithril, and selected mithril-materialized components. Rankings are heuristic and omit missing benchmark data.

## Benchmarks
The collector reads publisher-reported `model-index` evaluation metadata from Hugging Face model cards. It does not scrape prose tables or inherit scores from a base model. Each result links to its source card and preserves dataset, metric, settings, scale, and available revision/date. Missing metadata stays unavailable.

Benchmark sorting and the quality ranking weight use only the selected evaluation protocol: task, dataset revision/split/config/args, metric/args, direction, and explicit scale must match. Percent and fraction units supply bounded scales; other results remain visible without influencing ranking. Conflicting duplicate results are unranked. Model-card coverage is incomplete and results are not independently verified. Run `npm test` for ranking regression tests.

## Model types and discovery
Browse by model family, model type, or individual repository. Type filters are OR selections; capability, search, hardware, and license filters combine with them. A multi-type model may appear in multiple type sections. Agent/tool-use labels require explicit publisher tags and do not verify agent runtime behavior. Unknown classifications remain visible.

Discovery queries text generation, vision-language, embeddings, TTS, STT, reranking, and audio-to-audio pools, then selects repositories round-robin within `MAX_MODELS`. Sparse pools yield remaining slots to others; up to 40 extra requests resolve ancestry. Type classification does not establish runtime compatibility or total memory use.

## License filters
Cards show declared license identifiers and a permission category. Filters apply to each repository and its explicit upstream ancestry before family counts and hardware-fit summaries are calculated. **Exclude paid / separate commercial licenses** removes explicitly identified requirements; it keeps unknown terms visible. **Known permissions only** removes unresolved terms. **Commercial use allowed / conditional** requires a mapped commercial-use permission without a paid/separate-license requirement. **Permissive only** requires permissive terms throughout known ancestry.

`scripts/licenses.py` maps MIT, Apache-2.0, BSD-2/3-Clause, ISC, CC0, and Unlicense as permissive; listed GPL/AGPL/LGPL/MPL and CC-BY/CC-BY-SA terms as conditional; and CC-BY-NC variants at version 4.0 as noncommercial. Conditions still apply. Mapping references: [SPDX license texts](https://spdx.org/licenses/), [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0), and [Creative Commons licenses](https://creativecommons.org/share-your-work/cclicenses/).

Only exact publisher declarations `commercial-only`, `commercial-license-required`, and `paid-commercial-license` indicate a separate commercial-license requirement (including a custom `license_name`). “Commercial” or “proprietary” alone remains ambiguous. License arrays with unstated combination semantics, conflicting tags, unknown custom terms, missing parents, and ancestry cycles cannot establish permissive eligibility. Simple explicit `OR` alternatives and `AND` obligations are preserved; complex expressions require manual review. These summaries describe declared metadata, not a verification of license text or legal suitability. Follow source links and upstream obligations before use.

## Catalog schema
The collector writes schema version 2 with separate repository records, explicit ancestry, benchmark arrays, types/capabilities and evidence, and declared/effective license summaries. The UI can still read schema 1, but its previously collapsed variants have incomplete per-repository metadata; regenerate the catalog when upgrading. Hardware profiles remain in localStorage only. Preference persistence/sharing and speed KPIs are tracked in tasks 0005 and 0006.

## Preferences and portable links
All discovery controls and the active hardware selection are saved under `llm-radar.preferences.v1` in localStorage. Download/import versioned preference JSON, or copy a permalink containing URL-safe DEFLATE-compressed data (`?prefs=d1.…`, using the browser's LZ77-based compression API). Hardware names, specifications, and profile identifiers are excluded by default; explicitly check **Include hardware profiles** to share them. Included profiles are merged by ID when imported.

Validated URL settings override saved settings, which override defaults. After applying a valid link, its parameter is removed from the current address so later edits survive reload. Missing profiles fall back to the first local profile; unavailable comparison protocols are cleared. Invalid links retain saved preferences; invalid files leave settings unchanged. JSON/expanded data is limited to 64 KiB, profiles to 30, and share URLs to 8,000 characters; use JSON for larger links or browsers without compression support. Storage failures are reported while settings remain usable for the session. Version-0 partial preference objects migrate to current defaults.
