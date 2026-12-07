#!/usr/bin/env python3
"""Mechanical preflight & four-gate quality verification for Sealos blog drafts."""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from checklist import BJ_TZ

CANONICAL_CATEGORIES: tuple[str, ...] = (
    "AI 实战",
    "Kubernetes 教程",
    "Docker 容器技术",
    "DevOps 实践",
    "微服务架构",
    "数据库管理",
    "监控告警",
    "安全加固",
    "性能优化",
    "故障排查",
)

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
DATE_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
REVIEW_MAX_AGE_HOURS = 72
MAX_TITLE_LEN = 120
MAX_DESCRIPTION_LEN = 300
MAX_IMAGES_COUNT = 12

FENCE_OPEN_RE = re.compile(r"^\s*(`{3,}|~{3,})")
TODO_RE = re.compile(r"(?:TODO-verify|\bTODO\s*:)", re.IGNORECASE)
WHITEBOARD_RE = re.compile(
    r"(?:<whiteboard\b|whiteboard_id|画板占位|block_type[\"']?\s*[:=]\s*43)",
    re.IGNORECASE,
)
RAW_HTML_LINE_RE = re.compile(r"^<(?!/?Callout(?:\s|>))/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>]*)?/?>")
IMAGE_MD_RE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)\)")
LINK_MD_RE = re.compile(r"(?<!!)\[[^\]]+\]\(([^)\s]+)\)")
IMAGE_ALT_SOURCE_RE = re.compile(
    r"(?:图片来源|图源|图片来自|图片出处|image\s*(?:source|credit))",
    re.IGNORECASE,
)
IMAGE_CAPTION_SOURCE_RE = re.compile(
    r"^\s*(?:>\s*)?(?:[*_]+)?\s*(?:图片来源|图源|图片来自|图片出处|来源\s*[：:]|image\s*(?:source|credit)\s*[：:]|source\s*[：:])",
    re.IGNORECASE,
)

PASS_CONCLUSION_RE = re.compile(
    r"(?m)^\s*(?:(?:#+\s*)|(?:[-*]\s*))?(?:\*\*|__)?结论(?:\*\*|__)?\s*[：:]\s*(?:\*\*|__)?(?:通过|PASS)(?:\*\*|__)?[。.]?\s*(?:$|[（(\s])"
)
FAIL_CONCLUSION_RE = re.compile(
    r"(?m)^\s*(?:(?:#+\s*)|(?:[-*]\s*))?(?:\*\*|__)?结论(?:\*\*|__)?\s*[：:]\s*(?:\*\*|__)?(?:不通过|未通过|拒绝|驳回|打回|FAIL)"
)
REVIEW_TIME_RE = re.compile(
    r"(?m)^\s*(?:(?:#+\s*)|(?:[-*]\s*))?(?:\*\*|__)?(?:审稿时间|审核时间|reviewed_at)(?:\*\*|__)?\s*[：:]\s*(.+?)\s*$"
)
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp", ".gif")


def _is_valid_calendar_date(raw: str) -> bool:
    if not DATE_RE.fullmatch(raw):
        return False
    try:
        parsed = date.fromisoformat(raw)
        return parsed.year >= 1000
    except ValueError:
        return False


def _strip_fenced_code(markdown: str) -> str:
    kept: list[str] = []
    in_fence: str | None = None
    for line in markdown.replace("\r\n", "\n").splitlines():
        stripped = line.strip()
        if in_fence is not None:
            if stripped.startswith(in_fence):
                in_fence = None
            continue
        m = FENCE_OPEN_RE.match(line)
        if m:
            in_fence = m.group(1)
            continue
        kept.append(line)
    return "\n".join(kept)


def extract_image_keys(markdown: str) -> tuple[list[str], list[str]]:
    """Return (image_keys, external_image_urls) from non-fenced markdown."""
    cleaned = _strip_fenced_code(markdown)
    keys: list[str] = []
    external: list[str] = []
    for _alt, target in IMAGE_MD_RE.findall(cleaned):
        if target.startswith("image:") and len(target) > len("image:"):
            key = target[len("image:") :]
            if key not in keys:
                keys.append(key)
        else:
            external.append(target)
    return keys, external


