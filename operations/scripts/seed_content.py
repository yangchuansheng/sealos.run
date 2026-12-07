"""Feishu operational database schemas, starter Job specs, and truth-doc templates."""
from __future__ import annotations

from typing import Any

from blog_preflight import CANONICAL_CATEGORIES


def _select_field(name: str, options: list[tuple[str, str, str]]) -> dict[str, Any]:
    return {
        "type": "select",
        "name": name,
        "multiple": False,
        "options": [{"name": n, "hue": h, "lightness": l} for n, h, l in options],
    }


def _text_field(name: str) -> dict[str, Any]:
    return {"type": "text", "name": name}


def _url_field(name: str) -> dict[str, Any]:
    return {"type": "text", "name": name, "style": {"type": "url"}}


def _int_field(name: str) -> dict[str, Any]:
    return {"type": "number", "name": name, "style": {"type": "plain", "precision": 0}}


JOBS_TABLE_FIELDS: list[dict[str, Any]] = [
    _text_field("任务ID"),
    _text_field("任务名称"),
    _select_field(
        "分类",
        [
            ("巡检", "Blue", "Lighter"),
            ("数据拉取", "Turquoise", "Lighter"),
            ("选题规划", "Purple", "Lighter"),
            ("内容生产", "Orange", "Lighter"),
            ("SEO审计", "Yellow", "Lighter"),
            ("发布核验", "Green", "Lighter"),
            ("报告复盘", "Wathet", "Lighter"),
            ("规则文档", "Gray", "Lighter"),
        ],
    ),
    _select_field(
        "启用状态",
        [
            ("启用", "Green", "Light"),
            ("暂停", "Orange", "Lighter"),
            ("已归档", "Gray", "Lighter"),
        ],
    ),
    _select_field(
        "频率",
        [
            ("daily", "Blue", "Lighter"),
            ("weekly", "Purple", "Lighter"),
            ("monthly", "Turquoise", "Lighter"),
            ("continuous", "Green", "Lighter"),
            ("event", "Orange", "Lighter"),
        ],
    ),
    _text_field("执行时间"),
    _select_field(
        "所属班次",
        [
            ("patrol", "Blue", "Lighter"),
            ("scheduled:sealos-ops-morning", "Turquoise", "Lighter"),
            ("scheduled:sealos-ops-midday", "Purple", "Lighter"),
            ("scheduled:sealos-blog-writer", "Orange", "Lighter"),
            ("scheduled:sealos-ops-evening", "Wathet", "Lighter"),
            ("event", "Gray", "Lighter"),
        ],
    ),
    _text_field("生效日期"),
    _int_field("超时分钟"),
    _url_field("作业书文档"),
    _text_field("作业书Token"),
    _select_field(
        "最近状态",
        [
            ("未运行", "Gray", "Lighter"),
            ("进行中", "Blue", "Light"),
            ("成功", "Green", "Light"),
            ("跳过", "Yellow", "Lighter"),
            ("失败", "Red", "Light"),
        ],
    ),
    _text_field("最近运行时间"),
    _text_field("最近结果摘要"),
    _text_field("版本号"),
]


CHECKLIST_TABLE_FIELDS: list[dict[str, Any]] = [
    _text_field("槽位键"),
    _text_field("日期"),
    _text_field("计划时间"),
    _text_field("任务ID"),
    _text_field("任务名称"),
    _text_field("所属班次"),
    _select_field(
        "状态",
        [
            ("未开始", "Gray", "Lighter"),
            ("进行中", "Blue", "Light"),
            ("已完成", "Green", "Light"),
            ("跳过", "Yellow", "Lighter"),
            ("异常", "Red", "Light"),
        ],
    ),
    _text_field("开始时间"),
    _text_field("结束时间"),
    _text_field("执行证据"),
    _url_field("作业书链接"),
]


TOPICS_TABLE_FIELDS: list[dict[str, Any]] = [
    _text_field("选题编号"),
    _text_field("选题标题"),
    _text_field("目标关键词"),
    _select_field(
        "意图类型",
        [
            ("教程实战", "Blue", "Lighter"),
            ("部署指南", "Turquoise", "Lighter"),
            ("对比替代", "Purple", "Lighter"),
            ("报错排查", "Red", "Lighter"),
            ("架构解析", "Wathet", "Lighter"),
            ("旧文刷新", "Orange", "Lighter"),
        ],
    ),
    _select_field(
        "博客分类",
        [(cat, "Blue", "Lighter") for cat in CANONICAL_CATEGORIES],
    ),
    _text_field("目标Slug"),
    _text_field("需求证据"),
    _text_field("承接页防互抢"),
    _select_field(
        "优先级",
        [
            ("P0", "Red", "Light"),
            ("P1", "Orange", "Lighter"),
            ("P2", "Blue", "Lighter"),
        ],
    ),
    _text_field("来源方向"),
    _text_field("覆盖组合"),
    _select_field(
        "管线状态",
        [
            ("待备料", "Gray", "Lighter"),
            ("briefed", "Wathet", "Light"),
            ("写作中", "Blue", "Light"),
            ("待复审", "Purple", "Lighter"),
            ("已进博客CMS", "Orange", "Lighter"),
            ("已发布", "Green", "Light"),
            ("阻塞", "Red", "Light"),
            ("弃用", "Gray", "Lighter"),
        ],
    ),
    _text_field("关联博客RecordID"),
    _url_field("博客审阅链接"),
    _text_field("审稿与复核记录"),
    _text_field("阻塞原因与备注"),
    _text_field("更新日期"),
]


DIRECTIONS_TABLE_FIELDS: list[dict[str, Any]] = [
    _text_field("方向编号"),
    _text_field("方向名称"),
    _select_field(
        "优先级",
        [
            ("P0", "Red", "Light"),
            ("P1", "Orange", "Lighter"),
            ("P2", "Blue", "Lighter"),
        ],
    ),
    _select_field(
        "状态",
        [
            ("活跃", "Green", "Light"),
            ("暂停", "Orange", "Lighter"),
            ("已完成", "Gray", "Lighter"),
        ],
    ),
    _text_field("实体词池"),
    _text_field("意图词池"),
    _text_field("修饰与地区变体词"),
    _select_field(
        "博客分类",
        [(cat, "Blue", "Lighter") for cat in CANONICAL_CATEGORIES],
    ),
    _text_field("目标载体与防互抢"),
    _text_field("必绑内链目标"),
    _text_field("时效截止与备注"),
    _text_field("进度总览"),
]


