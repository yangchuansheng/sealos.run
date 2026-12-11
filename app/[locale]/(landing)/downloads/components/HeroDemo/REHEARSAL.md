# Rehearsal: home hero demo (HeroDemo / HeroScene)

Gold: `linear` (wide hero) for the layout, `ai-chat` for the conversation's motion.
The app window stays 1100×688 at 1:1 inside the 1180×768 Stage. The page is the
ground, with no plate. The window is shown whole (`unframed`), including the
conversation composer, the canvas' 添加服务 button, settings, and the account.

## Mobile follow camera

The phone no longer uses a second, reduced composition. Below 640px the host
keeps a fluid width and a 358:364 ratio, clips the wide Stage, and translates it
so only the current story target is in view. This keeps the desktop app's text
at 1:1 instead of shrinking the whole window to an unreadable phone width.

Camera targets, in story order:

1. `draft` — left-biased so the typed sentence and the mobile click point stay visible.
2. `ask` / `conversation` — the request lands and the Agent reports progress.
3. `pg` → `redis` → `app` — dependencies and the app card appear and build.
4. `address` — the live URL is the payoff.
5. Back to `draft` on reset.

The app card enters at `app: 1` while the camera holds the conversation. It
becomes the camera target at `app: 2`, when the build beat starts.

Interaction:

- Horizontal drag temporarily takes over; release or pointer cancellation eases
  back to the current story target.
- Vertical page scroll and pinch zoom stay native (`touch-action: pan-y pinch-zoom`).
- The mobile region is keyboard focusable. All four arrow keys pan by 48px and
  `Home` restores automatic framing. Only those handled keys prevent default.
- Reduced motion disables camera transitions and frames the existing poster on
  the live-address payoff. Manual panning remains available.
- The faux app UI is hidden from assistive technology; the outer labelled
  `<section>` carries the description and interaction hint.

The component is shared by the homepage and `/downloads`; both routes use this
mobile behavior. Desktop is unchanged.

## Story beats

The loop is about 15 seconds:

1. The request is typed into the New task composer.
2. Send: the typed line flies out of the composer and lands as the message while
   the page becomes the session; the app's Service is on the canvas from the
   first frame.
3. The Agent's five steps arrive; PostgreSQL and Redis land on the canvas and
   are wired to the app.
4. Payoff: all three turn Running, the Agent answers with the public address,
   and the pointer goes to the address on the app's node.
5. Reset: the pointer closes the tab; it folds away and a fresh New task tab opens.

On mobile the script clicks the draft at 20% width; desktop keeps 42%. The
opening gate checks that same click point against both the browser window and
the clipped `.shd-host` bounds, so the first beat cannot start offscreen.

## Verification

- `pnpm lint:check`: passed with the repository's existing 68 warnings and no errors.
- `pnpm test:appstore`: 163/163 passed.
- `pnpm test:acquisition`: 81/81 passed.
- `pnpm build`: passed.
- Chromium touch emulation at 390×844: wide Stage inside a 358×364 host, `pan-y pinch-zoom`, focusable region, and no horizontal page overflow.
- The first measured `draft` focus rendered with `data-camera-ready="false"` and no transition; later target changes enabled the 720ms easing without a top-left flash. Desktop→mobile resize measures the mobile host in the same update as focus, so the first mobile frame is already centered.
- The loop exposed all camera targets in order: `draft`, `ask`, `conversation`, `pg`, `redis`, `app`, `address`.
- A 100px horizontal touch drag moved the camera 100px, clamped correctly, and eased back to the automatic target on release.
- A drag started during an in-progress target transition captured the rendered matrix, disabled the transition, and continued from the visible frame without a jump.
- A vertical touch swipe scrolled the page from `scrollY 351.5` to `702` without taking camera ownership.
- A two-finger pinch reached `visualViewport.scale 1.024` while the document width stayed 390px.
- Keyboard checks: ArrowLeft panned 48px, Home restored automatic framing, and both keys prevented default only while the region was focused.
- A tap after keyboard panning preserved the manual frame instead of returning to automatic framing.
- With the camera manually clamped at `-822px`, resizing from 390px to 430px re-clamped it to the new `-782px` edge with no horizontal overflow.
- Reduced motion: the poster framed `address`, Stage exposed `data-still`, and the camera transition computed to `none`.
- 320×568: document width stayed 320px and the host narrowed to 288px.
- 1440×900: the full 1180×768 Stage remained visible with no camera transform and no horizontal overflow.

## Historical review notes

The earlier phone composition fit the whole window but removed the rail,
conversation, detailed steps, and several controls. The owner read that as an
incomplete demo, which is why the follow camera replaces it.

Earlier independent review also led to:

- Holding the opening frame until the composer is visible.
- Keeping the whole 1100×688 window rather than bleeding it off the bottom.
- Centering the app card on its two dependencies at the app's fit-to-view scale.
- Flying the typed line into the conversation instead of cross-dissolving it.
- Giving the pointer a payoff on the live address.
- Sequencing the tab close and reset without an onion skin.

## Assumptions

- The project in the demo (`shop`, `shop-pg`, `shop-redis`, `shop-kzxp.sealos.run`) is invented.
- Status words and step labels are plausible, not copied from a recorded session.
- The tab's dot turning green on completion is a simplification.
- The demo centers the app's card on its dependencies instead of top-aligning the columns.

## Not checked yet

- Physical iOS Safari and Android Chrome gesture feel and performance.
- Safari and Firefox; Windows fonts.
- The tablet range between 600px and 1000px, where the wide design is still scaled down.
- The invite page, which uses the previous `DesktopDemo`.
