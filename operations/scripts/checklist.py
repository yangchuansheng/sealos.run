#!/usr/bin/env python3
"""Generate and query daily execution checklists directly from Feishu 任务总表."""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from feishu_ops import LarkClient, cell_text, cell_url, load_config
from locks import LOCKS_DIR, file_lock

BJ_TZ = timezone(timedelta(hours=8))
WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
HHMM_RE = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")
WEEKLY_RE = re.compile(r"^(mon|tue|wed|thu|fri|sat|sun)\s+((?:[01]\d|2[0-3]):[0-5]\d)$", re.I)
MONTHLY_RE = re.compile(r"^(\d{1,2})\s+((?:[01]\d|2[0-3]):[0-5]\d)$")
LEAD_MIN_DEFAULT = 15


class ChecklistError(RuntimeError):
    """Raised when checklist generation or refresh fails safety checks."""


def now_bj() -> datetime:
    return datetime.now(BJ_TZ).replace(tzinfo=None)


def strip_paired_quotes(raw: str) -> str:
    val = raw.strip()
    if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"') and val[0] not in val[1:-1]:
        return val[1:-1].strip()
    return val


def slot_key(day: date, job_id: str, hhmm: str) -> str:
    return f"{day.isoformat()}|{job_id}|{hhmm}"


def hhmm_to_minutes(hhmm: str) -> int:
    hours, minutes = hhmm.split(":", 1)
    return int(hours) * 60 + int(minutes)


def parse_slots(job_fields: dict[str, Any], day: date) -> tuple[list[str], list[str]]:
    """Return (valid HH:MM slots for day, warnings) for one 任务总表 row."""
    job_id = cell_text(job_fields.get("任务ID"))
    if not job_id:
        return [], []
    if cell_text(job_fields.get("启用状态")) != "启用":
        return [], []

    eff_raw = strip_paired_quotes(cell_text(job_fields.get("生效日期")))
    if eff_raw:
        try:
            eff_date = date.fromisoformat(eff_raw)
        except ValueError:
            return [], [f"{job_id}: 生效日期格式无效 ({eff_raw!r})，已跳过"]
        if day < eff_date:
            return [], []

    cadence = strip_paired_quotes(cell_text(job_fields.get("频率"))).lower()
    if cadence in ("continuous", "event"):
        return [], []

    raw_at = strip_paired_quotes(cell_text(job_fields.get("执行时间")))
    if not raw_at:
        return [], [f"{job_id}: 频率为 {cadence} 但执行时间为空"]

    slots: list[str] = []
    warnings: list[str] = []
    tokens = [strip_paired_quotes(tok) for tok in raw_at.split(",") if tok.strip()]

    if cadence == "daily":
        for tok in tokens:
            if HHMM_RE.fullmatch(tok):
                slots.append(tok)
            else:
                warnings.append(f"{job_id}: daily 执行时间项无效 ({tok!r})，期望 HH:MM")
    elif cadence == "weekly":
        for tok in tokens:
            m = WEEKLY_RE.fullmatch(tok)
            if not m:
                warnings.append(f"{job_id}: weekly 执行时间项无效 ({tok!r})，期望 'mon HH:MM'")
                continue
            if WEEKDAYS.index(m.group(1).lower()) == day.weekday():
                slots.append(m.group(2))
    elif cadence == "monthly":
        for tok in tokens:
            m = MONTHLY_RE.fullmatch(tok)
            if not m:
                warnings.append(f"{job_id}: monthly 执行时间项无效 ({tok!r})，期望 '1 HH:MM'")
                continue
            dom = int(m.group(1))
            if not (1 <= dom <= 31):
                warnings.append(f"{job_id}: monthly 日期超出 1..31 ({tok!r})")
                continue
            if dom == day.day:
                slots.append(m.group(2))
    else:
        warnings.append(f"{job_id}: 未知频率 ({cadence!r})")

    deduped = sorted(set(slots))
    return deduped, warnings


