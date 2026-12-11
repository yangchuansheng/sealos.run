# CRO UI Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the user's manual UI review corrections to the merged CRO site without deploying or changing unrelated pages.

**Architecture:** Restore the products hero from the pre-PR-B implementation, reuse the existing homepage `DownloadButtons` on the downloads desktop branch, remove only the requested nodes, and extract the solutions form schema into a pure colocated module for contract tests.

**Tech Stack:** Next.js 16 App Router, React, TypeScript, Zod, Tailwind v4/CSS modules, Biome, Node 24.

**Spec:** `docs/superpowers/specs/2026-12-11-cro-ui-review-fixes-design.md`

## Global Constraints

- Solid primary CTAs remain black `#171717` with black hover/active states.
- Exact reward copy remains `首次下载登录并完成实名，赠 ¥10 余额` wherever a download CTA remains.
- Homepage dual Mac/Windows behavior from #132 remains intact.
- No production build/deploy; no changes to #130, locale routing, or `/en/*` redirects.
- No new fallback/default values.
- Do not stage or delete `.claude/launch.json`, `examples/`, `public/vibegame-mock/`, or `work/`.

## Review Focus

- Removing navbar CTAs must not remove contact, console, product links, focus trapping, or mobile drawer behavior.
- Restoring the products hero must not change the homepage `DownloadContent` or the products bottom CTA.
- Reusing `DownloadButtons` on `/downloads` must preserve SSR neutral selection, mobile guidance, analytics labels, disabled states, and the all-installers jump.
- The solutions form must omit blank scenario text, send entered text trimmed, and never reintroduce an enum/default.
- The modal logo must use the canonical header asset without importing the async translated server `Logo` component into a client component.

---

### Task 1: Canonical modal logo and navbar CTA removal

**Files:**
- Modify: `libs/components/WebConsoleInterceptModal.tsx:1-42,297-300`
- Modify: `libs/components/Navbar/index.tsx:10-53`
- Modify: `libs/components/Navbar/NavbarActions.tsx:17-36,88-104`
- Modify: `libs/components/Navbar/NavbarMobileNav.tsx:38-87,168-176,219-234`
- Test: `libs/seo/site.test.ts:3301-3511`

**Interfaces:**
- Consumes: canonical `@/assets/sealos.svg` asset already used by `libs/components/Logo.tsx`.
- Produces: no navbar download props/constants; modal renders `<Image src={SealosLogoImage} alt='Sealos' ... />`.

- [ ] **Step 1: Update failing source-contract assertions**

In `libs/seo/site.test.ts`, update the `PR-A shell unification...` test:
- Assert `navbarSource` does not define `downloadHref`/`downloadLabel`.
- Assert `navbarActionsSource` and `navbarMobileSource` do not contain `navbar_download`, `navbar_mobile_header_download`, `navbar_mobile_drawer_download`, or the reward card.
- Replace the `SealosMiniMark` freeze assertion with assertions that the modal imports `@/assets/sealos.svg`, renders it with `next/image`, and no longer defines `SealosMiniMark`.

- [ ] **Step 2: Run the targeted test and verify it fails**

```bash
mise exec node@24.22.3 -- node --test --test-name-pattern='PR-A shell unification' libs/seo/site.test.ts
```

Expected: FAIL on the old navbar CTA and old modal mark assertions.

- [ ] **Step 3: Implement the logo and navbar changes**

- Import `Image` and `SealosLogoImage` in the modal; delete `SealosMiniMark`; render the canonical image at the existing size/classes.
- Delete the desktop download `NavigationMenuItem`.
- Delete the mobile header download `Link` and drawer promo card.
- Remove `downloadHref`/`downloadLabel` props, constants, and prop wiring.

- [ ] **Step 4: Run the targeted test and verify it passes**

```bash
mise exec node@24.22.3 -- node --test --test-name-pattern='PR-A shell unification' libs/seo/site.test.ts
```

Expected: PASS.

- [ ] **Step 5: Checkpoint the diff**

