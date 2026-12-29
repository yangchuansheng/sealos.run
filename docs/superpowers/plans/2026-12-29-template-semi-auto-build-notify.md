# 模板同步后半自动（自动构建镜像 + 飞书通知待确认上线）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 模板/元数据同步推回 `v1` 后，content 仓库自动构建对应 `site-<短SHA>` 生产镜像，私有 `sealos.run` 检测到镜像就绪后向飞书群发送一次「待确认上线」通知（含版本、模板增减与上线方法），生产上线仍由人确认后执行 `scripts/deploy-production.mjs`。

**Architecture:** content 仓库 `build.yml`（公开仓库、`ubuntu-latest`）增加每 15 分钟 `schedule` 轮询：只对「自动同步提交且 GHCR 尚无对应 SHA 镜像」执行构建，已有镜像秒退；不引入跨仓库 PAT，复用 content 已有 `SITE_REPO_TOKEN` 和公开 GHCR 匿名 manifest API。私有 `sealos.run` 新增轻量通知 workflow（每 10 分钟，checkout `v1`，Node 24 直接跑零 npm 依赖脚本，不跑 `pnpm install`），镜像在 GHCR 就绪且该 commit 尚无 `site-image-ready` success status 时，用现有 `sendFeishuTextAlert` 发飞书；**发送成功后才写 commit status 去重**。

**Tech Stack:** GitHub Actions (schedule / workflow_dispatch, commit statuses API), GHCR public OCI manifest API (anonymous token), Node 24 ESM + built-in type stripping, `node:test`, Biome.

**Spec:** 用户 2026-12-29 拍板「半自动」：同步后自动构建镜像并发通知，确认后再点上线；不上传集群密钥、不在公开 content 仓库放任何密钥或集群信息、不修改 `deploy-production.mjs` 的生产变更语义。

## Global Constraints

- 生产镜像只在 `labring/sealos-run-content` 构建；`sealos.run` 仓库内严禁出现 `.github/workflows/build.yml`（`monorepo-migration.test.ts` 断言）。
- 公开 `sealos-run-content` 仓库禁止写入任何新 secret、飞书凭证、deployment spec 或集群派生数据；仅使用已有的 `SITE_REPO_TOKEN`（clone 私有 `v1`）与公开 GHCR 匿名读取。
- 飞书凭证 `FEISHU_APP_ID` / `FEISHU_APP_SECRET` / `BLOG_ALERT_CHAT_ID` 只写入**私有 `labring/sealos.run`** 的 `ci` environment Secrets（从生产 deployment 只经内存管道传入 `gh secret set`，不打印、不落盘）；复用已验证在群内的 `FEISHU_APP_*` 机器人与 `sendFeishuTextAlert`。
- 生产部署不由本机制自动执行；不实现任何自动部署、自动重试回滚或业务兜底。
- GHCR 查询只有明确 404 才算「镜像不存在」；其它 HTTP 错误或解析失败必须抛错中止，禁止当作「不存在」处理。
- `sealos.run` 定时 workflow 的 YAML 只在默认分支 `main` 被 cron 读取，因此 `notify-image-ready.yml` 薄壳必须在 `main` 与 `v1` 上字节一致且 checkout `ref: v1`；`runs-on: namespace-profile-sealos-apps-amd64`（私有仓库避免消耗 GitHub 计费分钟数）。
- 所有 Node 测试用 `mise exec node@24.22.3 -- node --test ...` 运行；TS 相对 import 必须带 `.ts` 后缀；新文件通过 `pnpm exec biome check`。
- `package.json` `test:content` 追加新测试文件；CI 的 `Test content layout and sync scripts` 自动执行它。

## Review Focus

