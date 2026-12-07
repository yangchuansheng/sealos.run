from __future__ import annotations

import io
import json
import os
import sys
import tempfile
import unittest
import urllib.error
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import blog_draft_push
import blog_insights
import blog_preflight
import blog_publish


class FakeHTTPResponse:
    def __init__(self, status: int, body: bytes | str, headers: dict[str, str] | None = None) -> None:
        self.status = status
        self._body = body.encode("utf-8") if isinstance(body, str) else body
        self.headers = headers or {"Content-Type": "application/json"}

    def read(self, amt: int = -1) -> bytes:
        return self._body if amt < 0 else self._body[:amt]

    def __enter__(self) -> "FakeHTTPResponse":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        return None


class FakeLarkClient:
    def __init__(self, tables: dict[tuple[str, str], list[dict[str, Any]]] | None = None) -> None:
        self.tables: dict[tuple[str, str], list[dict[str, Any]]] = tables or {}
        self.upsert_calls: list[tuple[str, str, dict[str, Any], str | None]] = []
        self.list_calls = 0

    def list_records(self, base_token: str, table_id: str, **kwargs) -> list[dict[str, Any]]:
        self.list_calls += 1
        return [
            {"record_id": r["record_id"], "fields": dict(r["fields"])}
            for r in self.tables.get((base_token, table_id), [])
        ]

    def upsert_record(
        self,
        base_token: str,
        table_id: str,
        fields: dict[str, Any],
        *,
        record_id: str | None = None,
    ) -> dict[str, Any]:
        self.upsert_calls.append((base_token, table_id, dict(fields), record_id))
        rows = self.tables.setdefault((base_token, table_id), [])
        if record_id:
            for row in rows:
                if row["record_id"] == record_id:
                    row["fields"].update(fields)
                    return {"record": {"id": record_id}, "updated": True}
            raise AssertionError(f"record_id not found: {record_id}")
        new_id = f"rec{len(rows) + 1}"
        rows.append({"record_id": new_id, "fields": dict(fields)})
        return {"record": {"id": new_id}, "created": True}