Review `git diff --check` and `git diff --stat`. Do not commit unless the user explicitly asks.

### Task 2: Restore the pre-PR-B products hero

**Files:**
- Modify: `app/[locale]/(landing)/(home)/sections/HeroSection.tsx:1-134`
- Modify: `app/[locale]/(landing)/products/page.tsx:1-14,116-126`
- Test: `libs/seo/site.test.ts:1241-1341,3788-3813`

**Interfaces:**
- Consumes: `DownloadButtons`, `LandingOutlineButton`, `HeroBg`, `DesktopDownloads`, `appDownloadsEnabled`, `getDesktopDownloads`, `Config.components.navbar.webConsoleLink`.
- Produces: `HeroSection({ downloads, enabled, webConsoleHref, consoleTrackLabel })` with `DownloadButtons showReward align='start'` and the console action.

- [ ] **Step 1: Update failing source-contract assertions**

In `libs/seo/site.test.ts`:
- Change the products hero assertions to require `<DownloadButtons`, `showReward`, `免费体验控制台`, and no `PRODUCT_MATRIX`.
- Assert `productsPage` is async, fetches `getDesktopDownloads()`, and passes `Config.components.navbar.webConsoleLink` with `products_hero_console`.
- Keep the products bottom CTA `/downloads?from=/products` assertion.
- Remove `(home)/sections/HeroSection.tsx` from the direct `bg-[#171717]` file list; the shared `DownloadButtons` black contract is already tested.

- [ ] **Step 2: Run targeted tests and verify they fail**

```bash
mise exec node@24.22.3 -- node --test --test-name-pattern='P1 blog, product, solutions' libs/seo/site.test.ts
mise exec node@24.22.3 -- node --test --test-name-pattern='PR-B primary CTAs use black' libs/seo/site.test.ts
```

Expected: FAIL on the old product-matrix/no-DownloadButtons contract.

- [ ] **Step 3: Restore the hero and route wiring**

- Restore `HeroSection.tsx` from `041d498`, adding `showReward` to `DownloadButtons`.
- In `products/page.tsx`, restore the download/config imports, make the page async, fetch downloads, and pass the hero props. Leave later unrelated sections and the bottom CTA unchanged.

- [ ] **Step 4: Run targeted tests and verify they pass**

```bash
mise exec node@24.22.3 -- node --test --test-name-pattern='P1 blog, product, solutions' libs/seo/site.test.ts
mise exec node@24.22.3 -- node --test --test-name-pattern='PR-B primary CTAs use black' libs/seo/site.test.ts
```

Expected: PASS.

- [ ] **Step 5: Checkpoint the diff**

Review `git diff --check` and `git diff --stat`. Do not commit unless the user explicitly asks.

### Task 3: Align downloads desktop actions with homepage

**Files:**
- Modify: `app/[locale]/(landing)/downloads/components/DownloadButtons.tsx:62-72,315-328,359-369`
- Modify: `app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx:740-935,1006-1014`
- Modify: `app/[locale]/(landing)/downloads/sections/DownloadContent.module.css:234-256`
- Test: `libs/seo/site.test.ts:2039-2059,2571-2768,2888-2912,3605-3654,3675-3777`

**Interfaces:**
- Consumes: existing `DownloadButtons` and `DesktopDownloads`.
- Produces: required `trackLabelPrefix: string`; `/downloads` passes `downloads_hero`, the homepage download section passes `download_btn`, and the products hero passes `products_hero`.

- [ ] **Step 1: Add failing behavior/source assertions**

In `libs/seo/site.test.ts`:
- Render `DownloadButtons` with `trackLabelPrefix='downloads_hero'` and assert the Mac menu/Windows labels are `downloads_hero_mac_arm64`, `downloads_hero_mac_x64`, and `downloads_hero_windows`.
- Assert `DownloadsPlatformCards` source uses `<DownloadButtons` in both detected desktop branches, no longer defines/uses `MacChipMenu`, and does not render the standalone reward pill for detected desktop.
- Keep the neutral SSR and disabled-state assertions unchanged.

