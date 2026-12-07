#!/usr/bin/env python3
"""Atomically claim a briefed topic from Feishu 选题与内容管线 under topic-<id>.lock.

Exit codes:
  0  = topic claimed (briefed -> 写作中)
  2  = no eligible briefed topic or state mismatch
  75 = topic lock is busy (another writer currently holds it)
  other = Feishu API or unexpected error
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from checklist import now_bj
from feishu_ops import LarkClient, cell_text, load_config
from locks import LOCKS_DIR, LockBusyError, file_lock

_TOPIC_NUM_RE = re.compile(r"^([A-Za-z-]+?)(\d+)$")
_PRIORITY_RANK = {"P0": 0, "P1": 1, "P2": 2}


class TopicClaimError(RuntimeError):
    """Raised when no claimable briefed topic exists or target state is not briefed."""


def _topic_sort_key(topic_id: str) -> tuple[str, int, str]:
    match = _TOPIC_NUM_RE.fullmatch(topic_id)
    if match:
        return (match.group(1), int(match.group(2)), topic_id)
    return (topic_id, 0, topic_id)


def _priority_rank(raw_priority: str) -> int:
    return _PRIORITY_RANK.get(raw_priority.strip().upper(), 3)


def _topics_table(cfg: dict[str, Any]) -> tuple[str, str]:
    topics_cfg = (cfg.get("ops_space") or {}).get("topics_base") or {}
    base_token = topics_cfg.get("base_token")
    table_id = topics_cfg.get("table_id")
    if not (base_token and table_id):
        raise TopicClaimError("operations/config/feishu.json 缺少 topics_base 配置，请先运行 init_feishu_db.py")
    return base_token, table_id


def claim_topic(
    client: Any,
    cfg: dict[str, Any],
    *,
    topic_id: str | None = None,
    direction_id: str | None = None,
    locks_dir: Path = LOCKS_DIR,
    day: date | None = None,
) -> dict[str, Any]:
    """Claim one briefed topic atomically under non-blocking topic-<id>.lock (P0 > P1 > P2)."""
    base_token, table_id = _topics_table(cfg)
    claim_day = (day or now_bj().date()).isoformat()
    wanted_dir = direction_id.strip().upper() if direction_id and direction_id.strip() else None

    rows = client.list_records(base_token, table_id)
    if topic_id:
        wanted = topic_id.strip()
        target = next((r for r in rows if cell_text((r.get("fields") or {}).get("选题编号")) == wanted), None)
        if not target:
            raise TopicClaimError(f"选题与内容管线中未找到选题：{wanted}")
        cur_status = cell_text((target.get("fields") or {}).get("管线状态"))
        if cur_status != "briefed":
            raise TopicClaimError(f"选题 {wanted} 当前状态为「{cur_status or '空'}」（期望「briefed」），拒绝认领")
        candidates = [wanted]
    else:
        eligible: list[tuple[int, tuple[str, int, str], str]] = []
        for r in rows:
            f = r.get("fields") or {}
            tid = cell_text(f.get("选题编号"))
            if not tid or cell_text(f.get("管线状态")) != "briefed":
                continue
            if wanted_dir and cell_text(f.get("来源方向")).upper() != wanted_dir:
                continue
            prio = _priority_rank(cell_text(f.get("优先级")))
            eligible.append((prio, _topic_sort_key(tid), tid))
        eligible.sort(key=lambda item: (item[0], item[1]))
        candidates = [tid for _, _, tid in eligible]
        if not candidates:
            if wanted_dir:
                raise TopicClaimError(f"方向 {wanted_dir} 暂无可认领的 briefed 选题")
            raise TopicClaimError("选题与内容管线暂无可认领的 briefed 选题")

    saw_busy: LockBusyError | None = None
    for tid in candidates:
        try:
            with file_lock(f"topic-{tid}", blocking=False, locks_dir=locks_dir):
                live_rows = client.list_records(base_token, table_id)
                live_row = next(
                    (r for r in live_rows if cell_text((r.get("fields") or {}).get("选题编号")) == tid),
                    None,
                )
                if not live_row:
                    if topic_id:
                        raise TopicClaimError(f"选题记录已不存在：{tid}")
                    continue
                live_fields = live_row.get("fields") or {}
                live_status = cell_text(live_fields.get("管线状态"))
                if live_status != "briefed":
                    if topic_id:
                        raise TopicClaimError(f"选题 {tid} 当前状态已变为「{live_status or '空'}」，拒绝重复认领")
                    continue

                client.upsert_record(
                    base_token,
                    table_id,
                    {"管线状态": "写作中", "更新日期": claim_day},
                    record_id=live_row["record_id"],
                )
                return {
                    "record_id": live_row["record_id"],
                    "topic_id": tid,
                    "title": cell_text(live_fields.get("选题标题")),
                    "slug": cell_text(live_fields.get("目标Slug")),
                    "category": cell_text(live_fields.get("博客分类")),
                    "keyword": cell_text(live_fields.get("目标关键词")),
                    "priority": cell_text(live_fields.get("优先级")),
                    "direction_id": cell_text(live_fields.get("来源方向")),
                    "covered_combos": cell_text(live_fields.get("覆盖组合")),
                    "status": "写作中",
                    "updated_date": claim_day,
                }
        except LockBusyError as exc:
            if topic_id:
                raise
            saw_busy = exc
            continue

    if saw_busy is not None:
        raise saw_busy
    raise TopicClaimError("选题与内容管线暂无可认领的 briefed 选题")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="原子认领飞书选题与内容管线中的 briefed 选题（按 P0>P1>P2 排序）")
    parser.add_argument("--topic-id", help="指定认领的选题编号（如 SL-001）；不传则自动按优先级认领")
    parser.add_argument("--direction", help="仅认领指定来源方向（如 DIR-001）的 briefed 选题")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    parser.add_argument("--json", action="store_true", dest="as_json", help="输出 JSON")
    args = parser.parse_args(argv)

    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)
    try:
        res = claim_topic(
            client,
            cfg,
            topic_id=args.topic_id,
            direction_id=args.direction,
            locks_dir=LOCKS_DIR,
        )
    except LockBusyError as exc:
        print(f"[LOCK_BUSY] {exc}", file=sys.stderr)
        return 75
    except TopicClaimError as exc:
        print(f"[STATE_ERROR] {exc}", file=sys.stderr)
        return 2

    if args.as_json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        prio = f"[{res['priority']}] " if res.get("priority") else ""
        print(f"[写作中] {prio}{res['topic_id']} {res['title']} (slug={res['slug']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
