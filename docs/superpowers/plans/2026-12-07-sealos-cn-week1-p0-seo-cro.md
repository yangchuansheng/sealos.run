# Sealos 官网 Week 1 P0 技术止血与转化改造 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (with superpowers:test-driven-development and superpowers:verification-before-completion) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove site-wide `no-store` dynamic rendering locks to unlock ISR caching, fix technical SEO / Soft-404 / redirects / RSS / dynamic `llms.txt`, repair information architecture & `sealos.io` reverse leaks, fix zero-CTA conversion cliffs and homepage positioning, compress oversized HTML on `/products/aiproxy` and `/products/app-store`, and secure & automate Bing IndexNow + Baidu URL pushing on blog publish.

**Architecture:**
1. **Runtime-env-safe ISR**: Remove `force-dynamic` and `connection()` from `app/[locale]/layout.tsx`, remove `headers()` from `libs/components/Footer.tsx`, call `setRequestLocale(actualLocale)` for `next-intl`, and rely on dynamic `[locale]` on-demand ISR (`revalidate = 3600` in layout; `revalidate = 300` on homepage; `revalidate = 3600` on docs & app-store; `revalidate = 60` + `revalidatePath` on blog) so runtime K8s env vars (`GSC_VERIFICATION`, `BING_VERIFICATION`, `BAIDU_VERIFICATION`, `CLARITY_PROJECT_ID`) render on first runtime request and cache cleanly in `.next/cache`.
2. **Fail-closed content feeds + non-blocking search push**: `/blog/rss.xml` and `/llms.txt` fetch live published posts via `getAllPosts('zh')` and return HTTP 503 (`Cache-Control: no-store`) on storage errors (zero silent fallback). Blog publish sync triggers non-blocking IndexNow + Baidu URL pushes (warning-only when unconfigured/failing so article publish is never blocked), while CLI `scripts/submit-baidu-urls.mjs` fails loudly when `BAIDU_PUSH_TOKEN` env is missing.
3. **Conversion & HTML weight**: Add Web Console + Desktop dual CTAs to `/pricing/payg` (aligned to ¥10 credit), `/products/aiproxy` (`?openapp=system-aiproxy`), and `/` (homepage); add `/blog` to Navbar, Footer, and homepage curated guides; remove dead email form in `HotAndSubscribeSection`; project compact RSC props and paginate initial SSR rows on `/products/aiproxy` & `/products/app-store`.

**Tech Stack:** Next.js `16.1.1` (App Router, Turbopack, standalone), React `19.2.3`, `next-intl` `4.6.1`, Fumadocs `16.4.1`, TypeScript `5.9.3`, Biome `2.3.10`, Node `>=24` (`node --test`).

## Global Constraints

- Follow `karpathy-guidelines`: surgical changes, minimal abstractions, zero speculative features.
- Zero silent fallbacks: `/llms.txt` and `/blog/rss.xml` strictly return HTTP 503 when blog storage fails; `scripts/submit-baidu-urls.mjs` strictly throws when `BAIDU_PUSH_TOKEN` is missing; search engine push in `drainBlogSync` logs warnings and never blocks publish.
- Preserve all existing CI test contracts (`pnpm test:content`, `pnpm test:appstore`, `pnpm test:acquisition`, `pnpm test:db`, `pnpm test:blog`, `pnpm test:blog-migration`, `pnpm test:showcase`, `pnpm typecheck`, `pnpm lint:check`, `pnpm build`), including `Icon` decorative contract, `buildLlmsTxt()` 0-arg synchronous signature, `app/sitemap.ts` staying static, and invite SSR on `deepseek-harness` / `migrate-from-zeabur`.
- Never commit secrets or plaintext tokens; never reference internal dev jargon in frontend copy.

## Review Focus

1. Runtime env verification tags (`GSC_VERIFICATION`, `BING_VERIFICATION`, `BAIDU_VERIFICATION`, `CLARITY_PROJECT_ID`) still appear on rendered pages after removing `force-dynamic` and `connection()`, and `Cache-Control` stops returning `no-store` on public routes.
2. `/rss.xml` returns HTTP 301 to `/blog/rss.xml` instead of HTTP 200 Homepage HTML; `/blog/rss.xml` and `/llms.txt` return valid XML/text on 200 and strictly 503 (`no-store`) on blog S3 error.
3. `/products/aiproxy` initial SSR HTML drops below 300 KB while client search/filter/sort still covers all 250 models; `/products/app-store` initial SSR HTML drops below 350 KB while search and crawlable template links still cover all templates.
4. `scripts/submit-baidu-urls.mjs` contains no hardcoded token, uses HTTPS, throws when `BAIDU_PUSH_TOKEN` is absent, and preserves `SITEMAP_URLS` and `getAllSitemapUrls` exports.
5. Zero `sealos.io` reverse leaks remain in Footer RSS and BlogSidebar; `/pricing/payg`, `/products/aiproxy`, and `/` all expose clickable conversion CTAs; dead blog subscribe input is removed cleanly.