- [ ] **Step 2: Run targeted tests and verify they fail**

```bash
mise exec node@24.22.3 -- node --test --test-name-pattern='Fast Pack 1A' libs/seo/site.test.ts
mise exec node@24.22.3 -- node --test --test-name-pattern='standalone /downloads page' libs/seo/site.test.ts
```

Expected: FAIL on missing prefix support and old desktop branch.

- [ ] **Step 3: Implement shared desktop actions**

- Add required `trackLabelPrefix` to `DownloadButtons`; use it for the three installer labels and pass explicit values from every caller.
- Replace the detected Mac/Windows CTA blocks with `DownloadButtons downloads={releaseInfo.downloads} enabled={enabled} showReward trackLabelPrefix='downloads_hero'`.
- Remove `MacChipMenu` and unused chip-state/helpers.
- Keep the all-installers button under both desktop branches.
- Render the existing standalone reward pill only when neither detected desktop branch is active.
- Keep `.page .downloadReward` and `.page .downloadRewardAmount` selectors alongside the unscoped selectors so homepage specificity is preserved while `/downloads` still receives the styles.

- [ ] **Step 4: Run targeted tests and verify they pass**

```bash
mise exec node@24.22.3 -- node --test --test-name-pattern='Fast Pack 1A' libs/seo/site.test.ts
mise exec node@24.22.3 -- node --test --test-name-pattern='standalone /downloads page' libs/seo/site.test.ts
```

Expected: PASS.

- [ ] **Step 5: Checkpoint the diff**

Review `git diff --check` and `git diff --stat`. Do not commit unless the user explicitly asks.

### Task 4: Remove request badges and private-cloud hero download group

**Files:**
- Modify: `app/[locale]/(landing)/products/app-store/sections/RequestSection.tsx:5,53-65,223-232`
- Modify: `app/[locale]/(landing)/private-cloud/sections/HeroSection.tsx:6,49-56,66`
- Test: `libs/seo/site.test.ts:942-1120,2876-3777`

**Interfaces:**
- Consumes: existing request form and private-cloud consultation/docs actions.
- Produces: no request badges; no private-cloud hero download link or reward paragraph.

- [ ] **Step 1: Update failing assertions**

- In the private-cloud test, assert the hero still has consultation/docs but no `/downloads?from=/private-cloud` and no reward copy; keep the bottom CTA assertions.
- In the app-store request assertions, assert `自动生成部署模板`, `24 小时内上线`, and `FeaturePill` are absent while the form remains.

- [ ] **Step 2: Run targeted tests and verify they fail**

```bash
mise exec node@24.22.3 -- node --test --test-name-pattern='100x multi-engine SEO P0' libs/seo/site.test.ts
mise exec node@24.22.3 -- node --test --test-name-pattern='Fast Pack 1A' libs/seo/site.test.ts
```

Expected: FAIL on the old hero download and badges.

- [ ] **Step 3: Remove the requested nodes**

- Delete the two badge icons, `FeaturePill`, and the badge wrapper.
- Delete the private-cloud hero download `Link`, its tracking/URL, and the reward paragraph; remove the now-unused `Link` import.

- [ ] **Step 4: Run targeted tests and verify they pass**

```bash
mise exec node@24.22.3 -- node --test --test-name-pattern='100x multi-engine SEO P0' libs/seo/site.test.ts
mise exec node@24.22.3 -- node --test --test-name-pattern='Fast Pack 1A' libs/seo/site.test.ts
```

Expected: PASS.

- [ ] **Step 5: Checkpoint the diff**

Review `git diff --check` and `git diff --stat`. Do not commit unless the user explicitly asks.

### Task 5: Simplify solutions lead form and payload

**Files:**
- Create: `app/[locale]/(landing)/solutions/contact-form.ts`
- Create: `app/[locale]/(landing)/solutions/contact-form.test.ts`
- Modify: `app/[locale]/(landing)/solutions/components/SolutionsLeadDialog.tsx:1-141,320-421`
- Modify: `libs/seo/site.test.ts:3301-3488`
- Modify: `package.json:26` to include `app/**/contact-form.test.ts` in `test:appstore`.

