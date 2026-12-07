# Sealos 官网自动化博客运营基础架构设计

- **日期**：2026-12-07
- **目标分支**：`v1`（当前线上 `sealos.cn` 生产分支，已上线飞书博客 CMS）
- **状态**：待最终审阅与批准（已通过独立实现者评审并补齐全部机制细节）

---

## 1. 背景与目标（Intent & Why）

Sealos 官网（`sealos.cn`）的飞书博客 CMS 已于 2026-12-07 随 `v1` 分支上线：博客正文与索引位于飞书空间 `Sealos 官网博客文章`，通过 `/api/blog/drafts` 可将 Markdown 与图片编译写入飞书，切「待发布」约 30 秒上线且免代码发版，站内浏览量每 10 分钟回写飞书并提供 `/api/blog/insights` 查询。

目前缺失的是「上半段全自动运营闭环」：如何定时拉取与分析搜索/站内数据、发现选题与旧文刷新机会、按防编造流程自动生产、经全新独立子代理审稿过门禁后自动上线并核验，以及每日复盘与高频巡检。

本设计借鉴 `nightwhite/su8-growth-ops` 经过实测验证的多班次 Job、每日完成清单、巡检盘点、原料真源与独立审稿自动发布机制，并针对团队在飞书协作的习惯做核心升级：**把飞书知识库节点「官网运营（禁删）」作为人机共享的唯一运营数据库与控制台，把本仓 `operations/` 目录作为本地执行引擎与过程工作区**。

### 目标（Goals）

1. **飞书运营数据库落地**：以 `Sealos 国区运营` 空间下已有的 `官网运营（禁删）` 与 `任务列表` 为核心，建立结构化的多维表格与知识库文档树，使所有定时任务注册、Job 说明书、选题管线、每日执行记录、产品真源与报告均可直接在飞书查阅和编辑。
2. **每个 Job 一篇独立说明书 + 改飞书即生效**：`任务列表` 登记全部定时任务元数据，每个 Job 挂一篇独立飞书文档作为作业书；CC 桌面定时任务与当前对话巡检执行时实时从飞书拉取最新配置与文档，在飞书新增、停用或修改 Job 无需改代码或重配定时任务提示词。
3. **本地 `operations/` 执行引擎落地**：提供统一封装 `lark-cli` 的数据访问层、每日清单生成与打卡脚本、单机原子锁与熔断状态管理、全量只读巡检脚本、博客 CMS 草稿提交/自动发布切状态/发布核验与站内数据拉取脚本、机械事实核查与预检脚本，以及 Agent 铁律入口 `operations/AGENTS.md`。
4. **首期自动运营闭环种子初始化**：将核心闭环 Jobs（巡检、健康检查、站内博客数据、外部搜索数据占位、选题挖掘、博客写手班、独立审稿与自动发布规则、发布核验、收工日报）写入飞书数据库，确保「选题 → 写作 → 独立审稿 → 过门禁自动上线 → 发布核验 → 日报复盘」端到端闭环可跑通。
5. **与现有 `v1` 博客 CMS 和工程门禁无缝兼容**：零改动生产站点业务代码，不泄露任何密钥入库，不破坏 `pnpm lint:check` / `pnpm typecheck` / `pnpm build`。

### 非目标（Non-Goals）

- 不自建运营 Web 后台或额外服务端数据库（飞书知识库 + 多维表格即 UI 与数据库）。
- 首期不一次性迁移 `su8-growth-ops` 的全部 20+ 个 Job（如社区发帖、外链、竞品周报、月度复盘等留作基础跑通后直接在飞书按需追加）。
- 不修改现有 `app/api/blog/*` 路由或 `Sealos 官网博客文章` 空间的 19 列索引表结构。
- 不支持云端/GitHub Actions 托管 Agent 运行时（已确定采用本机 CC 桌面定时任务 + 当前对话定时）。

### 反目标（Anti-Goals：技术上跑通也算失败的情况）