STARTER_DIRECTIONS: list[dict[str, Any]] = [
    {
        "方向编号": "DIR-001",
        "方向名称": "Zeabur 12/31 停服迁移专题",
        "优先级": "P0",
        "状态": "活跃",
        "实体词池": "n8n, WordPress, Next.js, PostgreSQL, OpenClaw",
        "意图词池": "迁移教程",
        "修饰与地区变体词": "Zeabur 替代方案, 搬家, 託管, 港澳台开发者, 12月31日停服",
        "博客分类": "DevOps 实践",
        "目标载体与防互抢": "主转化词由 /use-cases/migrate-from-zeabur 承接；博客按具体技术栈写可操作迁移步骤，不写泛介绍互抢。",
        "必绑内链目标": "/use-cases/migrate-from-zeabur, /products/app-store, /pricing/payg",
        "时效截止与备注": "截止 2026-12-31（Zeabur 停服强时效窗口）；每篇融合简繁常用词并提供真实迁移校验步骤。",
        "进度总览": "",
    },
    {
        "方向编号": "DIR-002",
        "方向名称": "容器部署高频故障排查",
        "优先级": "P1",
        "状态": "活跃",
        "实体词池": "Docker容器, Next.js, Python应用, Nginx反向代理",
        "意图词池": "502排查, CrashLoopBackOff排查, OOMKilled排查",
        "修饰与地区变体词": "上线失败, ImagePullBackOff, 退出码137, 端口映射",
        "博客分类": "故障排查",
        "目标载体与防互抢": "不与 /products/launchpad 或 /docs/getting-started/deploy-docker-image 互抢；聚焦上线后的报错定位与修复。",
        "必绑内链目标": "/docs/getting-started/deploy-docker-image, /docs/guides/terminal, /docs/guides/kubernetes-resources, /products/launchpad",
        "时效截止与备注": "填补官网博客「故障排查」分类空白；优先写开发者部署后最高频报错。",
        "进度总览": "",
    },
    {
        "方向编号": "DIR-003",
        "方向名称": "开源 AI 与 Agent 云端托管实战",
        "优先级": "P1",
        "状态": "活跃",
        "实体词池": "Dify, n8n, FastGPT, Ollama, Open WebUI, LobeChat, DeepSeek, AstrBot, OpenClaw",
        "意图词池": "架构与成本实测, 常见报错排查",
        "修饰与地区变体词": "24小时托管, 按量计费, 国内直连, 自托管, 私有化部署",
        "博客分类": "AI 实战",
        "目标载体与防互抢": "「{项目} 一键部署」由 /products/app-store/<slug> 承接；博客专写生产架构、真实成本实测与排障，强绑商店模板内链导权。",
        "必绑内链目标": "/products/app-store, /pricing/payg, /products/aiproxy",
        "时效截止与备注": "每篇正文强绑定 2–3 个真实 HTTP 200 的 /products/app-store/<slug> 模板页与定价页内链。",
        "进度总览": "",
    },
    {
        "方向编号": "DIR-004",
        "方向名称": "PaaS 与面板竞品对比及迁移",
        "优先级": "P1",
        "状态": "活跃",
        "实体词池": "Railway, Vercel, Render, Fly.io, Heroku, Coolify, Dokploy, 宝塔面板, 阿里云轻量",
        "意图词池": "对比与替代, 迁移实战",
        "修饰与地区变体词": "替代方案, 搬家, 託管, 按量计费, 免运维, 成本对比, 国内访问",
        "博客分类": "DevOps 实践",
        "目标载体与防互抢": "对比保持客观中立无贬损；突出按量计费与从 0 到大无需迁走的路径差异，不与 /pricing/payg 抢纯价格词。",
        "必绑内链目标": "/pricing/payg, /products/launchpad, /products/database",
        "时效截止与备注": "所有费用对比须基于当下实测公开定价页，严禁编造或使用过期价格；兼顾简繁搜索习惯。",
        "进度总览": "",
    },
    {
        "方向编号": "DIR-005",
        "方向名称": "托管数据库安全加固与性能调优",
        "优先级": "P1",
        "状态": "活跃",
        "实体词池": "PostgreSQL, MySQL, Redis, MongoDB",
        "意图词池": "安全加固与备份, 性能与配额调优",
        "修饰与地区变体词": "高可用, 内网隔离, 自动备份, 读写分离, 资源配额",
        "博客分类": "安全加固",
        "目标载体与防互抢": "不与 /products/database 或现有 /blog/database-on-kubernetes 重复；聚焦内网隔离、凭据管理、备份恢复与资源配额实操。",
        "必绑内链目标": "/products/database, /docs/getting-started/create-database, /docs/guides/databases, /docs/billing/resource-quotas",
        "时效截止与备注": "同步覆盖官网博客「安全加固」「性能优化」0 篇分类空白。",
        "进度总览": "",
    },
    {
        "方向编号": "DIR-006",
        "方向名称": "小程序 / App / 网页全栈后端云部署",
        "优先级": "P0",
        "状态": "活跃",
        "实体词池": "微信小程序后端, App后端API, Next.js全栈应用, Uni-app与H5项目, Node.js与Python后端",
        "意图词池": "快速上线与HTTPS配置, 低成本弹性扩容",
        "修饰与地区变体词": "免配Nginx, 自动SSL证书, 域名绑定, 前后端分离, 个人开发者, 独立开发",
        "博客分类": "DevOps 实践",
        "目标载体与防互抢": "聚焦从代码到线上可用公网 HTTPS 服务的一体化路径；突出省去买服务器+配Nginx+续证书+配数据库全流程，不与通用 Docker 入门文档重复。",
        "必绑内链目标": "/products/launchpad, /products/devbox, /products/database, /pricing/payg",
        "时效截止与备注": "高意图全栈转化方向；面向独立开发者与小团队，强调开箱即用与按量计费。",
        "进度总览": "",
    },
    {
        "方向编号": "DIR-007",
        "方向名称": "多工具组合栈一键云端托管",
        "优先级": "P1",
        "状态": "活跃",
        "实体词池": "Dify+Postgres+Redis, n8n+Firecrawl, Next.js+Supabase, AstrBot+DeepSeek, FastGPT+向量库",
        "意图词池": "组合架构实战, 成本与稳定性实测",
        "修饰与地区变体词": "生产部署, 内网互通, 一键模板组合, 私有化部署",
        "博客分类": "AI 实战",
        "目标载体与防互抢": "单应用「一键部署」由 /products/app-store/<slug> 承接；本方向专打多组件串联的生产架构、内网直连与真实资源配额，强绑对应商店模板页导权。",
        "必绑内链目标": "/products/app-store, /products/database, /products/aiproxy, /pricing/payg",
        "时效截止与备注": "对应 SEO 100× 高客单价组合栈策略；每篇至少强绑 2–3 个商店模板与定价页内链。",
        "进度总览": "",
    },
    {
        "方向编号": "DIR-008",
        "方向名称": "按量计费省钱对比与免运维实战",
        "优先级": "P0",
        "状态": "活跃",
        "实体词池": "闲置包月ECS替代, 个人全栈低成本托管, 测试预览环境按需启停, 中小团队K8s降本免运维",
        "意图词池": "账单对比与省钱方案, 免运维架构改造",
        "修饰与地区变体词": "按量计费, 便宜云服务器, 闲置停机省钱, 不用雇专职运维, 成本账单拆解",
        "博客分类": "性能优化",
        "目标载体与防互抢": "客观引用公开官网计费规则做透明算账，严禁编造价格或贬损友商；不与 /pricing/payg 抢纯品牌定价词，聚焦包月闲置浪费与免运维成本决策对比。",
        "必绑内链目标": "/pricing/payg, /docs/billing/resource-quotas, /products/launchpad, /products/devbox",
        "时效截止与备注": "填补「性能优化」分类空白；主打真实透明的按量计费与省运维人力账本。",
        "进度总览": "",
    },
    {
        "方向编号": "DIR-009",
        "方向名称": "云开发 DevBox、Desktop 与自动化运维实战",
        "优先级": "P1",
        "状态": "活跃",
        "实体词池": "DevBox云端开发环境, Sealos Desktop客户端, AI Proxy多模型网关, 自动化CI/CD与回滚运维",
        "意图词池": "实战上手与提效对比, 常见痛点解决",
        "修饰与地区变体词": "云开发, 团队环境一致, AI Coding直连上线, 自动运维, 一键回滚, 监控告警",
        "博客分类": "Kubernetes 教程",
        "目标载体与防互抢": "聚焦开发者真实工作流痛点（本地环境配崩、代码写完上线难、多模型 Key 难管、无专职运维排障），自然引出产品能力，严禁写成功能说明书或使用「云操作系统」。",
        "必绑内链目标": "/products/devbox, /products/aiproxy, /downloads, /docs/guides/app-management",
        "时效截止与备注": "覆盖云开发、客户端提效、多模型网关与运维自动化核心产品线场景。",
        "进度总览": "",
    },
]


