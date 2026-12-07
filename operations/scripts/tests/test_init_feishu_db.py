from __future__ import annotations

import copy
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

import init_feishu_db
import seed_content


class FakeInitLarkClient:
    """In-memory Feishu simulator covering wiki spaces/nodes/docs and bitable tables/fields/rows."""

    def __init__(self) -> None:
        self.members: dict[str, list[dict[str, Any]]] = {
            "7659369499686112212": [
                {"member_id": "ou_owner", "member_type": "openid", "member_role": "admin"}
            ]
        }
        self.wiki_children: dict[str, list[dict[str, Any]]] = {
            "HJsFwORW3iDq5RkbL9tcxOj3nff": [
                {
                    "node_token": "RLtQwW3mBiiIUOkz4xPc6Ccenjf",
                    "obj_token": "WP0LbayJbar3wAsZ5M3cV9tInhY",
                    "obj_type": "bitable",
                    "title": "任务列表",
                }
            ]
        }
        self.tables: dict[str, list[dict[str, Any]]] = {
            "WP0LbayJbar3wAsZ5M3cV9tInhY": [
                {"id": "tblM588xYVAHylTo", "name": "数据表"}
            ]
        }
        self.fields: dict[tuple[str, str], list[dict[str, Any]]] = {
            ("WP0LbayJbar3wAsZ5M3cV9tInhY", "tblM588xYVAHylTo"): [
                {"id": "fldDTrJfyE", "name": "文本", "type": "text"}
            ]
        }
        self.records: dict[tuple[str, str], list[dict[str, Any]]] = {
            ("WP0LbayJbar3wAsZ5M3cV9tInhY", "tblM588xYVAHylTo"): [
                {"record_id": f"recBlank{i}", "fields": {"文本": None}} for i in range(5)
            ]
        }
        self.docs: dict[str, str] = {}
        self._seq = 0
        self.add_member_calls = 0
        self.create_node_calls = 0
        self.create_table_calls = 0

    def _next(self, prefix: str) -> str:
        self._seq += 1
        return f"{prefix}{self._seq}"

    def list_wiki_members(self, space_id: str, *, identity: str | None = None) -> list[dict[str, Any]]:
        return list(self.members.get(space_id, []))

    def add_wiki_member(
        self,
        space_id: str,
        *,
        member_type: str,
        member_id: str,
        member_role: str = "admin",
        identity: str = "user",
    ) -> dict[str, Any]:
        self.add_member_calls += 1
        # Mirror live Feishu behavior: appid is stored as a bot openid; duplicate add raises 131008
        stored_id = f"ou_bot_{member_id}" if member_type == "appid" else member_id
        if any(m["member_id"] == stored_id for m in self.members.get(space_id, [])):
            raise init_feishu_db.FeishuError("lark-cli 调用失败（wiki +member-add）：code=131008 | already exist")
        self.members.setdefault(space_id, []).append(
            {"member_id": stored_id, "member_type": "openid", "member_role": member_role}
        )
        return {"ok": True}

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
        self.create_node_calls += 1
        node_token = self._next("node_")
        obj_token = self._next("obj_")
        node = {
            "node_token": node_token,
            "obj_token": obj_token,
            "obj_type": obj_type,
            "title": title,
        }
        self.wiki_children.setdefault(parent_node_token, []).append(node)
        if obj_type == "bitable":
            tbl_id = self._next("tbl_")
            self.tables[obj_token] = [{"id": tbl_id, "name": "数据表"}]
            self.fields[(obj_token, tbl_id)] = [{"id": self._next("fld_"), "name": "文本", "type": "text"}]
            self.records[(obj_token, tbl_id)] = [
                {"record_id": self._next("rec_"), "fields": {"文本": None}} for _ in range(3)
            ]
        return node

    def overwrite_doc_markdown(self, doc_token: str, markdown: str, *, identity: str | None = None) -> dict[str, Any]:
        self.docs[doc_token] = markdown
        return {"ok": True}

    def list_tables(self, base_token: str) -> list[dict[str, Any]]:
        return list(self.tables.get(base_token, []))

    def create_table(self, base_token: str, name: str, fields: list[dict[str, Any]]) -> dict[str, Any]:
        self.create_table_calls += 1
        tbl_id = self._next("tbl_")
        self.tables.setdefault(base_token, []).append({"id": tbl_id, "name": name})
        self.fields[(base_token, tbl_id)] = [
            {"id": self._next("fld_"), "name": f["name"], "type": f["type"]} for f in fields
        ]
        self.records[(base_token, tbl_id)] = []
        return {"table_id": tbl_id, "name": name}

    def update_table(self, base_token: str, table_id: str, name: str) -> dict[str, Any]:
        for t in self.tables.get(base_token, []):
            if t["id"] == table_id:
                t["name"] = name
                return {"id": table_id, "name": name}
        raise AssertionError(f"table not found: {table_id}")

    def list_fields(self, base_token: str, table_id: str) -> list[dict[str, Any]]:
        # Mirror live Feishu behavior where field-list returns fields in non-primary-first order
        return list(reversed(self.fields.get((base_token, table_id), [])))

    def create_field(self, base_token: str, table_id: str, field_def: dict[str, Any]) -> dict[str, Any]:
        fld = {"id": self._next("fld_"), "name": field_def["name"], "type": field_def["type"]}
        self.fields.setdefault((base_token, table_id), []).append(fld)
        return fld

    def update_field(self, base_token: str, table_id: str, field_id: str, field_def: dict[str, Any]) -> dict[str, Any]:
        fields = self.fields.get((base_token, table_id), [])
        for other in fields:
            if other["id"] != field_id and other["name"] == field_def["name"]:
                raise RuntimeError(f"duplicate field name: {field_def['name']}")
        for f in fields:
            if f["id"] == field_id:
                old_name = f["name"]
                f["name"] = field_def["name"]
                f["type"] = field_def["type"]
                for r in self.records.get((base_token, table_id), []):
                    if old_name in r["fields"]:
                        r["fields"][field_def["name"]] = r["fields"].pop(old_name)
                return f
        raise AssertionError(f"field not found: {field_id}")

    def list_records(self, base_token: str, table_id: str, **kwargs) -> list[dict[str, Any]]:
        return [
            {"record_id": r["record_id"], "fields": dict(r["fields"])}
            for r in self.records.get((base_token, table_id), [])
        ]

    def upsert_record(
        self,
        base_token: str,
        table_id: str,
        fields: dict[str, Any],
        *,
        record_id: str | None = None,
    ) -> dict[str, Any]:
        rows = self.records.setdefault((base_token, table_id), [])
        if record_id:
            for r in rows:
                if r["record_id"] == record_id:
                    r["fields"].update(fields)
                    return {"record": {"id": record_id}, "updated": True}
            raise AssertionError(f"record not found: {record_id}")
        rec_id = self._next("rec_")
        rows.append({"record_id": rec_id, "fields": dict(fields)})
        return {"record": {"id": rec_id}, "created": True}

    def delete_records(self, base_token: str, table_id: str, record_ids: list[str]) -> dict[str, Any]:
        key = (base_token, table_id)
        drop = set(record_ids)
        before = len(self.records.get(key, []))
        self.records[key] = [r for r in self.records.get(key, []) if r["record_id"] not in drop]
        return {"deleted": before - len(self.records[key])}