1. GHCR 返回 500 / token 获取失败被误判为「镜像不存在」导致重复构建或误报 → Task 1 测试 `throws on non-404 GHCR failure`。
2. 通知脚本在飞书未发出时写入去重 status 导致永久漏通知 → Task 2 测试 `does not write commit status when Feishu delivery fails`。
3. 每 10 分钟 cron 对已通知的镜像反复刷群消息 → Task 2 测试 `skips Feishu when site-image-ready success status already exists`。
4. content 每 15 分钟轮询把正在构建的手动 dispatch 取消 → Task 3 测试断言 `cancel-in-progress` 为 `false`，且 `workflow_dispatch`/`push` 不受自动跳过影响。
5. 定时轮询把人类刚推入 `v1` 但未过 CI 的代码自动打成生产镜像 → Task 3 测试断言 `schedule` 事件只放行 `chore: sync templates` / `chore: sync github metadata` 同步提交。

---

### Task 1: GHCR 镜像与 commit 标签查询模块（`site-image-status.mjs`）

**Files:**
- Create: `scripts/site-image-status.mjs`
- Test: `scripts/site-image-status.test.mjs`
- Modify: `package.json`（`test:content` 追加 `scripts/site-image-status.test.mjs scripts/notify-site-image-ready.test.mjs`）

**Interfaces:**
- Produces:
  - `hasImageForRevision({ imageName: string, imageTag: string, siteSha: string, fetchImpl?: typeof fetch }): Promise<boolean>` — GHCR 中存在 tag 且其 `io.sealos.site-revision` label === `siteSha` 返回 `true`；tag 不存在（HTTP 404）或 label 不一致返回 `false`；其它 HTTP/网络/JSON 错误抛 `Error`（不含 token）。
  - CLI: `node scripts/site-image-status.mjs <imageName> <imageTag> <siteSha>` → 匹配 exit `0`（stdout 打印 `exists`），不存在 exit `2`（stdout 打印 `missing`），查询异常 exit `1`（stderr 只打印错误 message）。

- [ ] **Step 1: 写失败测试**（mock `fetchImpl` 覆盖：① index manifest 选 `linux/amd64` → manifest → blob label 匹配返回 true；② label 不匹配返回 false；③ manifest 404 返回 false；④ manifest 500 抛错；⑤ CLI exit code 约定）。
- [ ] **Step 2: 跑 RED** `mise exec node@24.22.3 -- node --test scripts/site-image-status.test.mjs` → FAIL（模块不存在）。
- [ ] **Step 3: 实现 `site-image-status.mjs`**（匿名 token `https://ghcr.io/token?scope=repository:<repoPath>:pull`；manifest 请求带 OCI index/manifest Accept 头；index 取 `platform.os === 'linux' && platform.architecture === 'amd64'` 否则首项 digest 再查 manifest；读 `config.digest` blob（`redirect: 'follow'`）取 `config.Labels['io.sealos.site-revision']`）。
- [ ] **Step 4: 跑 GREEN 并对线上真实 `site-2e87ae0` 实测**（真 tag 返回 `exists` exit 0；`site-0000000` 返回 `missing` exit 2）。
- [ ] **Step 5: Commit**。

### Task 2: 飞书待上线通知脚本与薄壳 workflow（`notify-site-image-ready.mjs` + `notify-image-ready.yml`）

**Files:**
- Create: `scripts/notify-site-image-ready.mjs`
- Test: `scripts/notify-site-image-ready.test.mjs`
- Create: `.github/workflows/notify-image-ready.yml`
- Modify: `package.json`（`test:content` 加入两个新测试文件）
- Modify: `scripts/monorepo-migration.test.ts`（断言通知 workflow 为薄壳、checkout `ref: v1`、跑 `notify-site-image-ready.mjs`、不含构建镜像或部署命令）

**Interfaces:**
- Consumes: Task 1 `hasImageForRevision`；`../libs/monitoring/feishu-alert.ts` 的 `readFeishuAlertConfig(env)` 与 `sendFeishuTextAlert(config, text, fetchImpl)`。
- Produces:
  - `runNotifySiteImageReady({ env?: Record<string,string|undefined>, fetchImpl?: typeof fetch, execGit?: (args: string[]) => string }): Promise<{ notified: boolean, reason: string, siteSha: string, imageTag: string }>`（`execGit` 默认用 `execFileSync('git', args, { encoding: 'utf8' })`）。
  - commit status 约定：`context = 'site-image-ready'`，`state = 'success'`。