STARTER_JOBS: list[dict[str, Any]] = [
    {
        "job_id": "patrol",
        "name": "全量巡检与漏跑补救",
        "category": "巡检",
        "status": "启用",
        "cadence": "continuous",
        "schedule": "日间每10分钟 / 凌晨每小时",
        "owner": "patrol",
        "timeout_min": None,
        "version": "2026-12-07",
        "doc_markdown": """# patrol · 全量巡检与漏跑补救

## 为什么做
让自动化运营闭环在无人盯屏时也能自检自愈：及时发现漏跑、卡住、站点或飞书异常与熔断状态，防止故障静默积累。

## 怎么做
1. 运行只读全量盘点：`python3 operations/scripts/ops_inventory.py --touch-heartbeat`（仅在退出码 `0` 或 `10` 时刷新 `/tmp/sealos-ops-patrol.heartbeat`）。
2. 若退出码非 `0` 且非 `10`：脚本或飞书接口异常，直接输出错误并中止，绝不报「盘点正常」。
3. 若退出码 `0`：安静结束，不写冗余日志。
4. 若退出码 `10`：按「需要动手」逐项处理：
   - `health_stale` / `health_unhealthy`：立即运行 `python3 operations/scripts/health_check.py`。
   - `missing_slots`：运行 `python3 operations/scripts/checklist.py` 补齐当日未登记槽位。
   - `overdue`（`未开始` 超 20 分钟）：先查询 CC 平台 `list_scheduled_tasks` / `list_task_runs`。若无对应定时任务，标 `跳过`（原因「调度未安装」）；若已安装、无在跑且当日未补跑过，允许调用 `run_scheduled_task` 最多补跑 1 次。
   - `circuit_broken`（当日连续失败 ≥ 2 次）：严格停止自动补跑，记录告警待日报汇总。
   - `stuck`（`进行中` 超 `超时分钟`）：核查对应会话与本地锁后介入收尾或标 `异常`。

## 完成标准
- 每次巡检都基于 `ops_inventory.py` 实测退出码做决策，不靠猜。
- 漏跑班次当日最多自动补跑 1 次，触发熔断后绝不无限重试。
- 异常退出时不刷新心跳文件。

## 产出
- 更新本地 `/tmp/sealos-ops-patrol.heartbeat`（仅 `0` / `10` 时）。
- 必要时触发 `health_check.py`、`checklist.py` 或受控单次补跑。

## 出事怎么办
- 飞书接口连续报错或超时：记录完整错误并在当日日报置顶告警，切勿改用旧缓存冒充正常。
- 补跑仍失败：由目标班次通过 `job_done.py --fail` 累加失败计数，达到 2 次自动熔断。

## 边界
- 不直接代写博客正文，不替独立审稿子代理放行发布。
- 不在未核查平台运行记录的情况下直接重跑班次。

## 迭代记录
| 日期 | 改了什么 | 为什么 |
|---|---|---|
| 2026-12-07 | 首版初始化 | 建立飞书直连全量巡检与防雪崩熔断机制 |
""",
    },
    {
        "job_id": "health-check",
        "name": "线上博客与飞书健康检查",
        "category": "巡检",
        "status": "启用",
        "cadence": "continuous",
        "schedule": "每60分钟由巡检触发",
        "owner": "patrol",
        "timeout_min": 15,
        "version": "2026-12-07",
        "doc_markdown": """# health-check · 线上博客与飞书健康检查

## 为什么做
在所有数据拉取、写作和自动发布动作之前，确认 `https://sealos.cn/blog`、`/blog/sitemap.xml` 与飞书 `任务总表` 处于真实可达状态。

## 怎么做
1. 运行 `python3 operations/scripts/health_check.py`。
2. 检查返回的 JSON 中 `blog_index`、`blog_sitemap`、`feishu_tasks_table` 三项状态。
3. 若退出码为 `1`（unhealthy），立刻把失败项和状态码报出，暂停自动发布动作直到恢复。

## 完成标准
- `operations/data/health/latest.json` 已刷新且 `checked_at` 在 60 分钟内。
- 三项检查均有真实状态码/记录数，禁止伪造绿灯。

## 产出
- `operations/data/health/latest.json`
- `operations/data/health/YYYY-MM-DD.jsonl` 追加日志

## 出事怎么办
- 官网 `/blog` 返回非 200：不重试发布，立即记录告警等待线上恢复。
- 飞书 `任务总表` 不可读：检查机器人 `cli_a95e23f056ba5cc2` 空间权限或 `lark-cli` 认证状态。

## 边界
- 仅做只读连通性探测，不修改线上博客或飞书数据。

## 迭代记录
| 日期 | 改了什么 | 为什么 |
|---|---|---|
| 2026-12-07 | 首版初始化 | 覆盖博客首页、sitemap 与飞书任务总表可达性检查 |
""",
    },
    {
        "job_id": "blog-insights-daily",
        "name": "站内博客数据快照",
        "category": "数据拉取",
        "status": "启用",
        "cadence": "daily",
        "schedule": "08:00",
        "owner": "scheduled:sealos-ops-morning",
        "timeout_min": 30,
        "version": "2026-12-07",
        "doc_markdown": """# blog-insights-daily · 站内博客数据快照

## 为什么做
每天定时拉取 `sealos.cn` 博客 CMS 全量文章目录、发布状态与站内真实浏览量，作为选题查重、热文延展和旧文刷新的第一手依据。

## 怎么做
1. 打卡开始：`python3 operations/scripts/job_done.py --start blog-insights-daily`。
2. 先跑只读技术 SEO 每日快照：`python3 operations/scripts/seo_audit.py --markdown`（落盘 `operations/data/seo-audit/YYYY-MM-DD.json`；退出码 `0` 表示零 P0，`10` 表示存在待工程 PR 修复的 P0 技术 SEO 项，`1` 表示站点或网络异常）。
3. 运行：`python3 operations/scripts/blog_insights.py`（自动从本机 `~/.sealos-blog-preview/prod-blog-secrets.txt` 或环境变量读取 `BLOG_DRAFT_KEYS`，调用 `GET https://sealos.cn/api/blog/insights`）。
4. 核对生成的 `operations/data/insights/YYYY-MM-DD.json` 中文章总数、分类分布及 Top 浏览文章。
5. 打卡完成：`python3 operations/scripts/job_done.py blog-insights-daily "已拉取 N 篇站内博客快照；技术 SEO 巡检 P0=X 项"`。

## 完成标准
- 当日 `operations/data/insights/YYYY-MM-DD.json` 存在且 JSON 合法，包含 `items` 数组。
- 飞书 `每日执行清单` 与 `任务总表` 已回写 `已完成` / `成功` 与条数摘要。

## 产出
- 本地原始快照：`operations/data/insights/YYYY-MM-DD.json`（不入 Git）。

## 出事怎么办
- 返回 401 / 缺少 `BLOG_DRAFT_KEYS`：调用 `job_done.py --fail blog-insights-daily "缺少或无效 BLOG_DRAFT_KEYS"`，绝不伪造数据或把旧日期文件改名充数。
- 返回 5xx / 网络超时：同样 `--fail` 登记原因。

## 边界
- 严禁把 `BLOG_DRAFT_KEYS` 或任何密钥打印到终端日志、飞书文档或 Git 提交中。

## 迭代记录
| 日期 | 改了什么 | 为什么 |
|---|---|---|
| 2026-12-07 | 首版初始化 | 接入既有 /api/blog/insights，作为首期唯一真实站内数据源 |
""",
    },
    {
        "job_id": "search-daily",
        "name": "外部搜索与站长数据拉取",
        "category": "数据拉取",
        "status": "暂停",
        "cadence": "daily",
        "schedule": "08:05",
        "owner": "scheduled:sealos-ops-morning",
        "timeout_min": 45,
        "version": "2026-12-07",
        "doc_markdown": """# search-daily · 外部搜索与站长数据拉取

## 为什么做
汇总 Google Search Console、Bing Webmaster、Microsoft Clarity 与站内分析（Rybbit/百度站长）数据，定位高展现低点击词、排名下滑页与真实转化漏斗。

## 怎么做
1. 本任务首期处于 `暂停` 状态，待以下外部凭据就绪后再由所有者在 `任务总表` 中将 `启用状态` 改为 `启用`：
   - Google Search Console (`pp-google-search-console` 凭据与站点权限)
   - Bing Webmaster API Key (`pp-bing-webmaster`)
   - 百度搜索资源平台 / Rybbit / Clarity 凭据（按需）
2. 启用后：
   - 打卡开始：`python3 operations/scripts/job_done.py --start search-daily`
   - 拉取近 7 天 / 28 天查询词与页面表现，落盘 `operations/data/search/YYYY-MM-DD.json`
   - 识别高展现低 CTR 词、排名下滑文章，并每 14 天执行一次双周 SEO 复盘：
     - **Page-2 Quick Wins**：排名 8–20 位的高展示词，生成标题/H2/FAQ 刷新建议；
     - **60 天低展文章刷新**：发布满 60 天展示 <100 的文章，按 GSC 真实曝光词重写角度；
     - **关键词蚕食排查**：识别多页互抢同一核心词，向飞书 `选题与内容管线` 回流 `意图类型=旧文刷新` 卡片；
   - 运行 `python3 operations/scripts/report_archive.py --type webmaster --file <摘要.md>` 按月归档至飞书 `运营报告归档/YYYY-MM/YYYY-MM-DD 站长分析`
   - 打卡完成：`python3 operations/scripts/job_done.py search-daily "已更新搜索快照与站长分析"`

## 完成标准
- 仅在对应外部 API 真实返回 200 时输出指标；未接通的数据源明确标「未配置」。
- 产出落盘且飞书 `每日执行清单` 打卡完成。

## 产出
- `operations/data/search/YYYY-MM-DD.json`
- 飞书 `运营报告归档/YYYY-MM/YYYY-MM-DD 站长分析`（如有显著波动）

## 出事怎么办
- 任一外部凭据过期或配额受限：如实报出具体平台错误并标 `--fail`，禁止用估算或模型记忆填补展现/点击/排名数字。

## 边界
- 密钥仅存本机安全文件或环境变量，严禁写入飞书文档或 Git 仓库。

## 迭代记录
| 日期 | 改了什么 | 为什么 |
|---|---|---|
| 2026-12-07 | 首版初始化（默认暂停） | 预留外部搜索数据标准作业书，配齐凭据后在飞书一键启用 |
""",
    },
    {
        "job_id": "topic-mining",
        "name": "选题挖掘与开卡",
        "category": "选题规划",
        "status": "启用",
        "cadence": "daily",
        "schedule": "10:30",
        "owner": "scheduled:sealos-ops-midday",
        "timeout_min": 60,
        "version": "2026-12-07",
        "doc_markdown": """# topic-mining · 选题挖掘与开卡

## 为什么做
持续为写手班提供有真实搜索意图、与 Sealos 国区公有云定位一致且不与现有官网落地页/博客互抢的高价值选题。

## 怎么做
本任务同时支持**定时自驱**（每日 10:30 自动补库存）与**CC 对话定向找选题**（所有者在任意对话里直接指定方向 `DIR-xxx`、热点窗口或临时词根，立即开卡并可置顶 `P0` 插队）：

1. 定时班次打卡开始：`python3 operations/scripts/job_done.py --start topic-mining`（对话定向触发时可跳过清单打卡，直接查重开卡）。
2. 先运行覆盖率与缺口盘点，看清「做了多少 / 哪些做了 / 哪些没做 / 哪里需优化」：
   - `python3 operations/scripts/topic_directions.py --sync-progress --json`（如定向某个方向，加 `--direction DIR-001`）；
   - 同步读取最新 `operations/data/insights/YYYY-MM-DD.json`（如已就绪）、飞书《产品定位（国区公有云）》《运营铁律与拍板记录》《Sealos 事实真相》《真实经历库》，以及实测 `sealos.cn/docs/*`、`sealos.cn/products/app-store/*` 官方页面。
3. 严守现代 SEO 关键词排列组合 **3 道护栏**（绝不无脑笛卡尔积硬凑）：
   - **同意图合并**：近义组合（如 `Zeabur 替代` vs `Zeabur 替代方案`）合为一篇的主词+副词，并在 `覆盖组合` 中用逗号同时登记多个组合，防止关键词蚕食与重复开卡；
   - **载体分流**：`{开源项目} 一键部署` 留给应用商店 `/products/app-store/<slug>`，主迁移转化词留给 `/use-cases/*`；博客聚焦具体技术栈迁移实操、报错排查、成本实测与多工具组合；
   - **信息增量**：每张卡必须有独立实操步骤、真实报错/配置差异与可核验官方 URL，禁止换主语套模板。
4. 优先挑选 `URGENT_DEADLINE`（如 `DIR-001` Zeabur 12/31 停服窗口）、`P0` 或 0 篇空白分类的未覆盖组合，每次在 `briefed` 库存少于 5 张时新开 1–3 张（对话定向模式按指令数量开卡），统一通过校验脚本写入飞书 `选题与内容管线`：
   ```bash
   python3 operations/scripts/topic_directions.py add-topic \
     --direction DIR-001 --priority P0 --combos "n8n | 迁移教程" \
     --title "<≤120字标题>" --keyword "<关键词>" --intent "部署指南" \
     --category "DevOps 实践" --slug "<kebab-case-slug>" \
     --evidence "<实测200 URL与缺口依据>" --anti-cannibal "<防互抢与内链说明>"
   ```
   （脚本自动递增 `SL-xxx`、核验 10 规范分类与 Slug 正则、与线上 CMS 及现有管线双向查重，并自动刷新飞书 `选题方向库.进度总览`。）
5. 定时班次打卡完成：`python3 operations/scripts/job_done.py topic-mining "新增 N 张 briefed 选题（SL-xxx），方向进度已同步"`。

## 完成标准
- 每张新卡均有可核验的 `需求证据` 与明确的 `承接页防互抢` 说明。
- `目标Slug` 与已发布博客、既有管线卡零冲突。
- `博客分类` 严格命中 `libs/blog/schema.ts` 10 个规范分类之一。

## 产出
- 飞书 `选题与内容管线` 新增 `briefed` 选题记录。

## 出事怎么办
- 缺少当日 `blog-insights` 快照：先补跑 `blog_insights.py` 再查重，绝不盲目开卡造成重复 slug。
- 找不到足够证据的选题：宁缺毋滥，记录原因并跳过，不凑数。

## 边界
- 禁止编造任何搜索量、CPC、点击率或竞品排名数字。
- 禁止开与现有落地页（如 `/use-cases/migrate-from-zeabur`）抢同一个精准转化词且无差异化定位的泛介绍文章。

## 迭代记录
| 日期 | 改了什么 | 为什么 |
|---|---|---|
| 2026-12-07 | 首版初始化 | 规范证据驱动选题开卡与承接页防互抢校验 |
""",
    },
    {
        "job_id": "content-shift",
        "name": "博客七步写作与质检班",
        "category": "内容生产",
        "status": "启用",
        "cadence": "daily",
        "schedule": "14:00",
        "owner": "scheduled:sealos-blog-writer",
        "timeout_min": 180,
        "version": "2026-12-07",
        "doc_markdown": """# content-shift · 博客七步写作与质检班

## 为什么做
以防编造、强工程实证的七步流程将飞书 `选题与内容管线` 中 `briefed` 选题稳定转化为达到发布标准的中文技术博客，并在通过独立审稿门禁后触发自动上线。

## 怎么做
1. 打卡开始：`python3 operations/scripts/job_done.py --start content-shift`。
2. 必读 `operations/AGENTS.md` 与 `operations/skills/sealos-blog-ops/SKILL.md`。
3. 认领 1 张 `选题与内容管线` 中状态为 `briefed` 的最高优卡片（自动按 `优先级 P0 > P1 > P2` 排序，急单与强时效方向自动插队）：
   - 运行 `python3 operations/scripts/topic_claim.py --json`（可加 `--direction DIR-001` 定向认领；自动获取本地 `topic-<选题编号>.lock`、二次校验状态仍为 `briefed` 并更新为 `写作中`；锁忙返回 `75`，无可选题返回 `2`）。
4. 准备本地工作目录 `operations/work/<slug>/`，把飞书 `产品真源与决策` 文档、对应 `来源方向` 的 `必绑内链目标` 与最新 `blog-insights` 落入 `context/`。
5. 严格按七步流产出到 `operations/work/<slug>/`（同时满足 SEO × GEO、高可信调研、无来源配图与实操复核要求）：
   - `01-brief.md` → `02-research.md`（**写前先找高可信技术参考**：收集 3–5 篇高可信外部参考 + 官网真源；官方文档/GitHub 仓与 Release/RFC 作事实依据，高赞工程/排障文仅吸收真实报错形态、坑位与结构并回官方源交叉验证，严禁抄段落或搬运他人案例，拒绝 SEO 转载农场）→ `03-outline.md` → `04-draft-v1.md`（未核实处标 `TODO-verify`，绝不编造）→ `05-review.md`（派全新子代理首轮内容与去 AI 味审阅）→ `06-draft-final.md`（正文须含速查/对比表、强绑定 **2–3 个真实 HTTP 200 的 `/products/app-store/<slug>` 或方向表 `必绑内链目标`** 给应用商店/文档页导权，严禁使用「云操作系统」；**配图遵循无水印免署名三分流**：① Sealos 自有图或 CC0 免署名图，② 架构/排障流程图用 SVG/Mermaid 本地渲染高清 PNG，③ 封面或概念插图按需走 AI 生图且须视觉复核无乱码，**严禁 AI 伪造控制台 UI 截图，正文与图注严禁加图片来源**，全部走 `images/<key>.png` + `![alt](image:<key>)`；最多 3 轮改稿复审，3 轮不过标 `阻塞` 交人）→ `claim-check.md`（逐条核验并写 `结论：通过`）→ `meta.json`（必含 2–4 条高质量 `faqs`；**实操类前期不碰测试环境与浏览器**：凡含未在真实环境跑过的命令、迁移步骤或控制台路径，必须填 `"requires_manual_verification": true` 与非空 `"manual_verification_items"` 列出逐项待复核清单）。
6. 运行机械预检：`python3 operations/scripts/blog_preflight.py operations/work/<slug>`（必须退出码 `0`；自动拦截外链图片、图片来源标注与缺失复核清单）。
7. 按事件规则 `blog-auto-publish` 派**全新独立发布审稿子代理**完成 `08-publish-review.md`（或先推草稿再审稿并更新草稿）。
8. 推送飞书博客 CMS 草稿（状态 `待审核`）：
   - `python3 operations/scripts/blog_draft_push.py operations/work/<slug>`（自动回写 `审稿与复核记录` 至飞书 `选题与内容管线`）。
   - **若 `requires_manual_verification=true` 且尚未由人工签署 `manual_verified_by`**：**严禁调用自动发布**，保持飞书 CMS 为 `待审核`，并在汇报与飞书记录中**明确告知用户待二次复核的具体清单**；仅当无需实操复核（或后续接入测试环境实测通过/人工确认后）再运行 `blog_publish.py` 完成自动上线与 90s 核验。
9. 打卡完成：`python3 operations/scripts/job_done.py content-shift "SL-xxx 已进CMS待人工二次复核 / 已发布 https://sealos.cn/blog/<slug>"`（如实写明状态与待复核项）。

## 完成标准
- `operations/work/<slug>/` 七步产物、`claim-check.md`、`08-publish-review.md`、`meta.json` 齐全。
- `blog_preflight.py --require-publish-review` 退出码 `0`。
- 若自动发布通过：`https://sealos.cn/blog/<slug>` HTTP 200 且 `选题与内容管线` 更新为 `已发布`。

## 产出
- `operations/work/<slug>/*` 完整过程证据
- `Sealos 官网博客文章` CMS 正文与索引记录
- 线上文章 `https://sealos.cn/blog/<slug>` 与管线状态回写

## 出事怎么办
- `briefed` 队列为空：调用 `job_done.py --skip content-shift "选题队列暂无 briefed 卡片"`，绝不自己拍脑袋硬凑无证据选题。
- 3 轮修改仍未通过独立审稿，或 CMS 同步报 `发布失败`：将管线表置为 `阻塞` 并在 `阻塞原因与备注` 写清原因，绝不强行切 `待发布`。

## 边界
- 写稿代理绝不能自己写 `08-publish-review.md` 放行发布。
- 严禁虚构第一人称经历、未登记的客户案例、未核实价格数字或贬损竞品。
- 禁止在正文使用画板占位块、外链图片、图片来源标注、AI 伪造的控制台 UI 截图或未核验的站内死链。
- 前期不接入浏览器与测试环境时，凡含未实测实操步骤的文章一律停在飞书 CMS `待审核`，并显式向用户列出二次复核清单，严禁强行自动上线。

## 迭代记录
| 日期 | 改了什么 | 为什么 |
|---|---|---|
| 2026-12-07 | 首版初始化 | 对齐 su8-growth-ops 七步流与 Sealos 飞书博客 CMS 四门禁发布 |
| 2026-12-07 | 增补高可信参考调研、无来源三分流配图与实操二次复核硬拦截 | 防止 AI 写错或不像人看，确保未实测实操文停在待审核交人复核 |
""",
    },
    {
        "job_id": "blog-auto-publish",
        "name": "四门禁独立审稿与自动发布规则",
        "category": "发布核验",
        "status": "启用",
        "cadence": "event",
        "schedule": "content-shift 终稿预检通过后触发",
        "owner": "event",
        "timeout_min": 45,
        "version": "2026-12-07",
        "doc_markdown": """# blog-auto-publish · 四门禁独立审稿与自动发布规则

## 为什么做
确保每一篇自动上线的博客都经过与写手完全隔离的独立质量审查、机械预检与线上真实 200 核验，杜绝低质或错误文章流出官网。

## 怎么做
本规则由 `content-shift` 在终稿完成且 `blog_draft_push.py` 成功后触发，必须依次通过四道硬门禁：
1. **门禁 ① 事实核查**：`operations/work/<slug>/claim-check.md` 存在，逐条核对技术参数、价格、功能边界与出处链接，且末尾明确写有 `结论：通过`。
2. **门禁 ② 全新独立子代理审稿**：派一个全新、未参与本次写作的子代理，仅向其提供 `06-draft-final.md`、`meta.json`、`claim-check.md`、飞书 `产品真源与决策` 三篇文档及本清单，逐条审核以下 7 项，输出至 `08-publish-review.md`（必须带 `审稿时间：YYYY-MM-DD HH:MM` 和明确 `结论：通过` 或 `结论：不通过`）：
   - 无编造事实、价格、性能数字或第一人称经历；
   - 与《产品定位（国区公有云）》《Sealos 事实真相》完全一致；
   - 竞品提及客观中立，无贬损拉踩，无绝对化承诺（「最」「唯一」「100%」等）；
   - 标题（≤120 字）、摘要（≤300 字）、目标关键词、分类、slug 与真实搜索意图精准匹配；
   - 结构和排版适合中文技术读者，无空话套话和浓重 AI 味；
   - 正文所有代码、命令、配置与 Sealos 实际能力吻合，无 `TODO-verify` 残留；
   - 图片无水印、无乱码、无 AI 伪造控制台截图，且正文与图注严禁附加图片来源标注；
   - 凡含未在真实环境实测过的命令、迁移步骤或控制台路径，确认 `meta.json` 已正确标记 `requires_manual_verification: true` 及具体待复核清单；
   - 所有站内链接与官方文档引用均真实有效。
   - **时效红线**：`08-publish-review.md` 超过 72 小时未发，必须重派独立审稿。
3. **门禁 ③ 机械预检 + CMS 草稿入库 + 实操二次复核拦截**：`blog_preflight.py --require-publish-review` 退出码 `0`（凡标记 `requires_manual_verification: true` 且未填 `manual_verified_by` 的实操文会被机械拦截，停在飞书 CMS `待审核` 并提示人工二次复核），且 `cms-draft.json` 已记录有效 `recordId`。
4. **门禁 ④ 自动切发布 + 90s 线上核验**：运行 `python3 operations/scripts/blog_publish.py operations/work/<slug>`，由脚本二次校验全部门禁（含实操二次复核签署状态）后切 `tbl9SIEo9TQGTqqB` 为 `待发布`，并在 90 秒内轮询确认状态变为 `已发布` 且 `https://sealos.cn/blog/<slug>` 返回 HTTP 200、HTML 包含目标标题。

## 完成标准
- `blog_publish.py` 返回退出码 `0`，JSON 中 `status == "已发布"` 且 `url` 可访问。
- 飞书 `选题与内容管线` 对应行已更新为 `已发布` 并回写线上 URL。

## 产出
- `operations/work/<slug>/08-publish-review.md`
- 线上文章 `https://sealos.cn/blog/<slug>`

## 出事怎么办
- 独立审稿返回 `结论：不通过`：绝不强行发布；允许写手班按审稿意见修改后重派全新子代理复审（最多 3 轮），仍不通过则置 `选题与内容管线` 为 `阻塞` 并写入失败原因。
- CMS 同步返回 `发布失败` 或 90 秒超时：`blog_publish.py` 自动读取 `同步状态说明`、将管线标为 `阻塞` 并退出非 0，由人工或下轮排障处理。

## 边界
- 严禁绕过 `blog_publish.py` 直接手工修改对象存储 `blog/catalog.json`。
- 严禁放宽 72 小时审稿时效或任一审核条款。

## 迭代记录
| 日期 | 改了什么 | 为什么 |
|---|---|---|
| 2026-12-07 | 首版初始化 | 固化四道自动发布硬门禁与 90s 实测核验标准 |
""",
    },
    {
        "job_id": "daily-report",
        "name": "每日收工运营日报",
        "category": "报告复盘",
        "status": "启用",
        "cadence": "daily",
        "schedule": "21:15",
        "owner": "scheduled:sealos-ops-evening",
        "timeout_min": 45,
        "version": "2026-12-07",
        "doc_markdown": """# daily-report · 每日收工运营日报

## 为什么做
每天收工时把当日清单执行情况、新上线/推进文章、站内浏览变化、阻塞项与异常告警沉淀为一篇结构化飞书日报，让所有者 1 分钟掌握全局。

## 怎么做
1. 打卡开始：`python3 operations/scripts/job_done.py --start daily-report`。
2. 收集当日真实事实（禁止估算或口头补全）：
   - 飞书 `每日执行清单` 当日全部槽位状态与执行证据；
   - `operations/data/insights/YYYY-MM-DD.json`（如有昨日快照则给出浏览增量 Top 变化，无昨日快照则如实说明「首日基准」）；
   - 飞书 `选题与内容管线` 状态分布、当日新增/已发布/待人工二次复核/阻塞卡片明细，并运行 `python3 operations/scripts/topic_directions.py --sync-progress --json` 汇总各方向覆盖进度（做了多少 / 哪些做了 / 哪些没做 / 阻塞与临期预警）；
   - 运行 `python3 operations/scripts/seo_audit.py --markdown`（或读取当日 `operations/data/seo-audit/YYYY-MM-DD.json`），将 H1–H5 技术 SEO 实测健康表（缓存头、hreflang、迁移 404、HTML 体积、图片 alt、Sitemap 规模与昨日变化）嵌入日报，并对照 M1/M3/M6 目标追踪进展；
   - `operations/data/health/latest.json` 与 `operations/data/ops-state.json` 熔断告警记录。
3. 运行 `python3 operations/scripts/report_archive.py --type daily --file <日报.md>`（自动建/复用当月目录 `运营报告归档/YYYY-MM/`，写入 `YYYY-MM-DD 官网运营日报` 并更新月度目录；周报传 `--type weekly` 归档为 `YYYY-Www 官网运营周报`）。
4. 打卡完成：`python3 operations/scripts/job_done.py daily-report "日报已归档 <日报飞书URL>"`。

## 完成标准
- 飞书 `运营报告归档/YYYY-MM/` 下已存在当日 `YYYY-MM-DD 官网运营日报` 文档，数据与当日清单/快照完全一致。
- 所有异常、阻塞、熔断与「调度未安装」项均在日报顶部显式露出。

## 产出
- 飞书文档：`运营报告归档/YYYY-MM/YYYY-MM-DD 官网运营日报`

## 出事怎么办
- 某项上游数据当日缺失（如 `blog-insights` 失败或 `search-daily` 暂停）：在日报中如实标明「当日缺失/已暂停」，绝不拿历史旧数据冒充当日结果。

## 边界
- 日报只汇总实测事实与明确阻塞，不写空泛鸡汤，不篡改其他班次的历史状态。

## 迭代记录
| 日期 | 改了什么 | 为什么 |
|---|---|---|
| 2026-12-07 | 首版初始化 | 建立收工复盘与飞书报告归档规范 |
""",
    },
]


