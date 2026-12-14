# 《我的第一款游戏 · Vibe Game 创作大赛》官网 Web 平台设计规格

- **日期**：2026-12-09
- **目标分支与代码库**：`labring/sealos.run` 线上生产分支 `origin/v1`（Next.js 16 App Router + React 19 + Tailwind CSS v4 + Geist + ShadCN/Radix UI + PostgreSQL + S3 + Biome + pnpm 10）
- **状态**：核心决策已确认（2026-12-09），待设计评审后进入 `superpowers:writing-plans` 并基于最新 `origin/v1` 建独立 worktree 开发

---

## 1. 背景与目标（Intent & Why）

为《我的第一款游戏 · Vibe Game 创作大赛》（第一季）在 Sealos 官方中文主站（`sealos.cn` / `sealos.run`）搭建官方活动承载页与嵌入式游戏试玩平台。

核心业务闭环：
1. **0 门槛试玩引流**：任何通过微信群、B 站、小红书点开链接的访客，在 3 秒内就能在官网页面内直接玩到参赛游戏，绝不弹登录框劝退。
2. **社交互动与裂变**：试玩页自带可收起的官方互动栏，支持**登录点赞投票**、**一键复制带 UTM 的专属试玩链接**、**浏览器端一键生成带二维码的官方分享海报 PNG**。
3. **创作者转化与拉新**：把「试玩别人的 AI 小游戏」顺滑转化为「下载 Sealos Desktop → 用 AI 生成游戏一句话上线 → 填飞书表单参赛领 ¥20 算力补贴与现金大奖」。

### 目标（Goals）
- **100% 官网原生视觉**：复用 `origin/v1` 顶部导航、底部 Footer、白底/微蓝渐变 Hero、网格纹理、Geist 字体与 ShadCN 按钮/弹窗体系，与现有 `/showcase` 属于同一设计家族。
- **Web 嵌入式试玩**：每个通过审核并上架的参赛网页游戏，均可直接嵌在 `/vibegame/play/[id]` 的安全隔离 `iframe` 舞台内畅玩。
- **复用官网现成基础设施**：直接复用 `origin/v1` 已投产的 Sealos OAuth + 国内手机号验证码 + 阿里云滑块登录、PostgreSQL 连接池与多副本共享限流（`site_rate_limits`）、飞书多维表格同步模式与 S3 图床。
- **零侵入现有业务**：现有 `/showcase` 的路由、表结构、S3 前缀（`showcase/*`）、投票规则保持 100% 不变。

### 非目标（Non-Goals）
- 不支持用户上传 HTML/JS 压缩包（ZIP）由官网托管或在线构建（活动规则要求选手通过 Sealos 部署公网 HTTPS 链接）。
- 不新建独立后台管理系统页面（`/vibegame/admin`）：投稿与审核管理全部在飞书表单与飞书多维表格中完成。
- 不在本阶段修改 Astro v2（`main` 分支）代码，也不在此 PR 中部署本地两款旗舰种子游戏（`BONKWORK`、`VOLT ROULETTE`）到云端。
- 不在前端自动接入真金白银发券接口：¥10 过审补贴发放状态由运营在飞书多维表格内人工核对并管理。

### 反目标（Anti-Goals）
- **禁止静默兜底/假数据**：配置缺失或表格尚无过审作品时，显示清晰空态或不可用提示，绝不注入假作品、假票数或静默降级逻辑。
- **禁止把开发说明/内部术语写进界面文案**：所有页面文字只面向玩家与参赛创作者，不出现「iframe 沙箱」「飞书同步」「防刷策略」等工程内部词。
- **禁止将隐私字段拉出飞书**：选手手机号、微信号、实名主体、发券备注等列绝不被官网读取、存储或暴露到公开接口。

---

## 2. 方案对比与选型（Approaches）

在动工前评估了三种架构路径，用户已拍板选择 **方案 B**：

| 方案 | 核心思路 | 权衡与取舍 | 结论 |
| --- | --- | --- | --- |
| 方案 A：官网站内直投 + 内置审核台 | 官网新增登录投稿表单、自建审核页与实时前端提交体检 | 站内体验闭环最强，但需额外面向多副本维护投稿上传、审核权限与状态流转，开发与运营工具维护成本更高 | 未选用 |
| **方案 B：飞书表单投稿 + 飞书多维表格同步（已选定）** | **复用 `/showcase` 久经验证的「飞书表单收稿 → 飞书多维表格人工快审 → 定时/手动同步到 PG + S3 `vibegame/catalog.json`」链路；在官网侧集中投入做好 `/vibegame` 广场 + `/vibegame/play/[id]` 嵌入式试玩、点赞、防挂机试玩统计与海报分享** | 开发路径最短、与团队现有运营习惯 100% 契合、多副本天然无状态；缺点是飞书表单提交瞬间无法实时检测 iframe 嵌入限制，通过「同步管线内自动探测 + 飞书群告警通知运营」补齐 | **选用** |
| 方案 C：外部链接 + 上传 HTML ZIP 托管 | 同时支持外部链接和上传 ZIP 解压运行（参考同事旧版） | 违背「引导用 Sealos 上线」的增长目标，且必须采购独立沙箱域名和对象存储执行隔离，安全与运维复杂度极高 | 明确排除 |

