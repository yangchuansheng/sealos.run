---
title: plausible
templateName: plausible
description: plausible 是一个可在 Sealos 上一键部署的应用，模板会创建所需资源并提供应用访问入口。
category: tool
github: https://github.com/plausible/analytics
website: https://plausible.io/
thumbnail: /appstore/icons/plausible.png
screenshot: /appstore/screenshots/plausible.webp
inputs:
  - key: CLICKHOUSE_USER
    description: clickhouse user name
    type: string
    required: true
  - key: CLICKHOUSE_PASSWORD
    description: clickhouse password
    type: string
    required: true
  - key: DISABLE_REGISTRATION
    description: true or false
    type: string
    required: true
  - key: SECRET_KEY_BASE
    description: 'You can generate it using the following command: openssl rand -base64 64 | tr -d '' '' ; echo'
    type: string
    default: FhNHzoWJyoQgT21RsFQG+KUzJ/o5YbKsszc6CMOArA0OXxjZ763oCGiItOPlKJAfIQO0uov8xt8p5k+MqtmtOQ==
    required: true
---

## 应用概览

plausible 是一个可在 Sealos 上一键部署的应用，模板会创建所需资源并提供应用访问入口。

此 Sealos 模板会将 **plausible** 部署为 `plausible` 应用。部署、网络和存储配置都由仓库中的 Sealos 模板维护。

## 在 Sealos 上部署

在 Sealos 应用商店打开此模板，检查配置项后点击 **部署**。Sealos 会渲染模板变量，创建所需的 Kubernetes 资源，并为应用管理公网访问入口。

## 访问方式

部署完成后，打开 `https://${{ defaults.app_host }}.${{ SEALOS_CLOUD_DOMAIN }}`。实际域名由 `defaults.app_host` 和当前 Sealos Cloud 域名生成。

## 配置说明

部署时可以配置以下用户可见输入项：

| 名称 | 说明 | 必填 | 默认值 |
|------|------|------|--------|
| `CLICKHOUSE_PASSWORD` | `CLICKHOUSE_PASSWORD` 部署参数。 | `是` | `<已隐藏>` |
| `CLICKHOUSE_USER` | `CLICKHOUSE_USER` 部署参数。 | `是` | `` |
| `DISABLE_REGISTRATION` | `DISABLE_REGISTRATION` 部署参数。 | `是` | `` |
| `SECRET_KEY_BASE` | `SECRET_KEY_BASE` 部署参数。 | `是` | `<已隐藏>` |

请将敏感信息保存在 Sealos 管理的输入项或生成默认值中，不要把私有凭据提交到模板仓库。

## 官方链接

- 官方网站: https://github.com/plausible/analytics
- 源码仓库: https://github.com/plausible/analytics
