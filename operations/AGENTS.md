# Sealos 官网自动化博客运营 · Agent 执行铁律（AGENTS.md）

> 每次执行任何定时班次、巡检或博客生产任务前，**必须先读本文件**。本文件与飞书 `产品真源与决策/运营铁律与拍板记录` 共同构成最高约束。

## 一、单源真源原则（方案 1 · 直连飞书）

- **唯一运营数据库**：飞书空间 `Sealos 国区运营` 下的 `官网运营（禁删）`（节点 ID 登记在 `operations/config/feishu.json`）。
- **实时拉取，禁止本地副本**：每个 Job 的详细步骤保存在飞书 `任务说明书` 中，运行前通过 `python3 operations/scripts/fetch_job.py <job_id>` 实时拉取；严禁在本地维护会覆盖飞书的 `jobs/*.md` 副本。
- **运行身份**：无人值守运行统一使用 `--as bot`（应用 `cli_a95e23f056ba5cc2`）。仅首次建库/加空间成员使用 `--as user`。

## 二、每次班次启动的标准流程

1. 确认当前在常驻 `v1` 检出目录（或在授权工作目录），不要把定时任务绑定到临时 worktree。
2. 查询本班次到期未开始槽位（含 15 分钟提前量）：
   ```bash
   python3 operations/scripts/checklist.py --owner <班次名>
   ```
3. 对每个待执行槽位：
   - 先拉取飞书最新作业书：`python3 operations/scripts/fetch_job.py <job_id>`
   - 先打卡开始（拿单机槽位锁 + 二次校验飞书状态仍为 `未开始`；锁忙返回 `75`，状态不匹配返回 `2`）：
     ```bash
     python3 operations/scripts/job_done.py --start <job_id>[@HH:MM]
     ```
   - 按作业书执行并产生物理证据；
   - 完成后打卡：
     ```bash
     python3 operations/scripts/job_done.py <job_id>[@HH:MM] "<一句话实测证据>"
     ```
   - 无法执行或出错时，如实使用 `--skip` 或 `--fail`（绝不悄悄退出或伪造完成）。

## 三、不可突破的六条红线

1. **禁止静默兜底与伪造绿灯**：飞书 API 失败、`BLOG_DRAFT_KEYS` 缺失、上游 HTTP 非 200 时，必须立即非零退出并如实报错；绝不读过时缓存硬跑或报告「正常」。
2. **禁止编造任何事实或经历（高可信调研 + 无来源合规配图 + 实操二次复核）**：
   - 写前先调研 3–5 篇高可信技术参考（官方文档/GitHub 仓/RFC 作事实依据，高赞工程文参考真实痛点与结构并回官方源交叉验真）；Sealos 能力边界、价格、参数必须能追溯到飞书真源或实测官网 URL；未核实数据统一标 `TODO-verify` 并在终稿前清零；
   - 配图采用无水印免署名三分流（Sealos 自有/CC0、SVG/Mermaid 代码出图、AI 封面与概念插图），**严禁 AI 伪造控制台 UI 截图，正文与图注严禁加图片来源**；
   - 前期不碰测试环境与浏览器：凡含未实测实操命令/迁移步骤/控制台路径的文章，必须在 `meta.json` 标记 `requires_manual_verification: true` 及待复核清单，停在飞书 CMS `待审核` 并明确告知使用 Agent 的用户二次复核（`blog_publish.py` 机械拦截自动发布）。
3. **强制四门禁自动发布（禁止自我审稿）**：
   - ① `claim-check.md` 明确写有 `结论：通过`；
   - ② 派**全新、未参与本次写作的独立子代理**产出 `08-publish-review.md` 且明确 `结论：通过`（超过 72 小时自动失效须重审）；
   - ③ `blog_preflight.py` 实测退出码 `0`（含图片来源拦截与实操复核校验）且 `blog_draft_push.py` 成功写入 `Sealos 官网博客文章` CMS（`待审核`）并回写飞书 `审稿与复核记录`；
   - ④ 仅在无需实操复核（或已由人工/测试环境实测确认 `manual_verified_by`）时，才能通过 `blog_publish.py` 切 `待发布` 并完成 90 秒线上 HTTP 200 实测核验。
4. **严格防并发抢写与防雪崩**：
   - 写飞书表必须走 `feishu_ops.py`（自带单表 `fcntl.flock` 串行锁）；
   - 找选题与开卡（无论定时 `topic-mining` 还是 CC 对话定向找选题）必须先跑 `python3 operations/scripts/topic_directions.py --sync-progress --json` 看清各方向已覆盖/未覆盖缺口，再走 `topic_directions.py add-topic` 强校验去重开卡；
   - 认领选题必须执行 `python3 operations/scripts/topic_claim.py`（自动按 `P0 > P1 > P2` 排序、拿 `topic-<选题编号>.lock` 并二次校验状态为 `briefed`；锁忙返回 `75`，无可选题返回 `2`）；
   - 同一任务当日连续失败 ≥ 2 次触发熔断，巡检停止自动补跑。
5. **严禁密钥入库或写入飞书**：`BLOG_DRAFT_KEYS`、`BLOG_SYNC_SECRET`、外部统计 API Key 只读本机 `~/.sealos-blog-preview/prod-blog-secrets.txt` 或环境变量，严禁打印到终端日志、飞书文档或 Git。
6. **严禁手工改对象存储快照**：禁止直接编辑对象存储里的 `blog/catalog.json` / `blog/posts/*.json`；博客发布与下线一律走飞书 CMS。

## 四、写作与审稿技能入口

涉及博客写作、事实核查与独立发布审稿时，必须按 `operations/skills/sealos-blog-ops/SKILL.md` 执行。