**Interfaces:**
- Produces: `contactFormInputSchema`, `contactFormSchema`, `submitContactFormRequestSchema`, `buildContactFormRequestBody`, and exported form types.
- Required payload fields remain `companyName`, numeric `serverCount`, `contactName`, `contactTel`, `contactDate`; optional `scenario` is free text and omitted when blank.

- [ ] **Step 1: Write failing schema/payload tests**

Create `contact-form.test.ts` covering:
- Valid required fields with blank scenario parse successfully and `buildContactFormRequestBody` omits `scenario`.
- Valid required fields with `'  需要 GPU 调度  '` send `scenario: '需要 GPU 调度'`.
- Missing company/name/phone/server count fails.
- Non-integer or out-of-range server count fails.
- Scenario over 127 characters fails.
- Request schema accepts the optional string and rejects the old enum-only assumption.

- [ ] **Step 2: Run the new test and verify it fails**

```bash
mise exec node@24.22.3 -- node --test 'app/[locale]/(landing)/solutions/contact-form.test.ts'
```

Expected: FAIL because the module does not exist yet.

- [ ] **Step 3: Extract and implement the form contract**

- Move the Zod schemas, types, initial values, and request builder into `contact-form.ts`.
- Change `scenario` to optional trimmed free text with max 127; remove all enum options/defaults.
- Conditionally include `scenario` only when non-empty.
- Import the contract into `SolutionsLeadDialog`.

- [ ] **Step 4: Update the dialog UI and source assertions**

- Change the cluster label to `集群规模（机器数量）`.
- Replace the select with `场景描述（选填）` free-text `Input`.
- Remove select imports/options/enum error mapping.
- Update `site.test.ts` to require the four required controls plus optional scenario input and to reject `Select`/`scenarioOptions`.

- [ ] **Step 5: Run the new test and targeted source test; verify they pass**

```bash
mise exec node@24.22.3 -- node --test 'app/[locale]/(landing)/solutions/contact-form.test.ts'
mise exec node@24.22.3 -- node --test --test-name-pattern='PR-A shell unification' libs/seo/site.test.ts
```

Expected: PASS.

- [ ] **Step 6: Checkpoint the diff**

Review `git diff --check` and `git diff --stat`. Do not commit unless the user explicitly asks.

### Task 6: Full verification and review

**Files:**
- No product changes unless verification finds a defect.

- [ ] **Step 1: Run all quality gates**

```bash
mise exec node@24.22.3 -- pnpm typecheck
mise exec node@24.22.3 -- pnpm lint:check
mise exec node@24.22.3 -- pnpm format:check
mise exec node@24.22.3 -- pnpm test:appstore
mise exec node@24.22.3 -- pnpm test:acquisition
mise exec node@24.22.3 -- pnpm test:blog
mise exec node@24.22.3 -- pnpm test:showcase
mise exec node@24.22.3 -- pnpm test:content
mise exec node@24.22.3 -- pnpm build
```

- [ ] **Step 2: Restore standalone preview assets and verify HTTP 200**

Copy `.next/static` and `public` into the nested standalone root after the build, then verify `/`, `/products`, `/downloads`, `/products/app-store`, `/private-cloud`, and `/solutions` plus CSS assets.

- [ ] **Step 3: Run desktop/mobile browser checks**

Verify canonical modal logo, no navbar download CTA, restored products hero, aligned downloads dual buttons, no request badges, no private-cloud hero download, simplified form fields, black CTAs, and exact reward copy. Capture updated screenshots.

- [ ] **Step 4: Run independent adversarial review**

Use a Workflow with correctness, regression, test-integrity, UX/copy, and constraints reviewers. Fix all Blocker/Major findings and rerun affected gates.

- [ ] **Step 5: Report**

Provide the working-tree diff summary, test/build results, browser evidence, screenshot paths, and explicit confirmation that nothing was committed or deployed unless the user asks.
