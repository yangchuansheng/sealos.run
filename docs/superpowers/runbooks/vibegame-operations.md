# Vibe Game 大赛运营与回滚手册

本文档覆盖 `/vibegame` 的首次上线、日常同步、榜单核验、下架恢复、结榜冻结与回滚。所有密钥只通过运行时环境变量注入，不写入本文档、仓库或命令历史。

## 1. 首次上线

### 1.1 数据库

所有官网副本必须连接同一个 PostgreSQL。连接须为直连或 Session 模式，同步锁需要在一个数据库会话中保持到目录发布结束。

```bash
psql -v ON_ERROR_STOP=1 "$VIBEGAME_DATABASE_URL" -f db/platform.sql
psql -v ON_ERROR_STOP=1 "$VIBEGAME_DATABASE_URL" -f db/vibegame.sql
```

脚本可重复执行。预期表：

- `vibegame_games`：公开目录、首次上架时间、嵌入探测状态。
- `vibegame_account_votes`：账号永久单游戏一票与北京时间自然日额度。
- `vibegame_playtests`：访客/游戏/北京时间自然日去重试玩。
- `vibegame_sync_state`：跨副本同步节流与告警去重。

连接预算遵循 `replicas × PG_POOL_MAX + 10 ≤ max_connections`。

### 1.2 飞书独立 Base 与报名表单

创建独立的 Vibe Game Base 和报名表单，不复用作品馆表。官网只读取以下公开字段：

`审核状态`、`上架`、`游戏名称`、`游戏副标题`、`一句话简介`、`详细介绍`、`玩法亮点`、`封面图`、`实机视频`、`游戏在线链接`、`创作者昵称`、`创作者身份`、`游戏分类`、`标签`、`AI 工具`、`操作说明`、`操作按键`、`平台提示`、`创作者的话`、`官方徽章`、`社媒链接`、`排序权重`。

只有「审核状态」为「审核通过」且「上架」为真的记录才会进入公开目录。缺失必填值、媒体处理失败或链接不可嵌入的记录不会公开；修复后等待下一轮自动恢复。

配置飞书自建应用对目标 Base、表记录和公开附件的读取权限，并把机器人加入告警群。应用权限需发布后再用应用身份核对。

### 1.3 环境变量

全副本配置同一组值：

- 数据与存储：`VIBEGAME_DATABASE_URL`、`VIBEGAME_S3_ENDPOINT`、`VIBEGAME_S3_BUCKET`、`VIBEGAME_S3_ACCESS_KEY`、`VIBEGAME_S3_SECRET_KEY`、`VIBEGAME_S3_PUBLIC_BASE_URL`。
- 飞书：`VIBEGAME_FEISHU_APP_ID`、`VIBEGAME_FEISHU_APP_SECRET`、`VIBEGAME_FEISHU_BASE_TOKEN`、`VIBEGAME_FEISHU_TABLE_ID`、`VIBEGAME_FEISHU_FORM_URL`。
- 调度与运维：`VIBEGAME_SYNC_ENABLED`、`VIBEGAME_SYNC_SECRET`、`VIBEGAME_ALERT_CHAT_ID`。
- 投票开关：`VIBEGAME_VOTING_DISABLED`。
- 试玩开关：`VIBEGAME_PLAY_ENABLED`。仅设为 `1` 时开放试玩页、试玩入口与试玩统计；未设置或其他值均关闭。该开关不影响作品详情、广场、投票和分享。
- 共享登录与限频：`SHOWCASE_AUTH_*`、`SHOWCASE_ALIYUN_CAPTCHA_*`、`RATE_LIMIT_HASH_SECRET`、`PG_POOL_MAX`。

反向代理必须覆盖客户端可伪造的 IP 请求头，并传入可信的 `x-real-ip` 或 `x-forwarded-for`。试玩去重与 `vibegame_playtest` 限频都使用该 IP；若代理直接透传客户端头，攻击者可通过轮换 IP 绕过自然日去重和限频。上线前必须在真实 ingress 上核对头覆盖行为。

试玩页由服务端签发绑定游戏与时间的凭证，上报接口根据凭证计算实际经过时长，不接受客户端自报的 `activeSeconds`。`RATE_LIMIT_HASH_SECRET` 同时用于该凭证，所有副本必须配置一致；缺失时页面仍可打开，但试玩统计明确显示为不可用。前台可见、聚焦和交互条件仍由浏览器上报，结榜核验时应结合导出数据与人工复核。

`VIBEGAME_PLAY_ENABLED` 默认关闭。关闭时 `/vibegame/play/[id]` 返回 404，`POST /api/vibegame/playtest` 在读取数据库或请求体之前返回 `403 play_disabled`，广场与详情页不提供站内试玩链接，分享链接改为作品详情页。需要开放试玩时，在所有官网副本设置 `VIBEGAME_PLAY_ENABLED=1` 并滚动更新；关闭时删除变量或设为其他值。

`VIBEGAME_FEISHU_FORM_URL` 缺失时，所有投稿按钮明确显示「报名通道即将开启」，不会跳转到其他表单。

