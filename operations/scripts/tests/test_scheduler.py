from __future__ import annotations

import json
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import checklist
import job_done
import locks
import ops_inventory


class FakeLarkClient:
    def __init__(self, tables: dict[tuple[str, str], list[dict[str, Any]]] | None = None) -> None:
        self.tables: dict[tuple[str, str], list[dict[str, Any]]] = tables or {}
        self.docs: dict[str, str] = {}
        self.next_id = 100

    def list_records(self, base_token: str, table_id: str, **kwargs) -> list[dict[str, Any]]:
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
        rows = self.tables.setdefault((base_token, table_id), [])
        if record_id:
            for row in rows:
                if row["record_id"] == record_id:
                    row["fields"].update(fields)
                    return {"record": {"id": record_id}, "updated": True}
            raise AssertionError(f"record_id not found: {record_id}")
        self.next_id += 1
        new_id = f"rec{self.next_id}"
        rows.append({"record_id": new_id, "fields": dict(fields)})
        return {"record": {"id": new_id}, "created": True}

    def delete_records(self, base_token: str, table_id: str, record_ids: list[str]) -> dict[str, Any]:
        key = (base_token, table_id)
        before = len(self.tables.get(key, []))
        self.tables[key] = [r for r in self.tables.get(key, []) if r["record_id"] not in set(record_ids)]
        return {"deleted": before - len(self.tables[key])}

    def fetch_doc_markdown(self, doc_token: str, **kwargs) -> str:
        return self.docs[doc_token]


def _sample_cfg() -> dict[str, Any]:
    return {
        "tenant_base_url": "https://fael3z0zfze.feishu.cn",
        "ops_space": {
            "tasks_base": {
                "base_token": "B_TASKS",
                "jobs_table_id": "T_JOBS",
                "checklist_table_id": "T_CHECK",
            },
            "topics_base": {
                "base_token": "B_TOPICS",
                "table_id": "T_TOPICS",
            },
        },
    }


def _sample_jobs() -> list[dict[str, Any]]:
    return [
        {
            "record_id": "rj1",
            "fields": {
                "任务ID": "blog-insights-daily",
                "任务名称": "站内博客数据",
                "启用状态": "启用",
                "频率": "daily",
                "执行时间": '"08:00"',
                "所属班次": "scheduled:sealos-ops-morning",
                "作业书Token": "doc_insights",
                "作业书文档": "https://fael3z0zfze.feishu.cn/wiki/doc_insights",
            },
        },
        {
            "record_id": "rj2",
            "fields": {
                "任务ID": "search-daily",
                "任务名称": "搜索数据拉取",
                "启用状态": "暂停",
                "频率": "daily",
                "执行时间": "08:05",
                "所属班次": "scheduled:sealos-ops-morning",
            },
        },
        {
            "record_id": "rj3",
            "fields": {
                "任务ID": "content-shift",
                "任务名称": "写手班",
                "启用状态": "启用",
                "频率": "daily",
                "执行时间": "14:00, 每3小时",
                "所属班次": "scheduled:sealos-blog-writer",
                "超时分钟": 180,
                "作业书Token": "doc_writer",
                "作业书文档": "https://fael3z0zfze.feishu.cn/wiki/doc_writer",
            },
        },
        {
            "record_id": "rj4",
            "fields": {
                "任务ID": "patrol",
                "任务名称": "全量盘点",
                "启用状态": "启用",
                "频率": "continuous",
                "执行时间": "每10分钟",
                "所属班次": "patrol",
            },
        },
        {
            "record_id": "rj5",
            "fields": {
                "任务ID": "weekly-audit",
                "任务名称": "周度审计",
                "启用状态": "启用",
                "频率": "weekly",
                "执行时间": "mon 10:30",
                "所属班次": "scheduled:sealos-ops-midday",
            },
        },
    ]


