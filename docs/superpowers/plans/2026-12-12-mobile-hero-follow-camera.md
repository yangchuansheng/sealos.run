# Mobile Hero Auto-Follow Camera Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the phone-only compact `HeroDemo` composition with a readable auto-follow viewport into the existing wide demo, with temporary horizontal drag override, while leaving desktop unchanged.

**Architecture:** Keep the 1180×768 `Stage` at 1:1 inside a mobile-only clipped viewport. A pure helper selects story targets and clamps camera translation; `HeroScene` reports measured target centers; `HeroDemo` owns the viewport, camera, pointer, and keyboard behavior.

**Tech Stack:** Next.js 16, React 19, TypeScript, CSS Modules, Node test runner, existing `stageshow` kit.

**Spec:** `docs/superpowers/specs/2026-12-12-mobile-hero-follow-camera-design.md`

## Global Constraints

- Apply to both homepage and `/downloads`; both use the same `HeroDemo`.
- Desktop behavior and visuals must remain unchanged.
- Do not modify `libs/stageshow/kit/*`.
- Do not add fallback, retry, or degradation behavior.
- Preserve native vertical page scrolling on touch devices.
- No visible instructional copy.
- Use the existing demo story and timing.

## Review Focus

- A vertical thumb swipe must scroll the page, not pan or trap the demo.
- Camera target measurement must not flash the top-left of the wide scene before the first measured focus.
- Resize and orientation changes must keep the current story target framed.
- Reduced motion must disable transitions and frame the poster without breaking manual panning.
- Desktop and tablet widths at or above 640px must retain the existing full-window presentation.

---

### Task 1: Add pure camera helpers and failing tests

**Files:**
- Create: `app/[locale]/(landing)/downloads/components/HeroDemo/hero-camera.ts`
- Create: `app/[locale]/(landing)/downloads/components/HeroDemo/hero-camera.test.ts`
- Modify: `package.json:26`

**Interfaces:**
- Produces:
  - `HERO_SCENE_SIZE = { width: 1180, height: 768 }`
  - `type HeroCameraTarget = 'draft' | 'ask' | 'conversation' | 'pg' | 'redis' | 'app' | 'address'`
  - `type HeroCameraStory = { view: 'new' | 'session'; asked: boolean; app: number; pg: number; redis: number; done: boolean }`
  - `type HeroCameraPoint = { x: number; y: number }`
  - `type HeroCameraRect = { x: number; y: number; width: number; height: number }`
  - `type HeroCameraSize = { width: number; height: number }`
  - `getHeroCameraTarget(story: HeroCameraStory): HeroCameraTarget`
  - `getHeroCameraFocusPoint(rect: HeroCameraRect, target: HeroCameraTarget): HeroCameraPoint`
  - `getHeroCameraTranslation(focus: HeroCameraPoint, viewport: HeroCameraSize, scene?: HeroCameraSize): HeroCameraPoint`
  - `getHeroDragTranslation(origin: HeroCameraPoint, delta: HeroCameraPoint, viewport: HeroCameraSize, scene?: HeroCameraSize): HeroCameraPoint`
  - `getHeroDragAxis(dx: number, dy: number): 'horizontal' | 'vertical' | null`

- [ ] **Step 1: Write failing tests**

Create `hero-camera.test.ts` using `node:test` and `node:assert/strict`. Cover:

Evaluate `getHeroCameraTarget` in this exact precedence order:

- `new` → `draft`.
- `done` → `address`.
- `app >= 2` → `app` (the card enters at `app: 1`, but the camera holds the conversation until building starts).
- `redis > 0` → `redis`.
- `pg > 0` → `pg`.
- `session` before the message lands → `ask`.
- Otherwise → `conversation`.

`getHeroCameraFocusPoint` uses a left-biased fraction for `draft` so the typed sentence stays visible, and centers every other target.
- A center-focus translation centers the target when the viewport can move in both directions.
- Translation clamps at all four scene edges.
- Drag translation clamps at all four scene edges.
- Drag intent returns `null` below 8px, `horizontal` when horizontal movement dominates, and `vertical` when vertical movement dominates.

- [ ] **Step 2: Run tests and verify RED**

Run:

```bash
mise exec node@24.22.3 -- node --test 'app/[locale]/(landing)/downloads/components/HeroDemo/hero-camera.test.ts'
```

Expected: FAIL because `hero-camera.ts` does not exist.

- [ ] **Step 3: Implement the pure helpers**

Create `hero-camera.ts` with the exact interfaces above. Use a local `clamp` helper and no browser APIs.