def render_truth_docs(cfg: dict[str, Any]) -> dict[str, tuple[str, str]]:
    tenant = cfg["tenant_base_url"].rstrip("/")
    pos_token = cfg["ops_space"]["positioning_node_token"]
    pos_url = f"{tenant}/wiki/{pos_token}"

    decisions_md = """# 运营铁律与拍板记录

> 本文件优先级高于任何单篇 Job 说明书；出现规则冲突时以本页为准。

## 核心运行原则（2026-12-07 拍板）
1. **飞书为唯一运营数据库（方案 1 直连无缓存）**：所有定时任务配置、Job 说明书、选题管线、每日清单与报告均以 `官网运营（禁删）` 下文档与多维表格为唯一真源；修改飞书即于下次运行生效。
2. **自动运营 + 独立审稿四门禁**：允许博客经完整四道门禁后全自动发布上线：
   - ① `claim-check.md` 事实核查明确通过；
   - ② 全新未参与写作的独立审稿子代理产出 `08-publish-review.md` 且明确通过（72 小时内有效）；
   - ③ `blog_preflight.py` 机械预检退出码 `0` 且通过 `/api/blog/drafts` 写入 `Sealos 官网博客文章` CMS；
   - ④ `blog_publish.py` 切 `待发布` 后 90 秒内核验索引表变为 `已发布` 且线上 URL 返回 HTTP 200。
3. **禁止静默兜底与编造**：任何接口失败、密钥缺失、数据源未配置均严格 fail-closed 报错；绝不编造产品参数、价格、第一人称经历或搜索排名数字。
4. **单机原子锁与熔断红线**：所有写操作受 `operations/data/.locks/` 保护；同一任务当日连续失败 ≥ 2 次立即熔断停止自动补跑。
5. **数据源分期启用**：首期启用站内 `/api/blog/insights`（`blog-insights-daily`）；外部搜索数据（`search-daily`）保持 `暂停`，待配置 GSC / Bing / Rybbit 凭据后直接在 `任务总表` 改为 `启用`。

## 拍板历史
| 日期 | 拍板事项 | 结论 |
|---|---|---|
| 2026-12-07 | 运营数据库形态 | 方案 1：直连飞书 SSOT，零全局缓存镜像 |
| 2026-12-07 | 发布审批模式 | 自动运营 + 全新独立审稿子代理四门禁自动发布 |
| 2026-12-07 | 运行身份 | 机器人 `cli_a95e23f056ba5cc2` 加入 `Sealos 国区运营` 空间，全量 `--as bot` 无人值守 |
| 2026-12-07 | 外部搜索数据首期状态 | `search-daily` 预置说明书并默认 `暂停`，站内 `blog-insights-daily` 默认 `启用` |
| 2026-12-07 | 选题方向库与 SEO 100× 规则 | `选题与内容管线` Base 新增 `选题方向库` 表实现「人定词池、AI 算覆盖与缺口」；支持定时自驱 + CC 对话定向找选题与 `P0` 插队；博客强绑定应用商店/文档内链与结构化表格/FAQ，严格继续禁用「云操作系统」 |
| 2026-12-07 | 内容质量、无来源配图与实操二次复核门禁 | 写前须调研 3–5 篇高可信技术参考并交叉验真；配图按自有/代码图/AI图三分流且正文与图注严禁加图片来源；前期不碰测试环境与浏览器，实操文机械拦截自动发布并停在飞书 `待审核` 提示人工二次复核，审稿与复核摘要同步回写飞书 `审稿与复核记录` |
| 2026-12-07 | SEO 100× 运营引擎全量开启与偏向性方向扩展 | 方向库扩至 9 大方向（含简繁迁移词、全栈/小程序/App 后端、多工具组合栈、按量计费省钱对比、DevBox/Desktop/AI Proxy 实战）；接入每日只读技术 SEO 审计（H1-H5 缓存/hreflang/迁移404/Sitemap）并启用 4 个 CC 桌面定时班次；官网 `app/` 技术 SEO 代码改造单开独立工程 PR |
"""

    facts_md = f"""# Sealos 事实真相

> 所有博客文章中关于 Sealos 产品定位、能力边界、价格与托管架构的宣称，必须能在本文档或其链接的官方文档/定位文档中找到出处；找不到的写 `TODO-verify`，禁止凭记忆编造。

## 上游定位真源（必读）
- [产品定位（国区公有云）]({pos_url})（同空间 `运营大纲` 下既有核心文档，涉及国区公有云定位、目标用户、差异化叙事时直接回读原文档）
- Sealos 官网：[https://sealos.cn](https://sealos.cn)
- Sealos 博客：[https://sealos.cn/blog](https://sealos.cn/blog)

## 官网博客 CMS 规范事实（已核验 2026-12-07）
- 官网博客 10 个规范分类：`AI 实战`、`Kubernetes 教程`、`Docker 容器技术`、`DevOps 实践`、`微服务架构`、`数据库管理`、`监控告警`、`安全加固`、`性能优化`、`故障排查`。
- 博客上线路径：飞书 `Sealos 官网博客文章` 索引表状态切换为 `待发布` 后，飞书自动化回调 `/api/blog/publish-hook`，约 30 秒内线上生效，无需发版。
- 博客发布约束：标题 ≤120 字，摘要 ≤300 字，Slug 匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$`（上线后不可改），禁止画板块，正文图片走 `image:<key>` 本地上传。

## 待持续补充的核验清单
| 维度 | 核验事实 | 出处链接 | 核验日期 |
|---|---|---|---|
| 国区公有云核心能力 | 以《产品定位（国区公有云）》与 `sealos.cn` 官网当前页面为准 | {pos_url} | 2026-12-07 |
| 计费与额度 | 写文章前须实测核对当前 `sealos.cn` 官网定价页，禁止引用过期价格 | https://sealos.cn | 2026-12-07 |
"""

    stories_md = """# 真实经历库

> 写手班只有在本文档明确登记且标注「可公开」的真实工程案例、迁移排障记录才能以实测/第一人称口径写入博客。严禁编造任何未登记的客户故事或排障经历。

## 登记规范
- 每条记录必须写清：日期、场景、真实问题、排查与解决过程、脱敏情况、`能否公开`（`可公开` / `仅内参`）。

## 已登记素材
| 编号 | 日期 | 场景主题 | 核心真实细节（脱敏） | 能否公开 |
|---|---|---|---|---|
| EXP-001 | 2026-12-07 | 飞书 CMS 博客自动运营系统落地 | 基于飞书知识库 + 多维表格作为 SSOT，结合四门禁独立审稿与 30 秒自动发布回调，实现免发版内容上线 | 可公开 |
"""

    return {
        "decisions_token": ("运营铁律与拍板记录", decisions_md),
        "facts_token": ("Sealos 事实真相", facts_md),
        "stories_token": ("真实经历库", stories_md),
    }


