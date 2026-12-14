# Vibe Game 后端接入 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将已完成的 Steam 式 Vibe Game 前端 mock 替换为飞书多维表格驱动的真实参赛目录、登录投票、有效试玩统计、分享海报与运营核验能力，同时保持当前三页视觉与全屏试玩体验。

**Architecture:** 飞书表单/多维表格是唯一内容真源；独立同步管线将过审作品写入 PostgreSQL 与 S3 `vibegame/catalog.json`。Next.js 服务端组件读取目录快照并聚合 PG 中的实时票数/试玩数，客户端 Provider 只负责登录、投票、试玩上报与 30 秒可见态刷新。登录、Session、Origin 校验、共享限流、Sharp、S3 与同步防护最大化复用 `showcase`，但业务表、同步规则与 API 全部独立，绝不回退到 mock 数据。

**Tech Stack:** Next.js 16 App Router、React 19、TypeScript、Tailwind CSS v4、Radix UI、`pg`、`aws4fetch`、`sharp`、`qrcode`、Node 内置 `node:test`、Biome、pnpm。

**Spec:** `docs/superpowers/specs/2026-12-09-vibegame-web-design.md`

## Global Constraints

- 以当前 `feat/vibegame-mock-ui` 前端 mock 为基线；执行前先提交已批准的 mock、spec 与本计划，再 fetch/rebase 最新 `origin/v1`。不得从裸 `origin/v1` 开始而后补前端。
- 禁止静默兜底、假作品、假票数或生产环境 mock 回退；配置缺失、目录缺失、同步失败必须显示明确空态/不可用态并记录告警。
- `public/vibegame-mock/` 与 `.claude/vibegame-assets/` 仅限本地 QA，严禁 `git add` 或进入生产提交；生产分支不保留 `vibegame-mock/` 中间件例外。
- 飞书读取严格使用 spec §5.1 白名单列；联系方式、实名信息、补贴记录等敏感列不得请求、落库或出现在公开目录/API。
- 复用 `/api/showcase/auth/*` 与 `showcase_session`；只扩展 `safeReturnPath` 和登录弹窗可选文案，不新建 OAuthClient，不改变 `/showcase` 既有行为。
- 游戏链接仅允许公网 HTTPS；SSRF 校验必须覆盖每次重定向，并固定同一轮已校验 DNS IP，防止 DNS rebinding。探针确认死链或拒嵌的作品严格不上架。
- 投票：同一账号对同一游戏 1 票、可撤回、北京时间自然日最多 10 票；热度 = `votes × 3 + playtests`，同分按票数、首次上架时间、ID 稳定排序。
- 有效试玩：页面前台可见、焦点进入跨域 iframe、发生真实交互、累计满 60 秒；服务端以 `HMAC-SHA256(secret, ip + ":" + clientHash)` 去重，同一访客/游戏/北京时间自然日最多 1 次，不存明文 IP。
- 所有未定活动参数继续原样保留 `[¥XXX]`、`[¥YYY]`、`[¥ZZZ]`、`[¥AAA]`、`[N]`、`[X]`、`[MM.DD]`。
- 全部配置为运行时环境变量；仓库只允许出现变量名，不出现 secret、token、真实内部资源标识。
- 前端文案只面向玩家与创作者，不出现「飞书同步」「iframe 沙箱」「防刷策略」等内部术语。
- 不新增第三方依赖；`qrcode` 已加入。不得推送、部署、修改生产 deployment 或删除云资源，除非用户另行明确批准。
- 凡导入 `server-only` 或扩展名省略模块的 route/ service 测试，复用 `libs/showcase/feishu.test.ts` 的 `registerHooks` 模式，避免 Node 测试加载器差异。

## Review Focus

1. **SSRF 与 DNS rebinding**：游戏链接、重定向目标、DNS 解析结果任一落到私网/环回/链路本地/CGNAT 都必须拒绝；HTTP 连接必须使用已校验 IP，测试需证明校验与连接之间不会重新解析。
2. **飞书部分成功与隐私泄露**：缺必需列必须整次同步失败；单行坏数据只影响该行；公开 catalog/API 永不含 `cover_token`、附件 token、`embed_check_reason` 或任何敏感列。
3. **投票并发与北京时间边界**：两个并发请求不能突破每游戏 1 票或每日 10 票；撤回返还额度；跨北京时间午夜时日期必须只读取一次。
4. **跨域 iframe 试玩误计**：父页面无法监听 iframe 内键盘事件，因此只有焦点进入 iframe 且页面可见时才计时；切后台、失焦、停留在外层页面必须暂停；服务端仍做自然日去重。
5. **批量下架、探针失效与假数据回退**：非 force 同步下架超过一半且 ≥3 款必须熔断；作者修复后能自动恢复；目录为空或接口失败时显示真实空态/错误态，绝不注入 mock。

---

## 执行前置条件

- [ ] 将当前已批准的前端 mock、spec、本计划提交到 `feat/vibegame-mock-ui`；不添加 `public/vibegame-mock/` 或 `.claude/vibegame-assets/`。
- [ ] `git fetch origin` 后将分支 rebase 到最新 `origin/v1`，解决冲突后重新跑前端验证。
- [ ] 使用项目要求的 Node ≥24；当前 shell 为 `v22.22.2`，执行测试前必须切换，避免原生 TypeScript 测试与 engines 警告干扰结果。
- [ ] 在飞书创建独立《Vibe Game 投稿收集与审核表》与公开表单，列名严格按 spec §5.1；这是外部写操作，执行前需用户确认。
- [ ] 准备运行时变量：`VIBEGAME_FEISHU_BASE_TOKEN`、`VIBEGAME_FEISHU_TABLE_ID`、`VIBEGAME_FEISHU_FORM_URL`、`VIBEGAME_SYNC_SECRET`、`VIBEGAME_ALERT_CHAT_ID`；数据库、S3、飞书应用凭证按 spec §7 复用或覆盖。
- [ ] 仅在本地/测试库执行 `db/vibegame.sql`；生产库变更是后续独立审批步骤。

