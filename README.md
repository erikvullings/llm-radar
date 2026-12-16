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

Discovery queries text generation, vision-language, text/image feature extraction, TTS, STT, reranking, and audio-to-audio pools, then selects repositories round-robin within `MAX_MODELS`. Sparse pools yield remaining slots to others; up to 200 extra requests resolve ancestry. Type classification does not establish runtime compatibility or total memory use.

## License filters
Cards show declared license identifiers and a permission category. Filters apply to each repository and its explicit upstream ancestry before family counts and hardware-fit summaries are calculated. **Exclude paid / separate commercial licenses** removes explicitly identified requirements; it keeps unknown terms visible. **Known permissions only** removes unresolved terms. **Commercial use allowed / conditional** requires a mapped commercial-use permission without a paid/separate-license requirement. **Permissive only** requires permissive terms throughout known ancestry.

`scripts/licenses.py` maps MIT, Apache-2.0, BSD-2/3-Clause, ISC, CC0, and Unlicense as permissive; listed GPL/AGPL/LGPL/MPL and CC-BY/CC-BY-SA terms as conditional; and CC-BY-NC variants at version 4.0 as noncommercial. Conditions still apply. Mapping references: [SPDX license texts](https://spdx.org/licenses/), [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0), and [Creative Commons licenses](https://creativecommons.org/share-your-work/cclicenses/).

Only exact publisher declarations `commercial-only`, `commercial-license-required`, and `paid-commercial-license` indicate a separate commercial-license requirement (including a custom `license_name`). “Commercial” or “proprietary” alone remains ambiguous. License arrays with unstated combination semantics, conflicting tags, unknown custom terms, missing parents, and ancestry cycles cannot establish permissive eligibility. Simple explicit `OR` alternatives and `AND` obligations are preserved; complex expressions require manual review. These summaries describe declared metadata, not a verification of license text or legal suitability. Follow source links and upstream obligations before use.

## Catalog schema
The collector writes schema version 2 with separate repository records, explicit ancestry, benchmark arrays, types/capabilities and evidence, and declared/effective license summaries. The UI can still read schema 1, but its previously collapsed variants have incomplete per-repository metadata; regenerate the catalog when upgrading. Hardware profiles remain in localStorage only. Preference persistence/sharing and speed KPIs are implemented in tasks 0005 and 0006.

## Preferences and portable links
All discovery controls and the active hardware selection are saved under `llm-radar.preferences.v1` in localStorage. Download/import versioned preference JSON, or copy a permalink containing URL-safe DEFLATE-compressed data (`?prefs=d1.…`, using the browser's LZ77-based compression API). Hardware names, specifications, and profile identifiers are excluded by default; explicitly check **Include hardware profiles** to share them. Included profiles are merged by ID when imported.

Validated URL settings override saved settings, which override defaults. After applying a valid link, its parameter is removed from the current address so later edits survive reload. Missing profiles fall back to the first local profile; unavailable comparison protocols are cleared. Invalid links retain saved preferences; invalid files leave settings unchanged. JSON backups are limited to 2 MiB, expanded share data to 64 KiB, profiles to 30, and share URLs to 8,000 characters; use JSON for larger links or browsers without compression support. Storage failures are reported while settings remain usable for the session. Version-0 partial preference objects migrate to current defaults.

## Speed KPI and hardware profiles
The profile supplies hardware identity, memory bandwidth (GB/s), optional peak compute at the weight precision (TFLOPS), and workload sizes. Runtime choices now include Ollama, oMLX, and mlx-serve alongside llama.cpp, MLX, vLLM, SGLang, and Transformers. Automatic mode chooses the fastest matching reported measurement, considering fitting variants and compatible runtime families (llama.cpp/Ollama, MLX/oMLX/mlx-serve, and vLLM/SGLang); pin a runtime/version only when needed. Model details let you choose a variant. Speed evidence mode and variant choices persist and travel with preferences.

The collector accepts explicit model-index performance metrics (`decode_tokens_per_second`, `prefill_tokens_per_second`, `time_to_first_token_ms`, `embeddings_per_second`, `real_time_factor`, and documented conversion aliases in `scripts/performance.py`). Dataset/metric `args` must supply `variant_id`, `hardware_id`, `runtime`, `runtime_version`, `model_revision`, `date`, `context_tokens`, `input_tokens`, `output_tokens`, and `batch_size`. Exact repository revision, variant, hardware identity and workload must match; results older than one year are excluded. Results retain source links and are publisher-reported, not measurements of the user's machine. Unlike task units are never combined.

Without a matching measurement, a supported dense text LLM can show a **theoretical decode ceiling**, not expected speed: memory bandwidth divided by weight bytes plus estimated FP16 KV-cache traffic, optionally capped by peak compute divided by approximately two operations per parameter per token. This assumes batch 1, resident weights, the selected context size, and full weight/cache reads. Actual throughput may be much lower; no lower bound, prompt-processing speed or first-token latency is inferred. MoE, unknown architectures, adapters, offloading, and missing configuration remain unavailable. Embeddings/speech require matching measurements. See [Efficiently Scaling Transformer Inference](https://arxiv.org/abs/2211.05102).

## Catalog discovery budgets
The old 200-record result came from 160 discoveries plus 40 parent lookups. The default is now **1,000 discovered repositories plus up to 200 ancestry repositories**, with up to 500 candidates per task/sort query. `MAX_MODELS`, `MAX_PARENTS`, `QUERY_LIMIT`, and `DISCOVERY_DAYS` configure these budgets; manual Actions runs expose the first two. Collection balances task pools, uses four metadata workers, respects API quota-reset headers, and preserves records when some metadata is unavailable. The UI shows the catalog size and configured budget. Generated JSON stores one repository per line to reduce payload and diff noise.

## Model descriptions, languages, and embedding inputs
Cards and details show plain-text excerpts from publisher model-card descriptions/highlights, with original source links. Language filters apply only to TTS/STT, leaving generic models eligible. They include Dutch and distinguish explicit language metadata/support sections from unspecified multilingual or unknown support. Embedding input filters cover text, images, audio, video, and unknown inputs; choose any, all, or explicitly text-only. Input evidence comes from declared input modalities, specific task/tags/architectures, and explicit embedding/encoder statements; a generic “multimodal” label is insufficient. Support inherited from an explicit quantization parent retains that parent's source; fine-tunes do not inherit these claims.

The collector reads bounded README text without rendering remote HTML/media. `python3 scripts/enrich_catalog.py` refreshes these fields on an existing catalog without repeating weight/config discovery. New language/modality filters are included in stored/exported/shared preferences. Preference controls sit inside profile management; imports use aligned, keyboard-accessible file buttons.

Profile selection stays visible while **Manage private hardware profiles** hides editing/import/export and preference controls by default. The right-edge filter icon opens a right-side drawer, closed by default. Both panel states persist and share with preferences. Collapsed family rows show compact type pills (LLM, VLM, EMBED, TTS, STT, etc.) for matching members. Speed remains outside ranking while measured coverage is absent; theoretical ceilings are separate evidence.

## Filter drawer and catalog health
Use the small filter icon on the right to open the drawer; close it with ×, Escape, or a click outside it. Active filters appear below the count/sort row as removable pills, with **Clear all filters** alongside them. Clearing filters preserves sorting, weights, hardware selection, and display preferences. Type pills on model/family rows and in the drawer toggle their filters on and off. Removing the date pill selects **Any release date**, including older ancestry records already in the catalog. Profile sharing/settings now live inside **Manage private hardware profiles**. The header GitHub icon links to this repository.

Catalog notes sit below the results. New failures include HTTP status/reason; permanent client errors are not repeatedly retried, while quota/temporary failures retain retry handling. `python3 scripts/repair_catalog.py` refreshes records with missing/stale details, follows canonical repository redirects, and removes only rechecked failure notes. HTTP 401 means details are not accessible to the anonymous public collector; it does not establish whether a repository is private, gated, or missing. A failed detail request preserves the existing record and its available metadata.

## Saved models
Use the star on a repository card, its details, or a single-repository family row to save/un-save that model. **Saved models** shows every saved repository independently of discovery filters, including a retained snapshot/link when the repository leaves the current catalog. The selected overview is remembered. Stars sync across open app tabs through browser storage; no saved interests are sent to the collector.

Saved entries live under `llm-radar.saved-models.v1` (up to 1,000 compact ID/name/type/summary/URL/date snapshots). Preference JSON downloads include this list; the saved overview also offers **Download JSON**, **Download URL list**, and **Import JSON**. URL lists contain one Hugging Face repository URL per line. Preference imports restore settings and merge saved models; the overview's import merges only saved models, preserving settings. Merging keeps other entries and prefers newer metadata for duplicate IDs. Invalid URLs, malformed entries, duplicate IDs within a file, and oversized backups are rejected before applying changes.

Saved interests are excluded from preference permalinks by default. Check **Include saved models in compressed link** under preferences to include them, or use **Copy shortlist link** in the saved overview. The shortcut includes preferences and saved models while excluding hardware. Opening a shortlist link validates and merges entries into local storage, preserving other saves; applied link parameters are consumed so later edits survive reload. Existing preference-only links remain compatible. Large shortlists that exceed the 64 KiB expansion or 8,000-character URL limit use JSON export instead. Hardware details remain opt-in for preference downloads and links; the saved overview's JSON export excludes hardware. Clearing/resetting preferences does not remove stars. If storage is blocked/full, the current list remains usable for the session and the app prompts you to export a backup.