---

## 3. 信息架构与页面设计

新增路由位于 `app/[locale]/(landing)/vibegame/`，继承 `origin/v1` 的 `LandingLayout`（全局 Sticky `Navbar` + `Footer`），默认服务中文主站（`/vibegame`、`/vibegame/play/[id]`，`/zh/*` 与 `/en/*` 自动沿用 `v1` 既有重定向约定）。

### 3.1 活动主广场页：`/vibegame`

页面自上而下由 5 个清晰区块组成，与当前已完成的交互 mock 保持一致：

1. **紧凑活动 Hero + 人气热门榜 TOP 1–4**
   - 沿用官网 `/showcase` Hero 浅蓝微渐变 + 网格底纹视觉语言。
   - **眉标**：`我的第一款游戏 · Vibe Game 创作大赛（第一季）` + `查看活动规则`（平滑锚点至 `#rules`）。
   - **主标题**：`用 AI 做出你的第一款游戏，发上 Sealos 点开就能玩`。
   - **核心激励摘要**：零代码也能参加；通过 Sealos 上线可玩网页游戏即享首次实名 ¥10 + 有效参赛过审 ¥10（共 ¥20 算力补贴，限量 `[N]` 份），冲人气热门榜与官方创意评审奖赢现金大奖。
   - **主行动按钮**：`提交作品参赛`（新标签打开 `VIBEGAME_FEISHU_FORM_URL` 飞书投稿表单；未配置表单链接时按钮明确置灰/显示「报名通道即将开启」，不做静默无效跳转）+ `随机全屏试玩`。
   - **人气热门榜 Steam 大橱窗**：实时展示综合热度前 4 名，左侧自动播放实机预告/截图，右侧展示游戏信息与 2×2 悬停预览缩略图，底部提供 TOP 1–4 切换条；支持全屏试玩、查看详情与点赞。榜单随点赞和有效试玩数据实时重排，不使用独立领奖台。

2. **全部参赛游戏试玩广场（`#plaza`）**
   - **筛选与搜索工具栏**：
     - **排序 Tab**：`人气榜`（默认，按综合热度分排序）、`官方精选`（按 `sort_weight desc` 展示官方推荐与种子旗舰作品）、`最新上线`（按 `listed_at desc`）、`最多试玩`（按有效试玩人次排序）。
     - **视图切换**：Steam 式卡片网格与商店列表两种视图。
     - **游戏分类胶囊筛选**：`全部` + 动态从已上架作品聚合（或预设标准枚举：`动作`、`益智`、`肉鸽`、`策略`、`模拟`、`3D`、`整活`、`其他`）。
     - **关键词搜索**：按游戏名称、一句话简介、作者名、标签、AI 工具实时过滤（URL 查询参数 `?tab=...&cat=...&q=...&page=...` 保持可分享与刷新不丢失）。
     - **「随机试玩」按钮**：从当前已上架且可嵌入的游戏里随机挑一款直达 `/vibegame/play/[id]`。
   - **游戏卡片设计（3 列桌面端 / 2 列平板 / 1 列移动端）**：
     - 16:9 封面图（WebP 优化），左上角展示分类与官方荣誉角标（如「官方精选」「最佳创意」），悬浮显示柔和「查看详情与视频」提示。
     - 标题 + 一句话玩法简介（最多 2 行截断）+ 作者署名 + AI 工具小标签。
     - 底部数据与动作行：有效试玩人次、点赞投票按钮（含当前票数与已投高亮态）、`试玩` 链接直达 `/vibegame/play/[id]`、分享按钮。
   - **空态与异常态**：
     - 目录尚未配置或尚无已上架作品：展示官网风格空态卡片「首批参赛游戏即将上架」+ 引导提交按钮。
     - 搜索无结果：展示「没有找到匹配的游戏」+ 一键清除筛选按钮。

3. **三步参赛引导区**
   - 复用 `ParticipationSteps` 同系轻卡片风格：
     - `01` 用任意 AI 做出网页小游戏（DeepSeek / Claude / Cursor / TRAE 等不限）
     - `02` 交给 Sealos 一句话部署上线，拿到公网试玩链接
     - `03` 填表提交进试玩广场，分享拉票赢奖金与 B 站官号露脸

4. **奖项体系、规则与 FAQ 区（`#rules`）**
   - 完整呈现飞书《活动规则文档》确认口径，所有未拍板参数统一收敛在 `app/[locale]/(landing)/vibegame/utils/vibegame.config.ts` 集中维护，上线前修改一处即可全页生效，当前**原样保留占位符**：
     - 零成本参赛补贴：首次实名 ¥10 + 有效参赛过审 ¥10，合计 ¥20 算力（总预算上限 `[N]` 份，同一实名主体限领 1 次）。
     - 人气试玩榜（页面实时榜单展示为「人气热门榜」）：第 1 名 `[¥XXX]`、第 2–4 名 `[¥YYY]`、第 5–10 名 `[¥ZZZ]`。
     - 官方创意评审奖：最佳创意 / 最离谱整活 / 零代码萌新共 `[X]` 名，各 `[¥AAA]` + 入选 B 站官方试玩视频。
     - 活动时间节点：`[MM.DD]` – `[MM.DD]`（含结榜后 48 小时公示核验期）。
   - 使用 Radix Accordion 实现 4 条常见问答（不会写代码能否参加、¥20 补贴够跑多久、如何防止刷票挂机、审核通过标准）。

