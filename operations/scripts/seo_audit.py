#!/usr/bin/env python3
"""Read-only technical SEO monitor aligned with sealos.cn SEO 100x hypotheses (H1-H5).

Checks:
  - H1: Cache-Control (`no-store`/`private`), TTFB, and oversized HTML (>300KB on app-store)
  - H2: Home hreflang (`zh-CN` / `en` / `x-default`), home <img> alt coverage, legacy sealos.run 404 probes
  - H3/H5: Main + blog sitemap URL counts, `<lastmod>` coverage, Zeabur migration page presence

Exit codes:
  0  = audit succeeded with 0 P0 issues
  10 = audit succeeded and detected active P0 technical SEO blockers
  1  = network / XML / runtime error (fail-closed)
"""
from __future__ import annotations

import argparse
import html as html_lib
import json
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path
from typing import Any, Callable

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from checklist import now_bj
from feishu_ops import load_config
from locks import DATA_DIR, atomic_write_json

SEO_AUDIT_DIR = DATA_DIR / "seo-audit"
SEO_AUDIT_LATEST_PATH = SEO_AUDIT_DIR / "latest.json"

CORE_PAGE_PATHS: tuple[str, ...] = (
    "/",
    "/blog",
    "/products/app-store",
    "/use-cases/migrate-from-zeabur",
)
LEGACY_REDIRECT_PROBE_PATHS: tuple[str, ...] = (
    "/docs/overview/intro",
    "/en/docs/quick-start",
)
OVERSIZED_HTML_KB = 300.0
IMG_MISSING_ALT_RATIO_THRESHOLD = 0.10

_TITLE_RE = re.compile(r"<title[^>]*>(.*?)</title>", re.IGNORECASE | re.DOTALL)
_HREFLANG_RE = re.compile(r"<link\b[^>]*\bhreflang\s*=\s*[\"']([^\"']+)[\"'][^>]*>", re.IGNORECASE)
_IMG_TAG_RE = re.compile(r"<img\b([^>]*)>", re.IGNORECASE)
_ALT_ATTR_RE = re.compile(r"\balt\s*=\s*(?:[\"']([^\"']*)[\"']|([^\s>]+))", re.IGNORECASE)


class SeoAuditError(RuntimeError):
    """Raised when core SEO endpoints or sitemaps cannot be fetched or parsed."""


def _default_fetcher(url: str, timeout: int = 20) -> dict[str, Any]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; SealosSeoAudit/1.0; +https://sealos.cn)",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
    )
    t0 = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read(2 * 1024 * 1024)
            ttfb_ms = int((time.monotonic() - t0) * 1000)
            headers = {k.lower(): v for k, v in resp.headers.items()}
            return {
                "url": url,
                "ok": resp.status == 200,
                "status": resp.status,
                "headers": headers,
                "body": raw.decode("utf-8", errors="replace"),
                "ttfb_ms": ttfb_ms,
            }
    except urllib.error.HTTPError as exc:
        ttfb_ms = int((time.monotonic() - t0) * 1000)
        headers = {k.lower(): v for k, v in exc.headers.items()} if exc.headers else {}
        return {
            "url": url,
            "ok": False,
            "status": exc.code,
            "headers": headers,
            "body": "",
            "ttfb_ms": ttfb_ms,
            "error": str(exc),
        }
    except Exception as exc:
        return {
            "url": url,
            "ok": False,
            "status": 0,
            "headers": {},
            "body": "",
            "ttfb_ms": 0,
            "error": f"{type(exc).__name__}: {exc}",
        }


def _parse_sitemap_entries(xml_body: str, source_url: str) -> list[dict[str, str]]:
    if not xml_body.strip():
        raise SeoAuditError(f"Sitemap 内容为空：{source_url}")
    try:
        root = ET.fromstring(xml_body)
    except ET.ParseError as exc:
        raise SeoAuditError(f"Sitemap XML 解析失败（{source_url}）：{exc}") from exc

    entries: list[dict[str, str]] = []
    for elem in root.iter():
        tag = elem.tag.rsplit("}", 1)[-1].lower()
        if tag != "url":
            continue
        loc = ""
        lastmod = ""
        for child in elem:
            ctag = child.tag.rsplit("}", 1)[-1].lower()
            text = (child.text or "").strip()
            if ctag == "loc":
                loc = text
            elif ctag == "lastmod":
                lastmod = text
        if loc:
            entries.append({"loc": loc, "lastmod": lastmod})
    return entries


