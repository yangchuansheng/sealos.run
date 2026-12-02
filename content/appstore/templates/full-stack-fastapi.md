---
title: Full Stack FastAPI
templateName: full-stack-fastapi
description: 生产可用的 FastAPI + PostgreSQL + 前端全栈模板
category: backend
github: https://github.com/yangchuansheng/full-stack-fastapi-template
website: https://github.com/yangchuansheng/full-stack-fastapi-template
thumbnail: /appstore/icons/full-stack-fastapi.png
screenshot: /appstore/screenshots/full-stack-fastapi.webp
inputs:
  - key: SECRET_KEY
    description: Backend secret key (JWT signing)
    type: string
    default: ${{ random(32) }}
    required: true
  - key: FIRST_SUPERUSER
    description: Initial superuser email for backend
    type: string
    required: true
  - key: FIRST_SUPERUSER_PASSWORD
    description: Initial superuser password for backend
    type: string
    required: true
  - key: EMAILS_FROM_EMAIL
    description: Sender email for SMTP (optional)
    type: string
    required: false
  - key: SMTP_HOST
    description: SMTP host (optional)
    type: string
    required: false
  - key: SMTP_USER
    description: SMTP user (optional)
    type: string
    required: false
  - key: SMTP_PASSWORD
    description: SMTP password (optional)
    type: string
    required: false
  - key: SENTRY_DSN
    description: Sentry DSN (optional)
    type: string
    required: false
---

## 应用概览

生产可用的 FastAPI + PostgreSQL + 前端全栈模板

此 Sealos 模板会将 **Full Stack FastAPI** 部署为 `full-stack-fastapi` 应用。部署、网络和存储配置都由仓库中的 Sealos 模板维护。

## 在 Sealos 上部署

在 Sealos 应用商店打开此模板，检查配置项后点击 **部署**。Sealos 会渲染模板变量，创建所需的 Kubernetes 资源，并为应用管理公网访问入口。

## 访问方式

部署完成后，打开 `https://${{ defaults.app_host }}.${{ SEALOS_CLOUD_DOMAIN }}`。实际域名由 `defaults.app_host` 和当前 Sealos Cloud 域名生成。

## 配置说明

部署时可以配置以下用户可见输入项：

| 名称 | 说明 | 必填 | 默认值 |
|------|------|------|--------|
| `EMAILS_FROM_EMAIL` | `EMAILS_FROM_EMAIL` 部署参数。 | `否` | `` |
| `FIRST_SUPERUSER` | `FIRST_SUPERUSER` 部署参数。 | `是` | `` |
| `FIRST_SUPERUSER_PASSWORD` | `FIRST_SUPERUSER_PASSWORD` 部署参数。 | `是` | `<已隐藏>` |
| `SECRET_KEY` | `SECRET_KEY` 部署参数。 | `是` | `<已隐藏>` |
| `SENTRY_DSN` | `SENTRY_DSN` 部署参数。 | `否` | `` |
| `SMTP_HOST` | `SMTP_HOST` 部署参数。 | `否` | `` |
| `SMTP_PASSWORD` | `SMTP_PASSWORD` 部署参数。 | `否` | `<已隐藏>` |
| `SMTP_USER` | `SMTP_USER` 部署参数。 | `否` | `` |

请将敏感信息保存在 Sealos 管理的输入项或生成默认值中，不要把私有凭据提交到模板仓库。

## 官方链接

- 官方网站: https://github.com/yangchuansheng/full-stack-fastapi-template
- 源码仓库: https://github.com/yangchuansheng/full-stack-fastapi-template
