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
Catalog discovery is bounded and based on public Hugging Face metadata. File sizes are weight-only estimates; runtime compatibility, context memory and throughput are not verified. Quantization matching across repositories, benchmark ingestion, family deduplication and full mithril-materialized component integration are future work. The current UI uses custom CSS and Mithril; mithril-materialized is declared as a dependency. Rankings are heuristic and omit missing benchmark data.

## Benchmarks
The collector reads publisher-reported `model-index` evaluation metadata from Hugging Face model cards. It does not scrape prose tables or inherit scores from a base model. Each result links to its source card and preserves dataset, metric, settings, scale, and available revision/date. Missing metadata stays unavailable.

Benchmark sorting and the quality ranking weight use only the selected evaluation protocol: task, dataset revision/split/config/args, metric/args, direction, and explicit scale must match. Percent and fraction units supply bounded scales; other results remain visible without influencing ranking. Conflicting duplicate results are unranked. Model-card coverage is incomplete and results are not independently verified. Run `npm test` for ranking regression tests.
