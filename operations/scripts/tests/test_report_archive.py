from __future__ import annotations

import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))


class FakeArchiveLarkClient:
    def __init__(self) -> None:
        self.wiki_children: dict[str, list[dict[str, Any]]] = {
            "ROOT_NODE": [
                {
                    "node_token": "REPORTS_NODE",
                    "obj_token": "REPORTS_OBJ",
                    "obj_type": "docx",
                    "title": "运营报告归档",
                }
            ],
            "REPORTS_NODE": [],
        }
        self.docs: dict[str, str] = {}
        self._seq = 0

    def _next(self, prefix: str) -> str:
        self._seq += 1
        return f"{prefix}{self._seq}"

    def list_wiki_children(self, space_id: str, parent_node_token: str, *, identity: str | None = None) -> list[dict[str, Any]]:
        return list(self.wiki_children.get(parent_node_token, []))

    def create_wiki_node(
        self,
        *,
        space_id: str,
        parent_node_token: str,
        title: str,
        obj_type: str = "docx",
        identity: str | None = None,
    ) -> dict[str, Any]:
        node = {
            "node_token": self._next("node_"),
            "obj_token": self._next("obj_"),
            "obj_type": obj_type,
            "title": title,
        }
        self.wiki_children.setdefault(parent_node_token, []).append(node)
        self.wiki_children.setdefault(node["node_token"], [])
        return node

    def overwrite_doc_markdown(self, doc_token: str, markdown: str, *, identity: str | None = None) -> dict[str, Any]:
        self.docs[doc_token] = markdown
        # Mirror live Feishu docs +update behavior: first Markdown H1 updates the Wiki node title
        for line in markdown.splitlines():
            stripped = line.strip()
            if not stripped:
                continue
            if stripped.startswith("# "):
                new_title = stripped[2:].strip()
                for siblings in self.wiki_children.values():
                    for node in siblings:
                        if node.get("obj_token") == doc_token:
                            node["title"] = new_title
            break
        return {"ok": True}


def _sample_cfg() -> dict[str, Any]:
    return {
        "tenant_base_url": "https://fael3z0zfze.feishu.cn",
        "ops_space": {
            "space_id": "7659369499686112212",
            "root_node_token": "ROOT_NODE",
            "reports_folder_token": "REPORTS_NODE",
        },
    }


class TestReportArchive(unittest.TestCase):
    def test_archives_by_month_idempotently_and_rolls_over_months(self) -> None:
        import report_archive

        client = FakeArchiveLarkClient()
        cfg = _sample_cfg()

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"

            # 1. First daily report creates 2026-12 + 2026-12-07 官网运营日报
            r1 = report_archive.archive_report(
                client,
                cfg,
                report_type="daily",
                markdown="# 2026-12-07 官网运营日报\n\n第一版内容\n",
                day=date(2026, 12, 7),
                locks_dir=locks_dir,
            )
            self.assertTrue(r1["created"])
            self.assertEqual(r1["month"], "2026-12")
            self.assertEqual(r1["title"], "2026-12-07 官网运营日报")
            self.assertEqual(len(client.wiki_children["REPORTS_NODE"]), 1)
            self.assertEqual(client.wiki_children["REPORTS_NODE"][0]["title"], "2026-12")
            month_token = r1["month_node_token"]
            self.assertEqual([c["title"] for c in client.wiki_children[month_token]], ["2026-12-07 官网运营日报"])
            self.assertIn("第一版内容", client.docs[r1["obj_token"]])

            # 2. Re-archiving same day (even when input markdown has no H1) updates existing doc without duplicates
            r2 = report_archive.archive_report(
                client,
                cfg,
                report_type="daily",
                markdown="## 执行概览\n\n修订版内容\n",
                day=date(2026, 12, 7),
                locks_dir=locks_dir,
            )
            self.assertFalse(r2["created"])
            self.assertEqual(r2["node_token"], r1["node_token"])
            self.assertEqual(len(client.wiki_children["REPORTS_NODE"]), 1)
            self.assertEqual(client.wiki_children["REPORTS_NODE"][0]["title"], "2026-12")
            self.assertEqual(len(client.wiki_children[month_token]), 1)
            self.assertEqual(client.wiki_children[month_token][0]["title"], "2026-12-07 官网运营日报")
            self.assertIn("修订版内容", client.docs[r1["obj_token"]])

            # 3. Webmaster & weekly reports share 2026-12 month folder
            r_web = report_archive.archive_report(
                client,
                cfg,
                report_type="webmaster",
                markdown="# 2026-12-07 站长分析\n\nGSC 摘要\n",
                day=date(2026, 12, 7),
                locks_dir=locks_dir,
            )
            r_week = report_archive.archive_report(
                client,
                cfg,
                report_type="weekly",
                markdown="# 2026-W50 官网运营周报\n\n本周总结\n",
                day=date(2026, 12, 7),
                locks_dir=locks_dir,
            )
            self.assertEqual(r_web["title"], "2026-12-07 站长分析")
            self.assertEqual(r_week["title"], "2026-W50 官网运营周报")
            self.assertEqual(r_web["month_node_token"], month_token)
            self.assertEqual(r_week["month_node_token"], month_token)

            month_obj = client.wiki_children["REPORTS_NODE"][0]["obj_token"]
            self.assertIn("2026-12-07 官网运营日报", client.docs[month_obj])
            self.assertIn("2026-12-07 站长分析", client.docs[month_obj])
            self.assertIn("2026-W50 官网运营周报", client.docs[month_obj])

            # 4. Next month creates 2027-01 and lists 2027-01 above 2026-12 in 运营报告归档
            r_jan = report_archive.archive_report(
                client,
                cfg,
                report_type="daily",
                markdown="# 2027-01-01 官网运营日报\n\n新年首日\n",
                day=date(2027, 1, 1),
                locks_dir=locks_dir,
            )
            self.assertEqual(r_jan["month"], "2027-01")
            reports_index = client.docs["REPORTS_OBJ"]
            self.assertIn("- [2027-01]", reports_index)
            self.assertIn("- [2026-12]", reports_index)
            self.assertLess(reports_index.index("- [2027-01]"), reports_index.index("- [2026-12]"))

    def test_archive_report_fails_closed_on_empty_markdown_or_unknown_type(self) -> None:
        import report_archive

        client = FakeArchiveLarkClient()
        cfg = _sample_cfg()

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"
            with self.assertRaises(report_archive.ReportArchiveError):
                report_archive.archive_report(
                    client,
                    cfg,
                    report_type="daily",
                    markdown="   \n",
                    day=date(2026, 12, 7),
                    locks_dir=locks_dir,
                )
            with self.assertRaises(report_archive.ReportArchiveError):
                report_archive.archive_report(
                    client,
                    cfg,
                    report_type="unknown_kind",
                    markdown="# ok\n",
                    day=date(2026, 12, 7),
                    locks_dir=locks_dir,
                )


if __name__ == "__main__":
    unittest.main()