class TestChecklist(unittest.TestCase):
    def test_parse_slots_strips_quotes_warns_on_malformed_skips_paused_and_continuous(self) -> None:
        monday = date(2026, 12, 7)  # 2026-12-07 is Monday
        jobs = _sample_jobs()
        slots0, warn0 = checklist.parse_slots(jobs[0]["fields"], monday)
        self.assertEqual(slots0, ["08:00"])
        self.assertEqual(warn0, [])

        slots1, warn1 = checklist.parse_slots(jobs[1]["fields"], monday)
        self.assertEqual(slots1, [])

        slots2, warn2 = checklist.parse_slots(jobs[2]["fields"], monday)
        self.assertEqual(slots2, ["14:00"])
        self.assertEqual(len(warn2), 1)
        self.assertIn("每3小时", warn2[0])

        slots3, warn3 = checklist.parse_slots(jobs[3]["fields"], monday)
        self.assertEqual(slots3, [])
        self.assertEqual(warn3, [])

        slots4, warn4 = checklist.parse_slots(jobs[4]["fields"], monday)
        self.assertEqual(slots4, ["10:30"])
        self.assertEqual(checklist.parse_slots(jobs[4]["fields"], date(2026, 12, 8))[0], [])

    def test_ensure_checklist_idempotent_and_owner_lead_window(self) -> None:
        day = date(2026, 12, 7)
        client = FakeLarkClient({("B_TASKS", "T_JOBS"): _sample_jobs(), ("B_TASKS", "T_CHECK"): []})
        cfg = _sample_cfg()

        r1 = checklist.ensure_daily_checklist(client, cfg, day, today=day)
        self.assertEqual(r1["created"], 3)  # blog-insights-daily@08:00, content-shift@14:00, weekly-audit@10:30
        self.assertEqual(len(r1["warnings"]), 1)

        r2 = checklist.ensure_daily_checklist(client, cfg, day, today=day)
        self.assertEqual(r2["created"], 0)
        self.assertEqual(len(client.tables[("B_TASKS", "T_CHECK")]), 3)

        # At 07:50 (10m before 08:00), 15m lead window picks up 08:00 but not 14:00
        due = checklist.due_slots_for_owner(r2["rows"], "scheduled:sealos-ops-morning", "07:50", lead_min=15)
        self.assertEqual([d["fields"]["任务ID"] for d in due], ["blog-insights-daily"])

        not_due = checklist.due_slots_for_owner(r2["rows"], "scheduled:sealos-blog-writer", "13:40", lead_min=15)
        self.assertEqual(not_due, [])

    def test_refresh_rejects_past_date_and_dropping_active_slots(self) -> None:
        today = date(2026, 12, 7)
        yesterday = date(2026, 12, 6)
        client = FakeLarkClient({("B_TASKS", "T_JOBS"): _sample_jobs(), ("B_TASKS", "T_CHECK"): []})
        cfg = _sample_cfg()

        with self.assertRaises(checklist.ChecklistError):
            checklist.ensure_daily_checklist(client, cfg, yesterday, refresh=True, today=today)

        checklist.ensure_daily_checklist(client, cfg, today, today=today)
        # Mark blog-insights-daily@08:00 as 已完成, then change its schedule to 09:00
        for row in client.tables[("B_TASKS", "T_CHECK")]:
            if row["fields"]["任务ID"] == "blog-insights-daily":
                row["fields"]["状态"] = "已完成"
        client.tables[("B_TASKS", "T_JOBS")][0]["fields"]["执行时间"] = "09:00"

        with self.assertRaises(checklist.ChecklistError) as ctx:
            checklist.ensure_daily_checklist(client, cfg, today, refresh=True, today=today)
        self.assertIn("blog-insights-daily@08:00", str(ctx.exception))

    def test_parse_slots_handles_per_token_quoted_times(self) -> None:
        monday = date(2026, 12, 7)
        job_fields = {
            "任务ID": "multi-slot",
            "启用状态": "启用",
            "频率": "daily",
            "执行时间": '"08:00","14:00"',
        }
        slots, warnings = checklist.parse_slots(job_fields, monday)
        self.assertEqual(slots, ["08:00", "14:00"])
        self.assertEqual(warnings, [])

        # Whole-string quoted comma-separated list still works
        job_fields_whole = dict(job_fields, **{"执行时间": '"09:00, 15:00"'})
        slots2, warnings2 = checklist.parse_slots(job_fields_whole, monday)
        self.assertEqual(slots2, ["09:00", "15:00"])
        self.assertEqual(warnings2, [])

    def test_ensure_checklist_serializes_concurrent_calls_and_unwraps_markdown_url(self) -> None:
        import threading
        import time

        day = date(2026, 12, 7)
        jobs = _sample_jobs()
        jobs[0]["fields"]["作业书文档"] = (
            "[https://fael3z0zfze.feishu.cn/wiki/doc_insights]"
            "(https://fael3z0zfze.feishu.cn/wiki/doc_insights)"
        )
        client = FakeLarkClient({("B_TASKS", "T_JOBS"): jobs, ("B_TASKS", "T_CHECK"): []})
        cfg = _sample_cfg()

        orig_list = client.list_records

        def slow_list(base_token: str, table_id: str, **kwargs):
            if table_id == "T_CHECK":
                time.sleep(0.03)
            return orig_list(base_token, table_id, **kwargs)

        client.list_records = slow_list  # type: ignore[method-assign]

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"
            results: list[dict[str, Any]] = []
            errors: list[BaseException] = []

            def run_once() -> None:
                try:
                    results.append(
                        checklist.ensure_daily_checklist(client, cfg, day, today=day, locks_dir=locks_dir)
                    )
                except BaseException as exc:  # pragma: no cover
                    errors.append(exc)

            t1 = threading.Thread(target=run_once)
            t2 = threading.Thread(target=run_once)
            t1.start()
            t2.start()
            t1.join()
            t2.join()

            self.assertEqual(errors, [])
            self.assertEqual(sum(r["created"] for r in results), 3)
            self.assertEqual(len(client.tables[("B_TASKS", "T_CHECK")]), 3)
            self.assertTrue((locks_dir / "checklist-2026-12-07.lock").exists())

            insights_row = next(
                r for r in client.tables[("B_TASKS", "T_CHECK")] if r["fields"]["任务ID"] == "blog-insights-daily"
            )
            self.assertEqual(
                insights_row["fields"]["作业书链接"],
                "https://fael3z0zfze.feishu.cn/wiki/doc_insights",
            )


