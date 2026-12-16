# Vibe Game Kill Switch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a reversible `VIBEGAME_ENABLED` switch that hides the Vibe Game navigation entry, removes it from the runtime sitemap, and returns 404 for every Vibe Game page and API without deleting data.

**Architecture:** Treat only the exact value `0` as disabled; unset and `1` preserve current behavior. Enforce page/API denial in `proxy.ts` through a pure route guard so requests stop before layouts, database reads, or route handlers run. Because navigation and the prebuilt sitemap are otherwise static, read the flag at runtime through a server action for the client navigation and filter the prebuilt sitemap XML inside the existing sitemap proxy. The navigation link intentionally starts hidden in SSR/first paint and appears after the runtime status action when enabled; this keeps the switch runtime-reversible on prerendered pages at the cost of hydration-time appearance and no raw-HTML internal link while enabled.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Node `node:test`, existing Biome checks.

**Spec:** https://github.com/labring/sealos.run/issues/161

## Global Constraints

- Unset `VIBEGAME_ENABLED` preserves current behavior; only `0` disables.
- Existing `VIBEGAME_PLAY_ENABLED`, `VIBEGAME_VOTING_DISABLED`, and `VIBEGAME_SYNC_ENABLED` semantics remain unchanged.
- No Feishu, PostgreSQL, or object-storage data is deleted or modified.
- No fallback behavior is added; a failed navigation-status read remains hidden rather than exposing a disabled contest.
- Do not change locale routing, frozen `/en/*` redirects, CTAs, or visible copy.
- Work only on branch `feat/vibegame-kill-switch` from `origin/v1` at `5601d7c2`.

## Review Focus

- Runtime env changes must affect already-built static HTML navigation and sitemap output; tests must exercise the runtime paths rather than only build-time helpers.
- `/zh/vibegame` and nested detail/play URLs must be denied along with unprefixed URLs.
- Every current and future `/api/vibegame/**` route must be denied before authentication or infrastructure access.
- Re-enabling must restore the sitemap entry; therefore the prebuilt sitemap keeps the entry and runtime filtering only removes it.
- Unrelated paths must remain untouched when the switch is disabled.

---

### Task 1: Feature flag and route guard

**Files:**
- Modify: `libs/vibegame/config.ts`
- Create: `libs/vibegame/route-guard.ts`
- Create: `libs/vibegame/route-guard.test.ts`
- Modify: `libs/vibegame/config.test.ts`
- Modify: `proxy.ts`
- Modify: `libs/seo/site.test.ts`

**Interfaces:**
- Produces: `isVibegameEnabled(env?: Record<string, string | undefined>): boolean`
- Produces: `createVibegameKillSwitchResponse(pathname: string, env?: Record<string, string | undefined>): Response | null`

- [ ] **Step 1: Add failing flag tests**

Add `isVibegameEnabled` coverage asserting unset, `1`, `''`, and `false` remain enabled while `0` is disabled.

- [ ] **Step 2: Add failing route-guard tests**

Assert disabled returns 404 with `Cache-Control: no-store` for `/vibegame`, `/vibegame/rec1`, `/vibegame/play/rec1`, `/zh/vibegame`, `/api/vibegame`, and `/api/vibegame/games`; include percent-encoded, repeated-slash, backslash, and ASCII-control/space variants; assert enabled and unrelated paths return `null`.

- [ ] **Step 3: Run tests and verify RED**

Run: `mise exec node@24.22.3 -- node --test libs/vibegame/config.test.ts libs/vibegame/route-guard.test.ts`

Expected: FAIL because the new exports do not exist.

- [ ] **Step 4: Implement the flag and pure route guard**

Return `env['VIBEGAME_ENABLED'] !== '0'`. The guard recognizes unprefixed and `/zh` Vibe Game pages plus `/api/vibegame` and its descendants.

- [ ] **Step 5: Wire the guard into proxy and extend the matcher**

Call the guard before sitemap and locale handling. Add `/api/vibegame/:path*` to the proxy matcher. Update the existing source contract test to require the guard call, API matcher, and navigation feature marker.

- [ ] **Step 6: Run tests and verify GREEN**

Run: `mise exec node@24.22.3 -- node --test libs/vibegame/config.test.ts libs/vibegame/route-guard.test.ts libs/seo/site.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add libs/vibegame/config.ts libs/vibegame/config.test.ts libs/vibegame/route-guard.ts libs/vibegame/route-guard.test.ts proxy.ts libs/seo/site.test.ts
git commit -m "feat(vibegame): guard public routes with kill switch"
```

### Task 2: Runtime navigation visibility