---

### Task 1: Runtime Verification (`BAIDU_VERIFICATION`), RSS 2.0 Builder, Dynamic `llms.txt`, and Search Push Module (TDD)

**Files:**
- Modify: `libs/seo/runtime-config.ts`, `libs/seo/runtime-config.test.ts`
- Create: `libs/seo/rss.ts`, `libs/seo/rss.test.ts`
- Modify: `libs/seo/llms.ts`
- Create: `libs/seo/llms.test.ts`
- Create: `libs/seo/search-push.ts`, `libs/seo/search-push.test.ts`
- Modify: `scripts/submit-baidu-urls.mjs`, `libs/seo/sitemap.test.ts`

**Interfaces:**
- `readVerificationEnv(env)` emits `{ google?, other?: { 'msvalidate.01'?, 'baidu-site-verification'? } } | undefined`.
- `buildBlogRssXml(input: { siteUrl: string; posts: ReadonlyArray<RssPostItem> }): string`.
- `buildLlmsTxt(options?: { recentPosts?: ReadonlyArray<LlmsBlogPostItem>; appStoreCount?: number }): string`.
- `notifySearchEnginesOnBlogPublish(slugs: ReadonlyArray<string>, env?: RuntimeEnv, fetchImpl?: typeof fetch): Promise<SearchPushReport>`.
- `getBaiduPushToken(env?: Record<string, string | undefined>): string` exported from `scripts/submit-baidu-urls.mjs`.

- [ ] **Step 1: Write failing unit tests for `BAIDU_VERIFICATION`, `buildBlogRssXml`, `buildLlmsTxt(options)`, `notifySearchEnginesOnBlogPublish`, and `getBaiduPushToken`**
- [ ] **Step 2: Run tests to watch RED**
  Run: `mise exec node@24 -- node --test libs/seo/runtime-config.test.ts libs/seo/rss.test.ts libs/seo/llms.test.ts libs/seo/search-push.test.ts libs/seo/sitemap.test.ts`
- [ ] **Step 3: Implement minimal code in `runtime-config.ts`, `rss.ts`, `llms.ts`, `search-push.ts`, and `scripts/submit-baidu-urls.mjs`**
- [ ] **Step 4: Run tests to verify GREEN**
- [ ] **Step 5: Commit Task 1**

---

### Task 2: Unlock Full-Site ISR, 301 Redirects, `/blog/rss.xml`, Dynamic `/llms.txt` Route, and Blog Publish Hook Wiring

**Files:**
- Modify: `app/[locale]/layout.tsx`
- Modify: `libs/components/Footer.tsx`
- Modify: `app/[locale]/docs/[[...slug]]/page.tsx`
- Modify: `app/[locale]/(landing)/(home)/page.tsx`
- Modify: `app/[locale]/(landing)/products/app-store/page.tsx`
- Modify: `app/[locale]/(landing)/products/app-store/[slug]/page.tsx`
- Modify: `app/[locale]/(landing)/blog/page.tsx`
- Modify: `app/[locale]/(landing)/blog/[slug]/page.tsx`
- Modify: `next.config.ts`
- Modify: `proxy.ts`
- Create: `app/blog/rss.xml/route.ts`
- Modify: `app/llms.txt/route.ts`
- Modify: `libs/blog/sync.ts`, `app/api/blog/publish-hook/route.ts`, `app/api/blog/sync/route.ts`
- Modify: `libs/seo/site.test.ts`

- [ ] **Step 1: Add failing assertions in `libs/seo/site.test.ts` covering ISR/non-`force-dynamic` root layout, `proxy.ts` RSS exclusion, `next.config.ts` 301 redirects, and `rss.xml` / `llms.txt` route fail-closed contracts**
- [ ] **Step 2: Run `libs/seo/site.test.ts` to watch RED**
- [ ] **Step 3: Implement ISR (`setRequestLocale`, `revalidate`, remove `connection()`/`headers()`), 301 redirects, `/blog/rss.xml` route, dynamic `/llms.txt` route, and `revalidatePath` + `notifySearchEnginesOnBlogPublish` wiring**
- [ ] **Step 4: Run `pnpm test:appstore` and `pnpm test:blog` to verify GREEN**
- [ ] **Step 5: Commit Task 2**

---

### Task 3: Information Architecture, `sealos.io` Leak Fixes, Homepage Positioning & Conversion CTAs (`/`, `/pricing/payg`, `/products/aiproxy`, `/blog`)