class TestJobDoneAndLocks(unittest.TestCase):
    def test_start_done_fail_updates_both_tables_and_blocks_double_claim(self) -> None:
        day = date(2026, 12, 7)
        client = FakeLarkClient({("B_TASKS", "T_JOBS"): _sample_jobs(), ("B_TASKS", "T_CHECK"): []})
        cfg = _sample_cfg()
        checklist.ensure_daily_checklist(client, cfg, day, today=day)

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"
            state_path = Path(tmp) / "ops-state.json"

            # Hold slot lock externally -> start must fail closed with LockBusyError
            with locks.file_lock("slot-2026-12-07-blog-insights-daily-0800", blocking=False, locks_dir=locks_dir):
                with self.assertRaises(locks.LockBusyError):
                    job_done.update_slot(
                        client,
                        cfg,
                        "blog-insights-daily@08:00",
                        mode="start",
                        note="",
                        day=day,
                        now_hhmm="08:01",
                        locks_dir=locks_dir,
                        state_path=state_path,
                    )

            # Normal start -> done
            job_done.update_slot(
                client,
                cfg,
                "blog-insights-daily@08:00",
                mode="start",
                note="",
                day=day,
                now_hhmm="08:01",
                locks_dir=locks_dir,
                state_path=state_path,
            )
            # Second start on already-running slot fails closed
            with self.assertRaises(job_done.JobDoneError):
                job_done.update_slot(
                    client,
                    cfg,
                    "blog-insights-daily@08:00",
                    mode="start",
                    note="",
                    day=day,
                    now_hhmm="08:02",
                    locks_dir=locks_dir,
                    state_path=state_path,
                )

            job_done.update_slot(
                client,
                cfg,
                "blog-insights-daily@08:00",
                mode="done",
                note="已写入 snapshots",
                day=day,
                now_hhmm="08:03",
                locks_dir=locks_dir,
                state_path=state_path,
            )
            job_row = client.tables[("B_TASKS", "T_JOBS")][0]["fields"]
            self.assertEqual(job_row["最近状态"], "成功")
            self.assertIn("已写入 snapshots", job_row["最近结果摘要"])

            # Fail increments consecutive failure breaker count
            job_done.update_slot(
                client,
                cfg,
                "content-shift@14:00",
                mode="fail",
                note="429 rate limit",
                day=day,
                now_hhmm="14:05",
                locks_dir=locks_dir,
                state_path=state_path,
            )
            state = locks.load_ops_state(state_path)
            self.assertEqual(state["failures"]["content-shift"]["count"], 1)

    def test_job_done_cli_exit_codes_for_lock_busy_and_state_mismatch(self) -> None:
        from unittest import mock

        day = date(2026, 12, 7)
        client = FakeLarkClient({("B_TASKS", "T_JOBS"): _sample_jobs(), ("B_TASKS", "T_CHECK"): []})
        cfg = _sample_cfg()
        checklist.ensure_daily_checklist(client, cfg, day, today=day)

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"
            state_path = Path(tmp) / "ops-state.json"

            with mock.patch.object(job_done, "load_config", return_value=cfg), \
                mock.patch.object(job_done, "LarkClient", return_value=client), \
                mock.patch.object(job_done, "LOCKS_DIR", locks_dir), \
                mock.patch.object(job_done, "STATE_PATH", state_path), \
                mock.patch.object(job_done, "now_bj", return_value=datetime(2026, 12, 7, 8, 5)):
                # Held lock -> CLI exit code 75
                with locks.file_lock("slot-2026-12-07-blog-insights-daily-0800", blocking=False, locks_dir=locks_dir):
                    rc_busy = job_done.main(["--start", "blog-insights-daily@08:00"])
                self.assertEqual(rc_busy, 75)

                # First start succeeds -> 0
                rc_ok = job_done.main(["--start", "blog-insights-daily@08:00"])
                self.assertEqual(rc_ok, 0)

                # Second start on 进行中 -> CLI exit code 2
                rc_mismatch = job_done.main(["--start", "blog-insights-daily@08:00"])
                self.assertEqual(rc_mismatch, 2)