def _make_valid_work_dir(
    root: Path,
    *,
    meta_overrides: dict[str, Any] | None = None,
    markdown: str | None = None,
    claim_check: str | None = "# 事实核查\n\n结论：通过\n",
    publish_review: str | None = None,
) -> Path:
    meta: dict[str, Any] = {
        "title": "Sealos 部署 PostgreSQL 实战指南",
        "slug": "sealos-deploy-postgresql-guide",
        "category": "数据库管理",
        "description": "介绍如何在 Sealos 国区公有云一键部署高可用 PostgreSQL 数据库并配置连接与监控。",
        "date": "2026-12-07",
        "author": "Sealos 工程团队",
        "tags": ["PostgreSQL", "Sealos"],
        "topic_id": "SL-001",
    }
    if meta_overrides:
        meta.update(meta_overrides)
    (root / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    body = (
        markdown
        if markdown is not None
        else (
            "## 为什么选择 Sealos 托管数据库\n\n"
            "参考 [Sealos 博客](/blog) 和 [官网首页](https://sealos.cn/)。\n\n"
            "<Callout type=\"info\" title=\"提示\">\n注意选择合适规格。\n</Callout>\n\n"
            "```bash\n# 代码块里的链接不应误判\n# [fake](/not-a-real-url)\n```\n"
        )
    )
    (root / "06-draft-final.md").write_text(body, encoding="utf-8")

    if claim_check is not None:
        (root / "claim-check.md").write_text(claim_check, encoding="utf-8")
    if publish_review is not None:
        (root / "08-publish-review.md").write_text(publish_review, encoding="utf-8")
    return root


def _sample_cfg() -> dict[str, Any]:
    return {
        "site_base_url": "https://sealos.cn",
        "ops_space": {
            "topics_base": {
                "base_token": "B_TOPICS",
                "table_id": "T_TOPICS",
            }
        },
        "blog_cms": {
            "index_base_token": "B_CMS",
            "index_table_id": "T_CMS",
        },
    }


class TestBlogAuthAndInsights(unittest.TestCase):
    def test_load_draft_token_from_env_and_secrets_file_and_fail_closed(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            missing = Path(tmp) / "missing.txt"
            with self.assertRaises(blog_insights.BlogAuthError):
                blog_insights.load_draft_token(secrets_path=missing, env={})

            # Parses owner:token pairs matching libs/blog/auth.ts
            tok_default = blog_insights.load_draft_token(
                secrets_path=missing,
                env={"BLOG_DRAFT_KEYS": "alice:secret_aaa, ops-bot:secret_bbb"},
            )
            self.assertEqual(tok_default, "secret_aaa")

            tok_owner = blog_insights.load_draft_token(
                secrets_path=missing,
                owner="ops-bot",
                env={"BLOG_DRAFT_KEYS": "alice:secret_aaa, ops-bot:secret_bbb"},
            )
            self.assertEqual(tok_owner, "secret_bbb")

            # Missing requested owner fails closed without leaking secret tokens
            with self.assertRaises(blog_insights.BlogAuthError) as ctx:
                blog_insights.load_draft_token(
                    secrets_path=missing,
                    owner="unknown",
                    env={"BLOG_DRAFT_KEYS": "alice:secret_aaa"},
                )
            self.assertNotIn("secret_aaa", str(ctx.exception))

            # Reads from secrets file when env absent
            secrets_file = Path(tmp) / "prod-blog-secrets.txt"
            secrets_file.write_text('BLOG_DRAFT_KEYS="writer:tok_from_file"\n', encoding="utf-8")
            self.assertEqual(
                blog_insights.load_draft_token(secrets_path=secrets_file, env={}),
                "tok_from_file",
            )

    def test_fetch_and_save_insights_snapshot(self) -> None:
        captured: dict[str, Any] = {}

        def fake_opener(req, timeout=30):
            captured["url"] = req.full_url
            captured["auth"] = req.get_header("Authorization")
            return FakeHTTPResponse(
                200,
                json.dumps({"total": 1, "items": [{"slug": "demo", "views": 42}]}),
            )

        data = blog_insights.fetch_insights("https://sealos.cn", "tok_123", opener=fake_opener)
        self.assertEqual(captured["auth"], "Bearer tok_123")
        self.assertIn("/api/blog/insights", captured["url"])
        self.assertEqual(data["total"], 1)

        with tempfile.TemporaryDirectory() as tmp:
            out_path = blog_insights.save_insights_snapshot(
                data,
                day=datetime(2026, 12, 7).date(),
                insights_dir=Path(tmp),
            )
            self.assertEqual(out_path.name, "2026-12-07.json")
            saved = json.loads(out_path.read_text(encoding="utf-8"))
            self.assertEqual(saved["items"][0]["slug"], "demo")

        # HTTP error fails closed
        def failing_opener(req, timeout=30):
            raise urllib.error.HTTPError(req.full_url, 401, "Unauthorized", {}, io.BytesIO(b'{"error":"unauthorized"}'))

        with self.assertRaises(blog_insights.BlogPipelineError):
            blog_insights.fetch_insights("https://sealos.cn", "bad_tok", opener=failing_opener)


class TestBlogPreflight(unittest.TestCase):
    def test_preflight_happy_path_and_internal_link_check(self) -> None:
        now_utc = datetime(2026, 12, 7, 10, 0, tzinfo=timezone.utc)
        checked_urls: list[str] = []

        def ok_link(url: str) -> dict[str, Any]:
            checked_urls.append(url)
            return {"url": url, "ok": True, "status": 200}

        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                publish_review="# 独立发布审稿\n\n审稿时间：2026-12-07 16:00\n\n结论：通过\n",
            )
            res = blog_preflight.run_preflight(
                wd,
                check_links=True,
                require_publish_review=True,
                now_utc=now_utc,
                link_checker=ok_link,
            )
            self.assertTrue(res["ok"], res["errors"])
            self.assertEqual(set(checked_urls), {"https://sealos.cn/blog", "https://sealos.cn/"})

    def test_preflight_rejects_invalid_meta_markers_links_and_gates(self) -> None:
        now_utc = datetime(2026, 12, 7, 10, 0, tzinfo=timezone.utc)

        # 1. Invalid slug, category, lengths, calendar date
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                meta_overrides={
                    "title": "A" * 121,
                    "description": "B" * 301,
                    "slug": "Bad_Slug!",
                    "category": "不存在的分类",
                    "date": "2026-02-30",
                },
            )
            res = blog_preflight.run_preflight(wd, check_links=False)
            self.assertFalse(res["ok"])
            joined = "\n".join(res["errors"])
            self.assertIn("title", joined)
            self.assertIn("description", joined)
            self.assertIn("slug", joined)
            self.assertIn("category", joined)
            self.assertIn("date", joined)

        # 2. TODO-verify, whiteboard placeholder, external image, broken internal link
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                markdown=(
                    "这里有一个 TODO-verify 待核实。\n"
                    "<whiteboard token=\"wb1\"/>\n"
                    "![图](https://example.com/x.png)\n"
                    "参考 [坏链接](/blog/does-not-exist)\n"
                ),
            )
            res = blog_preflight.run_preflight(
                wd,
                check_links=True,
                link_checker=lambda u: {"url": u, "ok": False, "status": 404},
            )
            self.assertFalse(res["ok"])
            joined = "\n".join(res["errors"])
            self.assertIn("TODO", joined)
            self.assertIn("画板", joined)
            self.assertIn("外链图片", joined)
            self.assertIn("404", joined)

        # 3. Missing or failed claim-check.md
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(Path(tmp), claim_check="# 核查\n\n结论：不通过（定价无出处）\n")
            res = blog_preflight.run_preflight(wd, check_links=False)
            self.assertFalse(res["ok"])
            self.assertTrue(any("claim-check" in e for e in res["errors"]))

        # 4. require_publish_review=True rejects missing, failed, and >72h stale review
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(Path(tmp), publish_review=None)
            res = blog_preflight.run_preflight(wd, check_links=False, require_publish_review=True, now_utc=now_utc)
            self.assertFalse(res["ok"])
            self.assertTrue(any("08-publish-review" in e for e in res["errors"]))

        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(Path(tmp), publish_review="# 审稿\n\n结论：不通过\n")
            res = blog_preflight.run_preflight(wd, check_links=False, require_publish_review=True, now_utc=now_utc)
            self.assertFalse(res["ok"])
            self.assertTrue(any("08-publish-review" in e for e in res["errors"]))

        with tempfile.TemporaryDirectory() as tmp:
            # Explicit review timestamp older than 72h
            wd = _make_valid_work_dir(
                Path(tmp),
                publish_review="# 审稿\n\n审稿时间：2026-12-03 08:00\n\n结论：通过\n",
            )
            res = blog_preflight.run_preflight(wd, check_links=False, require_publish_review=True, now_utc=now_utc)
            self.assertFalse(res["ok"])
            self.assertTrue(any("72" in e for e in res["errors"]))

        with tempfile.TemporaryDirectory() as tmp:
            # No explicit timestamp, file mtime > 72h old
            wd = _make_valid_work_dir(Path(tmp), publish_review="# 审稿\n\n结论：通过\n")
            old_ts = (now_utc - timedelta(hours=73)).timestamp()
            os.utime(wd / "08-publish-review.md", (old_ts, old_ts))
            res = blog_preflight.run_preflight(wd, check_links=False, require_publish_review=True, now_utc=now_utc)
            self.assertFalse(res["ok"])
            self.assertTrue(any("72" in e for e in res["errors"]))

    def test_preflight_accepts_heading_and_period_conclusions_rejects_question(self) -> None:
        now_utc = datetime(2026, 12, 7, 10, 0, tzinfo=timezone.utc)
        for claim_md, review_md in (
            ("## 结论：通过。\n", "### 审稿时间：2026-12-07 16:00\n\n## **结论**：通过。\n"),
            ("### 结论：PASS.\n", "审稿时间：2026-12-07 16:00\n- 结论：PASS（全部核验）\n"),
        ):
            with tempfile.TemporaryDirectory() as tmp:
                wd = _make_valid_work_dir(Path(tmp), claim_check=claim_md, publish_review=review_md)
                res = blog_preflight.run_preflight(
                    wd,
                    check_links=False,
                    require_publish_review=True,
                    now_utc=now_utc,
                )
                self.assertTrue(res["ok"], f"unexpected errors for {claim_md!r}/{review_md!r}: {res['errors']}")

        for bad_review in (
            "## 结论：通过？\n",
            "## 结论：不通过\n",
            "结论：通过\n\n## 结论：不通过\n",
            "结论：通过，但需修改\n",
        ):
            with tempfile.TemporaryDirectory() as tmp:
                wd = _make_valid_work_dir(Path(tmp), publish_review=bad_review)
                res = blog_preflight.run_preflight(
                    wd,
                    check_links=False,
                    require_publish_review=True,
                    now_utc=now_utc,
                )
                self.assertFalse(res["ok"], f"should have rejected {bad_review!r}")

    def test_preflight_rejects_image_source_attribution_in_alt_or_caption(self) -> None:
        bad_bodies = [
            "![架构图（图片来源：官方文档）](image:arch)\n",
            "![架构图](image:arch)\n\n*图片来源：Kubernetes 官网*\n",
            "![架构图](image:arch)\n> 图源：GitHub\n",
            "![架构图](image:arch)\nImage source: sealos.cn\n",
        ]
        for body in bad_bodies:
            with self.subTest(body=body), tempfile.TemporaryDirectory() as tmp:
                wd = Path(tmp)
                (wd / "images").mkdir()
                (wd / "images" / "arch.png").write_bytes(b"\x89PNG\r\n\x1a\nfake")
                _make_valid_work_dir(wd, markdown=body)
                res = blog_preflight.run_preflight(wd, check_links=False)
                self.assertFalse(res["ok"], f"should reject image source attribution: {body!r}")
                self.assertTrue(any("图片来源" in e for e in res["errors"]), res["errors"])

        # Clean image + normal caption without source attribution must pass
        with tempfile.TemporaryDirectory() as tmp:
            wd = Path(tmp)
            (wd / "images").mkdir()
            (wd / "images" / "arch.png").write_bytes(b"\x89PNG\r\n\x1a\nfake")
            _make_valid_work_dir(
                wd,
                markdown="## 排障流程\n\n![容器排障路径](image:arch)\n\n按上面流程依次排查即可。\n",
            )
            res = blog_preflight.run_preflight(wd, check_links=False)
            self.assertTrue(res["ok"], res["errors"])

    def test_preflight_manual_verification_gate_allows_draft_blocks_publish_until_signed(self) -> None:
        now_utc = datetime(2026, 12, 7, 10, 0, tzinfo=timezone.utc)
        review_ok = "# 审稿\n\n审稿时间：2026-12-07 16:30\n\n结论：通过\n"

        # 1. requires_manual_verification=True without items fails closed even on draft preflight
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                meta_overrides={"requires_manual_verification": True, "manual_verification_items": []},
                publish_review=review_ok,
            )
            res = blog_preflight.run_preflight(wd, check_links=False, require_publish_review=False, now_utc=now_utc)
            self.assertFalse(res["ok"])
            self.assertTrue(any("manual_verification_items" in e for e in res["errors"]), res["errors"])

        # 2. Invalid non-bool requires_manual_verification fails closed
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                meta_overrides={"requires_manual_verification": "yes"},
            )
            res = blog_preflight.run_preflight(wd, check_links=False)
            self.assertFalse(res["ok"])
            self.assertTrue(any("requires_manual_verification" in e for e in res["errors"]), res["errors"])

        # 3. With items and no manual_verified_by: draft preflight PASSES with warning; publish gate HARD-BLOCKS
        items = ["在 Sealos 应用管理实测 n8n 环境变量配置", "核对 Zeabur 导出 SQL 导入命令"]
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                meta_overrides={"requires_manual_verification": True, "manual_verification_items": items},
                publish_review=review_ok,
            )
            draft_res = blog_preflight.run_preflight(
                wd, check_links=False, require_publish_review=False, now_utc=now_utc
            )
            self.assertTrue(draft_res["ok"], draft_res["errors"])
            self.assertTrue(draft_res["manual_verification"]["required"])
            self.assertFalse(draft_res["manual_verification"]["verified"])
            self.assertEqual(draft_res["manual_verification"]["items"], items)
            self.assertTrue(any("二次复核" in w for w in draft_res["warnings"]), draft_res["warnings"])

            pub_res = blog_preflight.run_preflight(
                wd, check_links=False, require_publish_review=True, now_utc=now_utc
            )
            self.assertFalse(pub_res["ok"])
            self.assertTrue(any("二次复核" in e for e in pub_res["errors"]), pub_res["errors"])

        # 4. Once manual_verified_by is explicitly signed, publish preflight PASSES
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                meta_overrides={
                    "requires_manual_verification": True,
                    "manual_verification_items": items,
                    "manual_verified_by": "nightwhite 2026-12-07",
                },
                publish_review=review_ok,
            )
            pub_res = blog_preflight.run_preflight(
                wd, check_links=False, require_publish_review=True, now_utc=now_utc
            )
            self.assertTrue(pub_res["ok"], pub_res["errors"])
            self.assertTrue(pub_res["manual_verification"]["verified"])
            self.assertEqual(pub_res["manual_verification"]["verified_by"], "nightwhite 2026-12-07")