def _initial_cfg() -> dict[str, Any]:
    return {
        "tenant_base_url": "https://fael3z0zfze.feishu.cn",
        "site_base_url": "https://sealos.cn",
        "runtime_identity": "bot",
        "bot_app_id": "cli_a95e23f056ba5cc2",
        "ops_space": {
            "space_id": "7659369499686112212",
            "root_node_token": "HJsFwORW3iDq5RkbL9tcxOj3nff",
            "root_doc_id": "G1A3dmTofoH2sxxNOokcdfEnn4b",
            "positioning_node_token": "Xbkvwg6ZUiX7KKk1B37cGp8Enth",
            "tasks_base": {
                "node_token": "RLtQwW3mBiiIUOkz4xPc6Ccenjf",
                "base_token": "WP0LbayJbar3wAsZ5M3cV9tInhY",
                "jobs_table_id": "tblM588xYVAHylTo",
                "checklist_table_id": "",
            },
            "job_docs_folder_token": "",
            "topics_base": {"node_token": "", "base_token": "", "table_id": ""},
            "truth_folder_token": "",
            "truth_docs": {"decisions_token": "", "facts_token": "", "stories_token": ""},
            "reports_folder_token": "",
        },
        "blog_cms": {
            "space_id": "7715293433165777940",
            "archive_node_token": "X9kCwOYIRiXRSxkngwRcFKkWnve",
            "index_base_token": "TXf0bJ601aulHqsWfducxnmancd",
            "index_table_id": "tbl9SIEo9TQGTqqB",
        },
    }


