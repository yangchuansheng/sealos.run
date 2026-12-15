# 飞书博客 CMS 生产切换与多副本验收手册（Sealos v1）

本文档用于将 `https://sealos.cn/blog` 从构建期 MDX 平滑切换至「飞书知识库 + 多维表格 + 对象存储 + 共享 PostgreSQL 协调」架构，并在 ≥ 2 副本（Pod）环境下完成验收。

---

## 1. 数据库初始化（幂等执行）

确保目标 PostgreSQL 连接为直连或 Session 模式连接池（兼容 `pg_try_advisory_lock`），并满足连接预算：`replicas × PG_POOL_MAX + 10 ≤ max_connections`（默认 `PG_POOL_MAX=5`）。

```bash
psql -v ON_ERROR_STOP=1 "$BLOG_DATABASE_URL" -f db/platform.sql
psql -v ON_ERROR_STOP=1 "$BLOG_DATABASE_URL" -f db/showcase.sql
psql -v ON_ERROR_STOP=1 "$BLOG_DATABASE_URL" -f db/blog.sql
```

检查建表结果：

```bash
psql "$BLOG_DATABASE_URL" -c "\dt"
```

预期包含：`site_rate_limits`、`blog_sync_state`、`blog_view_deltas`（以及作品馆相关表）。

---

## 2. 飞书自建应用、知识库与多维表格配置

1. **知识库权限**：
   - 确认飞书自建应用机器人已加入目标知识库（`space_id: 7715293433165777940`）并具备编辑权限；
   - 在知识库中确认或创建「文章归档」父节点，记录其 `node_token` 填入 `BLOG_FEISHU_ARCHIVE_NODE_TOKEN`。
2. **正式 19 列「博客文章索引」多维表格**：
   - 必须包含以下精确列名与类型：
     - 必填元数据：`标题`（文本）、`Slug`（文本）、`分类`（单选，10 个固定分类）、`摘要`（文本）、`发布日期`（日期）、`发布状态`（单选：`草稿`、`待审核`、`待发布`、`已发布`、`已下线`、`发布失败`）、`正文文档`（超链接）、`Wiki节点Token`（文本）
     - 可选与自动回写列：`标签`（多选）、`作者`（文本）、`封面`（附件）、`推荐置顶`（复选框）、`阅读时长`（数字）、`FAQ`（文本，JSON 数组）、`浏览量`（数字）、`提交人`（文本）、`官网链接`（超链接）、`最后同步时间`（文本）、`同步状态说明`（文本）
   - 记录 `app_token` 与 `table_id` 填入 `BLOG_FEISHU_BASE_TOKEN`、`BLOG_FEISHU_TABLE_ID`。
3. **2 条飞书多维表格自动化（Webhook）**：
   - 规则 1：当 `发布状态` 变更为 `待发布` → 发送 HTTP 请求 `POST https://sealos.cn/api/blog/publish-hook`
   - 规则 2：当 `发布状态` 变更为 `已下线` → 发送 HTTP 请求 `POST https://sealos.cn/api/blog/publish-hook`
   - 公共请求头：`Authorization: Bearer <BLOG_WEBHOOK_SECRET>`、`Content-Type: application/json`
   - 请求体：`{"recordId": "{{记录ID}}", "action": "publish"}`（下线规则用 `"offline"`）
4. **告警群**：将自建应用机器人拉入运营告警群，并将 `chat_id`（`oc_...`）填入 `BLOG_ALERT_CHAT_ID`。
5. **对象存储 CDN 策略**：
   - `BLOG_S3_PUBLIC_BASE_URL` 必须指向最终规范 HTTPS 域名且**无任何 HTTP 重定向**（读取层强制 `redirect: 'error'`，重定向会直接报错）；
   - `BLOG_S3_PUBLIC_BASE_URL` 必须对 `blog/catalog.json` 与 `blog/posts/*.json` 透传源站 `Cache-Control: no-store`（严禁在 CDN 层强制缓存 `.json`）；
   - 仅对内容寻址的 `blog/images/*` 启用 `public, max-age=31536000, immutable`；
   - `blog/catalog.json` 在读取侧执行全量 Zod 强校验（写端 `reconcileBlog` 在发布前对每篇文章严格校验并拦截不合格记录，禁止手工直接篡改 S3 JSON）。