def _tasks_tables(cfg: dict[str, Any]) -> tuple[str, str, str]:
    tb = cfg["ops_space"]["tasks_base"]
    base_token = tb["base_token"]
    jobs_table_id = tb["jobs_table_id"]
    checklist_table_id = tb["checklist_table_id"]
    if not (base_token and jobs_table_id and checklist_table_id):
        raise ChecklistError("operations/config/feishu.json 缺少 tasks_base 表 ID，请先运行 init_feishu_db.py")
    return base_token, jobs_table_id, checklist_table_id


def compute_planned_slots(jobs: list[dict[str, Any]], day: date) -> tuple[dict[str, dict[str, Any]], list[str]]:
    planned: dict[str, dict[str, Any]] = {}
    warnings: list[str] = []
    for row in jobs:
        fields = row.get("fields") or {}
        job_id = cell_text(fields.get("任务ID"))
        slots, warns = parse_slots(fields, day)
        warnings.extend(warns)
        for hhmm in slots:
            key = slot_key(day, job_id, hhmm)
            planned[key] = {
                "槽位键": key,
                "日期": day.isoformat(),
                "计划时间": hhmm,
                "任务ID": job_id,
                "任务名称": cell_text(fields.get("任务名称")),
                "所属班次": cell_text(fields.get("所属班次")),
                "状态": "未开始",
                "作业书链接": cell_url(fields.get("作业书文档")),
            }
    return planned, warnings


def ensure_daily_checklist(
    client: Any,
    cfg: dict[str, Any],
    day: date,
    *,
    refresh: bool = False,
    today: date | None = None,
    locks_dir: Path = LOCKS_DIR,
) -> dict[str, Any]:
    ref_today = today or now_bj().date()
    if refresh and day < ref_today:
        raise ChecklistError(f"禁止刷新历史清单：{day.isoformat()} < 今日 {ref_today.isoformat()}")

    base_token, jobs_table_id, checklist_table_id = _tasks_tables(cfg)
    day_str = day.isoformat()

    with file_lock(f"checklist-{day_str}", blocking=True, locks_dir=locks_dir):
        jobs = client.list_records(base_token, jobs_table_id)
        planned, warnings = compute_planned_slots(jobs, day)

        all_check_rows = client.list_records(base_token, checklist_table_id)
        existing_day_rows = [r for r in all_check_rows if cell_text((r.get("fields") or {}).get("日期")) == day_str]
        existing_by_key = {
            cell_text((r.get("fields") or {}).get("槽位键")): r
            for r in existing_day_rows
            if cell_text((r.get("fields") or {}).get("槽位键"))
        }

        deleted = 0
        if refresh:
            lost_active: list[str] = []
            obsolete_idle_ids: list[str] = []
            for key, row in existing_by_key.items():
                if key in planned:
                    continue
                fields = row.get("fields") or {}
                status = cell_text(fields.get("状态"))
                if status and status != "未开始":
                    lost_active.append(f"{cell_text(fields.get('任务ID'))}@{cell_text(fields.get('计划时间'))}({status})")
                else:
                    obsolete_idle_ids.append(row["record_id"])
            if lost_active:
                raise ChecklistError(
                    f"拒绝刷新：以下已有执行状态的槽位不在最新计划中，为防静默丢失已中止：{', '.join(sorted(lost_active))}"
                )
            if obsolete_idle_ids:
                client.delete_records(base_token, checklist_table_id, obsolete_idle_ids)
                deleted = len(obsolete_idle_ids)
                existing_by_key = {
                    k: v for k, v in existing_by_key.items() if v["record_id"] not in set(obsolete_idle_ids)
                }

        created = 0
        for key in sorted(planned.keys()):
            if key in existing_by_key:
                continue
            payload = {k: v for k, v in planned[key].items() if v != ""}
            client.upsert_record(base_token, checklist_table_id, payload)
            created += 1

        final_rows = [
            r
            for r in client.list_records(base_token, checklist_table_id)
            if cell_text((r.get("fields") or {}).get("日期")) == day_str
        ]
    final_rows.sort(
        key=lambda r: (
            cell_text((r.get("fields") or {}).get("计划时间")),
            cell_text((r.get("fields") or {}).get("任务ID")),
        )
    )
    return {
        "date": day_str,
        "created": created,
        "deleted": deleted,
        "warnings": warnings,
        "rows": final_rows,
    }


