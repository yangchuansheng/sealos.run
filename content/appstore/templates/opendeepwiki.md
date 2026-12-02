---
title: OpenDeepWiki
templateName: OpenDeepWiki
description: 由于涉及到Github仓库拉取等功能，建议部署在新加坡服务器上。OpenDeepWiki 是参考DeepWiki 作为灵感，基于 .NET 9 和 Semantic Kernel 开发的开源项目。它旨在帮助开发者更好地理解和使用代码库，提供代码分析、文档生成、知识图谱等功能。
category: ai
github: https://github.com/AIDotNet/OpenDeepWiki
website: https://opendeep.wiki/
thumbnail: /appstore/icons/opendeepwiki.png
screenshot: /appstore/screenshots/opendeepwiki.webp
inputs:
  - key: wiki_image
    description: wiki后端的镜像
    type: string
    default: ${{ defaults.wiki_image }}
  - key: wiki_web_image
    description: wiki后端的镜像
    type: string
    default: ${{ defaults.wiki_web_image }}
  - key: chat_model
    description: 必须要支持function的模型
    type: string
    default: ${{ defaults.model }}
    required: true
  - key: analysis_model
    description: 分析模型，用于生成仓库目录结构，建议gpt-4.1
    type: string
    default: ${{ defaults.model }}
    required: true
  - key: api_endpoint
    description: 输入你的API接口
    type: string
    default: ${{ defaults.api_server }}
    required: true
  - key: api_key
    description: 输入API Key
    type: string
    required: true
  - key: LANGUAGE
    description: 中文 或 English
    type: string
    default: 中文
  - key: KOALAWIKI_REPOSITORIES
    description: 存放仓库的位置
    type: string
    default: /repositories
  - key: TASK_MAX_SIZE_PER_USER
    description: 每个用户AI处理文档生成的最大数量
    type: string
    default: '5'
  - key: REPAIR_MERMAID
    description: 是否修复Mermaid，1为修复，其他为不修复
    type: string
    default: '1'
  - key: DB_TYPE
    description: 数据库类型
    type: string
    default: sqlite
  - key: DB_CONNECTION_STRING
    description: ''
    type: string
    default: Data Source=/data/KoalaWiki.db
  - key: UPDATE_INTERVAL
    description: 仓库增量更新间隔
    type: string
    default: '5'
  - key: EnableSmartFilter
    description: 是否启用智能过滤，这可能影响AI得到仓库的文件目录
    type: string
    default: 'true'
  - key: ENABLE_INCREMENTAL_UPDATE
    description: 是否启用增量更新
    type: string
    default: 'true'
  - key: volume_size_repositories
    description: 保存仓库 (Gi)
    type: string
    default: '3'
    required: true
  - key: volume_size_data
    description: 保存文档（Gi）
    type: string
    default: '1'
    required: true
---

## 应用概览

OpenDeepWiki 是一个可在 Sealos 上一键部署的应用，模板会创建所需资源并提供应用访问入口。

此 Sealos 模板会将 **OpenDeepWiki** 部署为 `OpenDeepWiki` 应用。部署、网络和存储配置都由仓库中的 Sealos 模板维护。

## 在 Sealos 上部署

在 Sealos 应用商店打开此模板，检查配置项后点击 **部署**。Sealos 会渲染模板变量，创建所需的 Kubernetes 资源，并为应用管理公网访问入口。

## 访问方式

部署完成后，打开 `https://${{ defaults.app_host }}.${{ SEALOS_CLOUD_DOMAIN }}`。实际域名由 `defaults.app_host` 和当前 Sealos Cloud 域名生成。

## 配置说明

部署时可以配置以下用户可见输入项：

| 名称 | 说明 | 必填 | 默认值 |
|------|------|------|--------|
| `DB_CONNECTION_STRING` | `DB_CONNECTION_STRING` 部署参数。 | `否` | `Data Source=/data/KoalaWiki.db` |
| `DB_TYPE` | 数据库类型 | `否` | `sqlite` |
| `ENABLE_INCREMENTAL_UPDATE` | 是否启用增量更新 | `否` | `true` |
| `EnableSmartFilter` | 是否启用智能过滤，这可能影响AI得到仓库的文件目录 | `否` | `true` |
| `KOALAWIKI_REPOSITORIES` | 存放仓库的位置 | `否` | `/repositories` |
| `LANGUAGE` | 中文 或 English | `否` | `中文` |
| `REPAIR_MERMAID` | 是否修复Mermaid，1为修复，其他为不修复 | `否` | `1` |
| `TASK_MAX_SIZE_PER_USER` | 每个用户AI处理文档生成的最大数量 | `否` | `5` |
| `UPDATE_INTERVAL` | 仓库增量更新间隔 | `否` | `5` |
| `analysis_model` | 分析模型，用于生成仓库目录结构，建议gpt-4.1 | `是` | `${{ defaults.model }}` |
| `api_endpoint` | 输入你的API接口 | `是` | `${{ defaults.api_server }}` |
| `api_key` | 输入API Key | `是` | `<已隐藏>` |
| `chat_model` | 必须要支持function的模型 | `是` | `${{ defaults.model }}` |
| `volume_size_data` | 保存文档（Gi） | `是` | `1` |
| `volume_size_repositories` | 保存仓库 (Gi) | `是` | `3` |
| `wiki_image` | wiki后端的镜像 | `否` | `${{ defaults.wiki_image }}` |
| `wiki_web_image` | wiki后端的镜像 | `否` | `${{ defaults.wiki_web_image }}` |

请将敏感信息保存在 Sealos 管理的输入项或生成默认值中，不要把私有凭据提交到模板仓库。

## 官方链接

- 官方网站: https://opendeep.wiki
- 源码仓库: https://github.com/AIDotNet/OpenDeepWiki