class TestBlogDraftPushAndPublish(unittest.TestCase):
    def test_draft_push_happy_path_and_pipeline_update(self) -> None:
        cfg = _sample_cfg()
        client = FakeLarkClient(
            {
                ("B_TOPICS", "T_TOPICS"): [
                    {"record_id": "recTopic1", "fields": {"选题编号": "SL-001", "管线状态": "写作中"}}
                ]
            }
        )
        seen_req: dict[str, Any] = {}

        def fake_opener(req, timeout=60):
            seen_req["method"] = req.get_method()
            seen_req["url"] = req.full_url
            seen_req["auth"] = req.get_header("Authorization")
            seen_req["content_type"] = req.get_header("Content-type")
            seen_req["body"] = req.data
            return FakeHTTPResponse(
                201,
                json.dumps(
                    {
                        "ok": True,
                        "recordId": "recBlog1",
                        "wikiNodeToken": "nodeBlog1",
                        "docId": "docBlog1",
                        "reviewUrl": "https://fael3z0zfze.feishu.cn/wiki/nodeBlog1",
                        "status": "待审核",
                    }
                ),
            )

        with tempfile.TemporaryDirectory() as tmp:
            wd = Path(tmp) / "work"
            wd.mkdir(parents=True, exist_ok=True)
            img_dir = wd / "images"
            img_dir.mkdir(exist_ok=True)
            (img_dir / "arch.png").write_bytes(b"\x89PNG\r\n\x1a\nfake")
            cover_path = wd / "cover.png"
            cover_path.write_bytes(b"\x89PNG\r\n\x1a\ncover")
            locks_dir = Path(tmp) / "locks"

            _make_valid_work_dir(
                wd,
                markdown="## 架构图\n\n![架构图](image:arch)\n",
            )

            result = blog_draft_push.push_blog_draft(
                wd,
                cfg=cfg,
                draft_token="tok_push",
                client=client,
                cover_path=cover_path,
                check_links=False,
                opener=fake_opener,
                locks_dir=locks_dir,
            )
            self.assertEqual(result["recordId"], "recBlog1")
            self.assertEqual(seen_req["method"], "POST")
            self.assertEqual(seen_req["auth"], "Bearer tok_push")
            self.assertIn("multipart/form-data", seen_req["content_type"])
            self.assertIn(b'name="payload"', seen_req["body"])
            self.assertIn(b'name="arch"', seen_req["body"])
            self.assertIn(b'name="cover"', seen_req["body"])

            # Saved local cms-draft.json and updated 选题与内容管线
            saved_cms = json.loads((wd / "cms-draft.json").read_text(encoding="utf-8"))
            self.assertEqual(saved_cms["recordId"], "recBlog1")
            topic_fields = client.tables[("B_TOPICS", "T_TOPICS")][0]["fields"]
            self.assertEqual(topic_fields["管线状态"], "已进博客CMS")
            self.assertEqual(topic_fields["关联博客RecordID"], "recBlog1")
            self.assertEqual(topic_fields["博客审阅链接"], "https://fael3z0zfze.feishu.cn/wiki/nodeBlog1")

    def test_publish_refuses_when_review_gate_fails(self) -> None:
        cfg = _sample_cfg()
        client = FakeLarkClient(
            {
                ("B_CMS", "T_CMS"): [
                    {"record_id": "recBlog1", "fields": {"发布状态": "待审核", "Slug": "sealos-deploy-postgresql-guide"}}
                ]
            }
        )
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(Path(tmp), publish_review=None)
            (wd / "cms-draft.json").write_text(json.dumps({"recordId": "recBlog1"}), encoding="utf-8")
            with self.assertRaises(blog_publish.PublishGateError):
                blog_publish.publish_blog_post(
                    wd,
                    client=client,
                    cfg=cfg,
                    check_links=False,
                    sleep_fn=lambda _: None,
                )
            # Must NEVER touch CMS table when gate fails
            self.assertEqual(client.upsert_calls, [])

    def test_publish_happy_path_polls_and_verifies_http_200(self) -> None:
        cfg = _sample_cfg()
        now_utc = datetime(2026, 12, 7, 10, 0, tzinfo=timezone.utc)
        client = FakeLarkClient(
            {
                ("B_CMS", "T_CMS"): [
                    {"record_id": "recBlog1", "fields": {"发布状态": "待审核", "Slug": "sealos-deploy-postgresql-guide"}}
                ],
                ("B_TOPICS", "T_TOPICS"): [
                    {"record_id": "recTopic1", "fields": {"选题编号": "SL-001", "管线状态": "已进博客CMS"}}
                ],
            }
        )

        # Simulate Feishu automation flipping 待发布 -> 已发布 on 2nd poll
        poll_count = {"n": 0}
        orig_list = client.list_records

        def dynamic_list(base_token: str, table_id: str, **kwargs):
            if (base_token, table_id) == ("B_CMS", "T_CMS"):
                poll_count["n"] += 1
                if poll_count["n"] >= 2:
                    client.tables[("B_CMS", "T_CMS")][0]["fields"]["发布状态"] = "已发布"
            return orig_list(base_token, table_id, **kwargs)

        client.list_records = dynamic_list  # type: ignore[method-assign]

        clock = {"t": 0.0}

        def fake_monotonic() -> float:
            return clock["t"]

        def fake_sleep(sec: float) -> None:
            clock["t"] += sec

        def fake_page_fetcher(url: str) -> dict[str, Any]:
            return {
                "url": url,
                "status": 200,
                "body": "<html><head><title>Sealos 部署 PostgreSQL 实战指南 | Sealos</title></head></html>",
            }

        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                publish_review="# 审稿\n\n审稿时间：2026-12-07 16:30\n\n结论：通过\n",
            )
            (wd / "cms-draft.json").write_text(json.dumps({"recordId": "recBlog1"}), encoding="utf-8")

            res = blog_publish.publish_blog_post(
                wd,
                client=client,
                cfg=cfg,
                check_links=False,
                now_utc=now_utc,
                page_fetcher=fake_page_fetcher,
                sleep_fn=fake_sleep,
                monotonic_fn=fake_monotonic,
                locks_dir=Path(tmp) / "locks",
            )
            self.assertTrue(res["ok"])
            self.assertEqual(res["url"], "https://sealos.cn/blog/sealos-deploy-postgresql-guide")
            # First upsert flipped CMS record to 待发布
            self.assertEqual(client.upsert_calls[0][2], {"发布状态": "待发布"})
            # Topic pipeline updated to 已发布 + live URL
            topic_fields = client.tables[("B_TOPICS", "T_TOPICS")][0]["fields"]
            self.assertEqual(topic_fields["管线状态"], "已发布")
            self.assertEqual(topic_fields["博客审阅链接"], "https://sealos.cn/blog/sealos-deploy-postgresql-guide")

    def test_publish_marks_topic_blocked_when_cms_returns_publish_failed(self) -> None:
        cfg = _sample_cfg()
        now_utc = datetime(2026, 12, 7, 10, 0, tzinfo=timezone.utc)
        client = FakeLarkClient(
            {
                ("B_CMS", "T_CMS"): [
                    {
                        "record_id": "recBlog1",
                        "fields": {
                            "发布状态": "待审核",
                            "Slug": "sealos-deploy-postgresql-guide",
                            "同步状态说明": "",
                        },
                    }
                ],
                ("B_TOPICS", "T_TOPICS"): [
                    {"record_id": "recTopic1", "fields": {"选题编号": "SL-001", "管线状态": "已进博客CMS"}}
                ],
            }
        )

        orig_upsert = client.upsert_record

        def upsert_then_fail(base_token, table_id, fields, *, record_id=None):
            res = orig_upsert(base_token, table_id, fields, record_id=record_id)
            if (base_token, table_id) == ("B_CMS", "T_CMS") and fields.get("发布状态") == "待发布":
                client.tables[("B_CMS", "T_CMS")][0]["fields"]["发布状态"] = "发布失败"
                client.tables[("B_CMS", "T_CMS")][0]["fields"]["同步状态说明"] = "正文包含不支持的画板块"
            return res

        client.upsert_record = upsert_then_fail  # type: ignore[method-assign]

        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                publish_review="# 审稿\n\n审稿时间：2026-12-07 16:30\n\n结论：通过\n",
            )
            (wd / "cms-draft.json").write_text(json.dumps({"recordId": "recBlog1"}), encoding="utf-8")

            with self.assertRaises(blog_publish.PublishFailedError) as ctx:
                blog_publish.publish_blog_post(
                    wd,
                    client=client,
                    cfg=cfg,
                    check_links=False,
                    now_utc=now_utc,
                    sleep_fn=lambda _: None,
                    locks_dir=Path(tmp) / "locks",
                )
            self.assertIn("画板块", str(ctx.exception))
            topic_fields = client.tables[("B_TOPICS", "T_TOPICS")][0]["fields"]
            self.assertEqual(topic_fields["管线状态"], "阻塞")
            self.assertIn("画板块", topic_fields["阻塞原因与备注"])

    def test_publish_refuses_before_flip_on_cms_slug_status_or_draft_mismatch(self) -> None:
        cfg = _sample_cfg()
        now_utc = datetime(2026, 12, 7, 10, 0, tzinfo=timezone.utc)
        cases = [
            (
                "wrong slug in CMS",
                [{"record_id": "recBlog1", "fields": {"发布状态": "待审核", "Slug": "another-article"}}],
                {"recordId": "recBlog1"},
                "Slug",
            ),
            (
                "wrong status in CMS (草稿)",
                [{"record_id": "recBlog1", "fields": {"发布状态": "草稿", "Slug": "sealos-deploy-postgresql-guide"}}],
                {"recordId": "recBlog1"},
                "待审核",
            ),
            (
                "missing CMS record",
                [],
                {"recordId": "recMissing"},
                "未找到",
            ),
            (
                "cms-draft.json slug mismatch",
                [{"record_id": "recBlog1", "fields": {"发布状态": "待审核", "Slug": "sealos-deploy-postgresql-guide"}}],
                {"recordId": "recBlog1", "slug": "stale-slug"},
                "cms-draft.json",
            ),
            (
                "cms-draft.json wikiNodeToken mismatch",
                [
                    {
                        "record_id": "recBlog1",
                        "fields": {
                            "发布状态": "待审核",
                            "Slug": "sealos-deploy-postgresql-guide",
                            "Wiki节点Token": "nodeActual",
                        },
                    }
                ],
                {"recordId": "recBlog1", "slug": "sealos-deploy-postgresql-guide", "wikiNodeToken": "nodeStale"},
                "Wiki节点Token",
            ),
        ]

        for label, cms_rows, cms_draft, expected_substr in cases:
            with self.subTest(case=label), tempfile.TemporaryDirectory() as tmp:
                client = FakeLarkClient({("B_CMS", "T_CMS"): cms_rows})
                wd = _make_valid_work_dir(
                    Path(tmp),
                    publish_review="# 审稿\n\n审稿时间：2026-12-07 16:30\n\n结论：通过\n",
                )
                (wd / "cms-draft.json").write_text(json.dumps(cms_draft), encoding="utf-8")

                with self.assertRaises(blog_publish.PublishGateError) as ctx:
                    blog_publish.publish_blog_post(
                        wd,
                        client=client,
                        cfg=cfg,
                        check_links=False,
                        now_utc=now_utc,
                        timeout_sec=0,
                        sleep_fn=lambda _: None,
                        locks_dir=Path(tmp) / "locks",
                    )
                self.assertIn(expected_substr, str(ctx.exception))
                # Crucial: must NEVER mutate Feishu CMS when pre-flip verification fails
                self.assertEqual(client.upsert_calls, [])

    def test_draft_push_writes_review_and_manual_verification_summary_to_pipeline(self) -> None:
        cfg = _sample_cfg()
        client = FakeLarkClient(
            {
                ("B_TOPICS", "T_TOPICS"): [
                    {"record_id": "recTopic1", "fields": {"选题编号": "SL-001", "管线状态": "写作中"}}
                ]
            }
        )

        def fake_opener(req, timeout=60):
            return FakeHTTPResponse(
                201,
                json.dumps(
                    {
                        "ok": True,
                        "recordId": "recBlog2",
                        "wikiNodeToken": "nodeManual1",
                        "docId": "docManual1",
                        "reviewUrl": "https://fael3z0zfze.feishu.cn/wiki/nodeManual1",
                        "status": "待审核",
                    }
                ),
            )

        with tempfile.TemporaryDirectory() as tmp:
            wd = Path(tmp) / "work"
            wd.mkdir(parents=True, exist_ok=True)
            _make_valid_work_dir(
                wd,
                meta_overrides={
                    "requires_manual_verification": True,
                    "manual_verification_items": ["实测 n8n 环境变量", "复核控制台端口暴露路径"],
                },
                claim_check="# 核查\n\n| 项 | 出处 |\n|-|-|\n| 1 | url1 |\n| 2 | url2 |\n\n结论：通过\n",
                publish_review="# 独立审稿\n\n审稿时间：2026-12-07 18:10\n\n结论：通过\n",
            )
            res = blog_draft_push.push_blog_draft(
                wd,
                cfg=cfg,
                draft_token="tok_manual_test",
                client=client,
                check_links=False,
                opener=fake_opener,
                locks_dir=Path(tmp) / "locks",
            )
            self.assertTrue(res["manual_verification"]["required"])
            self.assertFalse(res["manual_verification"]["verified"])
            self.assertIn("需人工二次复核", res["review_summary"])
            self.assertIn("实测 n8n 环境变量", res["review_summary"])

            topic_fields = client.tables[("B_TOPICS", "T_TOPICS")][0]["fields"]
            self.assertIn("审稿与复核记录", topic_fields)
            summary = topic_fields["审稿与复核记录"]
            self.assertIn("事实核查:通过", summary)
            self.assertIn("独立审稿:通过", summary)
            self.assertIn("需人工二次复核", summary)
            self.assertIn("实测 n8n 环境变量", summary)

    def test_publish_hard_blocks_unverified_hands_on_draft_before_touching_cms(self) -> None:
        cfg = _sample_cfg()
        now_utc = datetime(2026, 12, 7, 10, 0, tzinfo=timezone.utc)
        client = FakeLarkClient(
            {
                ("B_CMS", "T_CMS"): [
                    {
                        "record_id": "recBlog2",
                        "fields": {"发布状态": "待审核", "Slug": "sealos-deploy-postgresql-guide"},
                    }
                ]
            }
        )
        with tempfile.TemporaryDirectory() as tmp:
            wd = _make_valid_work_dir(
                Path(tmp),
                meta_overrides={
                    "requires_manual_verification": True,
                    "manual_verification_items": ["在控制台核对 PostgreSQL 备份按钮路径"],
                },
                publish_review="# 审稿\n\n审稿时间：2026-12-07 16:30\n\n结论：通过\n",
            )
            (wd / "cms-draft.json").write_text(
                json.dumps({"recordId": "recBlog2", "slug": "sealos-deploy-postgresql-guide"}),
                encoding="utf-8",
            )
            with self.assertRaises(blog_publish.PublishGateError) as ctx:
                blog_publish.publish_blog_post(
                    wd,
                    client=client,
                    cfg=cfg,
                    check_links=False,
                    now_utc=now_utc,
                    timeout_sec=0,
                    sleep_fn=lambda _: None,
                    locks_dir=Path(tmp) / "locks",
                )
            self.assertIn("二次复核", str(ctx.exception))
            self.assertEqual(client.upsert_calls, [])


if __name__ == "__main__":
    unittest.main()
