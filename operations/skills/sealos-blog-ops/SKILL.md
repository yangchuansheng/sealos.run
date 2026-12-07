---
name: sealos-blog-ops
description: Sealos 官网自动化博客运营写作与四门禁独立审稿技能。用于 content-shift 写手班、blog-auto-publish 独立审稿与发布核验，覆盖七步防编造写作、claim-check、全新独立审稿子代理清单、CMS 草稿推送与 90s 自动上线核验。
---

# Sealos 自动化博客生产与四门禁审稿 SOP

## 一、本地工作目录约定

每篇文章在 `operations/work/<slug>/`（已 gitignore）保留完整可审计证据：

```text
operations/work/<slug>/
├── context/                 # 拉取自飞书的三篇真源文档与最新 blog-insights 快照
├── images/                  # 可选正文配图（<key>.png/.jpg/.webp）与 cover.png
├── meta.json                # 标题/slug/分类/摘要/日期/标签/FAQ/topic_id
├── 01-brief.md              # 选题 brief、目标读者、搜索意图与差异化角度
├── 02-research.md           # 实测查证笔记（每条事实附真实 URL 出处）
├── 03-outline.md            # 文章大纲与站内互链规划
├── 04-draft-v1.md           # 初稿（未核实处一律标 TODO-verify，严禁硬编）
├── 05-review.md             # 首轮独立内容与去 AI 味审阅意见
├── 06-draft-final.md        # 终稿（零 TODO-verify、零画板块、零外链图片）
├── claim-check.md           # 门禁 ①：逐条事实出处核查，末尾含「结论：通过」
├── cms-draft.json           # blog_draft_push.py 自动生成的 CMS recordId 记录
└── 08-publish-review.md     # 门禁 ②：全新独立发布审稿子代理结论（≤72h 有效）
```

## 二、`meta.json` 必填格式

必须与 `libs/blog/schema.ts` 严格一致：

```json
{
  "title": "不超过 120 字的中文标题",
  "slug": "lowercase-kebab-case-slug",
  "category": "数据库管理",
  "description": "不超过 300 字的搜索结果摘要",
  "date": "2026-12-07",
  "author": "Sealos 工程团队",
  "tags": ["PostgreSQL", "Sealos"],
  "featured": false,
  "faqs": [
    { "question": "常见问题？", "answer": "简明直接的准确回答。" }
  ],
  "topic_id": "SL-001",
  "requires_manual_verification": false,
  "manual_verification_items": [],
  "manual_verified_by": ""
}
```

- **实操二次复核字段（前期不碰测试环境与浏览器时必用）**：凡文章包含未在真实环境跑过的命令、迁移步骤、配置参数或控制台 UI 路径，必须设 `"requires_manual_verification": true` 并填写非空 `"manual_verification_items"`（逐条写清待复核项）。`blog_preflight.py` 放行推到飞书 CMS `待审核`，但 `blog_publish.py` 会**机械拦截自动切发布**，直至人工完成复核并填写 `"manual_verified_by"`（或由人工直接在飞书 CMS 切 `待发布`）。

**10 个唯一合法的 `category` 规范值**：
`AI 实战` / `Kubernetes 教程` / `Docker 容器技术` / `DevOps 实践` / `微服务架构` / `数据库管理` / `监控告警` / `安全加固` / `性能优化` / `故障排查`。

**Markdown 正文、配图与 SEO × GEO 兼容铁律**：
- 仅允许 `<Callout type="info|warning|danger|success" title="...">...</Callout>`，禁止其他原始 HTML 标签；
- 严禁画板（whiteboard）块；
- **无水印、免署名、无来源配图三分流**：
  1. 正文图片必须使用 `![alt](image:<key>)` 语法并把文件放到 `images/<key>.png`（封面放 `images/cover.png`），禁止外部图片 URL；
  2. **图片严禁加来源**：正文图片 `alt` 与图片下方图注一律禁止出现「图片来源」「图源」「Image source」等来源标注（`blog_preflight.py` 机械拦截）；
  3. 因此仅采用无需署名、零版权风险、无水印的 3 类图源：① Sealos 官网/文档自有图或 CC0 免署名素材；② 架构图/流程图/排障路径图优先用 **SVG/Mermaid 本地渲染高清 PNG**（零乱码、零水印、零版权风险）；③ 封面图与概念插图按需走 **AI 生图**（须视觉核查无乱码无水印，**严禁 AI 伪造控制台 UI 截图**）；
- 所有站内链接（`/blog/...`、`/use-cases/...`、`/products/app-store/...`、`https://sealos.cn/...`）必须真实返回 HTTP 200；
- **强内链导权（SEO 100×）**：每篇实战文正文须自然绑定 **2–3 个真实 HTTP 200 的 `/products/app-store/<slug>` 模板页或对应 `选题方向库.必绑内链目标`**（如 `/use-cases/migrate-from-zeabur`、`/pricing/payg`、`/docs/*`），禁止孤岛文章；
- **SEO × GEO 结构化**：正文标配至少 1 张「现象/方案/配置速查或对比表」，`meta.json.faqs` 必含 2–4 条真实可验证问答（承接 `FAQPage` Schema 与 AI 搜索引用）；
- **定位红线**：面对开发者的博客正文严禁使用「云操作系统」（严格遵循《产品定位（国区公有云）》）。

## 三、七步防编造写作流程（`content-shift`）