对象存储须允许写入 `vibegame/covers/`、`vibegame/gallery/`、`vibegame/videos/` 与 `vibegame/catalogs/`，并允许访客匿名读取。目录使用不可变快照，`vibegame_sync_state.catalog_key` 指向当前版本；封面通过官网同源接口 `/api/vibegame/cover/[id]` 提供，避免 Canvas 跨域污染。

### 1.4 发布与验收

生产镜像只在 `labring/sealos-run-content` 的构建流水线中生成。本仓库不新增镜像构建 workflow。

1. 在测试环境设置 `VIBEGAME_SYNC_ENABLED=1`，生产环境按运维策略开启。
2. 官网进程启动约 5 分钟后执行首轮同步，之后每轮完成后等待 5 分钟 + 0～30 秒抖动。
3. 读取数据库中的目录指针，再确认对应快照的 `version` 为 `1`：

```bash
CATALOG_KEY=$(psql "$VIBEGAME_DATABASE_URL" -Atc "select catalog_key from vibegame_sync_state where id")
curl -fsS "${VIBEGAME_S3_PUBLIC_BASE_URL}/${CATALOG_KEY}"
```

4. 打开 `/vibegame`，核对空态、分类、搜索、分页、详情、全屏试玩、投票与分享海报。
5. 确认 `/vibegame/play/[id]` 返回 `noindex, follow`，详情页包含 `VideoGame` 与 `BreadcrumbList` JSON-LD。

## 2. 日常同步

内部调度使用 PostgreSQL advisory lock 和 `vibegame_sync_state.last_synced_at` 做跨副本互斥与 4 分 30 秒节流。不要部署 Kubernetes CronJob。

手动同步：

```bash
curl -fsS -X POST "https://<站点域名>/api/vibegame/sync" \
  -H "Authorization: Bearer ${VIBEGAME_SYNC_SECRET}"
```

- `200 ok/skipped`：同步完成或按节流跳过。
- `409 busy`：另一轮同步持锁，稍后重试。
- `409 blocked`：空表或大规模下架保护生效，先核对飞书数据。
- `502 failed`：单行媒体、链接探测或目录发布失败，查看响应与官网日志。
- `401`：Bearer 密钥不匹配。
- `503 unconfigured`：运行配置缺失。

`?force=1` 会绕过空表和批量下架保护。执行前必须人工核对数据源、可见作品数量和备份，禁止例行使用。

## 3. 榜单核验导出

结榜核验接口要求 Bearer `VIBEGAME_SYNC_SECRET`，limit 为 1..15，format 显式指定为 `csv` 或 `json`：

```bash
curl -fsS "https://<站点域名>/api/vibegame/export?limit=15&format=csv" \
  -H "Authorization: Bearer ${VIBEGAME_SYNC_SECRET}"
```

字段固定为：`game_id,name,author,url,votes,playtests,score,listed_at,recent_24h_votes,recent_24h_playtests`。CSV 会对公式前缀进行转义。导出用于 48 小时公示与人工反作弊复核，不应公开托管。

## 4. 告警

配置 `VIBEGAME_ALERT_CHAT_ID` 并确保应用机器人已入群后，同步异常与恢复会发送告警。只有成功送达才记录告警状态；同一问题持续存在时不重复发送，投递失败会在后续同步重试。没有配置告警群时，异常只写官网 warn/error 日志。

## 5. 下架与恢复

- 单作品下架：在飞书取消「上架」或撤回审核，等待一轮同步。官网隐藏作品，保留历史投票与试玩记录。
- 链接修复：修正公网 HTTPS 地址后等待同步重新探测；通过后自动恢复同一作品与历史计数。
- 媒体修复：替换附件后等待同步重新处理；未变化的媒体会复用已有对象。
- 批量下架：一次移除至少 3 件且超过可见作品半数时，整轮会被拦截，避免误操作清空榜单。

## 6. 结榜冻结

进入 48 小时公示期时，将所有副本设置为 `VIBEGAME_VOTING_DISABLED=1` 并滚动更新。投票接口返回 `403 voting_closed`，前端禁止新增和撤回投票。试玩、分享与榜单导出不受影响。

公示结束如需恢复，仅在没有开放新投票计划时删除该变量；不要同时修改历史数据。

## 7. 回滚

1. 保留当前数据库与对象存储，不执行删表或清空目录。
2. 将网站代码回滚到上一稳定镜像；生产镜像仍从 content 仓库构建流水线产出。
3. `db/vibegame.sql` 只做增量建表或加列，回滚代码不需要逆向迁移。
4. 已发布目录使用不可变快照；数据库中的 `catalog_key` 与作品可见性在同一事务内切换。不要手工编辑 JSON 或直接修改指针。
5. 回滚后核对 `/vibegame`、投票接口、封面接口与导出接口。若需恢复误下架作品，在飞书重新上架并执行同步。

## 8. 自动化测试

```bash
VIBEGAME_TEST_DATABASE_URL=<独立测试库连接> pnpm test:vibegame
node --test 'app/[[]locale[]]/(landing)/vibegame/utils/vibegame-api.test.ts' 'app/[[]locale[]]/(landing)/vibegame/utils/client-hash.test.ts' 'app/[[]locale[]]/(landing)/vibegame/utils/playtest-timer.test.ts' 'app/[[]locale[]]/(landing)/vibegame/seo.test.ts'
```

测试必须使用独立数据库，禁止指向生产库。