- [ ] **Step 1: 写失败测试**（覆盖 Review Focus 1/2/3 及：GHCR 未就绪不发飞书、缺飞书 env 抛错、正常路径按「飞书 token → 飞书 message → POST commit status」顺序调用、通知文本含 `imageTag`/`siteSha`/模板总数/净新增与净下架 slug、commit status 非 2xx 抛错）。
- [ ] **Step 2: 跑 RED**（`node --test scripts/site-image-status.test.mjs scripts/notify-site-image-ready.test.mjs`）。
- [ ] **Step 3: 实现 `notify-site-image-ready.mjs` 与 `.github/workflows/notify-image-ready.yml`**（YAML `on: schedule: cron '*/10 * * * *'` + `workflow_dispatch:`；`permissions: { contents: read, statuses: write }`；`environment: ci`；`runs-on: namespace-profile-sealos-apps-amd64`；checkout `ref: v1`, `fetch-depth: 0`；setup-node 24；`node scripts/notify-site-image-ready.mjs`，env 传 `FEISHU_APP_ID`/`FEISHU_APP_SECRET`/`BLOG_ALERT_CHAT_ID`/`GITHUB_TOKEN`）。
- [ ] **Step 4: 跑 GREEN + `pnpm test:content` + `pnpm exec biome check --write` 新文件后再跑 `biome check` 无错**。
- [ ] **Step 5: Commit 并推 `v1`**；把 `notify-image-ready.yml` 单独提 PR 同步到 `main` 并 squash merge（`cmp` 验证两边字节一致）。

### Task 3: content `build.yml` 定时轮询构建（公开仓库 `labring/sealos-run-content`）

**Files:**
- Modify (`labring/sealos-run-content` 仓库): `.github/workflows/build.yml`
- Test: 在 `sealos.run` 侧本地脚本实测预检逻辑（无需往 content 加测试框架），并用 `python3` YAML 解析校验语法

**Interfaces:**
- Consumes: Task 1 的 `site/scripts/site-image-status.mjs` CLI（`./site` 已由原 `Checkout website repository` clone 好，含 Node 24）。
- Produces: `build.yml` 新增 `schedule: cron '*/15 * * * *'`；`cancel-in-progress: false`；步骤 `id: build_decision` 输出 `should_build=true|false`，后续 5 个构建步骤带 `if: steps.build_decision.outputs.should_build == 'true'`。

- [ ] **Step 1: 在 content 克隆工作副本（基于最新 `origin/main`）改 `build.yml` 并校验 YAML 与 `bash -n`**（从 YAML 提取 `run` 脚本做 `bash -n`）。
- [ ] **Step 2: 本地对三种预检情形实跑 bash 逻辑**：① 当前 `v1` HEAD（`site-2e87ae0` 已存在）→ `should_build=false`；② GHCR 不存在 tag 且 commit 为同步提交 → `should_build=true`；③ 非同步提交 → `should_build=false`；④ 非 `schedule` 事件 → `should_build=true`。
- [ ] **Step 3: 提 PR 到 content `main` 并 squash merge**，观察 push 触发的 `Build Image` run 验证 `workflow_dispatch`/`push` 路径在真实 runner 通过。
- [ ] **Step 4: 配置私有 `sealos.run` `ci` 环境 3 个飞书 Secrets（内存管道，不打印）**，手动 dispatch 一次 `notify-image-ready.yml` 验证真实 runner 端到端运行成功；为避免对已在生产的 `site-2e87ae0` 发出误导性的「待上线」通知，先预写 `site-2e87ae0...` 的 `site-image-ready` commit status 使首次 dispatch 走幂等跳过路径，再单独发一条标明「半自动通知通道自检（当前版本 `site-2e87ae0` 已在线，无需重复上线）」的真实飞书消息验证群投递（`code: 0`）。
- [ ] **Step 5: 复跑线上 W53 6 项回归并汇总交付**（不改动当前生产镜像，本次只是上线构建与通知机制）。