class TestTopicClaim(unittest.TestCase):
    def test_topic_claim_acquires_lock_verifies_briefed_and_exits_distinctly(self) -> None:
        from unittest import mock
        import topic_claim

        cfg = _sample_cfg()
        client = FakeLarkClient(
            {
                ("B_TOPICS", "T_TOPICS"): [
                    {
                        "record_id": "rt1",
                        "fields": {
                            "选题编号": "SL-001",
                            "选题标题": "Sealos 部署 PostgreSQL",
                            "目标Slug": "sealos-pg",
                            "博客分类": "数据库管理",
                            "目标关键词": "Sealos PostgreSQL",
                            "管线状态": "briefed",
                        },
                    },
                    {
                        "record_id": "rt2",
                        "fields": {
                            "选题编号": "SL-002",
                            "选题标题": "Sealos 部署 Redis",
                            "目标Slug": "sealos-redis",
                            "博客分类": "数据库管理",
                            "目标关键词": "Sealos Redis",
                            "管线状态": "写作中",
                        },
                    },
                ]
            }
        )

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"

            # External lock held -> explicit claim returns 75 via CLI and raises LockBusyError
            with locks.file_lock("topic-SL-001", blocking=False, locks_dir=locks_dir):
                with self.assertRaises(locks.LockBusyError):
                    topic_claim.claim_topic(client, cfg, topic_id="SL-001", locks_dir=locks_dir, day=date(2026, 12, 7))
                with mock.patch.object(topic_claim, "load_config", return_value=cfg), \
                    mock.patch.object(topic_claim, "LarkClient", return_value=client), \
                    mock.patch.object(topic_claim, "LOCKS_DIR", locks_dir):
                    self.assertEqual(topic_claim.main(["--topic-id", "SL-001"]), 75)

            # Successful auto-claim flips SL-001 to 写作中
            res = topic_claim.claim_topic(client, cfg, locks_dir=locks_dir, day=date(2026, 12, 7))
            self.assertEqual(res["topic_id"], "SL-001")
            self.assertEqual(res["status"], "写作中")
            self.assertEqual(client.tables[("B_TOPICS", "T_TOPICS")][0]["fields"]["管线状态"], "写作中")
            self.assertEqual(client.tables[("B_TOPICS", "T_TOPICS")][0]["fields"]["更新日期"], "2026-12-07")

            # Re-claiming SL-001 or claiming when no briefed remain -> TopicClaimError / CLI exit 2
            with self.assertRaises(topic_claim.TopicClaimError):
                topic_claim.claim_topic(client, cfg, topic_id="SL-001", locks_dir=locks_dir, day=date(2026, 12, 7))
            with mock.patch.object(topic_claim, "load_config", return_value=cfg), \
                mock.patch.object(topic_claim, "LarkClient", return_value=client), \
                mock.patch.object(topic_claim, "LOCKS_DIR", locks_dir):
                self.assertEqual(topic_claim.main([]), 2)

    def test_topic_claim_prioritizes_p0_before_lower_priorities_and_filters_by_direction(self) -> None:
        import topic_claim

        cfg = _sample_cfg()
        client = FakeLarkClient(
            {
                ("B_TOPICS", "T_TOPICS"): [
                    {
                        "record_id": "rt1",
                        "fields": {
                            "选题编号": "SL-002",
                            "选题标题": "常规优化",
                            "目标Slug": "normal-opt",
                            "博客分类": "性能优化",
                            "目标关键词": "性能优化",
                            "优先级": "P1",
                            "来源方向": "DIR-005",
                            "覆盖组合": "PostgreSQL | 性能与配额调优",
                            "管线状态": "briefed",
                        },
                    },
                    {
                        "record_id": "rt2",
                        "fields": {
                            "选题编号": "SL-010",
                            "选题标题": "Zeabur 迁移 n8n",
                            "目标Slug": "zeabur-migrate-n8n",
                            "博客分类": "DevOps 实践",
                            "目标关键词": "Zeabur 迁移 n8n",
                            "优先级": "P0",
                            "来源方向": "DIR-001",
                            "覆盖组合": "n8n | 迁移教程",
                            "管线状态": "briefed",
                        },
                    },
                    {
                        "record_id": "rt3",
                        "fields": {
                            "选题编号": "SL-003",
                            "选题标题": "无优先级旧卡",
                            "目标Slug": "legacy-card",
                            "博客分类": "故障排查",
                            "目标关键词": "故障排查",
                            "来源方向": "DIR-002",
                            "管线状态": "briefed",
                        },
                    },
                ]
            }
        )

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"
            # Auto-claim must pick P0 SL-010 even though SL-002 has a smaller ID
            first = topic_claim.claim_topic(client, cfg, locks_dir=locks_dir, day=date(2026, 12, 7))
            self.assertEqual(first["topic_id"], "SL-010")
            self.assertEqual(first["priority"], "P0")
            self.assertEqual(first["direction_id"], "DIR-001")
            self.assertEqual(first["covered_combos"], "n8n | 迁移教程")

            # Filtering by --direction DIR-002 must claim SL-003 despite SL-002 having higher priority P1
            second = topic_claim.claim_topic(
                client, cfg, direction_id="DIR-002", locks_dir=locks_dir, day=date(2026, 12, 7)
            )
            self.assertEqual(second["topic_id"], "SL-003")
            self.assertEqual(second["direction_id"], "DIR-002")