5. **底部创作者转化区（`#launch-your-game`）**
   - 复用 `/showcase/[id]` 同款转化区块布局与 `DownloadButtons`（下载 Sealos Desktop），文案聚焦「你的脑洞，也可以变成一款大家都能点开玩的游戏」。

### 3.1.1 游戏详情页：`/vibegame/[id]`

与当前交互 mock 保持一致，采用 Steam 式游戏详情页：

- 顶部面包屑、游戏标题、分类与荣誉徽章。
- 左侧深色影院媒体区：自动播放实机预告视频，支持多截图胶片条切换、上一张/下一张。
- 右侧商店胶囊：封面、作者、分类、AI 工具、平台与操作提示、有效试玩与票数、大号「立即全屏试玩」CTA、点赞与分享。
- 下方内容区：关于这款游戏、玩法亮点、键位/触屏操作、创作者的话、当前榜单名次、参赛引导与相关游戏推荐。
- 未知或已下架 `id` 返回官网风格 `notFound`，不展示 mock 或缓存旧作品。

---

### 3.2 嵌入式试玩壳页：`/vibegame/play/[id]`

这是本次活动最核心的体验与传播落地页，必须保证 **打开 3 秒直接进入游戏、玩完顺手点赞分享、顺便转化去参赛**。

#### 页面布局结构
1. **顶部紧凑官方互动栏（桌面端高度 ~56px，支持一键收起为右上角悬浮展开按钮进入沉浸模式）**
   - **左侧**：`← 返回详情` 链接 + 游戏名称 + `@作者名` + 分类/荣誉徽章。
   - **右侧核心动作组**：
     - **点赞投票按钮**（显眼主互动按钮）：展示实时点赞数；已投票显示已点赞态（可点击撤回）；未登录时点击弹出官网现成的 `ShowcaseLoginDialog`（手机号验证码 + 微信/GitHub OAuth），登录成功后自动完成刚才想投的这一票！
     - **分享按钮**：打开「分享这款游戏」弹窗（详见 3.2.2）。
     - **「我也要做游戏」CTA 按钮**：轻量品牌色描边按钮，打开快速参赛引导（或跳转 `/vibegame#launch-your-game` / 飞书投稿表单，携带 `?utm_source=vibegame_play&utm_campaign=s1&ref=<gameId>`）。
     - **工具图标组**：重新加载游戏、网页全屏切换、收起/展开顶栏、新标签页打开原游戏链接。
2. **主游戏舞台（Iframe Container）**
   - 试玩壳页使用 `fixed inset-0 z-50` 的全屏舞台，完全覆盖官网 Navbar 与 Footer；桌面端舞台高度为 `100dvh` 减去顶部控制栏，移动端再减去底部操作栏。
   - 顶部控制栏可收起；收起后舞台为 100% 边到边纯游戏画面，仅保留右上角展开胶囊。
   - 安全属性固定为：
     ```html
     <iframe
       src={game.url}
       title={game.name}
       sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
       allow="fullscreen; gamepad; autoplay"
       referrerPolicy="no-referrer"
       loading="eager"
     />
     ```
   - **为什么这样配 sandbox**：
     - 参赛游戏均托管在选手独立的 Sealos 公网域名下（与 `sealos.cn` / `sealos.run` 严格跨源），因此允许 `allow-same-origin` **不会**泄露官网 Cookie 或 DOM，但能让 Godot WASM / Three.js / WebGL / Web Audio / `localStorage` 存档正常工作。
     - 明确**不授予** `allow-top-navigation` / `allow-top-navigation-by-user-activation` / `allow-popups`，阻止恶意作品劫持官网主页面跳转钓鱼站或乱弹广告窗。
   - **加载态与异常提示**：
     - iframe `onLoad` 前展示简洁加载态与游戏封面微缩预览。
     - 若作品的 `embeddable` 状态为 `false`（详见第 5 节探针规则）或超过 12 秒未完成加载，给出清晰友好的提示条（告知可能是网络较慢或游戏页面限制了嵌屏）并提供显式按钮「刷新重试」或「在新窗口打开游玩」。
3. **游戏信息与继续发现区放在详情页**
   - `/vibegame/[id]` 承载完整简介、操作提示、AI 工具、创作者社媒链接、榜单数据、相关游戏与参赛引导；`/vibegame/play/[id]` 保持纯沉浸试玩，不额外堆叠信息干扰玩家。
4. **移动端体验（`< 768px`）**
   - 顶部精简为返回按钮 + 标题 + 更多菜单，游戏舞台占满中间区域，底部固定 52px 轻操作条（点赞 / 分享 / 我也要参赛 / 全屏）。