**Files:**
- Modify: `libs/config.tsx`, `libs/i18n/messages/zh.json`, `libs/components/Footer.tsx`
- Modify: `app/[locale]/(landing)/blog/[slug]/components/BlogSidebar.tsx`
- Modify: `app/[locale]/(landing)/products/aiproxy/sections/FAQSection.tsx`
- Modify: `app/[locale]/(landing)/(home)/page.tsx`
- Modify: `app/[locale]/(landing)/downloads/components/DownloadButtons.tsx`, `app/[locale]/(landing)/downloads/sections/DownloadContent.module.css`, `app/[locale]/(landing)/downloads/sections/DownloadContent.tsx`
- Modify: `app/[locale]/(landing)/pricing/payg/page.tsx`, `app/[locale]/(landing)/pricing/payg/utils/payg.config.ts`, `app/[locale]/(landing)/pricing/payg/sections/HeroSection.tsx`, `app/[locale]/(landing)/pricing/payg/sections/CalculatorSection.tsx`, `app/[locale]/(landing)/pricing/payg/sections/CTASection.tsx`
- Modify: `app/[locale]/(landing)/products/aiproxy/sections/HeroSection.tsx`, `app/[locale]/(landing)/products/aiproxy/sections/CTASection.tsx`
- Modify: `app/[locale]/(landing)/blog/sections/HotAndSubscribeSection.tsx`
- Modify: `libs/seo/site.test.ts`

- [ ] **Step 1: Update & add failing assertions in `libs/seo/site.test.ts` for Blog in Navbar/Footer, zero `sealos.io` in Footer/BlogSidebar, pricing ¥10 + CTAs, aiproxy API Key CTAs, homepage title/hreflang/Web Console CTA, and removed dead blog subscribe form**
- [ ] **Step 2: Run `libs/seo/site.test.ts` to watch RED**
- [ ] **Step 3: Implement IA, copy, CTA, and semantic `alt` updates across the listed files**
- [ ] **Step 4: Run `pnpm test:appstore` to verify GREEN**
- [ ] **Step 5: Commit Task 3**

---

### Task 4: HTML Weight Compression on `/products/aiproxy` & `/products/app-store`

**Files:**
- Modify: `libs/aiproxy/types.ts`, `app/[locale]/(landing)/products/aiproxy/page.tsx`, `app/[locale]/(landing)/products/aiproxy/sections/ModelsSection.tsx`
- Modify: `libs/appstore/types.ts`, `app/[locale]/(landing)/products/app-store/page.tsx`, `app/[locale]/(landing)/products/app-store/sections/AppStoreSearchExperience.tsx`, `app/[locale]/(landing)/products/app-store/sections/TemplatesSectionClient.tsx`
- Create: `libs/aiproxy/projection.test.ts` (or compact projection helper test)

- [ ] **Step 1: Write failing unit tests for compact model/template projection helpers and initial page slice sizing**
- [ ] **Step 2: Run tests to watch RED**
- [ ] **Step 3: Implement compact RSC prop projection, paginated initial SSR rows in `ModelsSection` (20 rows initial + "加载更多" / "显示全部", full 250-model client search/filter/sort), compact `AppStoreListItem` projection, top-50 JSON-LD `ItemList`, and accurate template count copy**
- [ ] **Step 4: Run unit tests + `pnpm typecheck` + `pnpm lint:check` to verify GREEN**
- [ ] **Step 5: Commit Task 4**

---

### Task 5: Full Verification Suite, `pnpm build`, Local Production Server `curl` Audit, Whole-Branch Review & PR to `v1`

- [ ] **Step 1: Run full CI check suite**
  - `pnpm test:content`
  - `pnpm test:appstore`
  - `pnpm test:acquisition`
  - `pnpm test:blog-migration`
  - `pnpm test:db`, `pnpm test:blog`, `pnpm test:showcase` (verify DB-backed or unit tests)
  - `pnpm typecheck`
  - `pnpm lint:check`
  - `pnpm build`
- [ ] **Step 2: Boot built production server locally with mock runtime verification env vars and run `curl` checks**
  - Verify `Cache-Control` (no `no-store`) and `x-nextjs-cache: MISS -> HIT` on `/`, `/pricing/payg`, `/products/aiproxy`, `/products/app-store`, `/docs`
  - Verify runtime `GSC_VERIFICATION`, `BING_VERIFICATION`, `BAIDU_VERIFICATION`, `CLARITY_PROJECT_ID` appear in rendered HTML
  - Verify HTTP 301 redirects on `/rss.xml`, `/pricing`, `/templates`, `/app-store`, `/aiproxy`, `/devbox`, `/en/pricing`
  - Verify `/blog/rss.xml` & `/llms.txt` return 503 (`no-store`) when blog S3 is unconfigured/failing, and return valid 200 XML/text against a local stub S3 server
  - Measure rendered HTML byte sizes for `/products/aiproxy` (<300 KB) and `/products/app-store` (<350 KB)
- [ ] **Step 3: Fresh whole-branch code review (`git diff origin/v1...HEAD`) via subagent, address any Critical/Important findings via TDD**
- [ ] **Step 4: Push `feat/sealos-cn-seo-cro-p0` and open PR targeting `v1`**
