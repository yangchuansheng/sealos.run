from __future__ import annotations

import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import sys

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import feishu_ops
import locks


def _cp(stdout: str = "", stderr: str = "", returncode: int = 0) -> subprocess.CompletedProcess[str]:
    return subprocess.CompletedProcess(args=["lark-cli"], returncode=returncode, stdout=stdout, stderr=stderr)


class TestLocksAndState(unittest.TestCase):
    def test_nonblocking_lock_raises_when_already_held(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"
            with locks.file_lock("slot-test", blocking=False, locks_dir=locks_dir):
                with self.assertRaises(locks.LockBusyError):
                    with locks.file_lock("slot-test", blocking=False, locks_dir=locks_dir):
                        pass

    def test_ops_state_roundtrip_atomic(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            state_path = Path(tmp) / "ops-state.json"
            self.assertEqual(locks.load_ops_state(state_path), {})
            payload = {"failures": {"topic-mining": {"date": "2026-12-07", "count": 2}}}
            locks.save_ops_state(payload, state_path)
            self.assertEqual(locks.load_ops_state(state_path), payload)

    def test_mutate_ops_state_serializes_concurrent_updates(self) -> None:
        import threading
        import time

        with tempfile.TemporaryDirectory() as tmp:
            state_path = Path(tmp) / "ops-state.json"
            locks_dir = Path(tmp) / ".locks"
            errors: list[BaseException] = []

            def worker(idx: int) -> None:
                try:
                    def _mut(state: dict[str, object]) -> None:
                        time.sleep(0.02)
                        seen = state.setdefault("seen", [])
                        assert isinstance(seen, list)
                        seen.append(idx)

                    locks.mutate_ops_state(_mut, path=state_path, locks_dir=locks_dir)
                except BaseException as exc:  # pragma: no cover
                    errors.append(exc)

            threads = [threading.Thread(target=worker, args=(i,)) for i in range(6)]
            for t in threads:
                t.start()
            for t in threads:
                t.join()

            self.assertEqual(errors, [])
            final = locks.load_ops_state(state_path)
            self.assertEqual(sorted(final.get("seen", [])), list(range(6)))
            self.assertTrue((locks_dir / "ops-state.lock").exists())

    def test_cell_url_unwraps_feishu_markdown_links(self) -> None:
        self.assertEqual(
            feishu_ops.cell_url("[https://fael3z0zfze.feishu.cn/wiki/abc](https://fael3z0zfze.feishu.cn/wiki/abc)"),
            "https://fael3z0zfze.feishu.cn/wiki/abc",
        )
        self.assertEqual(
            feishu_ops.cell_url("[任务书](https://fael3z0zfze.feishu.cn/wiki/xyz)"),
            "https://fael3z0zfze.feishu.cn/wiki/xyz",
        )
        self.assertEqual(
            feishu_ops.cell_url({"link": "https://sealos.cn/blog/test", "text": "博客"}),
            "https://sealos.cn/blog/test",
        )
        self.assertEqual(feishu_ops.cell_url("https://sealos.cn/blog"), "https://sealos.cn/blog")
        self.assertEqual(feishu_ops.cell_url(None), "")


class TestLarkClient(unittest.TestCase):
    def test_list_records_paginates_and_normalizes_columns(self) -> None:
        page1 = json.dumps(
            {
                "ok": True,
                "identity": "bot",
                "data": {
                    "fields": ["任务ID", "启用状态"],
                    "record_id_list": ["rec1", "rec2"],
                    "data": [["patrol", "启用"], ["search-daily", "暂停"]],
                    "has_more": True,
                },
            }
        )
        page2 = json.dumps(
            {
                "ok": True,
                "identity": "bot",
                "data": {
                    "fields": ["任务ID", "启用状态"],
                    "record_id_list": ["rec3"],
                    "data": [["daily-report", "启用"]],
                    "has_more": False,
                },
            }
        )
        calls: list[list[str]] = []

        def fake_runner(cmd: list[str], **kwargs) -> subprocess.CompletedProcess[str]:
            calls.append(cmd)
            return _cp(stdout=page1 if len(calls) == 1 else page2)

        client = feishu_ops.LarkClient(identity="bot", runner=fake_runner)
        rows = client.list_records("base123", "tbl123")
        self.assertEqual(len(rows), 3)
        self.assertEqual(rows[0], {"record_id": "rec1", "fields": {"任务ID": "patrol", "启用状态": "启用"}})
        self.assertEqual(rows[2], {"record_id": "rec3", "fields": {"任务ID": "daily-report", "启用状态": "启用"}})
        self.assertIn("--offset", calls[1])
        offset_idx = calls[1].index("--offset")
        self.assertEqual(calls[1][offset_idx + 1], "2")

    def test_list_records_handles_empty_table(self) -> None:
        empty = json.dumps(
            {
                "ok": True,
                "identity": "bot",
                "data": {
                    "fields": ["任务ID"],
                    "record_id_list": [],
                    "data": [],
                    "has_more": False,
                },
            }
        )
        client = feishu_ops.LarkClient(identity="bot", runner=lambda cmd, **kw: _cp(stdout=empty))
        self.assertEqual(client.list_records("base123", "tbl123"), [])

    def test_run_fails_closed_on_ok_false_nonzero_and_bad_json(self) -> None:
        c_false = feishu_ops.LarkClient(
            identity="bot",
            runner=lambda cmd, **kw: _cp(stdout=json.dumps({"ok": False, "error": {"code": 91403, "message": "denied"}})),
        )
        with self.assertRaises(feishu_ops.FeishuError) as ctx:
            c_false.run(["base", "+table-list", "--base-token", "b1"])
        self.assertIn("91403", str(ctx.exception))

        c_nonzero = feishu_ops.LarkClient(
            identity="bot",
            runner=lambda cmd, **kw: _cp(returncode=1, stderr='{"ok":false,"error":{"message":"boom"}}'),
        )
        with self.assertRaises(feishu_ops.FeishuError):
            c_nonzero.run(["base", "+table-list", "--base-token", "b1"])

        c_badjson = feishu_ops.LarkClient(
            identity="bot",
            runner=lambda cmd, **kw: _cp(stdout="not-json"),
        )
        with self.assertRaises(feishu_ops.FeishuError):
            c_badjson.run(["base", "+table-list", "--base-token", "b1"])

    def test_upsert_record_acquires_table_lock_and_passes_json(self) -> None:
        captured: dict[str, object] = {}

        def fake_runner(cmd: list[str], **kwargs) -> subprocess.CompletedProcess[str]:
            captured["cmd"] = cmd
            return _cp(stdout=json.dumps({"ok": True, "data": {"record": {"id": "rec99"}, "created": True}}))

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"
            client = feishu_ops.LarkClient(identity="bot", runner=fake_runner, locks_dir=locks_dir)
            res = client.upsert_record("base1", "tbl1", {"任务ID": "patrol"})
            self.assertEqual(res["record"]["id"], "rec99")
            self.assertIn("--as", captured["cmd"])
            self.assertIn("bot", captured["cmd"])
            self.assertTrue((locks_dir / "feishu-table-tbl1.lock").exists())

    def test_overwrite_doc_markdown_passes_content_via_stdin(self) -> None:
        captured: dict[str, object] = {}

        def fake_runner(cmd: list[str], **kwargs) -> subprocess.CompletedProcess[str]:
            captured["cmd"] = cmd
            captured["input"] = kwargs.get("input")
            return _cp(stdout=json.dumps({"ok": True, "data": {"revision_id": 2}}))

        client = feishu_ops.LarkClient(identity="bot", runner=fake_runner)
        client.overwrite_doc_markdown("doc123", "## 为什么做\n测试正文\n")
        self.assertIn("--content", captured["cmd"])
        self.assertEqual(captured["cmd"][captured["cmd"].index("--content") + 1], "-")
        self.assertEqual(captured["input"], "## 为什么做\n测试正文\n")

    def test_run_handles_leading_cli_status_banner_before_json(self) -> None:
        banner = 'Found 2 wiki space member(s)\n{"ok": true, "identity": "user", "data": {"members": [{"member_id": "ou_1"}]}}\n'
        client = feishu_ops.LarkClient(identity="user", runner=lambda cmd, **kw: _cp(stdout=banner))
        members = client.list_wiki_members("7659369499686112212")
        self.assertEqual(members, [{"member_id": "ou_1"}])


if __name__ == "__main__":
    unittest.main()