#### 3.2.2 分享弹窗（链接 + 客户端 Canvas 海报）
- **Tab / 区域 1：复制试玩链接**
  - 一键复制带 UTM 的专属试玩页地址：`https://sealos.cn/vibegame/<id>?utm_source=vibegame_share&utm_medium=link&utm_campaign=s1`，复制成功即时反馈。分享落地页与当前 mock 一致，玩家先看到游戏介绍与视频，再进入全屏试玩。
- **Tab / 区域 2：生成分享海报（PNG 下载）**
  - 纯客户端 `<canvas>` 渲染（2x 高清 750×1080 竖版，官网浅色卡片视觉体系，绝不依赖服务端无头浏览器）：
    - 顶部活动标识：《我的第一款游戏 · Vibe Game 创作大赛》
    - 中央圆角 16:9 游戏封面图（通过同源只读封面接口 `/api/vibegame/cover/[id]` 拉取，彻底杜绝 S3 跨域导致 Canvas 污染报错）
    - 游戏名称、作者署名、一句话简介、当前点赞数与有效试玩人次
    - 底部左侧引导语「扫码立即开玩 · 为 TA 投一票」+ 右侧使用 `qrcode` 库实时生成的专属试玩页二维码
  - 提供「保存海报图片」按钮直接下载 `vibegame-<id>.png`。

---

## 4. 数据库设计（`db/vibegame.sql`）

复用线上已配置的 PostgreSQL 实例（`SHOWCASE_DATABASE_URL`，支持通过 `VIBEGAME_DATABASE_URL` 单独覆盖；`libs/db/pool.ts` 会对相同 DSN 自动复用单一连接池，不增加额外连接数预算）。

所有建表语句幂等（`create table if not exists` / `alter table ... add column if not exists`），可安全重复执行：

```sql
-- 1. 过审并同步至官网的参赛游戏主表（飞书多维表格为唯一真源）
create table if not exists vibegame_games (
	id text primary key,                          -- 飞书 record_id
	name text not null,
	subtitle text not null default '',
	summary text not null,
	url text not null,                            -- 经校验的公网 HTTPS 游戏链接
	cover_url text not null,                      -- S3 WebP 封面公网地址
	cover_token text not null,                    -- 飞书封面附件 file_token
	gallery jsonb not null default '[]',          -- 额外附图 [{ token, url }]
	video_url text not null default '',           -- 可选 S3 MP4 实机视频公网地址
	video_token text not null default '',         -- 飞书视频附件 file_token，用于复用未变更媒体
	author text not null,
	author_role text not null default '',
	category text not null default '其他',
	tags jsonb not null default '[]',              -- ["单键街机", "弹幕躲避", ...]
	ai_tools jsonb not null default '[]',         -- ["Claude", "Cursor", ...]
	controls_hint text not null default '',       -- 可选操作说明
	controls jsonb not null default '[]',          -- [{ keys, action }]
	about_paragraphs jsonb not null default '[]', -- ["段落一", "段落二"]
	highlights jsonb not null default '[]',        -- [{ title, detail }]
	creator_note text not null default '',
	platforms jsonb not null default '[]',         -- ["桌面浏览器推荐", "键鼠操作"]
	award_badge text not null default '',         -- 可选荣誉角标，如「官方精选」「最佳创意」
	social_links jsonb not null default '[]',     -- 创作者社媒帖子链接
	sort_weight integer not null default 0,       -- 官方精选置顶权重（不影响人气榜公平排序）
	embeddable boolean not null default true,     -- 同步期 iframe 可嵌入性探针结果
	embed_check_reason text not null default '',  -- 探测失败/拒嵌原因，便于运维排查
	embed_checked_at timestamptz,
	listed_at timestamptz not null default now(), -- 首次上架时间（保留不变）
	hidden_at timestamptz,                        -- 飞书取消勾选「上架」时置位，保留点赞与试玩记录
	updated_at timestamptz not null default now()
);

-- 2. 登录用户点赞投票表
-- 规则对齐飞书《活动规则文档》：同一账号对同一作品限投 1 票（可撤回），单自然日（北京时间）最多投 10 票
create table if not exists vibegame_account_votes (
	account_uid uuid not null,
	game_id text not null references vibegame_games(id) on delete cascade,
	vote_date date not null,                      -- 北京时间日期，用于校验单日投票上限
	created_at timestamptz not null default now(),
	primary key (account_uid, game_id)
);
create index if not exists vibegame_account_votes_game_idx
	on vibegame_account_votes (game_id);
create index if not exists vibegame_account_votes_daily_idx
	on vibegame_account_votes (account_uid, vote_date);

-- 3. 去重有效试玩记录表
-- 规则对齐飞书《活动规则文档》并经用户确认：单访客对同一游戏每个北京时间自然日最多计 1 次
create table if not exists vibegame_playtests (
	game_id text not null references vibegame_games(id) on delete cascade,
	visitor_hash text not null,                   -- HMAC-SHA256(RATE_LIMIT_HASH_SECRET, visitor_key)
	play_day date not null,                       -- 北京时间日期
	active_seconds integer not null check (active_seconds >= 60 and active_seconds <= 86400),
	created_at timestamptz not null default now(),
	primary key (game_id, visitor_hash, play_day)
);
create index if not exists vibegame_playtests_game_idx
	on vibegame_playtests (game_id);

-- 4. 跨副本同步状态与告警去重表（独立于 showcase_sync_state）
create table if not exists vibegame_sync_state (
	id boolean primary key default true check (id),
	alert_key text not null default 'ok',
	last_synced_at timestamptz,
	updated_at timestamptz not null default now()
);
```