def find_image_source_attributions(markdown: str) -> list[str]:
    """Detect forbidden image-source attribution text in alt tags or lines right below an image."""
    lines = _strip_fenced_code(markdown).splitlines()
    violations: list[str] = []
    for idx, line in enumerate(lines):
        for alt, _target in IMAGE_MD_RE.findall(line):
            if IMAGE_ALT_SOURCE_RE.search(alt):
                violations.append(f"图片 alt 禁止包含图片来源标注：{alt.strip()[:40]}")
        if IMAGE_MD_RE.fullmatch(line.strip()):
            for lookahead in lines[idx + 1 : idx + 3]:
                if not lookahead.strip():
                    continue
                if IMAGE_CAPTION_SOURCE_RE.match(lookahead):
                    violations.append(f"图片下方禁止附加图片来源标注：{lookahead.strip()[:40]}")
                break
    return violations


def resolve_image_files(work_dir: Path, meta: dict[str, Any], image_keys: list[str]) -> tuple[dict[str, Path], list[str]]:
    resolved: dict[str, Path] = {}
    missing: list[str] = []
    meta_images = meta.get("images") if isinstance(meta.get("images"), dict) else {}
    for key in image_keys:
        candidate: Path | None = None
        if isinstance(meta_images.get(key), str) and meta_images[key].strip():
            p = Path(meta_images[key].strip())
            candidate = p if p.is_absolute() else (work_dir / p)
            if not candidate.is_file():
                candidate = None
        if candidate is None:
            for ext in IMAGE_EXTS:
                p = work_dir / "images" / f"{key}{ext}"
                if p.is_file():
                    candidate = p
                    break
        if candidate is None:
            missing.append(key)
        else:
            resolved[key] = candidate
    return resolved, missing


def extract_internal_links(markdown: str, site_base_url: str = "https://sealos.cn") -> list[str]:
    base = site_base_url.rstrip("/")
    cleaned = _strip_fenced_code(markdown)
    seen: list[str] = []
    for raw_target in LINK_MD_RE.findall(cleaned):
        target = raw_target.strip().strip("<>")
        if not target or target.startswith("#") or target.startswith("mailto:") or target.startswith("javascript:"):
            continue
        url: str | None = None
        if target.startswith("/") and not target.startswith("//"):
            url = f"{base}{target}"
        elif target.startswith(base + "/") or target == base:
            url = target
        elif target.startswith("http://sealos.cn/") or target == "http://sealos.cn":
            url = "https://" + target[len("http://") :]
        if url is None:
            continue
        url = url.split("#", 1)[0]
        if url not in seen:
            seen.append(url)
    return seen


