---
name: sealos-blog-publish
description: 在 Sealos 官网（sealos.cn）撰写、发布、下线、修改博客文章的完整流程。当用户要写博客、发文章、下线文章、恢复文章，或排查"文章没上线/没下线"时使用。基于飞书知识库 + 多维表格 CMS，发布全自动，状态切换约 30 秒内线上生效。
---

# Sealos 官网博客发布全流程

## 生产资源 ID（勿改动）

| 资源 | 值 |
|---|---|
| 飞书租户 | https://fael3z0zfze.feishu.cn |
| 知识库空间 ID | `7715293433165777940` |
| 「文章归档」节点 token | `X9kCwOYIRiXRSxkngwRcFKkWnve` |
| 「博客文章索引」多维表格 app_token | `TXf0bJ601aulHqsWfducxnmancd` |
| 数据表 | 表名「博客文章索引」，table_id `tbl9SIEo9TQGTqqB` |
| 表格入口 | https://fael3z0zfze.feishu.cn/wiki/HymUwcfaViX0XWk9cyLcUJt7nSc?table=tbl9SIEo9TQGTqqB&view=vewNpIbqmo |
| 应用 | `cli_a95e23f056ba5cc2`（机器人已在空间内；scope：bitable:app / wiki:wiki / docx:document / drive:drive） |
| 发布回调 | `https://sealos.cn/api/blog/publish-hook`（自动化：待发布→`wkfSj3AXz5B8kYpD`，已下线→`wkfpMMp1vBsGsuTr`） |

## 状态机（「发布状态」单选字段）

```
草稿 → 待审核 → 待发布 → 已发布 →（可切回）待发布
                      ↘ 已下线 ↗
写坏的内容会被同步拦下 → 发布失败（原因写进「同步状态说明」列）
```

- 只有 `草稿 / 待审核 / 发布失败` 三种状态的记录允许编辑接口改动
- 切到 `待发布` 或 `已下线` 会触发飞书自动化回调发布接口，**约 30 秒内线上生效**
- `已发布` 文章修改正文或元数据后，**不会自动刷新**——定时巡检（约 15 分钟一次）与普通 `/api/blog/sync` 仅处理 `待发布`、`已下线`、已删行及「状态为 `已发布` 但尚未入 catalog」的记录；单篇修改请把状态切回 `待发布`，也可显式调用 `POST /api/blog/sync?refresh=1` 全量刷新所有已发布文章

## 一、写新文章

1. **正文**：在知识库「文章归档」节点下对应分类节点新建文档，直接在飞书里写。
   - 分类节点（已建）：AI 实战 / 数据库管理 / DevOps 实践 / Docker 容器技术 / Kubernetes 教程 / 微服务架构 / 监控告警；安全加固 / 性能优化 / 故障排查 三个分类的首篇文章会自动建节点，无需手工建。
   - 支持：图片（同步时自动转存官网对象存储）、表格、代码块、Callout（info / warning / danger / success）。
   - **禁止**：画板（whiteboard）块——同步会拦截该文并标「发布失败」。
2. **元数据**：在「博客文章索引」表新建一行，逐列填写：
   - `标题` ≤120 字；`Slug` 必须匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$`（小写字母数字、连字符分隔，**上线后不可改**，它就是 URL）；`分类` 用 10 个固定选项之一；`摘要` ≤300 字；`作者`、`发布日期`、`标签`（可多选）、`推荐置顶`
   - `FAQ`（可选）：JSON 数组文本，格式 `[{"question":"问题","answer":"答案"}]`
   - `正文文档`（超链接列）：填知识库文档链接；`Wiki节点Token`：填文档的 node_token
3. **预览审核**：状态设为 `待审核`，点「正文文档」列链接人工检查排版。
4. **发布**：状态切 `待发布` → 自动化触发 → 约 30 秒生效。
5. **验证**：
   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" https://sealos.cn/blog/<slug>   # 期望 200
   ```
   列表页 https://sealos.cn/blog 也应出现该文。

## 二、下线 / 恢复

- 下线：状态切 `已下线` → 约 30 秒内 `/blog/<slug>` 返回 404。
- 恢复：状态切回 `待发布` → 约 30 秒内恢复 200。

## 三、修改已发布文章

- **改正文**：直接编辑飞书文档并确认已保存。
- **改元数据**（标题/分类/标签/FAQ 等；`Slug` 上线后不可改）：直接改表格对应列。
- **触发上线（必做，二选一）**：
    - 推荐单篇操作：将「发布状态」重新切回 `待发布` → 飞书自动化回调发布接口，约 30 秒重新编译并自动回切 `已发布`（仅改正文或元数据而不改状态，15 分钟定时巡检不会刷新已上线快照）。
    - 不改状态批量刷新：显式调用 `POST /api/blog/sync?refresh=1`，重新编译全部已发布文章（会全量刷新快照与 catalog，按需低频使用）：
      ```bash
      export BLOG_SYNC_SECRET=<值在本机 ~/.sealos-blog-preview/prod-blog-secrets.txt>
      curl -fsS -X POST "https://sealos.cn/api/blog/sync?refresh=1" -H "Authorization: Bearer $BLOG_SYNC_SECRET"
      ```
- 若自动化未触发，在状态已切为 `待发布` 后可手动触发同步兜底：
  ```bash
  export BLOG_SYNC_SECRET=<值在本机 ~/.sealos-blog-preview/prod-blog-secrets.txt>
  curl -fsS -X POST https://sealos.cn/api/blog/sync -H "Authorization: Bearer $BLOG_SYNC_SECRET"
  ```
- 同步完成后核对「发布状态」已回切 `已发布` 且「最后同步时间」列已刷新。

## 四、排错

| 现象 | 排查顺序 |
|---|---|
| 状态切了但 30 秒没生效 | 先手动触发同步。手动正常 → 是自动化没触发，检查两条自动化 `wkfSj3AXz5B8kYpD` / `wkfpMMp1vBsGsuTr` 是否 enabled；手动也失败 → 见下行 |
| 同步返回失败 / 文章标了 `发布失败` | 看「同步状态说明」列的失败原因。常见：正文含画板块、图片拉取失败。修掉后把状态重新切 `待发布` |
| 线上文章内容不对 | 确认飞书文档/表格已保存 → 将状态切回 `待发布`（若自动化未触发再手动调 `/api/blog/sync`），或显式调用 `/api/blog/sync?refresh=1` → 核对「最后同步时间」与状态回切 `已发布` |

- **严禁**手工改对象存储里的 `blog/catalog.json` / `blog/posts/*.json`——会被下次同步覆盖，且绕过校验。
- 数据流（理解问题用）：飞书（唯一编辑源）→ 同步编译 → 对象存储 `mnq92rtf-showcase` 桶的 `blog/` 前缀（快照）→ sealos.cn 页面只读快照。

## Claude 工具提示

- 表格读写：`lark-cli base +record-*` 系列（`--as bot` 即可）；知识库节点：`lark-cli wiki` 系列。
- `lark-cli api --data` 传中文内容必须用 `@相对路径` 文件方式，直接内联中文会报 field validation failed。
- 结构变更（建分类节点、建表、加字段）交给代码（同步/迁移脚本），不要手工在知识库随意建节点。