---

## 5. 飞书表单 + 多维表格同步管线（`libs/vibegame/*`）

架构严格对标 `libs/showcase/*`，保持完全独立与可单测：

### 5.1 飞书多维表格字段契约（严格白名单读取）

经核查飞书知识空间（`Sealos Vibe Game 游戏比赛`）及云盘，目前仅有既有 `/showcase` 的《Sealos VibeCoding 投稿收集与审核总表》，尚未建立 Vibe Game 专属报名表。**用户已确认新建一张独立的 Vibe Game 多维表格与对应公开报名表单**（上线前可直接通过 `lark-base` 按下表建列，首次同步时亦会对必需列做严格校验与缺失报错）。

官网同步代码**只请求以下白名单列**，表单中收集的联系方式、Sealos 账号实名信息、补贴发放记录等敏感列永远不会被 API 拉取：

| 飞书列名 | 是否必需 | 字段类型建议 | 用途 |
| --- | --- | --- | --- |
| `审核状态` | 必需 | 单选 | 仅当值为 `审核通过` 时允许上架 |
| `上架` | 必需 | 复选框 | 勾选且审核通过则上架；取消勾选则官网下架但保留历史票数与试玩数 |
| `游戏名称` | 必需 | 文本 | 展示标题 |
| `游戏副标题` | 可选 | 文本 | 详情页副标题，如「维多利亚炼金柏青哥肉鸽」 |
| `一句话简介` | 必需 | 文本 | 卡片与海报玩法简介 |
| `详细介绍` | 可选 | 长文本 | 按空行拆成详情页段落；未填写时不渲染「关于这款游戏」 |
| `玩法亮点` | 可选 | 长文本 | 每行 `亮点标题 \| 亮点说明`，解析为详情页编号亮点 |
| `封面图` | 必需 | 附件（首张为封面，其余作附图） | 经 Sharp 转 WebP 传 S3 `vibegame/covers/*` 与 `vibegame/gallery/*` |
| `实机视频` | 可选 | MP4 附件（≤ 50MB） | 上传 S3 `vibegame/videos/*`，作为详情页与首页橱窗实机预告；未填写时仅展示截图 |
| `游戏在线链接` | 必需 | 文本/超链接 | 须为公网 `https://` 链接 |
| `创作者昵称` | 必需 | 文本 | 展示署名 |
| `创作者身份` | 可选 | 文本 | 详情页作者介绍，如「独立游戏创作者 · Godot 爱好者」 |
| `游戏分类` | 可选 | 单选/文本 | 默认 `其他` |
| `标签` | 可选 | 多选/文本（逗号/顿号分隔） | 详情页标签与搜索过滤 |
| `AI 工具` | 可选 | 多选/文本（逗号/顿号分隔） | 展示创作者使用的 AI 工具标签 |
| `操作说明` | 可选 | 文本 | 详情页展示完整键鼠/触屏操作提示 |
| `操作按键` | 可选 | 长文本 | 每行 `按键 \| 动作`，解析为详情页键帽列表 |
| `平台提示` | 可选 | 文本/多选 | 如「桌面浏览器推荐」「手机通用」 |
| `创作者的话` | 可选 | 长文本 | 详情页创作者留言 |
| `官方徽章` | 可选 | 单选/文本 | 如 `官方精选`、`最佳创意`、`最离谱整活`、`零代码萌新` |
| `社媒链接` | 可选 | 文本 | 复用链接解析逻辑，展示 B 站/小红书/知乎/公众号原帖 |
| `排序权重` | 可选 | 数字（整数，默认 0） | 仅用于「官方精选」Tab 置顶排序 |

> 实施补充：以上可选列用于支撑已经批准的 Steam 式详情页与实机视频橱窗，均不改变「飞书表单收稿」的低门槛路径；未填写的可选内容在页面上明确不渲染，不生成假文案。

### 5.2 URL 安全校验与 iframe 可嵌入性自动探针

这是弥补「飞书表单无法实时体检链接」的关键保障，在 `libs/vibegame/embed-probe.ts` 实现：

