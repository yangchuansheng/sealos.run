# 官网自动构建与部署 Runbook

## 流水线

1. `labring/sealos.run` 的 `v1` 提交通过 `CI`。
2. `labring/sealos-run-content/.github/workflows/build.yml` 在 content `main` 推送、手动 dispatch 或每 15 分钟轮询时发现该 SHA。
3. 流水线确认该 SHA 的最新 `CI` 结论为 `success`，构建 `ghcr.io/labring/sealos.run:site-<7 位 SHA>`。
4. `scripts/deploy-production.mjs` 备份当前 Deployment，只修改镜像和两个 rollout annotation，执行 `kubectl replace`。
5. 脚本轮询 Deployment 状态并验证首页、模板 API 和一个模板详情页。

失败即停止。**不自动重试、不自动回滚、不上传 Deployment spec。**

## 一次性：创建最小权限部署账号

当前个人 kubeconfig 权限过大，不能作为 CI 凭证。由集群管理员在 hzh 集群执行以下清单：

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: site-deployer
  namespace: sealos
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: site-deployer
  namespace: sealos
rules:
  - apiGroups: ['apps']
    resources: ['deployments']
    resourceNames: ['sealos-run-prod']
    verbs: ['get', 'update']
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: site-deployer
  namespace: sealos
subjects:
  - kind: ServiceAccount
    name: site-deployer
    namespace: sealos
roleRef:
  kind: Role
  name: site-deployer
  apiGroup: rbac.authorization.k8s.io
```

为 `site-deployer` 创建长期 ServiceAccount Token，并生成仅包含 hzh 集群、CA 和该 Token 的单上下文 kubeconfig。将 kubeconfig 保存为 content 仓库 `ci` 环境的 Secret `SITE_KUBECONFIG`。

验证：

```bash
kubectl -n sealos get deployment sealos-run-prod -o name
kubectl -n sealos auth can-i update deployment/sealos-run-prod
kubectl -n sealos auth can-i patch deployment/sealos-run-prod
kubectl -n sealos auth can-i get secrets
```

预期：前两条成功，后两条为 `no`。

## 手动触发

```bash
gh workflow run build.yml -R labring/sealos-run-content --ref main
```

手动触发会强制构建并部署当前 `v1`，但仍要求该 SHA 的 `CI` 已通过。

## 失败恢复

自动部署不会回滚。失败 run 的 Step Summary 只记录请求的 image 与 site SHA，不写 previous generation、resourceVersion 等集群派生数据。

恢复时由操作员从本机重新读取当前 Deployment，确认当前镜像与 rollout 状态；如需回滚，将镜像改回已知可用的 previous image，写入新的 `kubectl.kubernetes.io/restartedAt`，再执行 `kubectl replace`。不要把完整 spec 提交到仓库或上传到公开 artifact。