def _audit_home_html(body: str) -> dict[str, Any]:
    title_match = _TITLE_RE.search(body)
    title = html_lib.unescape(re.sub(r"\s+", " ", title_match.group(1)).strip()) if title_match else ""
    hreflangs = sorted({m.lower() for m in _HREFLANG_RE.findall(body)})
    imgs = _IMG_TAG_RE.findall(body)
    missing_alt = 0
    for attrs in imgs:
        alt_match = _ALT_ATTR_RE.search(attrs)
        if not alt_match:
            missing_alt += 1
            continue
        val = (alt_match.group(1) if alt_match.group(1) is not None else alt_match.group(2) or "").strip()
        if not val:
            missing_alt += 1
    return {
        "title": title,
        "hreflangs": hreflangs,
        "has_zh_cn_hreflang": any(h in ("zh-cn", "zh-hans") for h in hreflangs),
        "has_en_or_default_hreflang": any(h in ("en", "x-default") for h in hreflangs),
        "img_total": len(imgs),
        "img_missing_alt": missing_alt,
    }


def _load_previous_snapshot(audit_dir: Path, today_iso: str) -> dict[str, Any] | None:
    if not audit_dir.is_dir():
        return None
    candidates = sorted(
        p for p in audit_dir.glob("????-??-??.json") if p.stem < today_iso
    )
    if not candidates:
        return None
    prev_path = candidates[-1]
    try:
        data = json.loads(prev_path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except (OSError, json.JSONDecodeError):
        return None


def run_seo_audit(
    *,
    site_base_url: str = "https://sealos.cn",
    fetcher: Callable[[str], dict[str, Any]] = _default_fetcher,
    audit_dir: Path = SEO_AUDIT_DIR,
    today: date | None = None,
    save: bool = True,
) -> dict[str, Any]:
    base = site_base_url.rstrip("/")
    now = now_bj()
    audit_date = (today or now.date()).isoformat()

    # 1. Core public pages (H1 cache/TTFB/size + H2 home hreflang & img alt)
    pages: dict[str, dict[str, Any]] = {}
    no_store_pages: list[str] = []
    oversized_pages: list[str] = []
    home_body = ""

    for path in CORE_PAGE_PATHS:
        url = f"{base}{path}"
        resp = fetcher(url)
        status = int(resp.get("status") or 0)
        if path == "/" and not resp.get("ok"):
            raise SeoAuditError(f"首页不可达（{url}，HTTP {status}）：{resp.get('error', '')}")
        headers = {k.lower(): str(v) for k, v in (resp.get("headers") or {}).items()}
        cc = headers.get("cache-control", "")
        cc_lower = cc.lower()
        has_no_store = ("no-store" in cc_lower) or ("private" in cc_lower)
        body = str(resp.get("body") or "")
        html_kb = round(len(body.encode("utf-8")) / 1024.0, 1)
        if path == "/":
            home_body = body
        if resp.get("ok") and has_no_store:
            no_store_pages.append(path)
        if resp.get("ok") and html_kb > OVERSIZED_HTML_KB:
            oversized_pages.append(f"{path} ({html_kb}KB)")
        pages[path] = {
            "url": url,
            "ok": bool(resp.get("ok")),
            "status": status,
            "ttfb_ms": int(resp.get("ttfb_ms") or 0),
            "cache_control": cc,
            "has_no_store": has_no_store,
            "html_kb": html_kb,
        }

    home_audit = _audit_home_html(home_body)

    # 2. Legacy sealos.run migrated paths returning 404 (H2)
    legacy_probes: list[dict[str, Any]] = []
    broken_legacy: list[str] = []
    for path in LEGACY_REDIRECT_PROBE_PATHS:
        url = f"{base}{path}"
        resp = fetcher(url)
        status = int(resp.get("status") or 0)
        legacy_probes.append({"path": path, "url": url, "status": status, "ok": status == 200})
        if status == 404:
            broken_legacy.append(path)

    # 3. Sitemaps (H3/H5)
    main_sm_url = f"{base}/sitemap.xml"
    blog_sm_url = f"{base}/blog/sitemap.xml"
    main_sm_resp = fetcher(main_sm_url)
    blog_sm_resp = fetcher(blog_sm_url)
    if not main_sm_resp.get("ok"):
        raise SeoAuditError(f"主 Sitemap 不可达（{main_sm_url}，HTTP {main_sm_resp.get('status')}）")
    if not blog_sm_resp.get("ok"):
        raise SeoAuditError(f"博客 Sitemap 不可达（{blog_sm_url}，HTTP {blog_sm_resp.get('status')}）")

    main_entries = _parse_sitemap_entries(str(main_sm_resp.get("body") or ""), main_sm_url)
    blog_entries = _parse_sitemap_entries(str(blog_sm_resp.get("body") or ""), blog_sm_url)
    all_entries = main_entries + blog_entries
    missing_lastmod_count = sum(1 for e in all_entries if not e["lastmod"])
    main_locs = {e["loc"] for e in main_entries}
    app_store_urls = sum(1 for loc in main_locs if "/products/app-store/" in loc)
    use_case_urls = sum(1 for loc in main_locs if "/use-cases/" in loc)
    has_zeabur_migration = any(loc.rstrip("/").endswith("/use-cases/migrate-from-zeabur") for loc in main_locs)

    sitemap_summary = {
        "main_urls": len(main_entries),
        "blog_urls": len(blog_entries),
        "app_store_urls": app_store_urls,
        "use_case_urls": use_case_urls,
        "missing_lastmod_count": missing_lastmod_count,
        "has_zeabur_migration": has_zeabur_migration,
    }

    # 4. Aggregate P0/P1/P2 findings mapped to H1-H5
    issues: list[dict[str, Any]] = []
    if no_store_pages:
        issues.append(
            {
                "severity": "P0",
                "hypothesis": "H1",
                "code": "CACHE_NO_STORE",
                "message": f"{len(no_store_pages)} 个公开页响应头含 no-store/private（禁止 CDN 缓存）：{', '.join(no_store_pages)}",
            }
        )
    if not (home_audit["has_zh_cn_hreflang"] and home_audit["has_en_or_default_hreflang"]):
        issues.append(
            {
                "severity": "P0",
                "hypothesis": "H2",
                "code": "MISSING_HREFLANG",
                "message": f"首页缺少 sealos.cn ↔ sealos.io 双向 hreflang（当前检测到：{home_audit['hreflangs'] or '无'}）",
            }
        )
    if broken_legacy:
        issues.append(
            {
                "severity": "P0",
                "hypothesis": "H2",
                "code": "LEGACY_REDIRECT_404",
                "message": f"旧域名 sealos.run 迁移路径返回 404：{', '.join(broken_legacy)}",
            }
        )
    if oversized_pages:
        issues.append(
            {
                "severity": "P1",
                "hypothesis": "H3",
                "code": "OVERSIZED_HTML",
                "message": f"页面 HTML 超过 {int(OVERSIZED_HTML_KB)}KB：{', '.join(oversized_pages)}",
            }
        )
    if home_audit["img_total"] > 0 and (
        home_audit["img_missing_alt"] / home_audit["img_total"] > IMG_MISSING_ALT_RATIO_THRESHOLD
    ):
        issues.append(
            {
                "severity": "P1",
                "hypothesis": "H2",
                "code": "MISSING_IMG_ALT",
                "message": f"首页 {home_audit['img_missing_alt']}/{home_audit['img_total']} 张图片缺少 alt 属性",
            }
        )
    if not has_zeabur_migration:
        issues.append(
            {
                "severity": "P1",
                "hypothesis": "H4",
                "code": "MISSING_ZEABUR_SITEMAP",
                "message": "主 Sitemap 未包含 /use-cases/migrate-from-zeabur",
            }
        )
    if missing_lastmod_count > 0:
        issues.append(
            {
                "severity": "P2",
                "hypothesis": "H5",
                "code": "MISSING_SITEMAP_LASTMOD",
                "message": f"Sitemap 中有 {missing_lastmod_count} 条 URL 缺少 <lastmod>",
            }
        )

    p0_count = sum(1 for item in issues if item["severity"] == "P0")

    # 5. Optional delta vs previous saved day
    prev = _load_previous_snapshot(audit_dir, audit_date)
    delta: dict[str, Any] | None = None
    if prev is not None:
        prev_sm = prev.get("sitemap") or {}
        delta = {
            "previous_date": prev.get("date", ""),
            "p0_count_delta": p0_count - int(prev.get("p0_count", 0)),
            "main_urls_delta": sitemap_summary["main_urls"] - int(prev_sm.get("main_urls", 0)),
            "blog_urls_delta": sitemap_summary["blog_urls"] - int(prev_sm.get("blog_urls", 0)),
            "app_store_urls_delta": sitemap_summary["app_store_urls"] - int(prev_sm.get("app_store_urls", 0)),
        }

    report: dict[str, Any] = {
        "date": audit_date,
        "checked_at": now.isoformat(timespec="seconds"),
        "site_base_url": base,
        "p0_count": p0_count,
        "issues_count": len(issues),
        "pages": pages,
        "home_audit": home_audit,
        "legacy_probes": legacy_probes,
        "sitemap": sitemap_summary,
        "issues": issues,
        "delta": delta,
    }

    if save:
        audit_dir.mkdir(parents=True, exist_ok=True)
        atomic_write_json(audit_dir / f"{audit_date}.json", report, indent=2, sort_keys=False)
        atomic_write_json(audit_dir / "latest.json", report, indent=2, sort_keys=False)

    return report


def format_seo_audit_markdown(report: dict[str, Any]) -> str:
    sm = report["sitemap"]
    lines = [
        f"### 技术 SEO 巡检快照（{report['date']}）",
        (
            f"- Sitemap 规模：主站 `{sm['main_urls']}`（应用商店 `{sm['app_store_urls']}` / 场景页 `{sm['use_case_urls']}`）、"
            f"博客 `{sm['blog_urls']}`、缺 `<lastmod>` `{sm['missing_lastmod_count']}` 条"
        ),
        f"- 首页标题：`{report['home_audit']['title']}`；图片缺 alt：`{report['home_audit']['img_missing_alt']}/{report['home_audit']['img_total']}`",
        f"- 待修复项：P0 `{report['p0_count']}` 项 / 总 `{report['issues_count']}` 项",
    ]
    if report.get("delta"):
        d = report["delta"]
        lines.append(
            f"- 对比上次（{d['previous_date']}）：P0 `{d['p0_count_delta']:+d}`，博客页 `{d['blog_urls_delta']:+d}`，应用商店页 `{d['app_store_urls_delta']:+d}`"
        )
    if report["issues"]:
        lines.append("")
        lines.append("| 级别 | 假设 | 问题码 | 实测详情 |")
        lines.append("|---|---|---|---|")
        for issue in report["issues"]:
            lines.append(f"| {issue['severity']} | {issue['hypothesis']} | `{issue['code']}` | {issue['message']} |")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Sealos 官网技术 SEO 每日只读巡检（对齐 H1-H5 假设）")
    parser.add_argument("--site-base-url", help="覆盖官网域名（默认读 operations/config/feishu.json）")
    parser.add_argument("--no-save", action="store_true", help="仅输出结果，不写 operations/data/seo-audit/ 快照")
    parser.add_argument("--markdown", action="store_true", help="输出 Markdown 摘要（供日报嵌入）")
    parser.add_argument("--json", action="store_true", dest="as_json", help="输出完整 JSON")
    args = parser.parse_args(argv)

    cfg = load_config()
    base = args.site_base_url or cfg.get("site_base_url") or "https://sealos.cn"
    try:
        report = run_seo_audit(site_base_url=base, save=not args.no_save)
    except SeoAuditError as exc:
        print(f"[SEO_AUDIT_ERROR] {exc}", file=sys.stderr)
        return 1

    if args.as_json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    elif args.markdown:
        print(format_seo_audit_markdown(report))
    else:
        print(format_seo_audit_markdown(report))
    return 10 if report["p0_count"] > 0 else 0


if __name__ == "__main__":
    raise SystemExit(main())
