# Week 3 SEO Experiment Baseline (`sc-domain:sealos.cn`)

Baseline source: Google Search Console (`sc-domain:sealos.cn`), window `2026-11-26` to `2026-12-22`.

## H1 Evaluation Join

H1 assignment is a pure function of `page_path`, defined in `libs/seo/h1-experiment.ts` (`H1_BLOG_VARIANTS`, `H1_APPSTORE_VARIANTS`). All Rybbit events (`pageview`, `download_click`, `cta_click`) already emit `page_path`, so H1 analysis joins Rybbit events directly against those two maps.

## H4 Pure-CTR DiD Notes

- **Treatment exclusions (3 pages):** `/products/devbox`, `/products/aiproxy`, and `/use-cases/deepseek-harness` receive new internal links in the same PR (from `/products`, `/docs`, `/docs/guides/devbox`, and `/docs/guides/ai-proxy`). Exclude them from the pure title/description DiD estimate; **17 clean treatment pages** remain (13 App Store overrides plus `/pricing/payg`, `/private-cloud`, `/products/app-store`, and `/products/database`).
- **H1 overlap on control pages (7 pages):** `beszel`, `netbird`, `jellyfin`, `llamacpp`, `openviking`, `ezbookkeeping`, and `photocraft` are also assigned to H1 `h1_exp_b`, so they display the inline download card and desktop sticky bar. Their `<title>` and `<meta name="description">` remain unchanged.

## H4 Baseline Manifest

| Path | Group | DiD Status | Impressions | Clicks | Position |
| --- | --- | --- | ---: | ---: | ---: |
| `/use-cases/deepseek-harness` | treatment | excluded (internal links added) | 159 | 5 | 6.6 |
| `/products/app-store/tick-stock-panel` | treatment | clean | 155 | 0 | 5.4 |
| `/pricing/payg` | treatment | clean | 109 | 4 | 7.1 |
| `/products/aiproxy` | treatment | excluded (internal links added) | 72 | 3 | 10.3 |
| `/products/devbox` | treatment | excluded (internal links added) | 68 | 0 | 5.6 |
| `/products/app-store/rustfs` | treatment | clean | 58 | 0 | 8.3 |
| `/products/app-store/caddy` | treatment | clean | 56 | 0 | 8.0 |
| `/products/app-store/immich` | treatment | clean | 54 | 0 | 7.7 |
| `/products/app-store/music-assistant` | treatment | clean | 52 | 2 | 6.8 |
| `/private-cloud` | treatment | clean | 50 | 0 | 10.7 |
| `/products/app-store/kuboard` | treatment | clean | 50 | 0 | 6.6 |
| `/products/app-store/deeptutor` | treatment | clean | 49 | 0 | 6.5 |
| `/products/app-store` | treatment | clean | 46 | 1 | 13.5 |
| `/products/app-store/vaultwarden` | treatment | clean | 44 | 0 | 9.8 |
| `/products/app-store/pdf2zh` | treatment | clean | 42 | 1 | 6.9 |
| `/products/app-store/openobserve` | treatment | clean | 40 | 1 | 7.0 |
| `/products/app-store/pi-hole` | treatment | clean | 35 | 0 | 5.5 |
| `/products/app-store/gpt-load` | treatment | clean | 34 | 0 | 6.7 |
| `/products/database` | treatment | clean | 34 | 0 | 5.6 |
| `/products/app-store/adguardhome` | treatment | clean | 33 | 0 | 8.8 |
| `/products/app-store/beszel` | control | H1 `h1_exp_b` overlap | 28 | 0 | 7.5 |
| `/products/app-store/mattermost` | control | clean | 28 | 0 | 3.9 |
| `/products/app-store/ragflow` | control | clean | 28 | 0 | 7.4 |
| `/products/app-store/netbird` | control | H1 `h1_exp_b` overlap | 27 | 1 | 7.9 |
| `/products/app-store/jellyfin` | control | H1 `h1_exp_b` overlap | 26 | 1 | 10.4 |
| `/products/app-store/gitea` | control | clean | 25 | 0 | 10.8 |
| `/products/app-store/llamacpp` | control | H1 `h1_exp_b` overlap | 25 | 0 | 8.1 |
| `/products/app-store/openlist` | control | clean | 24 | 0 | 9.8 |
| `/products/app-store/omnivore` | control | clean | 23 | 0 | 6.7 |
| `/products/app-store/openviking` | control | H1 `h1_exp_b` overlap | 23 | 0 | 8.1 |
| `/products/app-store/ezbookkeeping` | control | H1 `h1_exp_b` overlap | 22 | 0 | 7.6 |
| `/products/app-store/localstack` | control | clean | 22 | 0 | 8.9 |
| `/products/app-store/erpnext` | control | clean | 21 | 0 | 7.3 |
| `/products/app-store/photocraft` | control | H1 `h1_exp_b` overlap | 20 | 1 | 4.8 |
| `/products/app-store/chroma` | control | clean | 20 | 0 | 10.7 |
| `/products/app-store/pangolin` | control | clean | 20 | 0 | 6.8 |
| `/products/app-store/appflowy` | control | clean | 19 | 0 | 5.3 |
| `/products/app-store/calibre-web-automated` | control | clean | 18 | 0 | 7.3 |
| `/docs/guides/app-management` | control | clean | 34 | 0 | 11.1 |
| `/docs/private-cloud/deployment` | control | clean | 40 | 1 | 9.1 |