---

### Task 1: 共享类型、配置、数据库与排序/筛选纯函数

**Files:**
- Create: `libs/vibegame/types.ts`
- Create: `libs/vibegame/config.ts`
- Create: `libs/vibegame/db.ts`
- Create: `libs/vibegame/ranking.ts`
- Create: `libs/vibegame/filters.ts`
- Create: `db/vibegame.sql`
- Create: `libs/vibegame/ranking.test.ts`
- Create: `libs/vibegame/filters.test.ts`
- Create: `libs/vibegame/config.test.ts`
- Create: `libs/vibegame/db-schema.test.ts`
- Modify: `package.json`
- Modify: `.env.example`

**Interfaces:**
- Produces `types.ts`：
  - `VibegameCategory = '动作' | '益智' | '肉鸽' | '策略' | '模拟' | '3D' | '整活' | '其他'`
  - `VibegameMediaSlide = { type:'video'; src:string; poster:string; caption:string; duration?:string } | { type:'image'; src:string; caption:string }`
  - `VibegamePublicGame`：`id, name, subtitle, summary, url, coverUrl, gallery, author, authorRole, category, tags, aiTools, controlsHint, controls, aboutParagraphs, highlights, creatorNote, platforms, awardBadge, socialLinks, sortWeight, listedAt`
  - `RankedVibegameGame = VibegamePublicGame & { votes:number; playtests:number; heatScore:number; popularityRank:number }`
  - `VibegameCatalog = { version:1; games:VibegamePublicGame[] }`
  - `VibegameVoteResult = { gameId; voted; votes; playtests; heatScore; popularityRank; remainingVotes }`
  - `VibegamePlaytestResult = { gameId; counted; alreadyCounted; playtests; heatScore; popularityRank }`
- Produces `config.ts`：
  - `loadVibegameConfig(env = process.env): VibegameConfig`
  - `VibegameConfig = { databaseUrl; feishu:{appId,appSecret,baseToken,tableId}; formUrl; syncEnabled; syncSecret; votingDisabled; alertChatId?; storage; s3PublicBaseUrl }`
  - 仅数据库、飞书应用凭证、S3 配置允许按 spec §7 回落到 `SHOWCASE_*`/`FEISHU_*`；`baseToken/tableId/formUrl/syncSecret/alertChatId` 不得回落到 showcase。
- Produces `db.ts`：`getVibegamePool()` 解析最终 DSN 后调用 `getSharedPool(dsn)`，同 DSN 与 showcase 共用连接池注册表。
- Produces `ranking.ts`：`heatScoreOf(votes, playtests)`、`rankGames(games, voteCounts, playtestCounts)`。
- Produces `filters.ts`：`PlazaTab = 'hot'|'featured'|'latest'|'plays'`、`filterAndSortGames(ranked, {tab,category,query})`、`paginateGames(games, page, pageSize=12)`。
- `db/vibegame.sql` 包含 spec §4 四张表与全部新增详情字段；`vibegame_playtests.play_day` 为北京时间自然日。