1. **认领选题**：运行 `python3 operations/scripts/topic_claim.py --json`（自动按 `P0 > P1 > P2` 优先认领，可加 `--direction DIR-001` 定向认领；自动获取 `topic-<选题编号>.lock`、二次校验飞书状态仍为 `briefed` 并翻转为 `写作中`；退出码 `75`=锁忙，`2`=无可选题）。
2. **拉取真源上下文**：通过 `lark-cli docs +fetch --as bot` 拉取飞书《运营铁律与拍板记录》《Sealos 事实真相》《真实经历库》和《产品定位（国区公有云）》至 `context/`，结合 `topic_directions.py --direction <来源方向> --json` 获取 `必绑内链目标` 与 `目标载体与防互抢`，复制当日 `operations/data/insights/YYYY-MM-DD.json`。
3. **写 `01-brief.md` → `02-research.md` → `03-outline.md`**：
   - 先对齐读这篇文章的开发者到底要解决什么问题，不把内部思路或功能清单生搬到文章里；
   - **写前先找高可信技术参考（`02-research.md`）**：除 Sealos 官网真源外，先检索 **3–5 篇高可信技术参考**——官方文档、GitHub 官方仓/Release/Issues、RFC 与云厂商工程博客作为**事实依据**；CNCF / 头部技术团队工程博客与高赞排障复盘作为**读者痛点、报错形态与行文结构参考**（严禁抄段落或搬运他人案例，具体命令与参数必须回官方源交叉验证；拒绝 SEO 转载农场）。每条产品功能、命令、配置、版本、定价均标真实出处 URL；
   - **实操边界（前期不碰测试环境与浏览器）**：前期不自动操作浏览器或测试环境；若正文含未实测命令、迁移步骤或控制台路径，在 `02-research.md` 与 `meta.json` 明确记录 `requires_manual_verification: true` 及逐项 `manual_verification_items`。
4. **写 `04-draft-v1.md`**：遇到未核实的参数或限制直接标 `TODO-verify`，绝不凭感觉填数字或编造经历。
5. **首轮独立内容审阅 → `05-review.md`**：派全新只读子代理挑刺（逻辑断层、AI 腔/套话、未实证断言、与定位冲突）。
6. **修订至 `06-draft-final.md`（最多 3 轮）**：清零全部 `TODO-verify`，逐项落实审阅意见；若 3 轮仍不过，立刻将飞书管线标 `阻塞` 交人处理。
7. **门禁 ① `claim-check.md`**：逐条列出文中所有技术断言、数字、命令与链接出处；全部核实后在文末写明 `结论：通过`，任一项存疑写 `结论：不通过`。

## 四、机械预检与入库（门禁 ③ 前半）

```bash
# 1. 机械质检（slug、字数、分类、无 TODO、无画板、无图片来源标注、站内链接 HTTP 200、claim-check 通过、实操复核清单非空）
python3 operations/scripts/blog_preflight.py operations/work/<slug>

# 2. 推送到飞书博客 CMS（状态固定为「待审核」，回写 cms-draft.json 与 选题与内容管线 的「审稿与复核记录」）
python3 operations/scripts/blog_draft_push.py operations/work/<slug>
```

## 五、全新独立发布审稿子代理（门禁 ②）

**铁律：写稿的代理绝对不能审自己的稿。** 必须启动一个全新上下文的子代理，只传以下只读材料：
- `operations/work/<slug>/06-draft-final.md`
- `operations/work/<slug>/meta.json`
- `operations/work/<slug>/claim-check.md`
- `operations/work/<slug>/context/` 中的真源文档
- `operations/AGENTS.md`

审稿子代理逐项核查 7 条红线并写出 `operations/work/<slug>/08-publish-review.md`：
1. **零编造**：所有事实、命令、参数、定价均有可靠出处；无杜撰第一人称故事或客户数据；
2. **定位一致**：符合《产品定位（国区公有云）》与《Sealos 事实真相》；
3. **合规克制**：竞品对比客观中立无贬损，无「第一」「唯一」「100%」等绝对化承诺；
4. **SEO 匹配**：标题 ≤120 字、摘要 ≤300 字、slug、10 规范分类与目标关键词对准真实搜索意图；
5. **读者视角**：直击开发者真实痛点，结构清晰、代码可执行、无空泛 AI 套话；
6. **CMS 与配图兼容**：无 `TODO-verify`、无画板块、无非法原始 HTML、图片走 `image:<key>`、无水印无乱码、无 AI 伪造控制台 UI 截图，且**正文与图注无图片来源标注**；
7. **链接有效与实操复核标记**：站内链接与官方文档引用均真实可达；凡含未实测实操步骤或界面路径，已正确在 `meta.json` 填写 `requires_manual_verification: true` 与非空待复核清单。

文件顶部/底部必须包含以下两行（供 `blog_preflight.py` 与 `blog_publish.py` 机械解析）：
```markdown
审稿时间：2026-12-07 16:30
结论：通过
```
（任一条不通过必须写 `结论：不通过` 并列明修改项；通过后超过 **72 小时**未发必须重审。）

## 六、自动切发布与 90s 线上核验（门禁 ④）

```bash
python3 operations/scripts/blog_publish.py operations/work/<slug>
```

脚本自动完成：
1. 二次执行 `run_preflight(..., require_publish_review=True)` 强制核验全部门禁与 72h 时效（**若 `meta.json.requires_manual_verification` 为 `true` 且未填写 `manual_verified_by`，脚本直接硬拒绝并停在 `待审核`，提示人工二次复核**）；
2. 将 `Sealos 官网博客文章` 索引表（`tbl9SIEo9TQGTqqB`）对应记录切换为 `待发布`；
3. 90 秒内轮询确认：索引表状态变为 `已发布` 且 `https://sealos.cn/blog/<slug>` 返回 HTTP 200 并包含文章标题；
4. 成功则回写 `选题与内容管线` 为 `已发布` + 正式 URL；若遇 `发布失败` 或超时，立刻读取 `同步状态说明` 并把管线标为 `阻塞` 且退出非 0。
