# Rehearsal: home hero demo (HeroDemo / HeroScene)

Gold: `linear` (wide hero) for the layout, `ai-chat` for the conversation's motion.
Kept: a ~1100px app window at 1:1; the page as the ground (no plate); a phone-width design that is a second
composition, not a shrink. Changed: the window is shown whole (`unframed` on the Stage), not run off the bottom:
the owner read the bottom crop as the demo being cut off and asked for the complete window, then found a window
only as tall as its content (2.2:1) too squat, so it is now 1100 x 688, the app's own 1.6:1 (1297 x 810). The
extra height is filled with what the app has there: the conversation's composer at the foot of its column, the
canvas's 添加服务 button, settings and the account at the foot of the rail. Also changed: the look and content are the Sealos
desktop app's own (shell, rail, tab bar, New task page, conversation beside the Architecture canvas), read from
`sealox/packages/ui` (tokens, lucide icons, service logos) and from the running dev app.

Beats (loop about 15s):

1. The request is typed into the New task composer.
2. Send: the typed line flies out of the composer and lands as the message while the page becomes the session;
   the app's Service is on the canvas from the first frame.
3. The Agent's five steps arrive; PostgreSQL and Redis land on the canvas and are wired to the app.
4. Payoff: all three turn Running, the Agent answers with the public address, the pointer goes to the address
   on the app's node (hover wash and open mark, as in the app).
5. Reset: the pointer closes the tab; it folds away and a fresh New task tab opens.

Captured: 1440 viewport (wide design, 1180 x 768 at 1:1) and 390 viewport (compact design, 358 x 364), light look
only; the loop, `--states`, the send and reset beats at about 70ms, the reduced-motion poster (the payoff frame).
All filmed on the real page (`/`, element `.shd-host`) against the Next dev server.

Gate (with the whole window; all three ended `rehearsal passed` while the window bled off the bottom):

- wide loop: `rehearsal failed`, 1 line: `uneven gutters`
- 390 loop: `rehearsal failed`, 2 lines: `uneven gutters`, `framing`
- `--states`: `rehearsal failed`, 1 line: `uneven gutters`

Gate lines left standing, both a consequence of showing the window whole:

- `uneven gutters: ss-window sits 170px from the left of DownloadContent page, 170px from the right and 11186px
  from the bottom` — the check takes the first painted ancestor as the tile the window sits on, and here that is
  the whole landing page. Inside the stage the window has one 40px margin on every side (14px on the phone).
- `framing: ss-window shows 323x328, nearly square for a desktop window` (390 only) — a whole window in a 358px
  column that holds the app's node, its two dependencies and the wires at 1:1 comes out about square. Getting to
  1.25:1 would mean dropping the address row or the status; bleeding it is what was asked to be removed.

Film lines left standing (candidates, not gate lines):

- `jump: ss-field__chars "把" width +14.3px` — the nine characters arriving one per keystroke. It is typing.
- `appears with no entrance` / `vanishes with no exit` on `ss-fly` and `shd-bubble` — the Fly hand-off: the flyer
  takes over from the typed line at take-off and the real bubble takes over at landing, same place and look.
- `settle snap: shd-titlebar__add shifted 1.3px` — the tab's label is a kit `Roll`; its eased width is whole
  pixels and the text's is not, so the "+" after the tab moves 1.3px when the roll lets go. Not fixed.
- `film: inconclusive` on every run — the host page logs a failed analytics request (`hm.baidu.com`) in dev.

Review (fresh eye, independent) → response:

1. Opening beat plays under the fold → the loop now holds its opening frame until the composer's send button is
   inside the viewport.
2. New task page is a nearly empty window → kept as the product draws it (the real page is this sparse); the
   block sits a little below centre in the 1.6:1 window, as in the app, and the idle after reset was trimmed.
3. Payoff panes stop short of the crop → a fifth step added, nodes centred in the canvas.
4. Payoff does not read without reading → the pointer now travels to the live address and the row answers
   (wash, open mark); the tab's dot turns green. Status stays dot plus word, as the product draws it.
5. Node cards are fat → first kept at the app's full card size; the owner then found the canvas out of balance,
   and the cards are now drawn at about three quarters of that (220px wide, 13/12px type), which is what the
   app's own fit-to-view (max zoom 0.85, 56px padding) gives three cards in a pane this wide. All three share
   one width, the app's card is centred on the middle of the two dependencies, the group has 62px of canvas on
   either side, and the dot grid is the app's 24px grid at that zoom (18px, lighter). The phone keeps the
   full-size cards.
6. Send is a whole-view cross-dissolve, no hand-off → the typed line now flies to its bubble; the leaving page is
   nearly gone before the next one rises in.
7. Blank window after send → the bubble lands whole and the app node enters with the panes.
8. Reset onion skin, and the × did not close the tab → same sequenced swap; the tab now folds away and a new one
   opens.
9. Cursor a dead prop → it has the payoff (the address); on the phone it rests on the page head, not on chrome.
10. Ghost dot in the tab → blue while working, green when done.
11. Answer wrapped mid-word → shorter sentence on one line, the link on its own line.
12. Step values too faint → same gray as their labels.
13. Next.js dev badge / red error badge → dev only; the red badge was a hydration warning caused by the film
    script tagging the server-rendered stage, gone now that the stage renders in the browser only.

Assumptions:

- The project in the demo (`shop`, `shop-pg`, `shop-redis`, `shop-kzxp.sealos.run`) is invented.
- Status words (准备中 / 构建中 / 启动中 / 运行中 / 创建中) and the step labels are plausible, not copied from a
  recorded session.
- The tab's dot turning green on completion is a simplification; the app shows a gray idle dot.
- The app lays its two columns out top-aligned; the demo centres the app's card on its dependencies instead.

Unresolved:

- Between about 600px and 1000px of container width the wide design is drawn scaled down (0.5 to 0.85), so its
  14px type reads small on tablets. A middle design was not built.
- The 1.3px settle of the "+" after the tab label rolls (above).

Not checked:

- A second independent review after the change to a whole, taller window; the review above was of the bled
  version.
- Where the loop starts on short viewports: the composer now sits about 430px into the stage, so on a 900px-tall
  viewport the loop holds its opening frame until the page is scrolled roughly 130px.

- A production build (`pnpm build`) and the page in a production deployment.
- Real-time smoothness on a real device; frames were sampled by the film script, not watched at speed in a
  foreground browser.
- Safari and Firefox; Windows fonts (the type stack falls back to Microsoft YaHei there).
- Widths other than 390 and 1440, including the tablet range above.
- The invite page (`(invite)/invite/[code]`), which still uses the previous `DesktopDemo`.