---

## 3. 环境变量（全副本完全一致，仅运行时注入）

按 `.env.example` 配置全部必填密钥与连接信息，**所有副本共享同一份 Secret，不区分主从 Pod**：

- 共享基础设施：`PG_POOL_MAX=5`、`RATE_LIMIT_HASH_SECRET`（≥ 32 字节随机串）
- 数据库：`BLOG_DATABASE_URL`（可与 `SHOWCASE_DATABASE_URL` 共用同一 PG 实例，单 Pod 自动按 DSN 去重连接池）
- 飞书：`BLOG_FEISHU_APP_ID`、`BLOG_FEISHU_APP_SECRET`、`BLOG_FEISHU_WIKI_SPACE_ID`、`BLOG_FEISHU_ARCHIVE_NODE_TOKEN`、`BLOG_FEISHU_BASE_TOKEN`、`BLOG_FEISHU_TABLE_ID`、`BLOG_ALERT_CHAT_ID`
- 对象存储：`BLOG_S3_ENDPOINT`、`BLOG_S3_BUCKET`、`BLOG_S3_ACCESS_KEY`、`BLOG_S3_SECRET_KEY`、`BLOG_S3_PUBLIC_BASE_URL`
- 鉴权与来源：`BLOG_DRAFT_KEYS`、`BLOG_WEBHOOK_SECRET`、`BLOG_WEBHOOK_ALLOWED_IPS`（可选）、`BLOG_ALLOWED_ORIGINS=https://sealos.cn,https://sealos.run`、`BLOG_SYNC_SECRET`
- 定时调度开关（所有生产副本均设为 `1`）：`BLOG_SYNC_ENABLED=1`、`BLOG_VIEWS_SYNC_ENABLED=1`

---

## 4. 迁移现有 11 篇中文博客并完成首次对象存储同步

在正式切换前端流量前，先完成 11 篇存量中文 MDX 迁移与首次 S3 同步（防止上线后 `blog/catalog.json` 不存在导致 `/blog` 返回 503）：

```bash
# 1) 本地干跑校验全部 11 篇中文 MDX 与 5 篇 DeepSeek Harness Spoke Slug
pnpm exec tsx scripts/migrate-blog-mdx-to-feishu.ts

# 2) 导入飞书知识库 + 多维表格（初始状态均为「待审核」，重复执行按 Slug 幂等跳过）
pnpm exec tsx scripts/migrate-blog-mdx-to-feishu.ts --apply
```

3. 人工在飞书知识库逐篇抽查 11 篇正文排版、表格、Callout、链接与 `FAQ` 字段，确认无误后将 11 行 `发布状态` 改为 `待发布`。
4. 触发首次全量同步（或等待自动化回调完成）：

```bash
curl -fsS -X POST "https://sealos.cn/api/blog/sync" \
  -H "Authorization: Bearer ${BLOG_SYNC_SECRET}"
```

5. 验证 S3 `blog/catalog.json` 已包含全部 11 篇文章（且 5 篇 DeepSeek Harness Spoke Slug 无一缺失）：

```bash
curl -fsS "${BLOG_S3_PUBLIC_BASE_URL}/blog/catalog.json" | jq '.posts | length, [.posts[].slug]'
```

### 已发布文章的显式刷新

普通 `POST /api/blog/sync` 与定时巡检仅处理 `待发布`、已下线/已删行，以及尚未进入 catalog 的 `已发布` 记录，不会刷新已上线快照。

- 单篇修改：将记录切回 `待发布`，由发布自动化重新编译并回切 `已发布`。
- 不改状态批量刷新：在所有副本已保存飞书修改后，显式调用 `?refresh=1`：