1. **静态 URL 安全校验（同步强制拦截）**：
   - 仅允许 `https:` 协议（禁止 `http:`、`javascript:`、`data:` 等）。
   - 禁止带用户名/密码的 URL、禁止非标准危险端口（仅允许默认 443）、禁止 `localhost` / `.local` / `.internal` / 字面 IP 地址（IPv4/IPv6）。
   - 解析 DNS（`dns.lookup(..., { all: true })`）并拒绝任何解析到环回、私网（10/8、172.16/12、192.168/16）、链路本地（169.254/16）、CGNAT（100.64/10）、IPv6 私有/环回地址的目标，彻底杜绝 SSRF。
   - HTTP 连接必须固定使用同一轮已校验的解析 IP（自定义 `lookup`），防止校验后 DNS rebinding；每次重定向都重新解析、校验并固定。
   - **不通过静态安全校验的行**：拒绝上架并记录到同步问题列表，飞书群告警通知运营。
2. **在线 iframe 可嵌入性探针**：
   - 对通过安全校验且发生变更（或距上次检测超过 6 小时）的 URL 发起服务端请求（`HEAD` 优先，遇 405/501 改用仅读响应头并立即中止 body 的 `GET`，超时 5 秒，最多跟随 3 次跳转且每次跳转重复做 SSRF 校验）。
   - 检查：
     1. 最终 HTTP 状态码为 `2xx`；
     2. `X-Frame-Options` 不为 `DENY` 且不为 `SAMEORIGIN`；
     3. `Content-Security-Policy`（若存在 `frame-ancestors` 指令）允许官网域名（`sealos.cn` / `sealos.run` / `*` / `https:`）。
   - **已确认策略：严格准入**：若某条勾选上架的作品探针确认被拒嵌或死链（非 2xx / `X-Frame-Options` / `CSP frame-ancestors` 明确拒绝），同步阶段将该行视为待修复问题**不予上架**，并通过飞书群告警准确告知运营原因（如 `「XXX」游戏链接设置了 X-Frame-Options: SAMEORIGIN，无法在官网嵌屏游玩，请联系作者放行`），同时不影响同批次其他正常游戏的同步。作者修复后，下次同步自动恢复上架。

### 5.3 S3 存储隔离、防误清保护与定时同步
- **S3 对象路径独立**：封面写入 `vibegame/covers/<gameId>-<sha256(token)>.webp`、附图写入 `vibegame/gallery/<gameId>-<sha256(token)>.webp`、可选实机视频写入 `vibegame/videos/<gameId>-<sha256(token)>.mp4`（均 `immutable` 长缓存），目录快照写入 `vibegame/catalog.json`（`no-store`），与 `showcase/*` 完全物理隔离。
- **附件真源**：附件必须通过飞书媒体下载接口成功落盘后再上传 S3；禁止把可能过期的 `tmp_url` 当作永久媒体源，下载失败即使该行同步失败并告警。
- **防误清熔断**：沿用 `libs/showcase/sync-plan.ts` 的 `planSync` 防护逻辑——非 `force=1` 时，若单次同步将下架超过一半（且 ≥ 3 个）在线作品，自动中止同步并飞书群告警。
- **定时调度与手动触发**：
  - `POST /api/vibegame/sync`：Bearer `VIBEGAME_SYNC_SECRET` 鉴权，支持 `?force=1`，便于运营在飞书点完审核后随时一键触发即时同步（也可配合飞书自动化 Webhook 调用）。
  - `instrumentation.ts`：当 `VIBEGAME_SYNC_ENABLED === '1'` 时启动跨副本 `pg_try_advisory_lock`（独立锁 ID `7_301_534`）定时同步（默认每 5 分钟同步一次并带随机抖动，避免多副本并发冲突）。

---

## 6. 账号登录、点赞投票、有效试玩与排行榜口径

### 6.1 复用现有官网登录（零新建 OAuthClient）
- 对 `libs/showcase/auth.ts` 做最小外科手术式扩展：
  - 将 `safeReturnPath` 的路径白名单从 `/^\/(?:zh\/)?showcase(?:\/|$)/` 扩展为 `/^\/(?:zh\/)?(?:showcase|vibegame)(?:\/|$)/`（并补充单元测试验证 open-redirect 仍被严格拦截）。
  - `buildAuthErrorUrl` 保留对 `/vibegame` 回跳的支持。
  - 给 `ShowcaseLoginDialog` 增加可选 `description?: string` 属性，`/showcase` 保持原默认文案不变，`/vibegame` 传入活动投票文案。
- 结果：`/vibegame` 与 `/vibegame/play/[id]` 直接复用 `/api/showcase/auth/*`（Sealos OAuth 微信/GitHub 登录 + 国内手机号验证码 + 阿里云滑块）和 `showcase_session` Cookie，**无需在 Sealos Cloud 额外注册任何新的 OAuthClient**！

### 6.2 点赞投票接口与规则（`POST` / `DELETE /api/vibegame/votes`）

> 飞书《活动规则文档》原文依据：「点击『给 TA 投一票』时再唤起轻量账号登录；每名登录用户对同一作品限投 1 票，并设单日总投票上限（如 10 票）。」「站内有效点赞 + 去重有效试玩人次综合排名（结榜前人工复核防刷）。」