- [ ] **Step 1: Write failing tests**
  - `ranking.test.ts` 固定公式与 tie-break：
    ```ts
    test('heat score uses votes*3+playtests and stable tie-break', () => {
      const ranked = rankGames(fixtureGames, { a: 10, b: 5 }, { a: 0, b: 15 });
      assert.deepEqual(ranked.map((g) => g.id), ['a', 'b']);
      assert.equal(ranked[0].heatScore, 30);
    });
    ```
  - `filters.test.ts` 覆盖四个 tab、分类、名称/作者/标签/AI 工具搜索、分页边界。
  - `config.test.ts` 覆盖已批准的 fallback 映射、禁止表格 fallback、缺必需配置抛错、formUrl 缺失返回明确空串。
  - `db-schema.test.ts` 在 `VIBEGAME_TEST_DATABASE_URL ?? SHOWCASE_TEST_DATABASE_URL` 创建的独立 schema 中连续执行 SQL 两次，断言四表与关键索引存在；测试库缺失时测试失败而不是 skip。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/vibegame/ranking.test.ts libs/vibegame/filters.test.ts libs/vibegame/config.test.ts libs/vibegame/db-schema.test.ts`
  Expected: FAIL（模块/表不存在）。
- [ ] **Step 3: Implement types, config, pool wrapper, SQL, ranking, filters, test script and env example**
  - `package.json` 增加 `"test:vibegame": "node --test libs/vibegame/*.test.ts"`。
  - `.env.example` 增加 spec §7 的 `VIBEGAME_*` 键，只写空值/说明。
- [ ] **Step 4: Run tests to verify PASS**
  Run: `pnpm test:vibegame`
  Expected: PASS。
- [ ] **Step 5: Commit Task 1**
  ```bash
  git add db/vibegame.sql libs/vibegame/types.ts libs/vibegame/config.ts libs/vibegame/db.ts libs/vibegame/ranking.ts libs/vibegame/filters.ts libs/vibegame/*.test.ts package.json .env.example
  git commit -m "feat(vibegame): add contracts, schema, and ranking foundations"
  ```

---

### Task 2: 公网 URL 安全校验与 iframe 可嵌入性探针

**Files:**
- Create: `libs/vibegame/url-safety.ts`
- Create: `libs/vibegame/embed-probe.ts`
- Create: `libs/vibegame/url-safety.test.ts`
- Create: `libs/vibegame/embed-probe.test.ts`

**Interfaces:**
- `validatePublicHttpsUrl(input: string, deps?: { lookup?: typeof dns.lookup }): Promise<{ url: URL; addresses: string[] }>`
- `probeEmbeddability(input: string, deps?: { lookup?: typeof dns.lookup; request?: typeof https.request; timeoutMs?: number; maxRedirects?: number; now?: () => Date }): Promise<{ ok:boolean; status?:number; reason?:string; checkedAt:string }>`
- `SafeHttpRequest` 必须用自定义 `lookup` 将 TCP/TLS 连接固定到本轮校验通过的 IP，同时保留原始 Host 与 SNI；每次重定向重新执行完整校验。
- 原因码至少包含：`invalid_url`、`insecure_protocol`、`credentials_in_url`、`invalid_port`、`blocked_hostname`、`literal_ip`、`private_address`、`too_many_redirects`、`timeout`、`network_error`、`bad_status`、`x_frame_options`、`frame_ancestors`。

- [ ] **Step 1: Write failing tests**
  - URL 测试覆盖 `http:`、`javascript:`、用户密码、非 443 端口、`localhost`/`.local`/`.internal`、字面 IPv4/IPv6、私网/环回/链路本地/CGNAT、IPv4-mapped IPv6、多 A 记录含一个私网。
  - 探针测试覆盖 HEAD 405/501 转 GET、2xx、3xx 最多 3 次、重定向到私网、X-Frame-Options `DENY/SAMEORIGIN`、CSP 多策略中任一 `frame-ancestors` 拒绝即失败、允许官网/`*`/`https:`、超时与网络错误。
  - DNS rebinding 测试断言 `lookup` 每跳只调用一次，`request` 收到的地址来自校验结果。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/vibegame/url-safety.test.ts libs/vibegame/embed-probe.test.ts`
  Expected: FAIL。
- [ ] **Step 3: Implement URL validator and header-only probe**
  - GET 仅读取响应头后立即 `destroy()` body；不下载游戏 HTML。
  - 所有失败返回明确原因，不猜测、不默认放行。
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test libs/vibegame/url-safety.test.ts libs/vibegame/embed-probe.test.ts`
  Expected: PASS。
- [ ] **Step 5: Commit Task 2**
  ```bash
  git add libs/vibegame/url-safety.ts libs/vibegame/embed-probe.ts libs/vibegame/url-safety.test.ts libs/vibegame/embed-probe.test.ts
  git commit -m "feat(vibegame): add SSRF-safe embed probing"
  ```

---

### Task 3: 飞书白名单读取、字段解析、媒体处理与同步计划

**Files:**
- Create: `libs/vibegame/source-table.ts`
- Create: `libs/vibegame/media.ts`
- Create: `libs/vibegame/sync-plan.ts`
- Create: `libs/vibegame/source-table.test.ts`
- Create: `libs/vibegame/media.test.ts`
- Create: `libs/vibegame/sync-plan.test.ts`
- Reuse: `libs/showcase/feishu.ts`、`libs/showcase/covers.ts`、`libs/showcase/sync-plan.ts` 的实现模式

**Interfaces:**
- `VIBEGAME_FIELDS`：spec §5.1 全部列名的只读白名单；`readVibegameRecords(config): Promise<FeishuRecord[]>` 复用 `call/getTenantToken`，分页并校验 revision 一致性。
- `parseVibegameRecord(record): ParsedVibegameRecord`：
  - 仅 `审核状态 === '审核通过' && 上架 === true` 进入可见候选。
  - `游戏分类` 不在预设枚举时按 spec 明确映射为 `其他`；不得丢弃该行。
  - 长文本按空行拆 `aboutParagraphs`；`玩法亮点`/`操作按键` 每行按第一个 `|` 拆；多选字段统一为去重字符串数组。
  - 缺必需列抛 `SourceTableError`；单行缺必需值返回 `problem`，不阻断其他行。
- `planVibegameSync(records, stored, {force}): VibegameSyncPlan`：只隐藏、不删除历史作品；空表或非 force 下架 ≥3 且 >半数时熔断。
- `storeVibegameMedia(config, gameId, {cover, gallery, video}): Promise<{coverUrl; gallery:{token,url}[]; videoUrl}>`：
  - 图片 Sharp 转 WebP，key 为 `vibegame/covers/*` 与 `vibegame/gallery/*`。
  - 视频仅接受 MP4、≤50MB，key 为 `vibegame/videos/*`；不转码、不执行附件内容。
  - 附件必须通过飞书媒体下载接口成功落盘后再上传 S3；禁止把可能过期的 `tmp_url` 当作永久视频源，下载失败即使该行同步失败并告警。
  - 图片设置 `limitInputPixels`，附件下载设置硬上限。

- [ ] **Step 1: Write failing tests**
  - 白名单断言敏感列永不出现；缺必需列抛错；分页 `has_more` 与 revision 变更被处理。
  - 解析覆盖审核/上架组合、可选富文本、空段落、畸形 `标题|说明`、重复标签。
  - `planVibegameSync` 覆盖空表、批量下架熔断、force、单行问题不污染正常行、绝不删除。
  - 媒体覆盖 WebP key、token hash、非 MP4/超限视频拒绝、Sharp 像素上限。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/vibegame/source-table.test.ts libs/vibegame/media.test.ts libs/vibegame/sync-plan.test.ts`
  Expected: FAIL。
- [ ] **Step 3: Implement source reader, parser, media pipeline and sync plan**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test libs/vibegame/source-table.test.ts libs/vibegame/media.test.ts libs/vibegame/sync-plan.test.ts`
  Expected: PASS。
- [ ] **Step 5: Commit Task 3**
  ```bash
  git add libs/vibegame/source-table.ts libs/vibegame/media.ts libs/vibegame/sync-plan.ts libs/vibegame/source-table.test.ts libs/vibegame/media.test.ts libs/vibegame/sync-plan.test.ts
  git commit -m "feat(vibegame): add Feishu source and media pipeline"
  ```

---

### Task 4: 同步编排、PG 存储、目录发布、告警与定时调度

**Files:**
- Create: `libs/vibegame/store.ts`
- Create: `libs/vibegame/catalog.ts`
- Create: `libs/vibegame/publication.ts`
- Create: `libs/vibegame/alerts.ts`
- Create: `libs/vibegame/sync.ts`
- Create: `libs/vibegame/scheduler.ts`
- Create: `app/api/vibegame/sync/route.ts`
- Create: `libs/vibegame/store.test.ts`
- Create: `libs/vibegame/catalog.test.ts`
- Create: `libs/vibegame/publication.test.ts`
- Create: `libs/vibegame/sync.test.ts`
- Modify: `instrumentation.ts`

**Interfaces:**
- `upsertVibegameGames(db, games)`、`hideVibegameGames(db, ids, reason)`、`listStoredVibegameGames(db)`；upsert 保留首次 `listed_at`，不删除历史票/试玩。
- `publishVibegameCatalog(config, games)`、`readVibegameCatalog(config)`、`encodeVibegameCatalog(games)`；catalog schema 排除 token、探针原因与内部字段。`video_url` 非空时在最前生成 `{type:'video',src:video_url,poster:cover_url,caption:'实机玩法演示'}`；其余附件按顺序生成 `{type:'image',src,caption:'游戏截图 N'}`；不探测或编造视频时长。
- `synchronizeVibegame({force, scheduled}): Promise<{status:'ok'|'skipped'|'busy'|'blocked'|'failed'|'unconfigured'; problems?; reason?}>`。
- `sendVibegameAlert(config, text)` 与 `alert_key` 去重；无 `VIBEGAME_ALERT_CHAT_ID` 时不发送，但同步结果仍记录问题。
- `startVibegameScheduler()`：advisory lock `7_301_534`，5 分钟 + 0~30 秒抖动，跨副本共享 `last_synced_at` 节流。
- `POST /api/vibegame/sync?force=1`：timing-safe Bearer `VIBEGAME_SYNC_SECRET`，状态映射对齐 showcase。

- [ ] **Step 1: Write failing tests**
  - 探针失败/手动下架只隐藏；修复后清除 `hidden_at` 与 `embeddable=false`；`listed_at` 不变。
  - catalog 编码拒绝内部字段；发布失败不写半成品；告警 key 相同不重复发送。
  - advisory lock 已被占用返回 `busy`；节流与抖动边界；同步路由 401/409/502/503。
  - 空目录可以发布为空 catalog，但不得写入 mock。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/vibegame/store.test.ts libs/vibegame/catalog.test.ts libs/vibegame/publication.test.ts libs/vibegame/sync.test.ts`
  Expected: FAIL。
- [ ] **Step 3: Implement store, catalog, publication, alerts, sync, scheduler, route and instrumentation branch**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test libs/vibegame/store.test.ts libs/vibegame/catalog.test.ts libs/vibegame/publication.test.ts libs/vibegame/sync.test.ts`
  Expected: PASS。
- [ ] **Step 5: Commit Task 4**
  ```bash
  git add libs/vibegame/store.ts libs/vibegame/catalog.ts libs/vibegame/publication.ts libs/vibegame/alerts.ts libs/vibegame/sync.ts libs/vibegame/scheduler.ts app/api/vibegame/sync/route.ts libs/vibegame/*.test.ts instrumentation.ts
  git commit -m "feat(vibegame): add catalog sync and scheduling"
  ```

---

### Task 5: 公开读模型、实时榜单 API 与同源封面 API

**Files:**
- Create: `libs/vibegame/load.ts`
- Create: `libs/vibegame/queries.ts`
- Create: `app/api/vibegame/games/route.ts`
- Create: `app/api/vibegame/cover/[id]/route.ts`
- Create: `libs/vibegame/load.test.ts`
- Create: `libs/vibegame/queries.test.ts`
- Create: `libs/vibegame/cover-route.test.ts`

**Interfaces:**
- `listVibegameGames(): Promise<RankedVibegameGame[]>`：读 S3 catalog + PG 聚合 votes/playtests，按 `rankGames` 排序。
- `getVibegameGame(id): Promise<RankedVibegameGame | null>`、`getVibegameRelatedGames(id, limit=3)`。
- `VibegameCatalogNotFoundError` 与 `VibegameUnavailableError` 区分空目录和基础设施失败。
- `GET /api/vibegame/games` → `{ games:RankedVibegameGame[]; serverTime:string }`，`Cache-Control: no-store`。
- `GET /api/vibegame/cover/[id]`：只接受 catalog 中存在且 URL 位于配置 S3 host 下 `vibegame/covers/` 的对象，使用签名 S3 GET 返回字节，`Cache-Control: public, max-age=86400`；未知/下架 404，非法前缀 404，基础设施失败 502/503。

- [ ] **Step 1: Write failing tests**
  - catalog 404 返回空列表；网络/解析失败抛 unavailable，不返回假数据。
  - 聚合计数、排名、相关游戏优先同分类再按热度；内部字段不出现在 API。
  - 封面 host/前缀/下架/缓存头/错误映射。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/vibegame/load.test.ts libs/vibegame/queries.test.ts libs/vibegame/cover-route.test.ts`
  Expected: FAIL。
- [ ] **Step 3: Implement load/query layer and both routes**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test libs/vibegame/load.test.ts libs/vibegame/queries.test.ts libs/vibegame/cover-route.test.ts`
  Expected: PASS。
- [ ] **Step 5: Commit Task 5**
  ```bash
  git add libs/vibegame/load.ts libs/vibegame/queries.ts app/api/vibegame/games/route.ts 'app/api/vibegame/cover/[id]/route.ts' libs/vibegame/load.test.ts libs/vibegame/queries.test.ts libs/vibegame/cover-route.test.ts
  git commit -m "feat(vibegame): add public catalog and cover APIs"
  ```

---

### Task 6: 复用登录扩展与真实投票 API

**Files:**
- Modify: `libs/showcase/auth.ts`
- Modify: `libs/showcase/auth.test.ts`
- Modify: `libs/showcase/rate-limit-guard.ts`
- Modify: `libs/showcase/rate-limit-guard.test.ts`
- Modify: `app/[locale]/(landing)/showcase/components/ShowcaseLoginDialog.tsx`
- Create: `libs/vibegame/votes.ts`
- Create: `libs/vibegame/votes.test.ts`
- Create: `app/api/vibegame/votes/route.ts`
- Create: `app/api/vibegame/votes/route.test.ts`

**Interfaces:**
- `safeReturnPath` 白名单扩展为 `/^\/(?:zh\/)?(?:showcase|vibegame)(?:\/|$)/`；`buildAuthErrorUrl` 原默认 `/showcase` 不变。
- `ShowcaseLoginDialog` 增加 `description?: string`，默认文案保持不变。
- 共享限流新增 `vibegameVote:{scope:'vibegame_vote',limit:20,windowSeconds:60}`。
- `castVibegameVote(db,{accountUid,gameId,now})`、`cancelVibegameVote(db,{accountUid,gameId,now})`、`getVibegameVoteState(...)`。
- `POST/DELETE /api/vibegame/votes` body `{gameId}`；POST 返回 `VibegameVoteResult`，DELETE 幂等返回当前状态。`VIBEGAME_VOTING_DISABLED=1` 时两者均返回 `403 voting_closed`，冻结期不允许增删票。
- 错误码：`401 login_required`、`403 voting_closed`、`404 game_not_found`、`409 already_voted`、`409 daily_limit`、`429 rate_limited`、`503 unavailable`。

- [ ] **Step 1: Write failing tests**
  - `safeReturnPath('/vibegame/play/x')`、`'/zh/vibegame'` 允许；`'//evil.com'`、`'/vibegame.evil.com'`、`'/showcase.evil.com'` 拒绝。
  - 事务测试：同游戏重复 409、每日第 11 票 409、撤回返还额度、已下架 404、并发只有一个成功、北京时间午夜边界。
  - 路由测试按 showcase 顺序覆盖 Origin/session/IP/rate limit/body/业务分支与 `no-store`。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/showcase/auth.test.ts libs/showcase/rate-limit-guard.test.ts libs/vibegame/votes.test.ts app/api/vibegame/votes/route.test.ts`
  Expected: FAIL。
- [ ] **Step 3: Implement minimal auth/UI extension, vote service and route**
  - 事务内 `SELECT ... FOR UPDATE` 锁游戏行；日期使用单次 `clock_timestamp() at time zone 'Asia/Shanghai'`。
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test libs/showcase/auth.test.ts libs/showcase/rate-limit-guard.test.ts libs/vibegame/votes.test.ts app/api/vibegame/votes/route.test.ts`
  Expected: PASS。
- [ ] **Step 5: Commit Task 6**
  ```bash
  git add libs/showcase/auth.ts libs/showcase/auth.test.ts libs/showcase/rate-limit-guard.ts libs/showcase/rate-limit-guard.test.ts 'app/[locale]/(landing)/showcase/components/ShowcaseLoginDialog.tsx' libs/vibegame/votes.ts libs/vibegame/votes.test.ts app/api/vibegame/votes/route.ts app/api/vibegame/votes/route.test.ts
  git commit -m "feat(vibegame): add authenticated voting"
  ```

---

### Task 7: 有效试玩 HMAC 去重与上报 API

**Files:**
- Create: `libs/vibegame/playtest.ts`
- Create: `libs/vibegame/playtest.test.ts`
- Create: `app/api/vibegame/playtest/route.ts`
- Create: `app/api/vibegame/playtest/route.test.ts`
- Create: `app/[locale]/(landing)/vibegame/utils/client-hash.ts`
- Create: `app/[locale]/(landing)/vibegame/utils/client-hash.test.ts`
- Modify: `libs/showcase/rate-limit-guard.ts`
- Modify: `libs/showcase/rate-limit-guard.test.ts`

**Interfaces:**
- `collectClientHashInput(): ClientHashInput` 从浏览器读取 `userAgent/language/platform/timezone/screen/colorDepth/hardwareConcurrency`；`buildClientHash(input = collectClientHashInput()): Promise<string>` 仅对该 JSON 做 SHA-256，返回 64 位 hex；不发送原始特征。
- `hashVibegameVisitor(secret, ip, clientHash): string` = HMAC-SHA256 hex。
- `recordVibegamePlaytest(db,{gameId,ip,clientHash,activeSeconds,now})` 返回 `VibegamePlaytestResult`。
- `POST /api/vibegame/playtest` body `{gameId,clientHash,activeSeconds}`；`activeSeconds` 必须为 60..86400 的整数。
- 共享限流新增 `vibegamePlaytest:{scope:'vibegame_playtest',limit:5,windowSeconds:60}`。

- [ ] **Step 1: Write failing tests**
  - 非法 hash、缺 IP、缺 secret、非整数/不足 60 秒、未上架游戏、限流。
  - HMAC 确定性且不包含明文 IP；同 visitor/game/北京时间自然日第二次返回 `counted:false, alreadyCounted:true`；跨日可再次计数。
  - `INSERT ... ON CONFLICT DO NOTHING RETURNING` 的幂等分支。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/vibegame/playtest.test.ts app/api/vibegame/playtest/route.test.ts 'app/[locale]/(landing)/vibegame/utils/client-hash.test.ts'`
  Expected: FAIL。
- [ ] **Step 3: Implement client hash, server dedupe, rate limit scope and route**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test libs/vibegame/playtest.test.ts app/api/vibegame/playtest/route.test.ts 'app/[locale]/(landing)/vibegame/utils/client-hash.test.ts'`
  Expected: PASS。
- [ ] **Step 5: Commit Task 7**
  ```bash
  git add libs/vibegame/playtest.ts libs/vibegame/playtest.test.ts app/api/vibegame/playtest/route.ts app/api/vibegame/playtest/route.test.ts 'app/[locale]/(landing)/vibegame/utils/client-hash.ts' 'app/[locale]/(landing)/vibegame/utils/client-hash.test.ts' libs/showcase/rate-limit-guard.ts libs/showcase/rate-limit-guard.test.ts
  git commit -m "feat(vibegame): add deduplicated playtest reporting"
  ```

---

### Task 8: Top 15 核验导出 API

**Files:**
- Create: `libs/vibegame/export.ts`
- Create: `libs/vibegame/export.test.ts`
- Create: `app/api/vibegame/export/route.ts`
- Create: `app/api/vibegame/export/route.test.ts`

**Interfaces:**
- `exportVibegameRanking({limit,format}): Promise<{rows; contentType; body}>`。
- 行字段：`game_id,name,author,url,votes,playtests,score,listed_at,recent_24h_votes,recent_24h_playtests`。
- `toVibegameCsv(rows): string` 对以 `= + - @` 开头的单元格加单引号前缀，防 CSV formula injection。
- `GET /api/vibegame/export?limit=15&format=csv|json`：Bearer `VIBEGAME_SYNC_SECRET`，limit 1..15，`no-store`。

- [ ] **Step 1: Write failing tests**
  - 排名与最近 24 小时聚合、JSON/CSV、limit clamp、未授权 401、CSV 公式注入转义、字段顺序。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/vibegame/export.test.ts app/api/vibegame/export/route.test.ts`
  Expected: FAIL。
- [ ] **Step 3: Implement export service and route**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test libs/vibegame/export.test.ts app/api/vibegame/export/route.test.ts`
  Expected: PASS。
- [ ] **Step 5: Commit Task 8**
  ```bash
  git add libs/vibegame/export.ts libs/vibegame/export.test.ts app/api/vibegame/export/route.ts app/api/vibegame/export/route.test.ts
  git commit -m "feat(vibegame): add ranking export"
  ```

---

### Task 9: 真实客户端 Store、登录补投与 30 秒榜单刷新

**Files:**
- Create: `app/[locale]/(landing)/vibegame/components/VibeGameStoreProvider.tsx`
- Create: `app/[locale]/(landing)/vibegame/utils/vibegame-api.ts`
- Create: `app/[locale]/(landing)/vibegame/utils/vibegame-api.test.ts`
- Modify: `app/[locale]/(landing)/vibegame/layout.tsx`
- Modify: `app/[locale]/(landing)/vibegame/components/GameVoteButton.tsx`
- Modify: `app/[locale]/(landing)/vibegame/sections/VibeGameHero.tsx`
- Modify: `app/[locale]/(landing)/vibegame/sections/VibeGamePlaza.tsx`
- Modify: `app/[locale]/(landing)/vibegame/[id]/components/GameDetailClient.tsx`
- Delete: `app/[locale]/(landing)/vibegame/utils/mock-store.tsx`
- Delete: `app/[locale]/(landing)/vibegame/components/MockLoginDialog.tsx`
- Reuse: `showcase/utils/useVotes.ts` 的 pending-action 与登录后补投模式

**Interfaces:**
- `VibeGameStoreProvider({initialGames,initialUser,children})`。
- `useVibeGameStore()` 返回 `{games,user,remainingVotes,status,error,vote,cancelVote,refresh,openLogin,closeLogin,loginOpen,pendingVoteGameId}`。
- `vibegame-api.ts`：`fetchGames()`、`castVote(gameId)`、`cancelVote(gameId)`、`reportPlaytest(...)`，统一解析 `{error}` 并抛类型化错误。
- 未登录投票写入 `sessionStorage['vibegame:pending-vote']`，OAuth 返回后自动补投并清除；失败保留可重试状态。
- 页面隐藏时停止轮询；重新可见/聚焦时立即刷新；刷新失败显示明确错误与重试，不保留“成功”假象、不注入 mock。

- [ ] **Step 1: Write failing tests**
  - API 请求/错误映射；reducer 更新票数、剩余额度、热度与排名；pending vote 跨 remount 保留并在成功后清除；轮询可见性门控。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test 'app/[locale]/(landing)/vibegame/utils/vibegame-api.test.ts'`
  Expected: FAIL。
- [ ] **Step 3: Implement real provider/API client and migrate consumers**
  - `layout.tsx` 服务端读取 `initialGames/initialUser`，使用真实 `ShowcaseLoginDialog` 与活动文案。
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test 'app/[locale]/(landing)/vibegame/utils/vibegame-api.test.ts'`
  Expected: PASS。
- [ ] **Step 5: Commit Task 9**
  ```bash
  git add 'app/[locale]/(landing)/vibegame/components/VibeGameStoreProvider.tsx' 'app/[locale]/(landing)/vibegame/utils/vibegame-api.ts' 'app/[locale]/(landing)/vibegame/utils/vibegame-api.test.ts' 'app/[locale]/(landing)/vibegame/layout.tsx' 'app/[locale]/(landing)/vibegame/components/GameVoteButton.tsx' 'app/[locale]/(landing)/vibegame/sections/VibeGameHero.tsx' 'app/[locale]/(landing)/vibegame/sections/VibeGamePlaza.tsx' 'app/[locale]/(landing)/vibegame/[id]/components/GameDetailClient.tsx'
  git rm 'app/[locale]/(landing)/vibegame/utils/mock-store.tsx' 'app/[locale]/(landing)/vibegame/components/MockLoginDialog.tsx'
  git commit -m "feat(vibegame): replace mock store with live data"
  ```

---

### Task 10: 三页真实取数、试玩计时、海报与 URL 筛选

**Files:**
- Modify: `app/[locale]/(landing)/vibegame/page.tsx`
- Modify: `app/[locale]/(landing)/vibegame/[id]/page.tsx`
- Modify: `app/[locale]/(landing)/vibegame/[id]/components/GameDetailClient.tsx`
- Modify: `app/[locale]/(landing)/vibegame/play/[id]/page.tsx`
- Modify: `app/[locale]/(landing)/vibegame/play/[id]/components/PlayShellClient.tsx`
- Modify: `app/[locale]/(landing)/vibegame/components/SharePosterDialog.tsx`
- Modify: `app/[locale]/(landing)/vibegame/sections/VibeGamePlaza.tsx`
- Modify: `app/[locale]/(landing)/vibegame/utils/vibegame.config.ts`
- Create: `app/[locale]/(landing)/vibegame/utils/playtest-timer.ts`
- Create: `app/[locale]/(landing)/vibegame/utils/playtest-timer.test.ts`
- Delete: `app/[locale]/(landing)/vibegame/utils/mock-games.ts`

**Interfaces:**
- `/vibegame` 使用 `listVibegameGames()`；`/[id]` 使用 `getVibegameGame(id)` + related；`/play/[id]` 使用 `getVibegameGame(id)` + related，未知/下架 `notFound()`。
- `PlayShellClient({game,related})` 不再从 Provider 反查游戏；`GameDetailClient({initialGame,related})` 同样接收服务端数据。
- `shouldAccumulatePlaytest({frameLoaded,visibilityState,windowFocused,activeElementIsIframe,interacted,reported}): boolean`。
- 计时器仅在 iframe 已加载、页面可见、窗口聚焦、`document.activeElement === iframe`、已发生真实交互且未上报时累加；到 60 秒调用一次 API，结果写入 Store。
- `SharePosterDialog` 仅从 `/api/vibegame/cover/${id}` 加载 Canvas 图片；加载失败显示错误并禁用保存，移除黑块兜底。
- `VibeGamePlaza` 使用 `useSearchParams` 同步 `tab/cat/q/page`，每页 12 条；目录为空显示「首批参赛游戏即将上架」，筛选为空显示「没有找到匹配的游戏」。
- `utils/vibegame.config.ts` 保留奖项与占位符，但投稿链接改为服务端注入的 `submitFormUrl`；`VIBEGAME_FEISHU_FORM_URL` 缺失时按钮明确置灰并显示「报名通道即将开启」，不静默跳转。
- 视频 `duration` 可为空，UI 不渲染空时长；CTA 补齐 `utm_source=vibegame_play&utm_campaign=s1&ref=<gameId>`。

- [ ] **Step 1: Write failing tests**
  - 计时器真值表：未加载、后台、失焦、焦点在外层、未交互、已上报均不累加；满足全部条件才累加。
  - 页面源码/SEO 测试断言不再引用 `MOCK_GAMES`，详情/试玩页调用真实 loader。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test 'app/[locale]/(landing)/vibegame/utils/playtest-timer.test.ts'`
  Expected: FAIL。
- [ ] **Step 3: Implement server data wiring, timer, poster proxy and URL state**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test 'app/[locale]/(landing)/vibegame/utils/playtest-timer.test.ts'`
  Expected: PASS。
- [ ] **Step 5: Commit Task 10**
  ```bash
  git add 'app/[locale]/(landing)/vibegame/page.tsx' 'app/[locale]/(landing)/vibegame/[id]/page.tsx' 'app/[locale]/(landing)/vibegame/[id]/components/GameDetailClient.tsx' 'app/[locale]/(landing)/vibegame/play/[id]/page.tsx' 'app/[locale]/(landing)/vibegame/play/[id]/components/PlayShellClient.tsx' 'app/[locale]/(landing)/vibegame/components/SharePosterDialog.tsx' 'app/[locale]/(landing)/vibegame/sections/VibeGamePlaza.tsx' 'app/[locale]/(landing)/vibegame/utils/vibegame.config.ts' 'app/[locale]/(landing)/vibegame/utils/playtest-timer.ts' 'app/[locale]/(landing)/vibegame/utils/playtest-timer.test.ts'
  git rm 'app/[locale]/(landing)/vibegame/utils/mock-games.ts'
  git commit -m "feat(vibegame): wire real pages, playtests, and sharing"
  ```

---

### Task 11: 导航、i18n、SEO、Sitemap 与 mock 清理

**Files:**
- Modify: `libs/config.tsx`
- Modify: `libs/i18n/messages/zh.json`
- Modify: `libs/i18n/messages/en.json`
- Modify: `libs/seo/site.test.ts`
- Modify: `libs/seo/sitemap.ts`
- Modify: `proxy.ts`
- Create: `app/[locale]/(landing)/vibegame/seo.test.ts`
- Modify: `app/[locale]/(landing)/vibegame/page.tsx`
- Modify: `app/[locale]/(landing)/vibegame/[id]/page.tsx`
- Modify: `app/[locale]/(landing)/vibegame/play/[id]/page.tsx`
- Create: `docs/superpowers/runbooks/vibegame-operations.md`
- Modify: `README.md`

**Interfaces:**
- Navbar 新增 `{textI18nKey:'components.navbar.links.vibegame', href:'/vibegame'}`；zh=`游戏大赛`，en=`Vibe Game Contest`。
- `/vibegame` canonical；`/[id]` canonical + 封面 OG + `VideoGame`/`BreadcrumbList` JSON-LD；`/play/[id]` `robots:{index:false,follow:true}`。
- `libs/seo/sitemap.ts` 增加 `/vibegame` 静态项。
- 删除 `proxy.ts` 的 `vibegame-mock/` matcher 例外。
- Runbook 记录建表、同步、导出、告警、下架/恢复、结榜冻结与回滚步骤，只写变量名，不写 secret。

- [ ] **Step 1: Write failing tests**
  - config 含 `/vibegame`；zh/en 均有 `vibegame` 非空 key；sitemap 含 `/vibegame`；play 页 noindex；详情页封面 OG 与 JSON-LD；proxy 不再包含 mock 例外。
- [ ] **Step 2: Run tests to verify failure**
  Run: `node --test libs/seo/site.test.ts 'app/[locale]/(landing)/vibegame/seo.test.ts'`
  Expected: FAIL。
- [ ] **Step 3: Implement nav/i18n/SEO/sitemap/runbook and remove mock route exception**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `node --test libs/seo/site.test.ts 'app/[locale]/(landing)/vibegame/seo.test.ts'`
  Expected: PASS。
- [ ] **Step 5: Commit Task 11**
  ```bash
  git add libs/config.tsx libs/i18n/messages/zh.json libs/i18n/messages/en.json libs/seo/site.test.ts libs/seo/sitemap.ts proxy.ts 'app/[locale]/(landing)/vibegame/seo.test.ts' 'app/[locale]/(landing)/vibegame/page.tsx' 'app/[locale]/(landing)/vibegame/[id]/page.tsx' 'app/[locale]/(landing)/vibegame/play/[id]/page.tsx' docs/superpowers/runbooks/vibegame-operations.md README.md
  git commit -m "feat(vibegame): add navigation, SEO, and operations docs"
  ```

---

### Task 12: 全量验证、浏览器验收与 PR 准备

**Files:**
- No product code unless verification finds a defect.

**Interfaces:**
- Consumes: Task 1–11 全部接口。
- Produces: 可评审的 feature branch、验证记录与 PR 描述；不自动推送或部署。

- [ ] **Step 1: Run unit/integration/regression gates**
  ```bash
  pnpm test:vibegame
  pnpm test:showcase
  pnpm test:db
  pnpm typecheck
  pnpm lint:check
  pnpm build
  ```
  Expected: 全部 PASS；任何失败先修根因，不跳过、不降级为 mock。
- [ ] **Step 2: Run local real-stack browser QA with ego-browser**
  - 使用本地 PG、独立飞书测试表与真实同步结果；不得使用生产 secret。
  - `/vibegame`：真实目录、TOP 1–4、网格/列表、排序/分类/搜索/分页 URL 刷新保持、空态与无结果态。
  - 投票：未登录点击 → 登录 → 自动补投 → 撤回 → 每日上限；刷新后状态保持。
  - `/[id]`：视频/截图切换、OG、JSON-LD、未知/下架 404。
  - `/play/[id]`：Navbar 完全被覆盖、顶栏收起、全屏、60 秒计数、同自然日重复不计数、切后台暂停。
  - 分享：复制详情页 UTM、二维码海报 PNG 下载、封面接口同源无 Canvas 污染。
  - 移动端 `390×844`：三页无横向溢出，底部操作栏可用。
- [ ] **Step 3: Run fresh review**
  - Native 执行：派一个只读 reviewer 检查整个 diff，重点 Review Focus 五项。
  - Subagent-driven 执行：按计划每任务 reviewer，最后再做 whole-branch review。
  - 修复所有确认的问题并重跑相关门禁。
- [ ] **Step 4: Prepare PR, do not push or deploy**
  - PR 标题建议：`feat(vibegame): add Feishu-backed contest platform backend`
  - PR 描述列出数据库迁移、环境变量、飞书表字段、验证结果、未执行的生产步骤。
  - 只有用户明确要求时才 push、创建 PR、构建 content 仓库镜像或替换生产 deployment。
- [ ] **Step 5: Commit any review fixes**
  - 只暂存 review findings 明确点名的文件，禁止 `git add .`；提交信息 `fix(vibegame): address review findings`。

---

## Self-Review

- **Spec coverage**：Task 1 覆盖 DB/类型/配置；Task 2–4 覆盖飞书、SSRF、探针、S3、同步、告警、调度；Task 5–8 覆盖目录、投票、试玩、导出、封面；Task 9–10 覆盖三页真实数据、登录补投、海报、筛选；Task 11 覆盖导航/SEO/运维；Task 12 覆盖构建与浏览器验收。
- **Step scan**：每个任务都有失败测试、实现、通过测试、提交四步；接口名跨任务一致。
- **Type consistency**：统一使用 `VibegamePublicGame`、`RankedVibegameGame`、`VibegameVoteResult`、`VibegamePlaytestResult`；API 与 Store 不另造同义类型。
- **Review Focus**：SSRF 归 Task 2，隐私归 Task 3–5，投票并发归 Task 6，试玩误计归 Task 7/10，批量下架与 mock 回退归 Task 4/9/12。
- **Proportion**：计划只固定文件、接口、测试与验证，不展开具体实现代码；组件像素级样式沿用已批准 mock。
