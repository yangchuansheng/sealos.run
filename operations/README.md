# Sealos 官网自动化博客运营引擎（`operations/`）

基于**飞书直连唯一真源（SSOT）**的自动化博客分析、选题、七步写作、四门禁独立审稿与自动发布执行引擎。

## 飞书运营数据库入口

所有定时任务排期、Job 说明书、选题管线、每日执行清单与运营报告均存放在飞书知识库空间 **`Sealos 国区运营`** 下的 **`官网运营（禁删）`**，资源 ID 注册表见 [feishu.json](config/feishu.json)（零密钥）。

- 在飞书 `任务总表` 中新增、停用或修改时间 → 下次定时运行自动生效；
- 在飞书 `任务说明书` 中编辑任一 Job 文档 → 下次运行实时拉取生效；
- 生产博客 CMS 位于飞书空间 `Sealos 官网博客文章`（`tbl9SIEo9TQGTqqB`），状态切 `待发布` 约 30 秒内线上生效。

## 目录结构

```text
operations/
├── AGENTS.md                        # Agent 必读启动流程与六条铁律
├── README.md                        # 本说明与命令速查
├── config/feishu.json               # 飞书空间/节点/表格 ID 注册表（零密钥）
├── scripts/
│   ├── locks.py                     # 单机 fcntl.flock 锁与 ops-state.json 熔断状态
│   ├── feishu_ops.py                # 严格 fail-closed 的 lark-cli 封装（分页/单表锁/stdin）
│   ├── init_feishu_db.py            # 幂等初始化飞书运营数据库（--as user 首次运行）
│   ├── seed_content.py              # 表结构定义、8 个首期 Job 说明书与真源模板
│   ├── checklist.py                 # 从飞书任务总表生成与查询当日执行清单
│   ├── job_done.py                  # 任务打卡（--start / done / --skip / --fail；锁忙=75，状态冲突=2）
│   ├── topic_directions.py          # 选题方向库进度盘点（已做/未做/优化建议）、飞书进度回写与校验开卡
│   ├── topic_claim.py               # 按 P0>P1>P2 原子认领 briefed 选题（支持 --direction；锁忙=75，无可选题=2）
│   ├── fetch_job.py                 # 实时从飞书拉取指定 Job 说明书正文
│   ├── health_check.py              # 检查 sealos.cn/blog、sitemap 与飞书任务总表
│   ├── seo_audit.py                 # 只读技术 SEO 巡检（H1 缓存/H2 hreflang与404/H3 体积/H5 Sitemap，0=零P0 / 10=有P0）
│   ├── ops_inventory.py             # 只读全量巡检（退出码 0=正常 / 10=有待办 / 非0=异常）
│   ├── report_archive.py            # 按 YYYY-MM 月份归档日报/站长分析/周报到飞书「运营报告归档」
│   ├── blog_insights.py             # 拉取 GET /api/blog/insights 站内数据快照
│   ├── blog_preflight.py            # 机械质检与四门禁校验（slug/分类/链接/禁图片来源/实操复核/72h 审稿）
│   ├── blog_draft_push.py           # 预检后推 POST/PUT /api/blog/drafts（待审核）并回写飞书「审稿与复核记录」
│   ├── blog_publish.py              # 四门禁+实操复核二次校验 → 切待发布 → 90s 线上 HTTP 200 核验
│   └── tests/                       # Python unittest 测试套件
├── skills/sealos-blog-ops/SKILL.md  # 七步写作、claim-check 与独立审稿规范
├── data/                            # gitignored：快照、health/latest.json、ops-state.json、.locks/
└── work/                            # gitignored：单篇内容七步流与 08-publish-review 证据
```

## 常用命令速查

```bash
# 1. 初始化/校验飞书数据库结构（幂等，首次需 --as user 授权机器人）
python3 operations/scripts/init_feishu_db.py

# 2. 生成当日每日执行清单 / 查询某班次到期项
python3 operations/scripts/checklist.py
python3 operations/scripts/checklist.py --owner scheduled:sealos-ops-morning

# 3. 实时拉取飞书最新 Job 说明书
python3 operations/scripts/fetch_job.py content-shift

# 4. 班次打卡、选题方向进度盘点、对话定向开卡与按优先级认领选题
python3 operations/scripts/job_done.py --start blog-insights-daily
python3 operations/scripts/job_done.py blog-insights-daily "已拉取站内博客快照"
python3 operations/scripts/topic_directions.py --sync-progress
python3 operations/scripts/topic_directions.py --direction DIR-001 --json
python3 operations/scripts/topic_directions.py add-topic --direction DIR-001 --priority P0 --combos "n8n | 迁移教程" --title "..." --keyword "..." --intent "部署指南" --category "DevOps 实践" --slug "..." --evidence "..." --anti-cannibal "..."
python3 operations/scripts/topic_claim.py --json

# 5. 健康检查、技术 SEO 巡检、全量巡检与按月归档报告
python3 operations/scripts/health_check.py
python3 operations/scripts/seo_audit.py --markdown
python3 operations/scripts/ops_inventory.py --touch-heartbeat
python3 operations/scripts/report_archive.py --type daily --file /tmp/daily.md

# 6. 拉取站内博客数据快照（读取本机 ~/.sealos-blog-preview/prod-blog-secrets.txt）
python3 operations/scripts/blog_insights.py

# 7. 博客质检 → 推草稿（待审核）→ 独立审稿后自动发布并核验 200
python3 operations/scripts/blog_preflight.py operations/work/<slug>
python3 operations/scripts/blog_draft_push.py operations/work/<slug>
python3 operations/scripts/blog_publish.py operations/work/<slug>

# 8. 运行单元测试
python3 -m unittest discover -s operations/scripts/tests -v
```

## 定时调度绑定说明（PR 合并到 `v1` 后在常驻检出目录启用）

| 定时载体 | 班次名（`所属班次`） | 北京时间 | 首期挂接 Jobs |
|---|---|---|---|
| 当前对话定时 | `patrol` | 日间每 10 分钟 / 凌晨每小时 | `patrol`、`health-check` |
| CC 桌面定时 | `scheduled:sealos-ops-morning` | 每天 08:00 | `blog-insights-daily`（启用）、`search-daily`（暂停） |
| CC 桌面定时 | `scheduled:sealos-ops-midday` | 每天 10:30 | `topic-mining` |
| CC 桌面定时 | `scheduled:sealos-blog-writer` | 每天 14:00 | `content-shift`（含 `blog-auto-publish`） |
| CC 桌面定时 | `scheduled:sealos-ops-evening` | 每天 21:15 | `daily-report` |