def _default_link_checker(url: str, timeout: int = 15) -> dict[str, Any]:
    req = urllib.request.Request(url, headers={"User-Agent": "sealos-blog-ops-preflight/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp.read(256)
            return {"url": url, "ok": resp.status == 200, "status": resp.status}
    except urllib.error.HTTPError as exc:
        return {"url": url, "ok": False, "status": exc.code, "error": str(exc)}
    except Exception as exc:
        return {"url": url, "ok": False, "status": 0, "error": f"{type(exc).__name__}: {exc}"}


def _has_explicit_pass(text: str) -> bool:
    if FAIL_CONCLUSION_RE.search(text):
        return False
    return bool(PASS_CONCLUSION_RE.search(text))


def _parse_review_timestamp(raw: str) -> datetime:
    cleaned = raw.strip().strip("`*_")
    iso_candidate = cleaned.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(iso_candidate)
    except ValueError:
        dt = None
        for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d"):
            try:
                dt = datetime.strptime(cleaned, fmt)
                break
            except ValueError:
                continue
        if dt is None:
            raise ValueError(f"无法解析审稿时间：{raw!r}")
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=BJ_TZ)
    return dt.astimezone(timezone.utc)


def run_preflight(
    work_dir: Path,
    *,
    check_links: bool = True,
    require_publish_review: bool = False,
    now_utc: datetime | None = None,
    site_base_url: str = "https://sealos.cn",
    link_checker: Callable[[str], dict[str, Any]] = _default_link_checker,
) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []
    meta: dict[str, Any] | None = None
    image_keys: list[str] = []
    checked_links: list[dict[str, Any]] = []
    requires_manual = False
    manual_items: list[str] = []
    manual_verified_by = ""
    ref_now = (now_utc or datetime.now(timezone.utc)).astimezone(timezone.utc)

    # 1. meta.json
    meta_path = work_dir / "meta.json"
    if not meta_path.is_file():
        errors.append(f"缺少元数据文件：{meta_path.name}")
    else:
        try:
            loaded = json.loads(meta_path.read_text(encoding="utf-8"))
            if not isinstance(loaded, dict):
                errors.append("meta.json 必须是 JSON 对象")
            else:
                meta = loaded
        except json.JSONDecodeError as exc:
            errors.append(f"meta.json JSON 解析失败：{exc}")

    if meta is not None:
        title = str(meta.get("title") or "").strip()
        if not title:
            errors.append("meta.json 缺少 title")
        elif len(title) > MAX_TITLE_LEN:
            errors.append(f"meta.json title 超过 {MAX_TITLE_LEN} 字上限（当前 {len(title)} 字）")

        desc = str(meta.get("description") or "").strip()
        if not desc:
            errors.append("meta.json 缺少 description")
        elif len(desc) > MAX_DESCRIPTION_LEN:
            errors.append(f"meta.json description 超过 {MAX_DESCRIPTION_LEN} 字上限（当前 {len(desc)} 字）")

        slug = str(meta.get("slug") or "").strip()
        if not SLUG_RE.fullmatch(slug):
            errors.append(f"meta.json slug 格式非法（期望小写字母数字连字符）：{slug!r}")

        category = str(meta.get("category") or "").strip()
        if category not in CANONICAL_CATEGORIES:
            errors.append(f"meta.json category 不在 10 个规范分类中：{category!r}")

        raw_date = str(meta.get("date") or "").strip()
        if not _is_valid_calendar_date(raw_date):
            errors.append(f"meta.json date 非法（期望有效公历 YYYY-MM-DD）：{raw_date!r}")

        tags = meta.get("tags")
        if tags is not None and (not isinstance(tags, list) or any(not isinstance(t, str) or not t.strip() for t in tags)):
            errors.append("meta.json tags 必须是非空字符串数组")

        faqs = meta.get("faqs")
        if faqs is not None:
            if not isinstance(faqs, list) or any(
                not isinstance(item, dict)
                or not str(item.get("question") or "").strip()
                or not str(item.get("answer") or "").strip()
                for item in faqs
            ):
                errors.append("meta.json faqs 每项必须包含非空 question 与 answer")

        raw_req_manual = meta.get("requires_manual_verification")
        if raw_req_manual is not None:
            if not isinstance(raw_req_manual, bool):
                errors.append("meta.json requires_manual_verification 必须是布尔值（true/false）")
            else:
                requires_manual = raw_req_manual

        raw_manual_items = meta.get("manual_verification_items")
        if raw_manual_items is not None:
            if not isinstance(raw_manual_items, list) or any(
                not isinstance(it, str) or not it.strip() for it in raw_manual_items
            ):
                errors.append("meta.json manual_verification_items 必须是非空字符串数组")
            else:
                manual_items = [it.strip() for it in raw_manual_items]

        raw_verified_by = meta.get("manual_verified_by")
        if raw_verified_by is not None:
            if not isinstance(raw_verified_by, str):
                errors.append("meta.json manual_verified_by 必须是字符串")
            else:
                manual_verified_by = raw_verified_by.strip()

        if requires_manual and not manual_items:
            errors.append(
                "meta.json 标记了 requires_manual_verification=true，但缺少非空 manual_verification_items（待人工复核清单）"
            )

    # 2. 06-draft-final.md
    draft_path = work_dir / "06-draft-final.md"
    if not draft_path.is_file():
        errors.append(f"缺少终稿文件：{draft_path.name}")
    else:
        markdown = draft_path.read_text(encoding="utf-8")
        if not markdown.strip():
            errors.append("06-draft-final.md 内容为空")
        else:
            if TODO_RE.search(markdown):
                errors.append("06-draft-final.md 残留未核实 TODO / TODO-verify 标记")

            non_fenced = _strip_fenced_code(markdown)
            if WHITEBOARD_RE.search(non_fenced):
                errors.append("06-draft-final.md 包含飞书博客 CMS 禁止的画板占位块")

            for line in non_fenced.splitlines():
                trimmed = line.strip()
                if RAW_HTML_LINE_RE.match(trimmed):
                    errors.append(f"06-draft-final.md 包含不支持的原始 HTML 行：{trimmed[:60]}")
                    break

            image_keys, external_imgs = extract_image_keys(markdown)
            if external_imgs:
                errors.append(
                    f"06-draft-final.md 包含外链图片（CMS 仅支持 image:<key> 本地上传）：{', '.join(external_imgs[:3])}"
                )
            for img_err in find_image_source_attributions(markdown):
                errors.append(f"06-draft-final.md {img_err}")
            if len(image_keys) > MAX_IMAGES_COUNT:
                errors.append(f"06-draft-final.md 正文图片数量超限（{len(image_keys)} > {MAX_IMAGES_COUNT}）")
            if meta is not None and image_keys:
                _, missing_imgs = resolve_image_files(work_dir, meta, image_keys)
                if missing_imgs:
                    errors.append(f"06-draft-final.md 引用的本地图片文件缺失：{', '.join(missing_imgs)}")

            if check_links:
                for url in extract_internal_links(markdown, site_base_url=site_base_url):
                    res = link_checker(url)
                    checked_links.append(res)
                    if not res.get("ok"):
                        errors.append(f"站内链接不可达（HTTP {res.get('status')}）：{url}")

    # 3. claim-check.md (Gate 1)
    claim_path = work_dir / "claim-check.md"
    if not claim_path.is_file():
        errors.append("缺少事实核查文件：claim-check.md")
    else:
        claim_text = claim_path.read_text(encoding="utf-8")
        if not _has_explicit_pass(claim_text):
            errors.append("claim-check.md 未包含明确的「结论：通过」标记（或为不通过）")

    # 4. 08-publish-review.md (Gate 2, required for auto-publish)
    if require_publish_review:
        review_path = work_dir / "08-publish-review.md"
        if not review_path.is_file():
            errors.append("缺少独立发布审稿文件：08-publish-review.md")
        else:
            review_text = review_path.read_text(encoding="utf-8")
            if not _has_explicit_pass(review_text):
                errors.append("08-publish-review.md 未包含明确的「结论：通过」标记（或为不通过）")

            max_age = timedelta(hours=REVIEW_MAX_AGE_HOURS)
            mtime_utc = datetime.fromtimestamp(review_path.stat().st_mtime, tz=timezone.utc)
            if (ref_now - mtime_utc) > max_age:
                age_h = int((ref_now - mtime_utc).total_seconds() // 3600)
                errors.append(
                    f"08-publish-review.md 文件修改时间已过期（距今 {age_h} 小时，上限 {REVIEW_MAX_AGE_HOURS} 小时）"
                )

            time_match = REVIEW_TIME_RE.search(review_text)
            if time_match:
                try:
                    reviewed_utc = _parse_review_timestamp(time_match.group(1))
                    if (ref_now - reviewed_utc) > max_age:
                        age_h = int((ref_now - reviewed_utc).total_seconds() // 3600)
                        errors.append(
                            f"08-publish-review.md 审稿时间已超过 {REVIEW_MAX_AGE_HOURS} 小时（距今 {age_h} 小时），须重新独立审稿"
                        )
                except ValueError as exc:
                    errors.append(f"08-publish-review.md {exc}")

    manual_verification = {
        "required": requires_manual,
        "verified": bool(manual_verified_by) if requires_manual else True,
        "verified_by": manual_verified_by,
        "items": manual_items,
    }
    if requires_manual and not manual_verified_by and manual_items:
        preview = "；".join(manual_items[:3])
        if len(manual_items) > 3:
            preview += f" 等共 {len(manual_items)} 项"
        warnings.append(f"需人工二次复核（共 {len(manual_items)} 项，禁止自动发布）：{preview}")
        if require_publish_review:
            errors.append(
                f"文章含未实测实操步骤，需人工二次复核（共 {len(manual_items)} 项）：{preview}；"
                "完成复核并在 meta.json 填写 manual_verified_by（或由人工在飞书 CMS 手动切待发布）前禁止自动发布"
            )

    return {
        "ok": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "meta": meta,
        "image_keys": image_keys,
        "checked_links": checked_links,
        "manual_verification": manual_verification,
        "require_publish_review": require_publish_review,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Sealos 博客终稿机械预检与四门禁校验")
    parser.add_argument("work_dir", help="文章工作目录（含 meta.json、06-draft-final.md、claim-check.md）")
    parser.add_argument("--no-link-check", action="store_true", help="跳过站内链接 HTTP 200 实测")
    parser.add_argument("--require-publish-review", action="store_true", help="同时校验 08-publish-review.md 与 72h 时效")
    parser.add_argument("--site-base-url", default="https://sealos.cn", help="官网域名")
    parser.add_argument("--json", action="store_true", dest="as_json", help="输出 JSON")
    args = parser.parse_args(argv)

    result = run_preflight(
        Path(args.work_dir),
        check_links=not args.no_link_check,
        require_publish_review=args.require_publish_review,
        site_base_url=args.site_base_url,
    )
    if args.as_json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        if result["ok"]:
            print(f"[PASS] preflight 通过（已检站内链接 {len(result['checked_links'])} 条）")
            for warn in result["warnings"]:
                print(f"[WARN] {warn}")
        else:
            print("[FAIL] preflight 未通过：")
            for err in result["errors"]:
                print(f"  - {err}")
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
