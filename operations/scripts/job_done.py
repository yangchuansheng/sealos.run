#!/usr/bin/env python3
"""Update a slot status in Feishu 每日执行清单 & 任务总表 with atomic local locking."""
from __future__ import annotations

import argparse
import sys
from datetime import date
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from checklist import now_bj
from feishu_ops import LarkClient, cell_text, load_config
from locks import LOCKS_DIR, STATE_PATH, LockBusyError, file_lock, mutate_ops_state


class JobDoneError(RuntimeError):
    """Raised when a checklist slot cannot be transitioned safely."""


MODE_TO_CHECKLIST_STATUS = {
    "start": "进行中",
    "done": "已完成",
    "skip": "跳过",
    "fail": "异常",
}

MODE_TO_JOB_STATUS = {
    "start": "进行中",
    "done": "成功",
    "skip": "跳过",
    "fail": "失败",
}


def _record_circuit_state(
    state_path: Path,
    locks_dir: Path,
    job_id: str,
    day_str: str,
    mode: str,
    note: str,
    now_hhmm: str,
) -> None:
    if mode not in ("fail", "done"):
        return

    def _mutate(state: dict[str, Any]) -> None:
        failures = state.setdefault("failures", {})
        if mode == "fail":
            entry = failures.get(job_id) or {}
            count = int(entry.get("count", 0)) + 1 if entry.get("date") == day_str else 1
            failures[job_id] = {"date": day_str, "count": count, "last_at": now_hhmm, "last_error": note}
        elif mode == "done":
            failures.pop(job_id, None)

    mutate_ops_state(_mutate, path=state_path, locks_dir=locks_dir)


def update_slot(
    client: Any,
    cfg: dict[str, Any],
    job_ref: str,
    *,
    mode: str,
    note: str,
    day: date,
    now_hhmm: str,
    locks_dir: Path = LOCKS_DIR,
    state_path: Path = STATE_PATH,
) -> dict[str, Any]:
    if mode not in MODE_TO_CHECKLIST_STATUS:
        raise JobDoneError(f"不支持的模式：{mode}")
    if mode != "start" and not note.strip():
        raise JobDoneError(f"模式 {mode} 必须提供执行证据或原因")

    job_id, slot_filter = (job_ref.split("@", 1) if "@" in job_ref else (job_ref, None))
    tb = cfg["ops_space"]["tasks_base"]
    base_token = tb["base_token"]
    jobs_table_id = tb["jobs_table_id"]
    checklist_table_id = tb["checklist_table_id"]
    day_str = day.isoformat()

    def _find_target_row() -> dict[str, Any]:
        allowed = {"未开始"} if mode == "start" else {"未开始", "进行中"}
        rows = client.list_records(base_token, checklist_table_id)
        candidates = []
        for row in rows:
            fields = row.get("fields") or {}
            if cell_text(fields.get("日期")) != day_str:
                continue
            if cell_text(fields.get("任务ID")) != job_id:
                continue
            hhmm = cell_text(fields.get("计划时间"))
            if slot_filter and hhmm != slot_filter:
                continue
            if cell_text(fields.get("状态")) not in allowed:
                continue
            candidates.append(row)
        candidates.sort(key=lambda r: cell_text((r.get("fields") or {}).get("计划时间")))
        if not candidates:
            raise JobDoneError(
                f"未找到可置为「{MODE_TO_CHECKLIST_STATUS[mode]}」的槽位：{job_ref}（日期 {day_str}）"
            )
        return candidates[0]

    # Resolve target slot first if @HH:MM not explicitly specified so lock name is exact
    pre_row = _find_target_row()
    target_hhmm = cell_text((pre_row.get("fields") or {}).get("计划时间"))
    lock_name = f"slot-{day_str}-{job_id}-{target_hhmm.replace(':', '')}"

    with file_lock(lock_name, blocking=(mode != "start"), locks_dir=locks_dir):
        # Re-read live Feishu row under the lock to guard against concurrent state mutation
        live_rows = client.list_records(base_token, checklist_table_id)
        target_row = next((r for r in live_rows if r["record_id"] == pre_row["record_id"]), None)
        if not target_row:
            raise JobDoneError(f"槽位记录已不存在：{pre_row['record_id']}")
        live_status = cell_text((target_row.get("fields") or {}).get("状态"))
        allowed = {"未开始"} if mode == "start" else {"未开始", "进行中"}
        if live_status not in allowed:
            raise JobDoneError(f"槽位 {job_id}@{target_hhmm} 当前状态已变为「{live_status}」，拒绝重复变更")

        patch: dict[str, Any] = {"状态": MODE_TO_CHECKLIST_STATUS[mode]}
        if mode == "start":
            patch["开始时间"] = now_hhmm
        else:
            patch["结束时间"] = now_hhmm
            patch["执行证据"] = note.strip()
        client.upsert_record(base_token, checklist_table_id, patch, record_id=target_row["record_id"])

        # Mirror latest execution summary back to 任务总表
        jobs = client.list_records(base_token, jobs_table_id)
        job_row = next((j for j in jobs if cell_text((j.get("fields") or {}).get("任务ID")) == job_id), None)
        if job_row:
            job_patch: dict[str, Any] = {
                "最近状态": MODE_TO_JOB_STATUS[mode],
                "最近运行时间": f"{day_str} {now_hhmm}",
            }
            if note.strip():
                job_patch["最近结果摘要"] = note.strip()[:300]
            client.upsert_record(base_token, jobs_table_id, job_patch, record_id=job_row["record_id"])

        _record_circuit_state(state_path, locks_dir, job_id, day_str, mode, note.strip(), now_hhmm)

    return {
        "job_id": job_id,
        "slot": target_hhmm,
        "date": day_str,
        "status": MODE_TO_CHECKLIST_STATUS[mode],
        "at": now_hhmm,
        "note": note.strip(),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="更新飞书每日执行清单与任务总表状态")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--start", action="store_true", help="标记开始（未开始 -> 进行中）")
    group.add_argument("--skip", action="store_true", help="标记跳过（需附原因）")
    group.add_argument("--fail", action="store_true", help="标记异常并累记熔断次数（需附原因）")
    parser.add_argument("--date", help="日期 YYYY-MM-DD（默认今日北京时间）")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    parser.add_argument("job_ref", help="任务ID 或 任务ID@HH:MM")
    parser.add_argument("note", nargs="*", help="完成证据或跳过/失败原因")
    args = parser.parse_args(argv)

    mode = "start" if args.start else ("skip" if args.skip else ("fail" if args.fail else "done"))
    now = now_bj()
    day = date.fromisoformat(args.date) if args.date else now.date()
    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)

    try:
        res = update_slot(
            client,
            cfg,
            args.job_ref,
            mode=mode,
            note=" ".join(args.note),
            day=day,
            now_hhmm=now.strftime("%H:%M"),
            locks_dir=LOCKS_DIR,
            state_path=STATE_PATH,
        )
    except LockBusyError as exc:
        print(f"[LOCK_BUSY] {exc}", file=sys.stderr)
        return 75
    except JobDoneError as exc:
        print(f"[STATE_ERROR] {exc}", file=sys.stderr)
        return 2
    print(f"[{res['status']}] {res['job_id']}@{res['slot']} ({res['date']} {res['at']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