class TestOpsInventory(unittest.TestCase):
    def test_inventory_exit_codes_overdue_stuck_health_and_breaker(self) -> None:
        day = date(2026, 12, 7)
        now = datetime(2026, 12, 7, 11, 0)
        client = FakeLarkClient(
            {
                ("B_TASKS", "T_JOBS"): _sample_jobs(),
                ("B_TASKS", "T_CHECK"): [],
                ("B_TOPICS", "T_TOPICS"): [
                    {"record_id": "rt1", "fields": {"选题编号": "SL-001", "管线状态": "briefed"}},
                    {"record_id": "rt2", "fields": {"选题编号": "SL-002", "管线状态": "阻塞"}},
                ],
            }
        )
        cfg = _sample_cfg()
        checklist.ensure_daily_checklist(client, cfg, day, today=day)

        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp)
            health_path = data_dir / "health" / "latest.json"
            health_path.parent.mkdir(parents=True)
            health_path.write_text(
                json.dumps({"checked_at": (now - timedelta(minutes=75)).isoformat(), "ok": True}),
                encoding="utf-8",
            )
            state_path = data_dir / "ops-state.json"
            locks.save_ops_state(
                {"failures": {"blog-insights-daily": {"date": "2026-12-07", "count": 2}}},
                state_path,
            )

            # Mark weekly-audit@10:30 as 进行中 since 08:30 (stuck > 90m)
            for row in client.tables[("B_TASKS", "T_CHECK")]:
                if row["fields"]["任务ID"] == "weekly-audit":
                    row["fields"]["状态"] = "进行中"
                    row["fields"]["开始时间"] = "08:30"

            report = ops_inventory.collect_inventory(
                client,
                cfg,
                now=now,
                health_path=health_path,
                insights_dir=data_dir / "insights",
                state_path=state_path,
            )
            self.assertEqual(report["exit_code"], 10)
            action_kinds = {a["kind"] for a in report["actions"]}
            self.assertIn("circuit_broken", action_kinds)  # blog-insights-daily overdue + 2 failures -> breaker
            self.assertIn("stuck", action_kinds)
            self.assertIn("health_stale", action_kinds)
            self.assertEqual(report["pipeline_counts"]["briefed"], 1)

            # Now resolve all issues (including clearing breaker state as job_done done does) -> exit_code 0
            for row in client.tables[("B_TASKS", "T_CHECK")]:
                if row["fields"]["任务ID"] in ("blog-insights-daily", "weekly-audit"):
                    row["fields"]["状态"] = "已完成"
            locks.save_ops_state({"failures": {}}, state_path)
            health_path.write_text(
                json.dumps({"checked_at": (now - timedelta(minutes=10)).isoformat(), "ok": True}),
                encoding="utf-8",
            )
            report_ok = ops_inventory.collect_inventory(
                client,
                cfg,
                now=now,
                health_path=health_path,
                insights_dir=data_dir / "insights",
                state_path=state_path,
            )
            self.assertEqual(report_ok["exit_code"], 0)
            self.assertEqual(report_ok["actions"], [])

    def test_inventory_surfaces_tripped_breaker_with_zero_pending_slots_and_converts_utc_to_bj(self) -> None:
        import health_check

        day = date(2026, 12, 7)
        now = datetime(2026, 12, 7, 11, 0)  # 11:00 Beijing time (UTC+8)
        client = FakeLarkClient(
            {
                ("B_TASKS", "T_JOBS"): _sample_jobs(),
                ("B_TASKS", "T_CHECK"): [],
                ("B_TOPICS", "T_TOPICS"): [],
            }
        )
        cfg = _sample_cfg()
        checklist.ensure_daily_checklist(client, cfg, day, today=day)
        # All earlier slots marked 异常 or 已完成 -> zero pending 未开始 overdue slots
        for row in client.tables[("B_TASKS", "T_CHECK")]:
            if row["fields"]["任务ID"] == "blog-insights-daily":
                row["fields"]["状态"] = "异常"
            elif row["fields"]["任务ID"] == "weekly-audit":
                row["fields"]["状态"] = "已完成"

        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp)
            health_dir = data_dir / "health"
            health_path = health_dir / "latest.json"
            state_path = data_dir / "ops-state.json"

            # Verify health_check writes latest.json cleanly via atomic replace
            with mock_replace_spy(health_check) as replaced:
                report_hc = health_check.run_health_check(
                    client,
                    cfg,
                    http_checker=lambda u: {"url": u, "ok": True, "status": 200},
                    health_dir=health_dir,
                    latest_path=health_path,
                )
            self.assertTrue(report_hc["ok"])
            self.assertTrue(replaced["called"])
            self.assertEqual(list(health_dir.glob("*.tmp")), [])

            # Write a UTC ISO timestamp: 2026-12-07T02:50:00Z == 2026-12-07 10:50 BJ (age 10 min)
            health_path.write_text(
                json.dumps({"checked_at": "2026-12-07T02:50:00Z", "ok": True}),
                encoding="utf-8",
            )
            locks.save_ops_state(
                {"failures": {"blog-insights-daily": {"date": "2026-12-07", "count": 2, "last_error": "HTTP 503"}}},
                state_path,
            )

            # Force UTC TZ in process logic check via mocked local tz if needed:
            # Verify age_min is 10 minutes (BJ_TZ), and circuit_broken still surfaces with 0 pending slots
            report = ops_inventory.collect_inventory(
                client,
                cfg,
                now=now,
                health_path=health_path,
                insights_dir=data_dir / "insights",
                state_path=state_path,
            )
            self.assertEqual(report["health"]["age_min"], 10)
            self.assertEqual(report["exit_code"], 10)
            breaker_actions = [a for a in report["actions"] if a["kind"] == "circuit_broken"]
            self.assertEqual(len(breaker_actions), 1)
            self.assertEqual(breaker_actions[0]["job_id"], "blog-insights-daily")


class mock_replace_spy:
    def __init__(self, _mod: Any) -> None:
        self._orig = None
        self.info = {"called": False}

    def __enter__(self) -> dict[str, bool]:
        import os

        self._orig = os.replace

        def _wrapped(src, dst):
            self.info["called"] = True
            return self._orig(src, dst)

        os.replace = _wrapped  # type: ignore[assignment]
        return self.info

    def __exit__(self, exc_type, exc, tb) -> None:
        import os

        if self._orig is not None:
            os.replace = self._orig  # type: ignore[assignment]


if __name__ == "__main__":
    unittest.main()
