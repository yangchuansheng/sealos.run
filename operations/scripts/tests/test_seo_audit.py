from __future__ import annotations

import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import seo_audit


def _make_fetcher(responses: dict[str, dict[str, Any]]):
    def _fetch(url: str, timeout: int = 15) -> dict[str, Any]:
        if url not in responses:
            return {"url": url, "ok": False, "status": 404, "headers": {}, "body": "", "ttfb_ms": 50}
        return dict(responses[url])

    return _fetch


class TestSeoAudit(unittest.TestCase):
    def test_detects_p0_p1_p2_issues_matching_seo_100x_baseline(self) -> None:
        home_html = (
            "<html><head><title>下载 Sealos Desktop</title></head>"
            "<body>" + '<img src="/a.png">' * 10 + '<img src="/b.png" alt="ok">' + "</body></html>"
        )
        big_store_html = "<html><head><title>App Store</title></head><body>" + ("x" * (350 * 1024)) + "</body></html>"
        main_sitemap = (
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            "<url><loc>https://sealos.cn/</loc><lastmod>2026-12-07</lastmod></url>"
            "<url><loc>https://sealos.cn/products/app-store/dify</loc></url>"
            "<url><loc>https://sealos.cn/use-cases/migrate-from-zeabur</loc><lastmod>2026-12-06</lastmod></url>"
            "</urlset>"
        )
        blog_sitemap = (
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            "<url><loc>https://sealos.cn/blog/demo-post</loc><lastmod>2026-12-07</lastmod></url>"
            "</urlset>"
        )
        fetcher = _make_fetcher(
            {
                "https://sealos.cn/": {
                    "url": "https://sealos.cn/",
                    "ok": True,
                    "status": 200,
                    "headers": {"cache-control": "private, no-cache, no-store, max-age=0"},
                    "body": home_html,
                    "ttfb_ms": 1200,
                },
                "https://sealos.cn/blog": {
                    "url": "https://sealos.cn/blog",
                    "ok": True,
                    "status": 200,
                    "headers": {"cache-control": "private, no-store"},
                    "body": "<html><head><title>Blog</title></head></html>",
                    "ttfb_ms": 800,
                },
                "https://sealos.cn/products/app-store": {
                    "url": "https://sealos.cn/products/app-store",
                    "ok": True,
                    "status": 200,
                    "headers": {"cache-control": "no-store"},
                    "body": big_store_html,
                    "ttfb_ms": 950,
                },
                "https://sealos.cn/use-cases/migrate-from-zeabur": {
                    "url": "https://sealos.cn/use-cases/migrate-from-zeabur",
                    "ok": True,
                    "status": 200,
                    "headers": {"cache-control": "public, s-maxage=3600"},
                    "body": "<html><head><title>Zeabur 迁移</title></head></html>",
                    "ttfb_ms": 200,
                },
                "https://sealos.cn/docs/overview/intro": {
                    "url": "https://sealos.cn/docs/overview/intro",
                    "ok": False,
                    "status": 404,
                    "headers": {},
                    "body": "Not Found",
                    "ttfb_ms": 120,
                },
                "https://sealos.cn/en/docs/quick-start": {
                    "url": "https://sealos.cn/en/docs/quick-start",
                    "ok": False,
                    "status": 404,
                    "headers": {},
                    "body": "Not Found",
                    "ttfb_ms": 110,
                },
                "https://sealos.cn/sitemap.xml": {
                    "url": "https://sealos.cn/sitemap.xml",
                    "ok": True,
                    "status": 200,
                    "headers": {},
                    "body": main_sitemap,
                    "ttfb_ms": 90,
                },
                "https://sealos.cn/blog/sitemap.xml": {
                    "url": "https://sealos.cn/blog/sitemap.xml",
                    "ok": True,
                    "status": 200,
                    "headers": {},
                    "body": blog_sitemap,
                    "ttfb_ms": 80,
                },
            }
        )

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "seo-audit"
            report = seo_audit.run_seo_audit(
                site_base_url="https://sealos.cn",
                fetcher=fetcher,
                audit_dir=out_dir,
                today=date(2026, 12, 7),
                save=True,
            )

            codes = {issue["code"]: issue for issue in report["issues"]}
            self.assertIn("CACHE_NO_STORE", codes)
            self.assertEqual(codes["CACHE_NO_STORE"]["severity"], "P0")
            self.assertIn("MISSING_HREFLANG", codes)
            self.assertEqual(codes["MISSING_HREFLANG"]["severity"], "P0")
            self.assertIn("LEGACY_REDIRECT_404", codes)
            self.assertEqual(codes["LEGACY_REDIRECT_404"]["severity"], "P0")
            self.assertIn("OVERSIZED_HTML", codes)
            self.assertEqual(codes["OVERSIZED_HTML"]["severity"], "P1")
            self.assertIn("MISSING_IMG_ALT", codes)
            self.assertEqual(codes["MISSING_IMG_ALT"]["severity"], "P1")
            self.assertIn("MISSING_SITEMAP_LASTMOD", codes)
            self.assertEqual(codes["MISSING_SITEMAP_LASTMOD"]["severity"], "P2")

            self.assertEqual(report["p0_count"], 3)
            self.assertEqual(report["sitemap"]["main_urls"], 3)
            self.assertEqual(report["sitemap"]["blog_urls"], 1)
            self.assertEqual(report["sitemap"]["app_store_urls"], 1)
            self.assertEqual(report["sitemap"]["missing_lastmod_count"], 1)
            self.assertTrue(report["sitemap"]["has_zeabur_migration"])
            self.assertEqual(report["home_audit"]["img_total"], 11)
            self.assertEqual(report["home_audit"]["img_missing_alt"], 10)
            self.assertIsNone(report["delta"])

            # Snapshot files written
            self.assertTrue((out_dir / "2026-12-07.json").is_file())
            self.assertTrue((out_dir / "latest.json").is_file())
            md = seo_audit.format_seo_audit_markdown(report)
            self.assertIn("CACHE_NO_STORE", md)
            self.assertIn("MISSING_HREFLANG", md)

    def test_clean_site_produces_zero_issues_and_computes_delta_against_previous_day(self) -> None:
        clean_home = (
            '<html><head><title>Sealos</title>'
            '<link rel="alternate" hreflang="zh-CN" href="https://sealos.cn/"/>'
            '<link rel="alternate" hreflang="en" href="https://sealos.io/"/>'
            '<link rel="alternate" hreflang="x-default" href="https://sealos.io/"/>'
            '</head><body><img src="/a.png" alt="Sealos logo"></body></html>'
        )
        ok_headers = {"cache-control": "public, s-maxage=3600, stale-while-revalidate=86400"}
        main_sitemap = (
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            "<url><loc>https://sealos.cn/</loc><lastmod>2026-12-08</lastmod></url>"
            "<url><loc>https://sealos.cn/products/app-store/dify</loc><lastmod>2026-12-08</lastmod></url>"
            "<url><loc>https://sealos.cn/products/app-store/n8n</loc><lastmod>2026-12-08</lastmod></url>"
            "<url><loc>https://sealos.cn/use-cases/migrate-from-zeabur</loc><lastmod>2026-12-08</lastmod></url>"
            "</urlset>"
        )
        blog_sitemap = (
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            "<url><loc>https://sealos.cn/blog/p1</loc><lastmod>2026-12-08</lastmod></url>"
            "<url><loc>https://sealos.cn/blog/p2</loc><lastmod>2026-12-08</lastmod></url>"
            "</urlset>"
        )
        fetcher = _make_fetcher(
            {
                "https://sealos.cn/": {"url": "https://sealos.cn/", "ok": True, "status": 200, "headers": ok_headers, "body": clean_home, "ttfb_ms": 180},
                "https://sealos.cn/blog": {"url": "https://sealos.cn/blog", "ok": True, "status": 200, "headers": ok_headers, "body": "<html></html>", "ttfb_ms": 150},
                "https://sealos.cn/products/app-store": {"url": "https://sealos.cn/products/app-store", "ok": True, "status": 200, "headers": ok_headers, "body": "<html></html>", "ttfb_ms": 160},
                "https://sealos.cn/use-cases/migrate-from-zeabur": {"url": "https://sealos.cn/use-cases/migrate-from-zeabur", "ok": True, "status": 200, "headers": ok_headers, "body": "<html></html>", "ttfb_ms": 140},
                "https://sealos.cn/docs/overview/intro": {"url": "https://sealos.cn/docs/overview/intro", "ok": True, "status": 200, "headers": ok_headers, "body": "<html></html>", "ttfb_ms": 120},
                "https://sealos.cn/en/docs/quick-start": {"url": "https://sealos.cn/en/docs/quick-start", "ok": True, "status": 200, "headers": ok_headers, "body": "<html></html>", "ttfb_ms": 120},
                "https://sealos.cn/sitemap.xml": {"url": "https://sealos.cn/sitemap.xml", "ok": True, "status": 200, "headers": {}, "body": main_sitemap, "ttfb_ms": 80},
                "https://sealos.cn/blog/sitemap.xml": {"url": "https://sealos.cn/blog/sitemap.xml", "ok": True, "status": 200, "headers": {}, "body": blog_sitemap, "ttfb_ms": 70},
            }
        )

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "seo-audit"
            out_dir.mkdir(parents=True)
            (out_dir / "2026-12-07.json").write_text(
                json.dumps(
                    {
                        "date": "2026-12-07",
                        "p0_count": 3,
                        "sitemap": {"main_urls": 3, "blog_urls": 1, "app_store_urls": 1},
                    }
                ),
                encoding="utf-8",
            )
            report = seo_audit.run_seo_audit(
                site_base_url="https://sealos.cn",
                fetcher=fetcher,
                audit_dir=out_dir,
                today=date(2026, 12, 8),
                save=True,
            )
            self.assertEqual(report["p0_count"], 0)
            self.assertEqual(report["issues"], [])
            self.assertEqual(report["delta"]["previous_date"], "2026-12-07")
            self.assertEqual(report["delta"]["p0_count_delta"], -3)
            self.assertEqual(report["delta"]["blog_urls_delta"], 1)
            self.assertEqual(report["delta"]["app_store_urls_delta"], 1)

    def test_fails_closed_when_home_or_sitemap_unreachable(self) -> None:
        fetcher = _make_fetcher(
            {
                "https://sealos.cn/": {
                    "url": "https://sealos.cn/",
                    "ok": False,
                    "status": 0,
                    "headers": {},
                    "body": "",
                    "ttfb_ms": 0,
                    "error": "URLError: connection refused",
                }
            }
        )
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(seo_audit.SeoAuditError):
                seo_audit.run_seo_audit(
                    site_base_url="https://sealos.cn",
                    fetcher=fetcher,
                    audit_dir=Path(tmp),
                    today=date(2026, 12, 7),
                    save=False,
                )


if __name__ == "__main__":
    unittest.main()