def render_folder_index(title: str, intro: str, children: list[tuple[str, str]]) -> str:
    lines = [f"# {title}", "", intro, "", "## 下属文档"]
    for label, url in children:
        lines.append(f"- [{label}]({url})")
    lines.append("")
    return "\n".join(lines)


def render_root_index(cfg: dict[str, Any], job_links: list[tuple[str, str]]) -> str:
    tenant = cfg["tenant_base_url"].rstrip("/")
    ops = cfg["ops_space"]
    tasks_url = f"{tenant}/wiki/{ops['tasks_base']['node_token']}"
    job_docs_url = f"{tenant}/wiki/{ops['job_docs_folder_token']}"
    topics_url = f"{tenant}/wiki/{ops['topics_base']['node_token']}"
    truth_url = f"{tenant}/wiki/{ops['truth_folder_token']}"
    reports_url = f"{tenant}/wiki/{ops['reports_folder_token']}"
    pos_url = f"{tenant}/wiki/{ops['positioning_node_token']}"

    lines = [
        "# 官网运营（禁删）· Sealos 自动化博客运营总控台",
        "",
        "本节点是 Sealos 官网自动化博客运营系统的**唯一运营数据库与人工控制台**。本地执行引擎（`operations/`）每次运行均通过机器人 `cli_a95e23f056ba5cc2` 实时读写本空间，无需手动同步或改代码。",
        "",
        "## 五大核心模块",
        f"1. [任务列表（任务总表 + 每日执行清单）]({tasks_url}) — 全部定时任务排期、启停开关、执行打卡与熔断追踪",
        f"2. [任务说明书]({job_docs_url}) — 每个 Job 一篇独立飞书文档，编辑后下次定时运行直接生效",
        f"3. [选题与内容管线（管线表 + 选题方向库）]({topics_url}) — 关键词矩阵方向进度、对话定向插队、证据防互抢与四门禁发布状态",
        f"4. [产品真源与决策]({truth_url}) — 运营铁律与拍板记录、Sealos 事实真相、真实经历库（衔接 [产品定位（国区公有云）]({pos_url})）",
        f"5. [运营报告归档]({reports_url}) — 按月份（`YYYY-MM`）归档，月内按日期平铺日报、站长分析与周报",
        "",
        "## 人工操作指南",
        "- **新增或停用定时任务**：直接在 `任务总表` 新增一行（并挂一篇 `任务说明书` 文档）或把 `启用状态` 改为 `暂停` / `启用`，下次到点即生效。",
        "- **调整任务做法**：直接修改 `任务说明书` 下对应 Job 文档，无需改代码或重配定时任务。",
        "- **禁止删除关键列**：请勿删除或重命名 `任务总表`（`任务ID` / `启用状态` / `频率` / `执行时间` / `所属班次` / `作业书Token`）、`每日执行清单`（`槽位键` / `状态`）与 `选题与内容管线`（`选题编号` / `管线状态`）的关键字段。",
        "",
        "## 首期任务说明书直达",
    ]
    for label, url in job_links:
        lines.append(f"- [{label}]({url})")
    lines.append("")
    return "\n".join(lines)
