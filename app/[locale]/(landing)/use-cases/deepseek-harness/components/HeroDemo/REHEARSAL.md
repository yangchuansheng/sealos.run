# Rehearsal: 大肥鱼 hero demo (DafeiyuHeroDemo / DafeiyuHeroScene)

Gold: the home hero (`downloads/components/HeroDemo`, itself after `linear` for the layout and `ai-chat` for the
conversation). Kept: its stage (1180 x 768 with a whole 1100 x 688 window, `unframed`, the page as the ground),
its phone design size (358 x 364), the shell, rail, tab bar, conversation and canvas, all drawn by its sheet, so
the two pages show one app. Changed: the story. The first version of this demo played a template's plan card
and a 部署 button; the owner called that the wrong use case. In the app a 大肥鱼 is an Agent sandbox: DeepSeek
Harness is one of the five presets of 智能体沙箱, so the demo now plays that flow, read from
`sealox/packages/ui/src/sealos-service` (`SealosSandboxCreateForm`, `SealosSandboxFormParts`, `SealosEntryCard`
and its CSS, `SealosRequestCard`, `SealosProjectCanvasNodes`) and `sealox/packages/services/src/sealos`
(`sealosSandboxPresets`, the request block). The AstrBot / DeepSeek Harness / MaiBot switcher above the demo is
gone (owner's call): one story, and the cost estimator below picks its own tier.

Second round (owner's brief, after a grilling session): the key is no longer picked, and the loop ends on the
workbench itself. Two beats now run ahead of the app, by the owner's call: the 模型密钥 field sets itself to
自动配置 when DeepSeek Harness is picked (the app defaults to 暂不绑定 and creates no key,
`SealosSandboxCreateForm.tsx`), and the link opens in the side pane's 浏览器 tab (the app hands a sandbox
address to the system browser through `openExternal`; its embedded browser is a side-pane tab,
`useAppPanels.handleOpenBrowserTab`).

Beats (loop about 16.5s wide, 15s on the phone, worked out from the script; not timed on the real page):

1. On the New task page the pointer presses the 智能体沙箱 entry; the greeting gives way, the composer docks at
   the page's foot and the card rises in with the five presets (OpenClaw selected, as the app defaults).
2. The pointer picks DeepSeek Harness; the default name rolls from `openclaw-…` to `deepseek-…` and the
   模型密钥（AI Gateway）field rolls from 暂不绑定 to 自动配置, in the field's plain text color (wide only; the phone's card has no
   fields).
3. 创建沙箱: the card leaves as the request, which lands as the message while the page becomes the session; the
   sandbox is on the canvas from the first frame. The request's 模型密钥 row reads 自动配置.
4. The Agent's four steps arrive (step 2: 配置模型密钥 · AI Gateway · 自动创建); the key made for the sandbox
   (named after it, `deepseek-x8k2mq`) lands on the canvas and is wired to the sandbox.
5. The sandbox turns 运行中 and the Agent answers with the public address.
6. Payoff: the pointer clicks the link (wide: the reply's link in the conversation; phone: the address on the
   sandbox card). The side pane opens a DeepSeek Harness browser tab beside 架构 and takes the selection; the
   browser covers the canvas, its load bar runs once in 0.4s and the workbench appears. Holds 4s. On the phone
   the pointer steps aside, under the page's composer.
7. Reset: the pointer closes the tab; it folds away (the browser with it) and a fresh 新建任务 tab opens.

The workbench is drawn after `deepseek-ai/deepseek-harness` @ `841f76d` (MIT) without its sidebar (the owner's
call): `EmptyHero` / `HeroShell.module.css` (whale, 探索未至之境, 预览版 badge, workspace chip) and `InputBar`
(placeholder, 工作区内修改, model and effort, the idle blue send button), centred in the pane at about four fifths
of its size, light only. The model reads `DeepSeek-V4-Pro`, the default AI Gateway gives it (the sandbox tool's
own log line, `sandbox.rs`). The launch token in the link signs straight in, so no login card; the address bar
shows the host without the token. The phone's page also drops the workspace chip and the permission chip and
shortens the placeholder.

Poster (reduced motion): the payoff frame, now the workbench open in the side pane.

Second round, checked: the loop on the real page against the Next dev server at 1440 and 390, light only:
every beat plays, the pointer lands on the link (wide) and under the composer (phone), the workbench's
placeholder and tool rows fit without clipping (measured), Biome clean, `tsc` clean. Not re-run: the rehearsal
gate and film scripts, and no frame-by-frame review; the browser pane used drew about 3 frames a second, so
timings there were not trusted. The gate lines below are from the first round.

First round. Captured: 1440 viewport (wide design at 1:1) and 390 viewport (compact design), light look only; the loop at
500ms at both widths, `--states` at both widths (before the last round of fixes), stills of the key menu and the
payoff at full size. All filmed on the real page (`/use-cases/deepseek-harness`, element `.dfy-host`) against
the Next dev server.

