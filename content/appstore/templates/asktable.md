---
title: AskTable
templateName: asktable
description: AskTable.com 表格智能体（Table Agent as a Service），专为企业提供基于自然语言的数据分析体验，支持 Excel、数据库和数据仓库的智能查询。用户无需懂 SQL，只需用“说”的方式，即可获得实时数据洞察，广泛应用于运营、财务、人事、销售等业务场景。
category: ai
github: https://github.com/DataMini/asktable-all-in-one
website: https://www.asktable.com/en-US
thumbnail: /appstore/icons/asktable.png
screenshot: /appstore/screenshots/asktable.webp
inputs:
  - key: LLM_BASE_URL
    description: 用于访问大语言模型的 API 地址，比如“https://api.openai.com/v1”。默认使用 AskTable 模型API地址。
    type: string
    default: https://aiproxy.asktable.com/v1
    required: false
  - key: LLM_API_KEY
    description: AI 模型令牌
    type: string
    default: asktable-xxxxxxx=xxx（登录 AskTable.com 获取）
    required: true
---

## 应用概览

AskTable 是一个可在 Sealos 上一键部署的应用，模板会创建所需资源并提供应用访问入口。

此 Sealos 模板会将 **AskTable** 部署为 `asktable` 应用。部署、网络和存储配置都由仓库中的 Sealos 模板维护。

## 在 Sealos 上部署

在 Sealos 应用商店打开此模板，检查配置项后点击 **部署**。Sealos 会渲染模板变量，创建所需的 Kubernetes 资源，并为应用管理公网访问入口。

## 访问方式

部署完成后，打开 `https://${{ defaults.app_host }}.${{ SEALOS_CLOUD_DOMAIN }}`。实际域名由 `defaults.app_host` 和当前 Sealos Cloud 域名生成。

## 配置说明

部署时可以配置以下用户可见输入项：

| 名称 | 说明 | 必填 | 默认值 |
|------|------|------|--------|
| `LLM_API_KEY` | AI 模型令牌 | `是` | `<已隐藏>` |
| `LLM_BASE_URL` | 用于访问大语言模型的 API 地址，比如“https://api.openai.com/v1”。默认使用 AskTable 模型API地址。 | `否` | `https://aiproxy.asktable.com/v1` |

请将敏感信息保存在 Sealos 管理的输入项或生成默认值中，不要把私有凭据提交到模板仓库。

## 官方链接

- 官方网站: https://asktable.com/
- 源码仓库: https://github.com/DataMini/asktable-all-in-one
