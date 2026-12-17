# CLAUDE.md

本文件补充 `AGENTS.md`，记录发布与构建的关键事实。与仓库代码冲突时以代码为准。

## 发布与构建（重要）

- **生产镜像只在 content 仓库构建**：`labring/sealos-run-content` 的 `.github/workflows/build.yml`。该流水线 checkout content 仓库、clone 本仓库的 `v1` 分支，构建并推送 `ghcr.io/labring/sealos.run:site-<site短sha>`（公开包，集群可匿名拉取）。触发方式：push content `main`、手动 dispatch，或每 15 分钟轮询本仓库 `v1`。
- **本仓库不构建镜像**：曾在 `.github/workflows/build.yml` 构建并推送 `ghcr.io/labring/sealos.cn`（私有包，集群无法拉取），已于 2026-12-07 删除。不要在本仓库新增构建镜像的 workflow。
- **生产部署自动化**：content 流水线只部署对应 SHA 的最新 `CI` 已通过的 `v1` 提交。部署脚本 `scripts/deploy-production.mjs` 在 replace 前备份完整 spec，只修改镜像、`kubectl.kubernetes.io/restartedAt` 与 `sealos.run/site-sha`，然后对 hzh 集群 `-n sealos` 的 `deployment/sealos-run-prod` 执行 `kubectl replace`，轮询 rollout 并验证线上路由。RBAC 不允许 patch/create/watch；失败即停止，不自动重试、不自动回滚。content 仓库是公开仓库，禁止上传 deployment spec 或集群派生数据。
- **博客内容更新不需要发版**：博客正文与索引走飞书 CMS，飞书多维表格自动化（状态变为「待发布/已下线」）回调 `/api/blog/publish-hook`，约 30 秒内线上生效。只有网站代码或文档内容（docs MDX）变更才需要 content 仓库构建 + 重新拉镜像。

## 仓库可见性：按内部仓库管理，不适合开源

- 本仓库多处包含**内部飞书资源标识**（标识符不是密钥，但暴露内部系统结构）：`.claude/skills/sealos-blog-publish/SKILL.md`（空间 ID、文章归档节点 token、索引表 app_token/table_id、租户域名、发布回调地址）、`docs/superpowers/runbooks/feishu-blog-cutover.md`、`README.md`、showcase 配置与博客测试文件（租户域名 `fael3z0zfze.feishu.cn`）。
- 真正的密钥（App Secret、`BLOG_*_SECRET`、`RATE_LIMIT_HASH_SECRET` 等）只存在于本机 `.env.local`（已 gitignore）与生产 deployment 环境变量，**永不入库**；2026-12-07 全量历史扫描确认零密钥泄露。
- 因此**当前仓库不适合开源**。若将来确需开源：必须先清理上列文件中的内部标识符（改为占位符或运行时注入），再次全量扫描 git 历史确认无密钥，并评估历史提交中的内部信息后再做决定。