- [ ] **Step 4: Run tests and verify GREEN**

Run the same test command. Expected: all tests pass.

- [ ] **Step 5: Register the test in CI**

Add `'app/**/hero-camera.test.ts'` to the `test:appstore` script in `package.json`.

- [ ] **Step 6: Commit**

```bash
git add 'app/[locale]/(landing)/downloads/components/HeroDemo/hero-camera.ts' 'app/[locale]/(landing)/downloads/components/HeroDemo/hero-camera.test.ts' package.json
git commit -m "test(downloads): add mobile hero camera helpers"
```

---

### Task 2: Report story focus from inside the Stage

**Files:**
- Modify: `app/[locale]/(landing)/downloads/components/HeroDemo/HeroScene.tsx`

**Interfaces:**
- Consumes: `getHeroCameraTarget`, `HeroCameraTarget`, `HeroCameraPoint` from `hero-camera.ts`.
- Produces: `HeroScene({ onCameraFocus }: { onCameraFocus?: (focus: { target: HeroCameraTarget; x: number; y: number }) => void })`.

- [ ] **Step 1: Add failing source contracts**

Add assertions to `hero-camera.test.ts` that read `HeroScene.tsx` and `hero-demo.css` and require:

- `data-target="conversation"` on the conversation pane.
- `ServiceNode` accepts an optional `target` prop and renders it as `data-target`.
- `Canvas` passes `app`, `pg`, and `redis` targets to the three service nodes.
- A `CameraFocus` reporter that calls `getHeroCameraTarget` and `getHeroCameraFocusPoint`.
- Empty measured rects are ignored.
- `HeroScene` accepts and forwards `onCameraFocus`.
- `composerOnScreen()` checks the draft's scripted click point (20% on mobile, 42% on desktop) against both the browser window and `.shd-host` bounds.

Run the test file and verify the new assertions fail.

- [ ] **Step 2: Add target anchors**

Add `data-target='conversation'` to `.shd-chat`. Add an optional `target` prop to `ServiceNode`, render it as `data-target`, and pass `app`, `pg`, and `redis` from `Canvas`.

- [ ] **Step 3: Implement the focus reporter**

Import `useLayoutEffect` and the camera helpers. Add a `CameraFocus` component inside `HeroScene.tsx` that:

- Selects the target with `getHeroCameraTarget(s)`.
- Reads `rect(target)`.
- Ignores zero-width or zero-height rects.
- Calls `getHeroCameraFocusPoint` and passes the target name and measured point to `onCameraFocus`.

Also update `composerOnScreen()` to require the draft's scripted click point to be fully inside the visible `.shd-host` bounds and browser window. Use 20% width on mobile and 42% on desktop, and make the script click the same fraction. Do not check the send button: the draft-focused opening shot intentionally leaves it offscreen.

Render it from `Scene`, and pass the optional callback from `HeroScene` through `Scene`.

- [ ] **Step 4: Run tests and verify GREEN**

Run the test file. Expected: all helper and source-contract tests pass.

- [ ] **Step 5: Commit**

```bash
git add 'app/[locale]/(landing)/downloads/components/HeroDemo/HeroScene.tsx' 'app/[locale]/(landing)/downloads/components/HeroDemo/hero-demo.css' 'app/[locale]/(landing)/downloads/components/HeroDemo/hero-camera.test.ts'
git commit -m "feat(downloads): report mobile hero camera targets"
```

---

### Task 3: Implement the mobile viewport and input behavior

**Files:**
- Modify: `app/[locale]/(landing)/downloads/components/HeroDemo/HeroDemo.tsx`
- Modify: `app/[locale]/(landing)/downloads/components/HeroDemo/HeroDemo.module.css`

**Interfaces:**
- Consumes: camera helpers and `HeroScene`'s `onCameraFocus`.
- Produces: mobile-only clipped viewport, automatic transform, pointer drag override, keyboard panning, accessible region semantics.

- [ ] **Step 1: Add failing source contracts**

Extend `hero-camera.test.ts` to require:

- `HeroDemo.tsx` imports the camera helpers.
- `HeroDemo.tsx` uses `role="group"` for the accessible mobile pan target.
- A `ResizeObserver` updates viewport size.
- A `matchMedia('(max-width: 639px)')` gate enables mobile behavior.
- Pointer handlers call `setPointerCapture`, handle `pointercancel`, and use `getHeroDragAxis`.
- Keyboard handlers support arrows and `Home`.
- `HeroDemo.module.css` contains a `@media (width < 640px)` block with `overflow: hidden`, `touch-action: pan-y pinch-zoom`, an 1180×768 frame, and a transform using CSS variables.
- Reduced-motion CSS disables the transform transition.