- **未经独立审稿就发上线**：写稿代理审自己的稿、跳过 `claim-check` 或 `blog_preflight`、或任一审核项不通过仍强行切「待发布」。
- **AI 编造事实或经历**：无出处的 Sealos 定价/功能宣称、杜撰第一人称案例、用估算填补缺失的搜索数据。
- **静默兜底与虚假绿灯**：飞书 API 失败、数据源未配置或脚本报错时，绝不静默降级用旧缓存硬跑或报告「盘点正常」。
- **飞书与本地双真源打架**：禁止在本地仓库维护一份会覆盖飞书的 `jobs/*.md` 副本。
- **重复补跑与并发抢写**：当前对话巡检与桌面定时任务互相踩踏、两班抢写同一选题、对同一失败班次无限重试或并发写飞书触发 `1254291`。
- **密钥入库或写入飞书文档**：`BLOG_DRAFT_KEYS`、`BLOG_SYNC_SECRET`、外部统计 API Key 等严禁出现在 Git 仓库或飞书文档中。

---

## 2. 现有资源与硬约束（Constraints）

### 2.1 既有飞书资源（直接复用，禁止重复新建）

| 角色 | 名称 | 标识 | 现状 |
|---|---|---|---|
| 运营空间 | Sealos 国区运营 | `space_id`: `7659369499686112212` | 现有 2 名人类管理员；应用机器人 `cli_a95e23f056ba5cc2` 待本设计批准后加入并授编辑权限 |
| 运营库根节点 | 官网运营（禁删） | `node_token`: `HJsFwORW3iDq5RkbL9tcxOj3nff` / `doc_id`: `G1A3dmTofoH2sxxNOokcdfEnn4b` | 空文档，作为数据库总入口 |
| Jobs 多维表格节点 | 任务列表 | `node_token`: `RLtQwW3mBiiIUOkz4xPc6Ccenjf` / `base_token`: `WP0LbayJbar3wAsZ5M3cV9tInhY` / `table_id`: `tblM588xYVAHylTo` | 新建空表：仅含默认主键文本列 `fldDTrJfyE`（「文本」）与 5 条空行 |
| 同空间产品定位真源 | 运营大纲 → 产品定位（国区公有云） | `IMhVw8KYjiJmiMkVCYLc6unonOg` → `Xbkvwg6ZUiX7KKk1B37cGp8Enth` | 已有完整定位、人群、能力边界与事实支撑，直接引用 |
| 博客 CMS 空间 | Sealos 官网博客文章 | `space_id`: `7715293433165777940` | 线上运行中，机器人 `cli_a95e23f056ba5cc2` 已具编辑权限 |
| 博客文章索引表 | 博客文章索引 | `base_token`: `TXf0bJ601aulHqsWfducxnmancd` / `table_id`: `tbl9SIEo9TQGTqqB` | 19 列正式表，切「待发布」约 30 秒上线 |

### 2.2 既有官网博客接口与校验契约（`v1`）

