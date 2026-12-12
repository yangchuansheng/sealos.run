# Mobile Hero Auto-Follow Camera Design

## Goal

On phones, replace the separate compact `HeroDemo` composition with a fixed viewport into the full desktop demo. The camera automatically follows the demo's story beats, while a horizontal finger drag can temporarily take over. Desktop remains unchanged. This applies to both the homepage and `/downloads`, which share `HeroDemo`.

## Why

The current phone layout is not the desktop animation scaled down. It is a second 358×364 composition that removes the navigation rail, conversation, detailed steps, and other controls. That explains the "incomplete" impression. Scaling the entire 1180×768 desktop scene to phone width would make its text unreadable, so the phone needs a readable crop rather than a smaller full scene.

## Non-goals

- No change to the demo's story, copy, timing, or desktop presentation.
- No change to the generic `stageshow` kit or other demo components.
- No visible instructional copy or new UI chrome.
- No fallback data source, retry, or automatic degradation.

## Interaction

- Below 640px, the host keeps `width: min(1180px, 100%)` and the 358:364 aspect ratio, becoming a clipped viewport at any available phone width. The inner stage frame stays 1180×768 at 1:1, so `Stage` always renders its wide composition.
- The camera follows narrow story targets: the left side of the draft while typing, the conversation while the Agent reports progress, the PostgreSQL and Redis cards as they appear, the app card when the build beat starts, and the live address at the payoff. The app card enters at `app: 1` while the camera holds on the conversation; it becomes the camera target at `app: 2`, when building begins.
- Camera moves use a 720ms ease and are tied to story beats, not raw cursor coordinates, to avoid constant panning and motion sickness.
- A horizontal drag temporarily overrides the camera. The drag is bounded by the scene edges. Release or pointer cancellation eases back to the current story target.
- Vertical page scrolling and pinch zoom stay native through `touch-action: pan-y pinch-zoom`; a vertically dominated gesture cancels the drag.
- On mobile, the region is keyboard focusable: all four arrow keys pan by 48px and `Home` returns to automatic framing. Only those handled keys call `preventDefault()`.
- With reduced motion, transitions are disabled and the poster is framed on the live-address payoff. Manual panning remains available.

## Architecture

- Add a pure `hero-camera.ts` helper for story-target selection, target focus fractions, translation clamping, and drag-axis decisions.
- `HeroDemo.tsx` measures the host, tracks the mobile breakpoint, owns camera/manual-drag state, handles pointer and keyboard input, and passes a focus reporter into `HeroScene`.
- `HeroScene.tsx` reports measured target centers from inside `Stage` using the existing `rect()` API. Add `data-target="conversation"` to the conversation pane and an optional `target` prop to `ServiceNode` for the app, PostgreSQL, and Redis cards; reuse the existing `draft`, `ask`, and `address` targets.
- `HeroDemo.module.css` owns the mobile viewport, 1180×768 stage frame, transform, drag cursor, focus ring, and reduced-motion rules. Desktop CSS stays as it is.
- `hero-demo.css` only gains the two target anchors; its visual design is unchanged.

## Alternatives Considered

1. **Native horizontal scroll around the wide stage.** Simple and accessible, but it cannot automatically follow the story and asks the visitor to find the action. Rejected as the primary model.
2. **Touch-following magnifier lens.** The finger and lens obscure the content and compete with vertical scrolling. Rejected.
3. **Automatic story camera with temporary drag override.** Keeps the story readable, preserves normal page scrolling, and gives visitors optional control. Chosen.

## Risks and Controls

- **First beat starts offscreen:** `composerOnScreen()` must check the draft's scripted click point against both the browser window and the clipped `.shd-host` bounds. On mobile the script clicks at 20% of the draft, matching the left-biased camera framing; checking the send button would deadlock the opening beat because that button is intentionally offscreen.
- **Camera moves before target measurement:** ignore empty rects and report only measured targets.
- **Gesture conflicts with page scroll:** use `touch-action: pan-y pinch-zoom`, require horizontal intent, handle `pointercancel`, and never call `preventDefault` on vertical movement.
- **Resize/orientation changes:** recompute translation from the current focus with `ResizeObserver`.
- **Reduced motion:** disable camera transitions and use the existing poster state.
- **Screen-reader semantics:** expose a labelled, focusable group, hide the faux UI from assistive technology, and keep instructions in the accessible label only.
- **Performance:** promote only the mobile stage frame and keep the scene at 1:1 without adding a second animation system.

## Verification

- Unit tests for story-target selection, translation clamping, drag clamping, and horizontal/vertical intent.
- Source contracts for mobile-only viewport CSS, wide-stage sizing, pointer/keyboard handlers, target anchors, and reduced-motion behavior.
- `pnpm typecheck`, `pnpm lint:check`, `pnpm test:appstore`, and `pnpm build`.
- Real-browser checks at 390px, 375px, and 320px: automatic beat framing, horizontal drag and release, vertical page scroll, pinch zoom, keyboard panning, reduced motion, resize, and no page-level horizontal overflow.
- Desktop regression check at 1440px confirming the existing full-window animation is unchanged.