Gate (last runs):

- wide loop: `rehearsal failed: 2 never-intentional line(s)`: `uneven gutters`, `uneven padding`
- 390 loop: `rehearsal failed: 1 never-intentional line(s)`: `framing`

The loop does not end `rehearsal passed`, for the same reason the home hero does not: the window is shown whole
at the owner's request.

Gate lines left standing:

- `uneven gutters: ss-window sits 170px from the left of div.bg-[#fafafa], 170px from the right and 96px from
  the bottom` (wide) and `framing: ss-window shows 323x328, nearly square` (390): both are the home hero's
  standing lines, a consequence of the whole window on the page; see its REHEARSAL.md.
- `uneven padding: shd-page has bottom 42px, top 49px against 179px at the side` (wide, while the card is open):
  the checker reads the app's page as a card. It is a 1042px page holding the app's 720px column (card over
  docked composer), which is how the app lays it out; top and bottom are 26 and 24.

Film lines left standing (candidates, not gate lines):

- `drift: shd-new__hint and shd-composer glide out of step`: the greeting fades where it is while the composer
  travels down to dock. Deliberate.
- `appears with no entrance: dfy-request` / `vanishes with no exit: ss-fly`: the Fly hand-off, the flyer and the
  real message at the same place, size and look on the swap frame.
- `settle snap: shd-titlebar__add shifted 1.6px` (both widths): the home hero's standing line, the tab label's `Roll`
  letting go of a whole-pixel width.
- `film: inconclusive` on every run: headless sampling gaps, and the host page's failed analytics request in dev.

Fixed on the way (first round; the key menu and its placement are gone since the second):

- The key menu was drawn inside the card and hung 19px out of its foot (`uneven padding: dfy-form bottom -19px`);
  it is now drawn over the window, placed from the field's `rect()`, as the app's menus are portaled.
- With the card centred, the open menu stopped 6px short of the composer; the card now sits 26px from the page's
  top, the composer 24px from its foot, and the menu clears the composer by 13px.
- `loose stack` on the field labels: label line 18px, 5px over its control.
- `half-pixel glyph` on the composer's tools while it docks: whole, even widths with the chevron pinned to the end.
- Phone: the composer's 自动确认 wrapped (the width rule above leaked into the compact design); the pointer sat
  on the last character of 创建沙箱, and rested on the head's status word (it now rests on the sandbox card's
  empty side, above the address it goes to next).
- Phone: status words (启动中, Key 可用) were cut by a pixel or two. `Roll` measures a word once, and the stage
  mounts in the wide design before it switches to the compact one, where the cards' type is larger; the canvas
  is now keyed by the design, so its words are measured in the design that shows them.
- Phone: `settle snap: ss-roll shifted 4.1px`: the head's one status line changed width between steps (绑定模型密钥
  is two characters longer than the rest). The phone says each step in four characters (绑定密钥).
- Reset: the "+" after the tab hopped about 92px. This sheet's `max-width` for the longer tab title also
  outranked the home sheet's folded state, so a closed tab never folded to nothing and the "+" followed the
  title's width when it changed. The override now applies to an open tab only, and the title is measured afresh
  when a tab opens.

Review: no independent fresh-eye review was run.

Assumptions:

- The sandbox (`deepseek-x8k2mq`), its address (`qmxkzt.sealosbja.site`), the key (named after the sandbox)
  and the masked key are invented, in the app's formats (preset base plus six characters; six letters on the
  region's sandbox domain; `sk-` plus six, an ellipsis and four).
- The presets' one-line descriptions are the app's own summaries shortened to fit a line.
- The card leaves out 高级设置 (the page is too short for it with the composer docked) and the card's inner
  scrolling; the request message shows three of the app's six rows (预设, 端口, 模型密钥, here 自动配置) and leaves out 镜像,
  启动命令 and 规格.
- The Agent's four steps and its answer are plausible, not copied from a recorded session.
- The tab's dot turning green on completion is carried over from the home hero.

Unresolved:

- The two beats ahead of the app (the key set up with no pick, the address opened in the side pane's browser)
  promise what the app does not do yet. The owner chose them; if the app does not follow, these beats should.

- The hero's copy above the demo (`HERO_LEAD`: 模板一键部署…), the page's steps, FAQ and the cost tiers still
  describe the template route (0.1 to 0.3 核). The sandbox preset's default is 2 核 · 4 GiB · 10 GiB, which is
  why the demo shows no 规格. The copy and the prices were not changed here.
- Between about 600px and 1000px of container width the wide design is drawn scaled down, as on the home hero.

Not checked:

- A production build (`pnpm build`) and the page in a production deployment.
- Real-time smoothness on a real device; frames were sampled by the film script.
- Safari and Firefox; Windows fonts.
- Widths other than 390 and 1440.
- Each beat at 40 to 80ms (presses, the card's arrival, the hand-off, the seam) frame by frame.