**Files:**
- Create: `libs/vibegame/actions.ts`
- Create: `libs/components/Navbar/nav-links.ts
- Create: `libs/components/Navbar/nav-links.test.ts
- Create: `libs/components/Navbar/use-vibegame-nav-enabled.ts
- Modify: `libs/config.tsx`
- Modify: `libs/components/Navbar/NavbarClient.tsx
- Modify: `libs/components/Navbar/NavbarMobileNav.tsx

**Interfaces:**
- Produces: `readVibegameNavEnabled(): Promise<boolean>` server action.
- Produces: `filterNavLinks<T extends { href: string; feature?: 'vibegame' }>(links: readonly T[], vibegameEnabled: boolean): T[]`
- Produces: `useVibegameNavEnabled(): boolean`

- [ ] **Step 1: Add failing navigation filter tests**

Assert disabled removes only links marked `feature: 'vibegame'`, enabled keeps them, and unmarked links always remain.

- [ ] **Step 2: Run tests and verify RED**

Run: `mise exec node@24.22.3 -- node --test libs/components/Navbar/nav-links.test.ts`

Expected: FAIL because the helper does not exist.

- [ ] **Step 3: Implement runtime status action, hook, and filter**

The server action reads `isVibegameEnabled()` at request time. The client hook starts hidden, calls the action once per page load, and remains hidden if the read fails. Both desktop and mobile navigation filter through the shared pure helper.

- [ ] **Step 4: Mark the configured Vibe Game link and use filtered links**

Add `feature: 'vibegame'` to the existing Config entry. Use the filtered list for desktop links, active-state matching, mobile menu links, and panel lookup.

- [ ] **Step 5: Run tests and verify GREEN**

Run: `mise exec node@24.22.3 -- node --test libs/components/Navbar/nav-links.test.ts libs/seo/site.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add libs/vibegame/actions.ts libs/components/Navbar/nav-links.ts libs/components/Navbar/nav-links.test.ts libs/components/Navbar/use-vibegame-nav-enabled.ts libs/config.tsx libs/components/Navbar/NavbarClient.tsx libs/components/Navbar/NavbarMobileNav.tsx
git commit -m "feat(vibegame): hide navigation at runtime"
```

### Task 3: Runtime sitemap filtering

**Files:**
- Modify: `libs/seo/sitemap.ts`
- Modify: `libs/seo/sitemap-proxy.ts`
- Modify: `libs/seo/sitemap.test.ts`

**Interfaces:**
- Produces: `removeVibegameSitemapEntry(xml: string): string`
- Extends: `SitemapProxyDeps` with optional `vibegameEnabled?: boolean`.

- [ ] **Step 1: Add failing sitemap tests**

Assert the XML helper removes `/vibegame` and `/zh/vibegame` blocks while preserving unrelated URLs. Assert the sitemap proxy omits the entry and uses `no-store` when disabled, and preserves the entry and existing cache policy when enabled.

- [ ] **Step 2: Run tests and verify RED**

Run: `mise exec node@24.22.3 -- node --test libs/seo/sitemap.test.ts`

Expected: FAIL because the helper and proxy option do not exist.

- [ ] **Step 3: Implement XML filtering and runtime proxy behavior**

Keep the prebuilt sitemap unchanged so re-enabling restores the entry. Filter only the served XML when disabled, compute Last-Modified from the filtered body, and disable caching for the disabled response.

- [ ] **Step 4: Run tests and verify GREEN**

Run: `mise exec node@24.22.3 -- node --test libs/seo/sitemap.test.ts libs/seo/site.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add libs/seo/sitemap.ts libs/seo/sitemap-proxy.ts libs/seo/sitemap.test.ts
git commit -m "feat(vibegame): remove disabled contest from sitemap"
```

### Task 4: Document and verify the switch

**Files:**
- Modify: `.env.example`
- Modify: `docs/superpowers/plans/2026-12-16-vibegame-kill-switch.md`

- [ ] **Step 1: Document `VIBEGAME_ENABLED`**

State that unset or `1` keeps the contest visible, `0` hides navigation, sitemap, pages, and APIs, and no data is deleted.

- [ ] **Step 2: Run focused tests**

Run: `mise exec node@24.22.3 -- node --test libs/vibegame/config.test.ts libs/vibegame/route-guard.test.ts libs/components/Navbar/nav-links.test.ts libs/seo/sitemap.test.ts libs/seo/site.test.ts`

Expected: PASS.

- [ ] **Step 3: Run project checks**

Run `mise exec node@24.22.3 -- pnpm typecheck`, `mise exec node@24.22.3 -- pnpm test:vibegame`, `mise exec node@24.22.3 -- pnpm test:appstore`, `mise exec node@24.22.3 -- pnpm lint:check`, and `mise exec node@24.22.3 -- pnpm format:check`.

- [ ] **Step 4: Run production build**

Run: `HTTPS_PROXY=http://127.0.0.1:7890 HTTP_PROXY=http://127.0.0.1:7890 mise exec node@24.22.3 -- pnpm build`

Expected: exit 0.

- [ ] **Step 5: Verify disabled and enabled behavior in the browser preview**

Start the app with `VIBEGAME_ENABLED=0`, confirm the navbar entry is absent, `/vibegame`, detail/play URLs, API paths, and sitemap exclude the contest. Restart with `VIBEGAME_ENABLED=1`, confirm the navbar and sitemap entry return and pages/APIs are reachable subject to their existing flags.

- [ ] **Step 6: Commit documentation**

```bash
git add .env.example docs/superpowers/plans/2026-12-16-vibegame-kill-switch.md
git commit -m "docs(vibegame): document total kill switch"
```
