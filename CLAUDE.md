# CLAUDE.md

本文件补充 `AGENTS.md`，记录发布与构建的关键事实。与仓库代码冲突时以代码为准。

## 发布与构建（重要）

- **生产镜像只在 content 仓库构建**：`labring/sealos-run-content` 的 `.github/workflows/build.yml`。触发方式：push 其 `main` 分支，或手动 `gh workflow run build.yml -R labring/sealos-run-content --ref main`。该流水线 checkout content 仓库、clone 本仓库的 `v1` 分支，合并 content 内容后构建，推送 `ghcr.io/labring/sealos.run:site-<site短sha>`（公开包，集群可匿名拉取）。
- **本仓库不构建镜像**：曾在 `.github/workflows/build.yml` 构建并推送 `ghcr.io/labring/sealos.cn`（私有包，集群无法拉取），已于 2026-12-07 删除。不要在本仓库新增构建镜像的 workflow。
- **生产部署**：hzh 集群 `-n sealos` 的 `deployment/sealos-run-prod`。RBAC 仅允许 `kubectl replace` 该 deployment（不能 patch/create），replace 前必须备份完整 spec。镜像构建成功后，在 `spec.template.metadata.annotations` 写入 `kubectl.kubernetes.io/restartedAt=<UTC时间>` 再 replace，触发 Pod 滚动重拉镜像。
- **博客内容更新不需要发版**：博客正文与索引走飞书 CMS，飞书多维表格自动化（状态变为「待发布/已下线」）回调 `/api/blog/publish-hook`，约 30 秒内线上生效。只有网站代码或文档内容（docs MDX）变更才需要 content 仓库构建 + 重新拉镜像。

## 仓库可见性：按内部仓库管理，不适合开源

- 本仓库多处包含**内部飞书资源标识**（标识符不是密钥，但暴露内部系统结构）：`.claude/skills/sealos-blog-publish/SKILL.md`（空间 ID、文章归档节点 token、索引表 app_token/table_id、租户域名、发布回调地址）、`docs/superpowers/runbooks/feishu-blog-cutover.md`、`README.md`、showcase 配置与博客测试文件（租户域名 `fael3z0zfze.feishu.cn`）。
- 真正的密钥（App Secret、`BLOG_*_SECRET`、`RATE_LIMIT_HASH_SECRET` 等）只存在于本机 `.env.local`（已 gitignore）与生产 deployment 环境变量，**永不入库**；2026-12-07 全量历史扫描确认零密钥泄露。
- 因此**当前仓库不适合开源**。若将来确需开源：必须先清理上列文件中的内部标识符（改为占位符或运行时注入），再次全量扫描 git 历史确认无密钥，并评估历史提交中的内部信息后再做决定。