- `POST /api/blog/drafts` / `PUT /api/blog/drafts/[recordId]`：
  - 使用 `BLOG_DRAFT_KEYS`（`owner:token`）鉴权，密钥存档于本机 `~/.sealos-blog-preview/prod-blog-secrets.txt`。
  - 接口硬锁定 `status` 仅允许 `草稿` 或 `待审核`（见 `libs/blog/schema.ts`）；**自动发布切「待发布」**由专门的 `blog_publish.py` 在全部门禁通过后，通过 `lark-cli base +record-upsert --as bot` 更新 `tbl9SIEo9TQGTqqB` 的 `发布状态` 字段完成（职责分离：草稿提交不能绕过审稿门禁直接上线）。
  - 强校验约束：标题 ≤120 字、摘要 ≤300 字、`slug` 匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$`、分类必须属于 10 个固定规范分类（`AI 实战` / `Kubernetes 教程` / `Docker 容器技术` / `DevOps 实践` / `微服务架构` / `数据库管理` / `监控告警` / `安全加固` / `性能优化` / `故障排查`）、严禁飞书画板块、单次请求 ≤100MB 且最多 12 张图。
- `GET /api/blog/insights`：同用 `BLOG_DRAFT_KEYS` 鉴权，返回飞书索引表全部文章元数据及站内回写浏览量（支持 `status`、`category`、`sort=views_desc|date_desc`）。
- 百度主动推送：`scripts/submit-baidu-urls.mjs`（已含 `/sitemap.xml` 与 `/blog/sitemap.xml`）。

### 2.3 飞书身份与工具约束

- **飞书运行身份（推荐默认，待审阅确认）**：将应用机器人 `cli_a95e23f056ba5cc2` 加入 `Sealos 国区运营` 空间并授予 `官网运营（禁删）` 及下属表格编辑权限（与 `Sealos 官网博客文章` 空间保持一致），所有定时任务与巡检脚本统一使用 `lark-cli --as bot`（无 7 天 user token 过期风险）。初始化加成员步骤由 `init_feishu_db.py` 前置用当前 `--as user` 执行一次即可。
- **`lark-cli` 契约**：
  - 判断成功必须校验退出码 `0` 且 JSON 顶层 `ok == true`（不按 `code == 0` 判断）；
  - 中文 JSON 请求体一律走 stdin 或 cwd 相对路径 `@file`，严禁绝对路径；
  - 对同一张多维表格的所有写操作必须串行（并由本地锁保护），防止并发触发 `1254291`；
  - 初始化 `tblM588xYVAHylTo` 时，将主键文本列 `fldDTrJfyE` 改名为 `任务ID` 并删除 5 条默认空行。
- **仓库 `v1` 工程门禁**：`operations/` 脚本采用 Python 3 标准库实现，零额外 `package.json` 依赖，不干扰 `pnpm lint:check` / `pnpm typecheck` / `pnpm build`；`.dockerignore` 排除 `operations`；`.gitignore` 忽略 `operations/data/` 与 `operations/work/`。

---

## 3. 备选方案对比（Approaches）

| 方案 | 核心做法 | 优点 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **方案 1：直连飞书数据库（零中间缓存层）** | 飞书 `官网运营（禁删）` 为唯一真源；`operations/scripts/` 每次运行直接通过 `lark-cli` 读写任务表、拉取对应 Job 说明书并回写执行清单与选题表；单次任务需要的上下文仅落当次 `operations/work/<run>/` | 架构最简、零缓存一致性问题、零同步代码维护成本；飞书改动 1 秒生效；初期 5–15 个 Job 每次读写 1–2 秒完全够用 | 强依赖飞书 API 实时可达（不可达时严格报错不降级）；需让机器人具备 `Sealos 国区运营` 空间编辑权限以支持长期无人值守 | **已选定**（用户 2026-12-07 拍板） |
| 方案 2：飞书真源 + 班前同步本地只读快照层 | 飞书结构同方案 1，但本地增加 `sync_from_feishu.py` 与 `operations/.cache/` 只读镜像，巡检与子代理统一读本地缓存 | 多子代理并行读取更快、可做本地变更 diff、巡检减少飞书 API 次数 | 多一层同步脚本与缓存过期管理，初期 Job 数量少时收益不抵复杂度 | 暂不采用（后续 Job 规模扩大遇限频时可无痛增量引入） |
| 方案 3：Git 真源 + 单向推飞书展示 | 照搬 `su8-growth-ops` 把 `jobs/*.md` 放 Git，脚本单向同步到飞书展示 | 零飞书读依赖、全 Git 版本历史 | 违背「把飞书文档当数据库」的核心需求，飞书内修改会被同步覆盖 | 排除 |

---

## 4. 架构设计详情

### 4.1 总体分层与数据流

```text
[飞书空间：Sealos 国区运营 / 官网运营（禁删）]  <── 唯一运营数据库 & 人工控制台
   ├── 任务列表（多维表格 Base：任务总表 + 每日执行清单）
   ├── 任务说明书（每个 Job 一篇独立飞书文档）
   ├── 选题与内容管线（多维表格：需求 → briefed → 写作 → 独立审稿 → 自动发布）
   ├── 产品真源与决策（运营铁律与拍板、Sealos 事实真相、真实经历库；衔接隔壁「运营大纲」）
   └── 运营报告归档（日报 / 周报 / 站长分析文档）
            ▲                                      │
            │ 读写（lark-cli --as bot，直连无缓存，Fail-Closed）
            ▼                                      ▼
[本仓 operations/ 本地执行引擎]  ─────────▶  [飞书空间：Sealos 官网博客文章]
   ├── AGENTS.md（入口规则与铁律）              ├── 1) POST /api/blog/drafts（写「待审核」）
   ├── config/feishu.json（仅 ID，零密钥）      └── 2) 过四道门禁 → 切 tbl9SIEo9TQGTqqB「待发布」
   ├── scripts/（清单/打卡/巡检/锁/拉数/发布/核验）      │
   ├── skills/（运营写作/SEO/独立审稿技能）              ▼ 30s 自动同步
   ├── data/（只读快照、health、ops-state、锁文件）  [https://sealos.cn/blog/<slug>]
   └── work/（单篇内容七步流与审稿证据）                │
            ▲                                      │ publish-verify (HTTP 200) & /api/blog/insights
            │ 驱动                                  └───────────────────────┘
[调度层：CC 桌面定时任务（常驻 v1 目录） + 当前对话定时（patrol 巡检）]
```

### 4.2 飞书运营数据库结构（`官网运营（禁删）` 下）

根节点 **`官网运营（禁删）`**（`HJsFwORW3iDq5RkbL9tcxOj3nff`）正文作为导航首页，列出下属 5 个模块的链接、操作规则（如何新增/停用 Job、如何改规则、禁止删除关键列）。

#### 模块 A：`任务列表`（复用已有 Base `WP0LbayJbar3wAsZ5M3cV9tInhY`）

**表 1：`任务总表`（复用已有 `tblM588xYVAHylTo`，主键列改名并清 5 条初始空行）**

| 列名 | 类型 | 说明与约束 |
|---|---|---|
| `任务ID`（原 `fldDTrJfyE` 改名） | 文本（主键） | 唯一英文短 ID，匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$` |
| `任务名称` | 文本 | 中文名称 |
| `分类` | 单选 | `巡检` / `数据拉取` / `选题规划` / `内容生产` / `SEO审计` / `发布核验` / `报告复盘` / `规则文档` |
| `启用状态` | 单选 | `启用` / `暂停` / `已归档`（调度与清单生成仅读取 `启用` 项） |
| `频率` | 单选 | `daily` / `weekly` / `monthly` / `continuous` / `event` |
| `执行时间` | 文本 | 北京时间严格格式：`daily` 写 `HH:MM`（多个英文逗号分隔）；`weekly` 写 `mon 10:30`；`monthly` 写 `1 10:30`；`continuous`/`event` 写说明文本（不生成每日清单固定槽） |
| `所属班次` | 单选 | `patrol` / `scheduled:sealos-ops-morning` / `scheduled:sealos-ops-midday` / `scheduled:sealos-blog-writer` / `scheduled:sealos-ops-evening` / `event` |
| `生效日期` | 文本 | 可选 `YYYY-MM-DD`，未到该日不生成清单槽 |
| `超时分钟` | 数字 | 默认空（脚本默认 90 分钟；写手班填 `180`），供巡检判定卡住 |
| `作业书文档` | 超链接 | 指向「任务说明书」下该 Job 的完整飞书文档 |
| `作业书Token` | 文本 | 对应飞书文档 `node_token`（脚本直拉正文） |
| `最近状态` | 单选 | `未运行` / `进行中` / `成功` / `跳过` / `失败`（由 `job_done.py` 回写） |
| `最近运行时间` | 文本 | `YYYY-MM-DD HH:MM`（北京时间） |
| `最近结果摘要` | 文本 | 一句话证据或报错原因 |
| `版本号` | 文本 | 最后修订日期 `YYYY-MM-DD` |

**表 2：`每日执行清单`（在同 Base `WP0LbayJbar3wAsZ5M3cV9tInhY` 内新建）**

| 列名 | 类型 | 说明与约束 |
|---|---|---|
| `槽位键`（主键） | 文本 | 幂等主键：`YYYY-MM-DD\|<任务ID>\|<HH:MM>` |
| `日期` | 文本 | `YYYY-MM-DD`（北京时间） |
| `计划时间` | 文本 | `HH:MM` |
| `任务ID` | 文本 | 对应 `任务总表.任务ID` |
| `任务名称` | 文本 | 冗余便于阅读 |
| `所属班次` | 文本 | 对应 `任务总表.所属班次` |
| `状态` | 单选 | `未开始` / `进行中` / `已完成` / `跳过` / `异常` |
| `开始时间` | 文本 | `HH:MM` |
| `结束时间` | 文本 | `HH:MM` |
| `执行证据` | 文本 | 完成证据、产出文档链接或跳过/异常原因 |
| `作业书链接` | 超链接 | 指向对应 Job 文档，点击直达 |

#### 模块 B：`任务说明书`（知识库子节点，每个 Job 一篇独立飞书文档）

每篇文档标题统一为 `<任务ID> · <中文名称>`，正文严格遵守固定 7 节结构：
1. `## 为什么做`
2. `## 怎么做`
3. `## 完成标准`（列表项，每条可客观判真假）
4. `## 产出`
5. `## 出事怎么办`
6. `## 边界`
7. `## 迭代记录`（表格：`日期 | 改了什么 | 为什么`）

#### 模块 C：`选题与内容管线`（新建独立多维表格 Wiki 节点）

| 列名 | 类型 | 说明 |
|---|---|---|
| `选题编号`（主键） | 文本 | 如 `SL-001` |
| `选题标题` | 文本 | 拟定中文标题（≤120 字） |
| `目标关键词` | 文本 | 核心搜索查询词 |
| `意图类型` | 单选 | `教程实战` / `部署指南` / `对比替代` / `报错排查` / `架构解析` / `旧文刷新` |
| `博客分类` | 单选 | 与 `libs/blog/schema.ts` 10 个规范分类严格一致 |
| `目标Slug` | 文本 | 英文小写连字符，符合 `BLOG_SLUG_PATTERN` |
| `需求证据` | 文本 | 为什么能搜到（GSC/Bing 证据、站内热文缺口、官方文档/真实 SERP 观察及出处链接），无证据不可开卡 |
| `承接页防互抢` | 文本 | 站内是否已有文档页/落地页承接该词，博客如何差异化并链回 |
| `管线状态` | 单选 | `待备料` / `briefed` / `写作中` / `待复审` / `已进博客CMS` / `已发布` / `阻塞` / `弃用` |
| `关联博客RecordID` | 文本 | 写入 `Sealos 官网博客文章` 索引表后回写 |
| `博客审阅链接` | 超链接 | 指向飞书博客正文或上线后的 `https://sealos.cn/blog/<slug>` |
| `阻塞原因与备注` | 文本 | 卡点说明、`claim-check` / 独立审稿结论摘要 |
| `更新日期` | 文本 | `YYYY-MM-DD` |

#### 模块 D：`产品真源与决策`（知识库父节点 + 3 篇核心文档）

1. **`运营铁律与拍板记录`**：所有者历次拍板决策（冲突时优先级最高，高于单篇 Job 说明书）、自动发布授权边界与红线。
2. **`Sealos 事实真相`**：显式链接并摘要同空间 `运营大纲` 下《产品定位（国区公有云）》《Sealos 国区公有云信任度建设》，补充官网公开能力、应用商店模板与文档出处（每条带核验日期与出处链接）。
3. **`真实经历库`**：记录真实工程排查、部署踩坑与客户迁移素材并标注「能否公开」；未登记的第一人称经历一律禁止编造。

#### 模块 E：`运营报告归档`（知识库父节点）

下设 `日报`、`周报`、`站长分析` 三个子节点，每次报告写为按日期命名的独立飞书文档（如 `2026-12-07 官网运营日报`），并在 `每日执行清单` 回填文档链接。

---

### 4.3 调度契约、并发锁与巡检机制（设计者补充裁定）

为解决「飞书改时间即生效」「`continuous` 任务表达」「飞书读写非原子防抢单」「漏跑补跑防雪崩」四个关键工程契约，做出如下明确规定：

1. **班次与任务 `执行时间` 的对齐契约（`checklist.py`）**：
   - `checklist.py` 每天首次运行时，读取飞书 `任务总表` 中 `启用状态 == 启用` 且 `频率 ∈ {daily, weekly, monthly}` 的记录，按幂等主键 `YYYY-MM-DD|<任务ID>|<HH:MM>` 补齐当日 `每日执行清单`（已存在的槽位绝不覆盖）。
   - `checklist.py --owner <班次名>` 返回该班次名下当日状态为 `未开始`、且 **`计划时间 <= 当前时间 + 15 分钟`**（`LEAD_MIN = 15`，吸收桌面定时调度抖动）的全部槽位。因此你在飞书改某个 Job 的 `执行时间` 或归属班次，或给某班次挂多个子任务，都能按到点窗口精确拉起、既不早跑也不漏跑。
   - `checklist.py --refresh` 仅允许用于**当天**清单补行；若新计划会丢失任何已非 `未开始` 的槽位，严格拒绝并保留原记录；**历史日期严禁刷新**。
2. **`continuous` 类任务（`patrol`、`health-check`）的追踪方式**：
   - `continuous` 与 `event` 类任务**不在 `每日执行清单` 生成固定槽行**（避免一天刷出上百行噪声）。
   - `health-check` 的新鲜度记录在本地 `operations/data/health/latest.json`（含检查时间、HTTP 状态与 verdict）；`ops_inventory.py` 检查距上次健康检查 `> 60 分钟` 时，输出「需执行健康检查」动手项由 `patrol` 触发 `health_check.py`。
   - `patrol` 仅在 `ops_inventory.py` 正常返回退出码 `0` 或 `10` 时更新本地心跳文件 `/tmp/sealos-ops-patrol.heartbeat`；其它退出码视为脚本异常，绝不更新心跳、绝不报「盘点正常」。
3. **单机原子锁与熔断状态（防跨会话并发抢单）**：
   - 因所有定时任务与巡检均运行在本机同一宿主机，使用标准库 `fcntl.flock` 在 `operations/data/.locks/` 维护两类非阻塞排他锁：
     - 槽位锁 `slot-<date>-<job_id>-<hhmm>.lock`：`job_done.py --start` 拿锁并确认飞书状态仍为 `未开始` 后才置 `进行中`；
     - 选题锁 `topic-<选题编号>.lock`：写手班认领 `briefed` 卡前先拿锁并二次校验飞书状态为 `briefed` 后才切 `写作中`；
     - 飞书单表写锁 `feishu-table-<table_id>.lock`：串行化同表写操作，彻底规避飞书 `1254291` 并发写冲突。
   - 熔断与补跑状态存放在 `operations/data/ops-state.json`：
     - **漏跑判定**：`未开始` 且超计划时间 `> 20 分钟`；巡检先核查 CC 平台运行记录（`list_task_runs` / `list_scheduled_tasks`），确认无在跑、无等待重试且该班次当日未补跑过时，允许通过 `run_scheduled_task` **最多补跑 1 次**；若平台未安装该定时任务，则标 `跳过`（「调度未安装」）并在当日日报报备一次。
     - **卡住判定**：`进行中` 超 `超时分钟`（默认 90 分钟，写手班 180 分钟），标出诊断并人工/巡检收尾。
     - **熔断红线**：同一任务当日因接口故障/限频连续 `≥ 2` 次失败或零产出，立即熔断停止补跑，写异常告警与日报。

---

### 4.4 自动运营闭环：选题 → 写作 → 独立审稿 → 自动发布 → 核验

遵循所有者确认的「**`su8-growth-ops` 自动运营 + 独立审稿**」模式：

1. **选题挖掘（`topic-mining`）**：
   - 优先级：① 外部搜索机会词（`search-daily` 启用后最高优先）→ ② 站内 `/api/blog/insights` 现有 11+ 篇覆盖缺口与高浏览主题延展 → ③ `产品定位（国区公有云）` 场景矩阵（部署/迁移/报错/对比/教程）与官方文档实测查证。
   - 首期 `search-daily` 处于 `暂停` 期间，允许基于 ② + ③ + 公开 SERP/官方文档链接出题（每张卡必须附实测 URL 证据与 `承接页防互抢` 说明，**禁止编造任何搜索量或排名数字**）。
   - 达标的选题直接写入 `选题与内容管线`，状态置为 **`briefed`**，供写手班领取。
2. **七步写作与机械质检（`content-shift`）**：
   - 领取一张 `briefed` 选题（加锁并改状态为 `写作中`），拉取飞书「产品真源与决策」三篇文档与最新 `blog-insights` 快照落入 `operations/work/<slug>/context/`。
   - 按七步流产出至 `operations/work/<slug>/`：`01-brief.md` → `02-research.md`（标信源）→ `03-outline.md` → `04-draft-v1.md`（未核实处标 `TODO-verify` 不编造）→ `05-review.md`（首次独立子代理审内容与 AI 味）→ `06-draft-final.md`（最多 3 轮修改复审，3 轮不过标 `阻塞` 交人）→ `claim-check.md`（逐条核对事实与出处）。
   - 跑 `blog_preflight.py` 机械检查：slug 正则、标题 ≤120 字、摘要 ≤300 字、10 规范分类匹配、无 `TODO-verify` 残留、无画板块、正文内站内链接全部 HTTP 200、`claim-check.md` 结论明确为「通过」。
3. **四道硬门禁与自动发布（`blog-auto-publish` + `publish-verify`）**：
   - **门禁 ①**：`claim-check.md` 明确通过；
   - **门禁 ②**：派一个**全新、未参与写作的独立审稿子代理**，只给它终稿、`claim-check.md`、产品真源三篇文档、`operations/AGENTS.md` 与 `blog-auto-publish` 审核清单（核事实出处、禁止杜撰经历、竞品无贬损、无绝对化承诺、SEO 标题/摘要/目标词完整、对准真实搜索意图、站内链接 200），结论落盘 `08-publish-review.md` 且必须为明确「**通过**」（任一条不通过即打回，绝不放宽；超过 72 小时未发须重新独立审稿）；
   - **门禁 ③**：`blog_preflight.py` 实测退出码 `0`，随后 `blog_draft_push.py` 调 `POST https://sealos.cn/api/blog/drafts` 写入 `Sealos 官网博客文章` CMS（`status=待审核`），回写 `选题与内容管线` 的 `关联博客RecordID` 与 `博客审阅链接`、状态更新为 `已进博客CMS`；
   - **门禁 ④（自动切发布 + 核验）**：`blog_publish.py` 二次核验门禁 ①②③ 产物齐全且审稿未超 72 小时后，调 `lark-cli base +record-upsert --as bot` 将 `Sealos 官网博客文章` 索引表（`tbl9SIEo9TQGTqqB`）对应记录的 `发布状态` 切换为 **`待发布`**（触发飞书自动化约 30 秒上线）；随后 `publish_verify.py` 在 90 秒内轮询确认：
     - 飞书索引表该行状态变为 `已发布`（若变为 `发布失败`，立刻读取 `同步状态说明`，把管线表标 `阻塞` 并告警，绝不静默跳过）；
     - `https://sealos.cn/blog/<slug>` 返回 HTTP `200` 且页面标题与目标标题一致；
     - 通过后将 `选题与内容管线` 状态更新为 **`已发布`** 并写入正式线上 URL（同时视情况触发 `scripts/submit-baidu-urls.mjs` 推送收录）。

---

### 4.5 本地 `operations/` 目录结构

```text
operations/
├── README.md                  # 目录说明与命令速查
├── AGENTS.md                  # Agent 执行必读顺序与硬铁律
├── config/
│   └── feishu.json            # 飞书空间/节点/表格 ID 注册表（零密钥）
├── scripts/
│   ├── feishu_ops.py          # 统一封装 lark-cli（--as bot / 可配 identity，严格校验 ok==true、stdin JSON、单表串行锁）
│   ├── init_feishu_db.py      # 幂等建库脚本：加机器人进空间（可选）、改表字段、清默认空行、建子表与节点、写入首批 Job 说明书、输出 config/feishu.json
│   ├── locks.py               # 单机 fcntl.flock 锁与 ops-state.json 读写封装
│   ├── checklist.py           # 读飞书任务总表生成/查询当日「每日执行清单」（--owner / --date / --refresh）
│   ├── job_done.py            # 打卡回写飞书「每日执行清单」与「任务总表」最近状态（--start / done / --skip / --fail）
│   ├── fetch_job.py           # 按任务 ID 直连拉取飞书最新「任务说明书」正文
│   ├── ops_inventory.py       # 只读全量巡检（退出码 0/10/非0）：漏跑、卡住、健康、管线、数据源新鲜度、熔断状态
│   ├── health_check.py        # 站点博客与飞书连通性检查，写 operations/data/health/latest.json
│   ├── blog_insights.py       # 调 GET https://sealos.cn/api/blog/insights 落盘快照
│   ├── blog_preflight.py      # 机械质检（slug、字数、分类、链接 200、无 TODO、claim-check 与 72h 独立审稿门禁校验）
│   ├── blog_draft_push.py     # 调 POST/PUT https://sealos.cn/api/blog/drafts 写飞书博客 CMS（待审核）
│   ├── blog_publish.py        # 四门禁二次校验 → 切博客索引表「待发布」 → 轮询核验 HTTP 200 与索引表「已发布」
│   └── tests/                 # Python unittest 单元与集成测试（覆盖槽位计算、并发锁、退出码、门禁拒发、fail-closed）
├── skills/
│   └── sealos-blog-ops/
│       └── SKILL.md           # Sealos 七步写作、claim-check 与全新独立审稿子代理规范
├── data/                      # gitignored：原始数据快照、health/latest.json、ops-state.json、.locks/
└── work/                      # gitignored：单篇内容七步流与 08-publish-review 审稿证据
```

---

### 4.6 首期种子 Jobs 与定时任务落点

| 定时载体 | 班次名（`trigger`） | 调度时间（北京时间） | 首期挂接 Jobs | 首期初始状态 |
|---|---|---|---|---|
| 当前对话定时 | `patrol` | 日间 07:00–23:59 每 10 分钟 / 凌晨每小时 | `patrol`、`health-check` | `启用` |
| CC 桌面定时 | `scheduled:sealos-ops-morning` | 每天 08:00 | `blog-insights-daily`（启用）、`search-daily`（暂停，待配 GSC/Bing/Rybbit 凭证） | 见左 |
| CC 桌面定时 | `scheduled:sealos-ops-midday` | 每天 10:30 | `topic-mining` | `启用` |
| CC 桌面定时 | `scheduled:sealos-blog-writer` | 每天 14:00 | `content-shift`（调用事件规则 `blog-auto-publish`） | `启用` |
| CC 桌面定时 | `scheduled:sealos-ops-evening` | 每天 21:15 | `daily-report` | `启用` |

**定时任务常驻路径策略（推荐默认，待审阅确认）**：
- 本期在当前 worktree 完成全部飞书建库、脚本编写与测试验证，并按流程走 PR 合并到 `v1`；
- 合并完成后，在稳定的本地常驻 `v1` 检出目录（如主检出目录或专用常驻 worktree）中注册上述 4 个 CC 桌面定时任务与当前对话 `patrol` 巡检，避免绑定在随时会被清理的临时 worktree 上。

---

## 5. 留给实现者的边界（What's Left to the Builder）

- `operations/scripts/*.py` 内部模块组织、参数细节、结构化 JSON/文本输出排版与 Python `unittest` 组织方式。
- `init_feishu_db.py` 的具体幂等探测实现（按名称匹配已有节点/表/字段，避免重复建表或重复写种子行）与 429 限频短暂退避策略。
- 飞书文档正文初次写入采用 Markdown 格式，后续局部修订采用 XML 格式的具体调用细节。
- `operations/skills/sealos-blog-ops/SKILL.md` 的审核清单细则与封面图处理约定（首期支持无封面或可选本地封面上传）。
