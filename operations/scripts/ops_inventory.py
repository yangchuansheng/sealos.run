#!/usr/bin/env python3
"""Read-only Sealos ops patrol inventory.

Exit codes:
  0  = clean, no action required
  10 = actionable items listed
  other = script or Feishu API failure (never report healthy or touch heartbeat)
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from checklist import BJ_TZ, HHMM_RE, compute_planned_slots, hhmm_to_minutes, now_bj
from feishu_ops import LarkClient, cell_text, load_config
from locks import HEALTH_LATEST_PATH, INSIGHTS_DIR, PATROL_HEARTBEAT_PATH, STATE_PATH, load_ops_state

OVERDUE_MINUTES = 20
DEFAULT_STUCK_MINUTES = 90
HEALTH_MAX_AGE_MINUTES = 60
BREAKER_THRESHOLD = 2


def _parse_int(value: Any, default: int) -> int:
    if value is None or value == "":
        return default
    try:
        parsed = int(float(value))
        return parsed if parsed > 0 else default
    except (TypeError, ValueError):
        return default


def collect_inventory(
    client: Any,
    cfg: dict[str, Any],
    *,
    now: datetime | None = None,
    health_path: Path = HEALTH_LATEST_PATH,
    insights_dir: Path = INSIGHTS_DIR,
    state_path: Path = STATE_PATH,
) -> dict[str, Any]:
    now_dt = now or now_bj()
    day = now_dt.date()
    day_str = day.isoformat()
    now_mins = now_dt.hour * 60 + now_dt.minute

    tb = cfg["ops_space"]["tasks_base"]
    jobs = client.list_records(tb["base_token"], tb["jobs_table_id"])
    check_rows_all = client.list_records(tb["base_token"], tb["checklist_table_id"])
    day_rows = [r for r in check_rows_all if cell_text((r.get("fields") or {}).get("日期")) == day_str]

    timeout_by_job = {
        cell_text((j.get("fields") or {}).get("任务ID")): _parse_int(
            (j.get("fields") or {}).get("超时分钟"), DEFAULT_STUCK_MINUTES
        )
        for j in jobs
    }
    planned, plan_warnings = compute_planned_slots(jobs, day)
    existing_keys = {cell_text((r.get("fields") or {}).get("槽位键")) for r in day_rows}

    state = load_ops_state(state_path)
    failures = state.get("failures") if isinstance(state.get("failures"), dict) else {}

    actions: list[dict[str, Any]] = []

    # 1. Missing planned slots that are already due
    missing_due_by_owner: dict[str, list[str]] = {}
    for key, spec in planned.items():
        if key in existing_keys:
            continue
        if hhmm_to_minutes(spec["计划时间"]) <= now_mins:
            missing_due_by_owner.setdefault(spec["所属班次"], []).append(f"{spec['任务ID']}@{spec['计划时间']}")
    for owner, slots in sorted(missing_due_by_owner.items()):
        actions.append(
            {
                "kind": "missing_slots",
                "owner": owner,
                "slots": slots,
                "detail": f"清单缺行：{owner} 名下 {len(slots)} 个到期槽位未登记（{', '.join(slots)}）",
            }
        )

    # 2. Overdue & stuck slots
    checklist_counts: Counter[str] = Counter()
    broken_emitted: set[str] = set()
    for row in day_rows:
        fields = row.get("fields") or {}
        status = cell_text(fields.get("状态")) or "未知"
        checklist_counts[status] += 1
        job_id = cell_text(fields.get("任务ID"))
        planned_hhmm = cell_text(fields.get("计划时间"))
        owner = cell_text(fields.get("所属班次"))

        if status == "未开始" and HHMM_RE.fullmatch(planned_hhmm):
            late_min = now_mins - hhmm_to_minutes(planned_hhmm)
            if late_min > OVERDUE_MINUTES:
                fail_info = failures.get(job_id) or {}
                today_fails = int(fail_info.get("count", 0)) if fail_info.get("date") == day_str else 0
                if today_fails >= BREAKER_THRESHOLD:
                    broken_emitted.add(job_id)
                    actions.append(
                        {
                            "kind": "circuit_broken",
                            "job_id": job_id,
                            "slot": planned_hhmm,
                            "owner": owner,
                            "failures": today_fails,
                            "detail": f"熔断：{job_id}@{planned_hhmm} 当日已连续失败 {today_fails} 次，停止自动补跑",
                        }
                    )
                else:
                    actions.append(
                        {
                            "kind": "overdue",
                            "job_id": job_id,
                            "slot": planned_hhmm,
                            "owner": owner,
                            "late_min": late_min,
                            "detail": f"漏跑：{job_id}@{planned_hhmm}（{owner}）已超计划 {late_min} 分钟未开始",
                        }
                    )

        elif status == "进行中":
            start_hhmm = cell_text(fields.get("开始时间")) or planned_hhmm
            if HHMM_RE.fullmatch(start_hhmm):
                elapsed = now_mins - hhmm_to_minutes(start_hhmm)
                limit = timeout_by_job.get(job_id, DEFAULT_STUCK_MINUTES)
                if elapsed > limit:
                    actions.append(
                        {
                            "kind": "stuck",
                            "job_id": job_id,
                            "slot": planned_hhmm,
                            "owner": owner,
                            "elapsed_min": elapsed,
                            "limit_min": limit,
                            "detail": f"卡住：{job_id}@{planned_hhmm} 已运行 {elapsed} 分钟（阈值 {limit} 分钟）",
                        }
                    )

    # 2b. Surface any tripped today circuit breakers even when zero pending 未开始 slots remain
    for job_id, fail_info in sorted(failures.items()):
        if job_id in broken_emitted or not isinstance(fail_info, dict):
            continue
        if fail_info.get("date") != day_str:
            continue
        today_fails = int(fail_info.get("count", 0))
        if today_fails >= BREAKER_THRESHOLD:
            last_err = str(fail_info.get("last_error") or "").strip()
            suffix = f"（最近错误：{last_err[:120]}）" if last_err else ""
            actions.append(
                {
                    "kind": "circuit_broken",
                    "job_id": job_id,
                    "failures": today_fails,
                    "detail": f"熔断：{job_id} 当日已连续失败 {today_fails} 次，需人工排查后恢复{suffix}",
                }
            )

    # 3. Topic pipeline counts
    topics_cfg = cfg["ops_space"].get("topics_base") or {}
    pipeline_counts: Counter[str] = Counter()
    if topics_cfg.get("base_token") and topics_cfg.get("table_id"):
        topic_rows = client.list_records(topics_cfg["base_token"], topics_cfg["table_id"])
        for row in topic_rows:
            st = cell_text((row.get("fields") or {}).get("管线状态")) or "未填"
            pipeline_counts[st] += 1

    # 4. Health check freshness
    health_summary: dict[str, Any] = {"status": "missing"}
    if not health_path.exists():
        actions.append({"kind": "health_stale", "detail": "线上健康检查尚未运行过（缺少 health/latest.json）"})
    else:
        hdata = json.loads(health_path.read_text(encoding="utf-8"))
        checked_at_raw = str(hdata.get("checked_at") or "")
        age_min = None
        if checked_at_raw:
            checked_dt = datetime.fromisoformat(checked_at_raw.replace("Z", "+00:00"))
            if checked_dt.tzinfo is not None:
                checked_dt = checked_dt.astimezone(BJ_TZ).replace(tzinfo=None)
            age_min = int((now_dt - checked_dt).total_seconds() // 60)
        health_summary = {"ok": bool(hdata.get("ok")), "checked_at": checked_at_raw, "age_min": age_min}
        if not hdata.get("ok"):
            actions.append({"kind": "health_unhealthy", "detail": f"最近一次健康检查不通过（{checked_at_raw}）"})
        elif age_min is None or age_min > HEALTH_MAX_AGE_MINUTES:
            actions.append({"kind": "health_stale", "detail": f"健康检查已过 {age_min} 分钟（阈值 {HEALTH_MAX_AGE_MINUTES} 分钟）"})

    # 5. Latest insights snapshot date
    latest_insight_date = None
    if insights_dir.is_dir():
        insight_files = sorted(p.stem for p in insights_dir.glob("*.json"))
        if insight_files:
            latest_insight_date = insight_files[-1]

    exit_code = 10 if actions else 0
    return {
        "checked_at": now_dt.isoformat(timespec="seconds"),
        "date": day_str,
        "exit_code": exit_code,
        "checklist_counts": dict(checklist_counts),
        "pipeline_counts": dict(pipeline_counts),
        "health": health_summary,
        "latest_insights_date": latest_insight_date,
        "plan_warnings": plan_warnings,
        "actions": actions,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Sealos 官网运营全量只读盘点（退出码 0=正常，10=有待办）")
    parser.add_argument("--json", action="store_true", dest="as_json", help="输出 JSON")
    parser.add_argument("--touch-heartbeat", action="store_true", help="仅在退出码 0/10 时刷新本地巡检心跳")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    args = parser.parse_args(argv)

    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)
    report = collect_inventory(client, cfg)

    if args.touch_heartbeat and report["exit_code"] in (0, 10):
        PATROL_HEARTBEAT_PATH.touch()

    if args.as_json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"# Sealos 运营盘点 · {report['checked_at']}（exit={report['exit_code']}）")
        print(f"[1 清单] {report['checklist_counts']}")
        print(f"[2 管线] {report['pipeline_counts']}")
        print(f"[3 健康] {report['health']}")
        print(f"[4 站内快照] 最新日期：{report['latest_insights_date'] or '暂无'}")
        for w in report["plan_warnings"]:
            print(f"[排期警告] {w}")
        if report["actions"]:
            print("[需要动手]")
            for idx, act in enumerate(report["actions"], 1):
                print(f"  {idx}. {act['detail']}")
        else:
            print("[结论] 无待办，盘点正常。")

    return int(report["exit_code"])


if __name__ == "__main__":
    raise SystemExit(main())