- 校验 `isAllowedOrigin` + `SESSION_COOKIE`（未登录返回 `401 login_required`）+ 共享 PG 限流（`site_rate_limits`，scope=`vibegame_vote`）。
- 事务规则（已由用户确认）：
  - 锁定目标 `vibegame_games` 行（须 `hidden_at is null`），防止与下架并发竞争。
  - **同一账号对同一游戏限投 1 票**（主键 `(account_uid, game_id)`；重复投返回 `409 already_voted`）。
  - **单日总投票上限 10 票**（按北京时间 `Asia/Shanghai` 自然日统计 `vibegame_account_votes` 中该账号当日票数，超限返回 `409 daily_limit`）。
  - **支持撤回点赞**（`DELETE /api/vibegame/votes` 传入 `{ gameId }`），撤回后返还当日对应额度。
  - 客户端 `useGameVotes` Hook 支持未登录点击点赞 → 记下待投票 `gameId` → 弹出登录框 → 登录返回后自动补投并高亮反馈。
  - 开关 `VIBEGAME_VOTING_DISABLED=1` 可在活动结榜后一键冻结投票，进入 48 小时公示期。

### 6.3 有效试玩统计（`POST /api/vibegame/playtest`）

> 飞书《活动规则文档》原文依据：「同时满足 4 个条件才计为 1 次有效试玩——① 访客去重（浏览器指纹 + IP）；② 页面处于前台可见状态；③ 期间产生真实键盘、鼠标或触屏交互；④ 累计有效停留 ≥ 60 秒。单访客对同一游戏 24 小时内最多计 1 次。」经用户确认，官网按**北京时间自然日**执行去重，即单访客对同一游戏每天最多计 1 次。

完全遵循上述 4 条件，无静默兜底逻辑，同时如实适配浏览器跨域 iframe 安全边界：
1. **前端活跃计时器**（`/vibegame/play/[id]` 内置）：
   - 仅当 **页面处于前台可见（`document.visibilityState === 'visible'`）**，且检测到 **真实用户交互**（用户点击/触摸进入游戏舞台使 `document.activeElement === iframe`，或窗口内有真实的 `pointerdown`/`keydown`/`touchstart` 且保持 `document.hasFocus()`）时才累加有效试玩秒数。
   - 切后台、最小化、窗口失焦到其他应用、或停留在页面外围不动时自动暂停计时。
   - 累计有效活跃时长首次达到 **60 秒** 时，向 `POST /api/vibegame/playtest` 发送一次上报（携带前端计算的轻量设备/浏览器特征摘要 `clientHash`，同一页面会话只报一次）。
2. **服务端去重与防刷（无兜底分支）**：
   - 校验 `isAllowedOrigin` + 共享 PG 限流（scope=`vibegame_playtest`，基于 IP 哈希）。
   - 严格要求请求提供合法客户端 IP（复用 `clientIp()`，取不到则 fail-closed 返回 `503`）与固定格式 `clientHash`（SHA-256 hex，缺失/非法返回 `400`），服务端计算单向 `visitor_hash = HMAC-SHA256(RATE_LIMIT_HASH_SECRET, "${ip}:${clientHash}")`（不落库明文 IP，也不依赖 Cookie，清除 Cookie 或无痕模式无法绕过）。
   - `INSERT INTO vibegame_playtests ... ON CONFLICT (game_id, visitor_hash, play_day) DO NOTHING`，保证单访客对同一游戏每个北京时间自然日最多计 1 次有效试玩。

### 6.4 综合排行榜与 Top 15 核验导出
- **人气热门榜排序公式**（对应奖项口径「人气试玩榜」）：
  - `热度分 = 有效点赞数 × 3 + 去重有效试玩人次 × 1`
  - 同分按「有效点赞数高 → 首次上架时间早 → ID 字典序」稳定排序。
  - `sort_weight` 仅影响「官方精选」Tab，绝不干预人气榜的公平排序。
- **结榜核验导出接口**：
  - `GET /api/vibegame/export?limit=15&format=csv|json`（Bearer `VIBEGAME_SYNC_SECRET` 鉴权，公网不可未授权访问）。
  - 返回前 N 名作品的：`game_id`, `name`, `author`, `url`, `votes`, `playtests`, `score`, `listed_at`, `recent_24h_votes`, `recent_24h_playtests`，支撑结榜 48 小时公示与人工反作弊复核。

### 6.5 同源封面接口（供海报 Canvas 使用）
- `GET /api/vibegame/cover/[id]`：根据 `id` 从当前目录读取已上架作品的 `coverUrl`，强校验该 URL 必须以 `VIBEGAME_S3_PUBLIC_BASE_URL`（或 `SHOWCASE_S3_PUBLIC_BASE_URL`）下的 `vibegame/covers/` 开头，服务端透传返回图片字节与 `Cache-Control: public, max-age=86400`，确保客户端海报生成 100% 同源无 CORS 报错且零 SSRF 风险。

---

## 7. 环境变量清单

全部为运行时环境变量（绝不作为构建参数），优先复用线上已配好的基础设施，仅新增活动专属变量：