def due_slots_for_owner(
    rows: list[dict[str, Any]],
    owner: str,
    now_hhmm: str,
    *,
    lead_min: int = LEAD_MIN_DEFAULT,
) -> list[dict[str, Any]]:
    cutoff = hhmm_to_minutes(now_hhmm) + lead_min
    target_owners = {owner}
    if not owner.startswith("scheduled:") and owner != "patrol":
        target_owners.add(f"scheduled:{owner}")
    elif owner.startswith("scheduled:"):
        target_owners.add(owner.split(":", 1)[1])

    matched: list[dict[str, Any]] = []
    for row in rows:
        fields = row.get("fields") or {}
        if cell_text(fields.get("状态")) != "未开始":
            continue
        row_owner = cell_text(fields.get("所属班次"))
        if row_owner not in target_owners:
            continue
        hhmm = cell_text(fields.get("计划时间"))
        if not HHMM_RE.fullmatch(hhmm):
            continue
        if hhmm_to_minutes(hhmm) <= cutoff:
            matched.append(row)
    return matched


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="从飞书任务总表生成并查询当日执行清单")
    parser.add_argument("--date", help="日期 YYYY-MM-DD（默认今日北京时间）")
    parser.add_argument("--owner", help="仅筛选该班次到期未开始项（含 15 分钟提前量）")
    parser.add_argument("--refresh", action="store_true", help="按最新任务总表重建今日清单（拒绝丢失已有状态槽）")
    parser.add_argument("--lead-min", type=int, default=LEAD_MIN_DEFAULT, help="提前量分钟数（默认 15）")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    parser.add_argument("--json", action="store_true", dest="as_json", help="输出 JSON")
    args = parser.parse_args(argv)

    now = now_bj()
    day = date.fromisoformat(args.date) if args.date else now.date()
    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)

    result = ensure_daily_checklist(client, cfg, day, refresh=args.refresh, today=now.date())
    rows = result["rows"]
    if args.owner:
        now_hhmm = now.strftime("%H:%M") if day == now.date() else "23:59"
        rows = due_slots_for_owner(rows, args.owner, now_hhmm, lead_min=args.lead_min)

    output = {
        "date": result["date"],
        "owner": args.owner,
        "created": result["created"],
        "deleted": result["deleted"],
        "warnings": result["warnings"],
        "items": [
            {
                "record_id": r["record_id"],
                "slot_key": cell_text(r["fields"].get("槽位键")),
                "at": cell_text(r["fields"].get("计划时间")),
                "job_id": cell_text(r["fields"].get("任务ID")),
                "name": cell_text(r["fields"].get("任务名称")),
                "owner": cell_text(r["fields"].get("所属班次")),
                "status": cell_text(r["fields"].get("状态")),
                "doc_url": cell_url(r["fields"].get("作业书链接")),
            }
            for r in rows
        ],
    }

    if args.as_json:
        print(json.dumps(output, ensure_ascii=False, indent=2))
        return 0

    print(f"# 每日执行清单 · {output['date']}（新增 {output['created']} 槽）")
    if args.owner:
        print(f"筛选班次：{args.owner}（到期未开始 {len(output['items'])} 项）")
    for w in output["warnings"]:
        print(f"[警告] {w}", file=sys.stderr)
    if not output["items"]:
        print("（无待办项）")
    for item in output["items"]:
        print(f"- [{item['status']}] {item['at']} `{item['job_id']}` {item['name']}（{item['owner']}）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