```bash
curl -fsS -X POST "https://sealos.cn/api/blog/sync?refresh=1" \
  -H "Authorization: Bearer ${BLOG_SYNC_SECRET}"
```

该参数会重新读取并编译全部 `已发布` 记录，刷新正文快照、catalog、页面缓存及搜索引擎推送；可能产生全量对象存储写入，请按需低频使用。`?force=1` 仍仅用于绕过下线熔断，不能代替刷新参数。

---

## 5. 多副本部署与验收清单（`replicas >= 2`）

完成上述 4 步并确认 `blog/catalog.json` 就绪后，部署新版本镜像并扩容至 `replicas >= 2`，逐项验收：

- [ ] **11 篇旧 URL 无损保活与 SEO**：全部 11 篇 `/blog/<slug>` 返回 HTTP `200`；页面源码含 `Article` + `BreadcrumbList` +（5 篇 Spoke 含）`FAQPage` JSON-LD；canonical 指向 `https://sealos.cn/blog/<slug>`；列表页、热门区、详情页均**无可见浏览量数字**。
- [ ] **新发布 30 秒跨副本收敛**：在飞书新建测试文章并切换为 `待发布`，30 秒内分别命中不同 Pod 验证 `/blog`、`/blog/<slug>`、`/blog/sitemap.xml`、`/api/search/blog?q=<关键词>` 全部一致可见（且 `/robots.txt` 包含 `https://sealos.cn/blog/sitemap.xml`）；切换为 `已下线` 后 30 秒内各 Pod `/blog/<slug>` 返回 `404`。
- [ ] **Sitemap 故障隔离（无静默降级）**：博客对象存储不可达或未配置时，静态主站 `/sitemap.xml` 仍正常返回 `200`，动态 `/blog/sitemap.xml` 严格 Fail-Closed 返回 `500`。
- [ ] **并发回调零冲突与零丢单**：连续同时触发 2 次 `POST /api/blog/publish-hook`（并叠加定时任务），确认服务端日志无飞书 `1254291` 报错、无漏发文章。
- [ ] **跨副本浏览量去重与回写**：同一 IP 5 分钟内连续访问同一文章（请求落到不同 Pod），确认 `blog_view_deltas` 仅计 `+1`；约 10 分钟后飞书多维表格对应行 `浏览量` 正确累加且 `pending_views` 归零。
- [ ] **单次故障全集群仅发 1 条告警**：人为构造一篇含飞书画板（`block_type: 43`）的测试稿置为 `待发布`，确认该篇被拦截标为 `发布失败`、写明原因、线上既有文章不受影响，且全集群仅发送 **1 条** 飞书群告警。
- [ ] **跨副本全局限频**：高频压测 `/api/blog/views`（30 次/分钟）、`/api/showcase/votes`（10 次/分钟）、`/api/showcase/auth/phone/code`（3 次/10 分钟），确认流量打到多个 Pod 时仍严格按全局阈值返回 `429`。
- [ ] **Fail-Closed 检查**：临时验证 `BLOG_DATABASE_URL` 或 `RATE_LIMIT_HASH_SECRET` 缺失时写入/限频接口返回 `503`（不静默降级）。

---

## 6. 后续清理 PR（PR #4，生产稳定运行 7 天后执行）

生产稳定运行 7 天并确认无需回退后，另开独立清理 PR 删除以下遗留项：

1. 删除旧本地 MDX 文件目录：`content/blog/`
2. 删除旧 Fumadocs 博客源模块：`libs/blog/source.ts`
3. 从 `source.config.ts` 移除 `blog` collection 定义
4. 删除一次性迁移脚本：`scripts/migrate-blog-mdx-to-feishu.ts`、`scripts/migrate-blog-mdx-to-feishu.test.ts`，以及 `package.json` 中的 `test:blog-migration` 与 `.github/workflows/ci.yml` 中对应步骤
5. 经确认后在飞书知识库中清理早期测试沙盒节点 `[测试] 博客方案实测沙盒`