| 环境变量 | 必需 | 说明 |
| --- | --- | --- |
| `VIBEGAME_FEISHU_BASE_TOKEN` | 同步必需 | 活动报名飞书多维表格 `app_token` |
| `VIBEGAME_FEISHU_TABLE_ID` | 同步必需 | 活动报名数据表 `table_id` |
| `VIBEGAME_FEISHU_FORM_URL` | 展示推荐 | 飞书报名投稿表单公开链接（`https://...`） |
| `VIBEGAME_SYNC_ENABLED` | 可选 | 设为 `1` 开启跨副本定时同步与手动同步 |
| `VIBEGAME_SYNC_SECRET` | 运维必需 | ≥ 32 字节随机 Bearer 密钥，用于 `POST /api/vibegame/sync` 与 `GET /api/vibegame/export` |
| `VIBEGAME_VOTING_DISABLED` | 可选 | 设为 `1` 冻结投票（结榜公示期一键开关） |
| `VIBEGAME_ALERT_CHAT_ID` | 可选 | 飞书告警群 `chat_id`（默认不发送；可独立于 `SHOWCASE_ALERT_CHAT_ID`） |
| `VIBEGAME_DATABASE_URL` | 可选 | 不设则直接复用 `SHOWCASE_DATABASE_URL` |
| `VIBEGAME_FEISHU_APP_ID` / `SECRET` | 可选 | 不设则直接复用 `FEISHU_APP_ID` / `FEISHU_APP_SECRET` |
| `VIBEGAME_S3_*` | 可选 | 不设则直接复用 `SHOWCASE_S3_*`（路径隔离在 `vibegame/*` 前缀下） |

共用既有的 `SHOWCASE_AUTH_*`、`SHOWCASE_ALIYUN_CAPTCHA_*`、`RATE_LIMIT_HASH_SECRET`、`PG_POOL_MAX`。

---

## 8. 依赖与构建边界

- **依赖边界**：`qrcode` + `@types/qrcode` 已加入 `package.json`；后端实施不再新增第三方依赖，Sharp、`pg`、`aws4fetch`、Node 内置 `node:test` 全部复用。
- **验证门禁（`origin/v1` 既有规范）**：
  - `pnpm typecheck`（`tsc --noEmit`）
  - `pnpm lint:check`（`biome check`）
  - `node --test libs/vibegame/*.test.ts` + 既有 `pnpm test:showcase`（验证对 `libs/showcase/auth.ts` 的最小改动零回归）
  - `pnpm build`（完整 Next.js standalone 生产构建）
  - 本地端到端浏览器实测（使用本地 PG + 仅限本地测试的目录/两款旗舰游戏启动本地预览，实测桌面端 + 移动端嵌入试玩、收起顶栏、点赞登录流、海报 PNG 下载、60s 试玩计数、筛选搜索；测试目录与 mock 资产严禁进入生产提交或生产回退）

---

## 9. 留给实施者的自主空间（What's Left to the Builder）

以下细节在实施计划与编码阶段按 `origin/v1` 既有风格自主决定，无需反复确认：
- 组件内部拆分粒度、CSS Modules 与 Tailwind 工具类搭配、骨架屏与微交互动效细节。
- 海报 Canvas 的具体排版像素间距与圆角阴影细节（遵循官网浅色极简美学）。
- 单元测试用例的构造方式与 mock 注入接口设计。
- SEO metadata、OpenGraph 卡片与 `JSON-LD` 结构化数据沿用 `/showcase` 现成规范。

---

## 10. 已确认决策（2026-12-09）

1. **同步探针发现游戏链接禁止 iframe 嵌入（或死链）时：严格准入**。
   - 拒绝该行上架，并通过飞书群告警通知运营具体原因，保证广场里每款游戏点开都能在官网内直接畅玩。
   - 若活动期内作者事后修改站点配置禁止了嵌屏，下次 ≥6 小时复检时会自动下架该作品并群告警；作者修复后下次同步自动恢复。
2. **点赞投票规则与人气榜权重已确认**。
   - 同一登录账号对同一游戏限投 1 票，可撤回并返还当日额度；单日最多投 10 票。
   - 人气分 = 有效点赞数 × 3 + 去重有效试玩人次 × 1。
3. **有效试玩去重方式已确认：浏览器特征 + IP**。
   - 客户端轻量浏览器特征摘要 + 服务端 IP 组合做 `HMAC-SHA256` 单向哈希，不依赖 Cookie，不保存明文 IP，无静默兜底分支。
   - 同一访客对同一游戏每个北京时间自然日最多计 1 次。
4. **飞书表格归属与官网导航入口已确认**。
   - 新建独立的 Vibe Game 多维表格与公开报名表单，不混用 `/showcase` 总表，列名按 5.1 契约。
   - 官网顶部主导航栏（Navbar）增加「游戏大赛」入口，链接 `/vibegame`；桌面端与移动端同步展示，并补齐中英文文案。
5. **有效试玩计时的跨域 iframe 边界（显式说明）**。
   - 因第三方游戏运行在跨域 iframe 内，父页面无法窃听 iframe 内每次键盘敲击，但可精确监测「页面前台可见 + 窗口获焦 + 访客已点击进入游戏舞台（`activeElement === iframe`）+ 累计满 60 秒」并结合服务端自然日去重与限流防刷。