class TestInitFeishuDb(unittest.TestCase):
    def test_bootstrap_is_idempotent_and_seeds_exact_eight_jobs_and_config(self) -> None:
        client = FakeInitLarkClient()
        cfg = _initial_cfg()

        with tempfile.TemporaryDirectory() as tmp:
            cfg_path = Path(tmp) / "feishu.json"
            first = init_feishu_db.init_feishu_database(
                client,
                copy.deepcopy(cfg),
                save_path=cfg_path,
                today=date(2026, 12, 7),
            )

            # Bot granted once
            self.assertTrue(first["bot_granted"])
            self.assertEqual(client.add_member_calls, 1)

            # 任务总表 renamed, primary column renamed, blank rows removed, exact 8 jobs seeded
            tasks_base = "WP0LbayJbar3wAsZ5M3cV9tInhY"
            jobs_table = next(t for t in client.tables[tasks_base] if t["id"] == "tblM588xYVAHylTo")
            self.assertEqual(jobs_table["name"], "任务总表")
            job_field_names = [f["name"] for f in client.fields[(tasks_base, "tblM588xYVAHylTo")]]
            self.assertEqual(job_field_names[0], "任务ID")
            self.assertEqual(len(job_field_names), 15)

            job_rows = client.records[(tasks_base, "tblM588xYVAHylTo")]
            self.assertEqual(len(job_rows), 8)
            by_id = {r["fields"]["任务ID"]: r["fields"] for r in job_rows}
            self.assertEqual(
                set(by_id.keys()),
                {
                    "patrol",
                    "health-check",
                    "blog-insights-daily",
                    "search-daily",
                    "topic-mining",
                    "content-shift",
                    "blog-auto-publish",
                    "daily-report",
                },
            )
            self.assertEqual(by_id["search-daily"]["启用状态"], "暂停")
            for jid in by_id:
                if jid != "search-daily":
                    self.assertEqual(by_id[jid]["启用状态"], "启用")
                self.assertTrue(by_id[jid]["作业书Token"])
                self.assertTrue(by_id[jid]["作业书文档"].startswith("https://fael3z0zfze.feishu.cn/wiki/"))

            # Every Job doc contains all 7 mandatory spec sections
            for job in seed_content.STARTER_JOBS:
                for heading in (
                    "## 为什么做",
                    "## 怎么做",
                    "## 完成标准",
                    "## 产出",
                    "## 出事怎么办",
                    "## 边界",
                    "## 迭代记录",
                ):
                    self.assertIn(heading, job["doc_markdown"], f"{job['job_id']} missing {heading}")

            # Saved feishu.json has all IDs populated and zero secrets
            saved = json.loads(cfg_path.read_text(encoding="utf-8"))
            ops = saved["ops_space"]
            self.assertTrue(ops["tasks_base"]["checklist_table_id"])
            self.assertTrue(ops["job_docs_folder_token"])
            self.assertTrue(ops["topics_base"]["node_token"])
            self.assertTrue(ops["topics_base"]["base_token"])
            self.assertTrue(ops["topics_base"]["table_id"])
            self.assertTrue(all(ops["truth_docs"].values()))
            self.assertTrue(ops["reports_folder_token"])
            self.assertNotIn("reports_subfolders", ops)
            report_children = client.wiki_children.get(ops["reports_folder_token"], [])
            self.assertEqual([c["title"] for c in report_children], ["2026-12"])

            # 选题与内容管线 has exact 17 columns (including 优先级/来源方向/覆盖组合/审稿与复核记录) and zero blank rows
            t_base = ops["topics_base"]["base_token"]
            t_tbl = ops["topics_base"]["table_id"]
            topic_field_names = [f["name"] for f in client.fields[(t_base, t_tbl)]]
            self.assertEqual(topic_field_names[0], "选题编号")
            self.assertEqual(len(topic_field_names), 17)
            for req_col in ("优先级", "来源方向", "覆盖组合", "审稿与复核记录"):
                self.assertIn(req_col, topic_field_names)
            self.assertEqual(client.records[(t_base, t_tbl)], [])

            # 选题方向库 table inside same topics_base with 12 columns and 9 starter directions
            d_tbl = ops["topics_base"]["directions_table_id"]
            self.assertTrue(d_tbl)
            dir_field_names = [f["name"] for f in client.fields[(t_base, d_tbl)]]
            self.assertEqual(dir_field_names[0], "方向编号")
            self.assertEqual(len(dir_field_names), 12)
            seeded_dirs = {r["fields"]["方向编号"]: r["fields"] for r in client.records[(t_base, d_tbl)]}
            self.assertEqual(len(seeded_dirs), 9)
            self.assertEqual(seeded_dirs["DIR-001"]["优先级"], "P0")
            self.assertEqual(seeded_dirs["DIR-006"]["优先级"], "P0")
            self.assertEqual(seeded_dirs["DIR-008"]["优先级"], "P0")

            # Simulate user editing a direction and enabling search-daily before second run
            for r in client.records[(t_base, d_tbl)]:
                if r["fields"]["方向编号"] == "DIR-001":
                    r["fields"]["状态"] = "暂停"
            for r in client.records[(tasks_base, "tblM588xYVAHylTo")]:
                if r["fields"]["任务ID"] == "search-daily":
                    r["fields"]["启用状态"] = "启用"

            # Second run must create ZERO duplicate members, nodes, tables, jobs, or directions, and preserve user edits
            nodes_before = client.create_node_calls
            tables_before = client.create_table_calls
            second = init_feishu_db.init_feishu_database(
                client,
                copy.deepcopy(saved),
                save_path=cfg_path,
                today=date(2026, 12, 7),
            )
            self.assertFalse(second["bot_granted"])
            self.assertEqual(len(client.members["7659369499686112212"]), 2)
            self.assertEqual(client.create_node_calls, nodes_before)
            self.assertEqual(client.create_table_calls, tables_before)
            self.assertEqual(second["jobs_created"], 0)
            self.assertEqual(second["directions_created"], 0)
            self.assertEqual(len(client.records[(t_base, d_tbl)]), 9)
            recheck_dirs = {r["fields"]["方向编号"]: r["fields"] for r in client.records[(t_base, d_tbl)]}
            self.assertEqual(recheck_dirs["DIR-001"]["状态"], "暂停")
            self.assertEqual(len(client.records[(tasks_base, "tblM588xYVAHylTo")]), 8)
            recheck = {r["fields"]["任务ID"]: r["fields"] for r in client.records[(tasks_base, "tblM588xYVAHylTo")]}
            self.assertEqual(recheck["search-daily"]["启用状态"], "启用")

    def test_init_preserves_partial_human_rows_and_skips_redundant_markdown_url_writes(self) -> None:
        client = FakeInitLarkClient()
        cfg = _initial_cfg()

        with tempfile.TemporaryDirectory() as tmp:
            cfg_path = Path(tmp) / "feishu.json"
            first = init_feishu_db.init_feishu_database(
                client,
                copy.deepcopy(cfg),
                save_path=cfg_path,
                today=date(2026, 12, 7),
            )
            saved = first["config"]
            tasks_base = "WP0LbayJbar3wAsZ5M3cV9tInhY"
            t_base = saved["ops_space"]["topics_base"]["base_token"]
            t_tbl = saved["ops_space"]["topics_base"]["table_id"]

            # Simulate live Feishu returning URL cells as Markdown [url](url)
            for row in client.records[(tasks_base, "tblM588xYVAHylTo")]:
                url = row["fields"]["作业书文档"]
                row["fields"]["作业书文档"] = f"[{url}]({url})"

            # Add one human WIP row (missing primary 选题编号, non-empty 选题标题) and one truly blank row
            client.records[(t_base, t_tbl)].append(
                {"record_id": "recHumanWip", "fields": {"选题编号": None, "选题标题": "人工草稿选题"}}
            )
            client.records[(t_base, t_tbl)].append(
                {"record_id": "recAllBlank", "fields": {"选题编号": None, "选题标题": ""}}
            )

            upserts_on_jobs: list[dict[str, Any]] = []
            orig_upsert = client.upsert_record

            def spy_upsert(base_token, table_id, fields, *, record_id=None):
                if (base_token, table_id) == (tasks_base, "tblM588xYVAHylTo"):
                    upserts_on_jobs.append(dict(fields))
                return orig_upsert(base_token, table_id, fields, record_id=record_id)

            client.upsert_record = spy_upsert  # type: ignore[method-assign]

            init_feishu_db.init_feishu_database(client, copy.deepcopy(saved), save_path=cfg_path)

            # Must perform ZERO redundant upserts when URL only differs by Markdown wrapper
            self.assertEqual(upserts_on_jobs, [])

            # Must delete truly empty placeholder row but PRESERVE human WIP row
            remaining_ids = [r["record_id"] for r in client.records[(t_base, t_tbl)]]
            self.assertIn("recHumanWip", remaining_ids)
            self.assertNotIn("recAllBlank", remaining_ids)


if __name__ == "__main__":
    unittest.main()