Run the test file and verify RED.

- [ ] **Step 2: Implement viewport and camera state**

Refactor `HeroDemo.tsx` to:

- Measure the host with `ResizeObserver`.
- Track the mobile breakpoint with `matchMedia`.
- Store the latest measured focus and optional manual translation.
- Compute automatic translation with `getHeroCameraTranslation`.
- Pass `onCameraFocus` to `HeroScene`.
- Expose `data-camera-target` for browser verification.
- Keep the host width fluid (`min(1180px, 100%)`) so 320px screens do not overflow.

- [ ] **Step 3: Implement pointer and keyboard input**

Add:

- `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`, and `onLostPointerCapture`.
- Horizontal-intent gating with `getHeroDragAxis`.
- Bounded manual translation with `getHeroDragTranslation`.
- Release back to the current automatic target.
- Arrow-key panning on all four directions and `Home` reset, with `preventDefault()` only for ArrowLeft, ArrowRight, ArrowUp, ArrowDown, and Home.
- `tabIndex={isMobile ? 0 : undefined}` and an accessible mobile label.
- `aria-hidden='true'` on the stage frame so the faux app UI stays out of the accessibility tree.

- [ ] **Step 4: Implement mobile CSS**

Update `HeroDemo.module.css`:

- Keep the existing desktop host and aspect ratio.
- Add a `.stageFrame` wrapper with default `width: 100%`.
- Below 640px, clip the host, set the 358:364 aspect ratio, `touch-action: pan-y pinch-zoom`, and the 1180×768 frame.
- Translate the frame with `--hero-camera-x` / `--hero-camera-y`.
- Disable transition while dragging.
- Add focus-visible styling and reduced-motion handling.

- [ ] **Step 5: Run tests and typecheck**

Run:

```bash
mise exec node@24.22.3 -- node --test 'app/[locale]/(landing)/downloads/components/HeroDemo/hero-camera.test.ts'
mise exec node@24.22.3 -- pnpm typecheck
```

Expected: tests pass and TypeScript reports no errors.

- [ ] **Step 6: Commit**

```bash
git add 'app/[locale]/(landing)/downloads/components/HeroDemo/HeroDemo.tsx' 'app/[locale]/(landing)/downloads/components/HeroDemo/HeroDemo.module.css' 'app/[locale]/(landing)/downloads/components/HeroDemo/hero-camera.test.ts'
git commit -m "feat(downloads): add mobile hero auto-follow viewport"
```

---

### Task 4: Update rehearsal notes and verify the finished behavior

**Files:**
- Modify: `app/[locale]/(landing)/downloads/components/HeroDemo/REHEARSAL.md`

**Interfaces:**
- Consumes: completed implementation.
- Produces: accurate rehearsal notes and verification evidence.

- [ ] **Step 1: Update rehearsal documentation**

Replace the compact-design notes with the mobile auto-follow behavior, including story targets, drag override, vertical scroll preservation, keyboard controls, and reduced motion.

- [ ] **Step 2: Run automated gates**

Run:

```bash
mise exec node@24.22.3 -- pnpm lint:check
mise exec node@24.22.3 -- pnpm test:appstore
mise exec node@24.22.3 -- pnpm test:acquisition
mise exec node@24.22.3 -- pnpm build
```

Expected: all commands exit 0.

- [ ] **Step 3: Run real-browser mobile checks**

At 390×844, 375×812, and 320×568:

- Confirm the wide scene is visible through the mobile viewport.
- Follow the loop through draft, conversation, PostgreSQL/Redis/app cards, address, and reset.
- Drag horizontally and confirm the camera follows the finger, stays in bounds, and eases back on release.
- Swipe vertically and confirm the page scrolls.
- Focus the region and confirm arrow keys pan and `Home` restores automatic framing.
- Enable reduced motion and confirm no camera transition.
- Resize/orient the viewport and confirm the current target remains framed.
- Confirm `document.documentElement.scrollWidth <= window.innerWidth`.

- [ ] **Step 4: Run desktop regression check**

At 1440px, confirm the full 1180×768 window remains visible and the animation is unchanged.

- [ ] **Step 5: Commit**

```bash
git add 'app/[locale]/(landing)/downloads/components/HeroDemo/REHEARSAL.md'
git commit -m "docs(downloads): record mobile hero camera rehearsal"
```
