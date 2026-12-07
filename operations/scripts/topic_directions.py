#!/usr/bin/env python3
"""Topic direction coverage matrix, gap diagnostics, and validated topic card creator.

Reads three live Feishu SSOT tables (选题方向库, 选题与内容管线, Sealos 官网博客文章 CMS)
to answer:
  1. How many keyword combos exist per direction and how many are covered?
  2. Which combos are already done (published / in-progress / queued / legacy CMS)?
  3. Which combos are not done yet?
  4. Which directions need urgent optimization (deadline, blocked, empty queue, complete)?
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

from blog_preflight import CANONICAL_CATEGORIES, SLUG_RE
from checklist import now_bj
from feishu_ops import LarkClient, cell_text, load_config
from locks import LOCKS_DIR, file_lock

VALID_PRIORITIES = ("P0", "P1", "P2")
VALID_INTENTS = ("教程实战", "部署指南", "对比替代", "报错排查", "架构解析", "旧文刷新")
PRIORITY_RANK = {"P0": 0, "P1": 1, "P2": 2}
STATUS_RANK = {
    "已发布": 6,
    "已进博客CMS": 5,
    "待复审": 4,
    "写作中": 3,
    "briefed": 2,
    "阻塞": 1,
    "待备料": 0,
}

_POOL_SPLIT_RE = re.compile(r"[,，、;；\n]+")
_COMBO_SEP_RE = re.compile(r"\s*(?:\||｜|×|\*)\s*")
_DEADLINE_RE = re.compile(r"\b(\d{4}-\d{2}-\d{2})\b")
_SL_ID_RE = re.compile(r"^SL-(\d+)$", re.IGNORECASE)


class TopicDirectionError(RuntimeError):
    """Raised when direction config, coverage validation, or topic creation fails."""


def split_pool(raw: str) -> list[str]:
    seen: set[str] = set()
    items: list[str] = []
    for part in _POOL_SPLIT_RE.split(raw or ""):
        cleaned = part.strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            items.append(cleaned)
    return items


def parse_combo_pairs(raw: str) -> list[tuple[str, str]]:
    pairs: list[tuple[str, str]] = []
    seen: set[tuple[str, str]] = set()
    for token in _POOL_SPLIT_RE.split(raw or ""):
        cleaned = token.strip()
        if not cleaned:
            continue
        parts = _COMBO_SEP_RE.split(cleaned, maxsplit=1)
        if len(parts) != 2:
            continue
        entity, intent = parts[0].strip(), parts[1].strip()
        if not (entity and intent):
            continue
        key = (entity.lower(), intent.lower())
        if key not in seen:
            seen.add(key)
            pairs.append((entity, intent))
    return pairs


def canonical_combo(entity: str, intent: str) -> str:
    return f"{entity.strip()} | {intent.strip()}"


def _topics_tables(cfg: dict[str, Any]) -> tuple[str, str, str]:
    topics_cfg = (cfg.get("ops_space") or {}).get("topics_base") or {}
    base_token = topics_cfg.get("base_token") or ""
    table_id = topics_cfg.get("table_id") or ""
    directions_table_id = topics_cfg.get("directions_table_id") or ""
    if not (base_token and table_id and directions_table_id):
        raise TopicDirectionError(
            "operations/config/feishu.json 缺少 topics_base.directions_table_id，请先运行 init_feishu_db.py"
        )
    return base_token, table_id, directions_table_id


def _load_cms_rows(client: Any, cfg: dict[str, Any]) -> list[dict[str, Any]]:
    cms_cfg = cfg.get("blog_cms") or {}
    base_token = cms_cfg.get("index_base_token")
    table_id = cms_cfg.get("index_table_id")
    if not (base_token and table_id):
        return []
    return client.list_records(base_token, table_id)


def _cms_title(fields: dict[str, Any]) -> str:
    for key in ("标题", "文章标题", "Title", "title"):
        val = cell_text(fields.get(key))
        if val:
            return val
    return ""


def _parse_deadline(note: str) -> date | None:
    match = _DEADLINE_RE.search(note or "")
    if not match:
        return None
    try:
        return date.fromisoformat(match.group(1))
    except ValueError:
        return None


def format_progress_summary(direction: dict[str, Any]) -> str:
    total = int(direction["total_combos"])
    covered = int(direction["covered_count"])
    uncovered = int(direction["uncovered_count"])
    pct = float(direction["coverage_pct"])
    bd = direction["status_breakdown"]
    pub = bd.get("已发布", 0) + bd.get("cms_legacy", 0)
    wip = bd.get("已进博客CMS", 0) + bd.get("待复审", 0) + bd.get("写作中", 0)
    queued = bd.get("briefed", 0) + bd.get("待备料", 0)
    blocked = bd.get("阻塞", 0)

    parts = [f"已发 {pub}", f"写作审稿 {wip}", f"待写 {queued}"]
    if blocked:
        parts.append(f"阻塞 {blocked}")
    detail = " / ".join(parts)

    if total == 0:
        return "未配置实体/意图词池"
    if uncovered == 0:
        return f"总 {total}｜已覆 {covered}（100%：{detail}）｜已全部覆盖"
    preview_items = [c.replace(" | ", "×") for c in direction["uncovered"][:3]]
    suffix = "…" if uncovered > 3 else ""
    preview = ", ".join(preview_items) + suffix
    return f"总 {total}｜已覆 {covered}（{pct:.0f}%：{detail}）｜待做 {uncovered}：{preview}"


def analyze_directions(
    client: Any,
    cfg: dict[str, Any],
    *,
    direction_id: str | None = None,
    today: date | None = None,
) -> dict[str, Any]:
    ref_day = today or now_bj().date()
    base_token, topics_table_id, directions_table_id = _topics_tables(cfg)

    dir_rows = client.list_records(base_token, directions_table_id)
    topic_rows = client.list_records(base_token, topics_table_id)
    cms_rows = _load_cms_rows(client, cfg)

    published_cms: list[dict[str, str]] = []
    category_counts: dict[str, int] = {cat: 0 for cat in CANONICAL_CATEGORIES}
    for row in cms_rows:
        f = row.get("fields") or {}
        if cell_text(f.get("发布状态")) != "已发布":
            continue
        title = _cms_title(f)
        slug = cell_text(f.get("Slug"))
        cat = cell_text(f.get("分类"))
        tags = cell_text(f.get("标签"))
        if cat in category_counts:
            category_counts[cat] += 1
        published_cms.append(
            {
                "title": title,
                "slug": slug,
                "category": cat,
                "haystack": f"{title} {tags} {slug}".lower(),
            }
        )

    active_topics: list[dict[str, Any]] = []
    for row in topic_rows:
        f = row.get("fields") or {}
        status = cell_text(f.get("管线状态"))
        if status == "弃用":
            continue
        cat = cell_text(f.get("博客分类"))
        if cat in category_counts and status != "已发布":
            category_counts[cat] += 1
        active_topics.append(
            {
                "record_id": row.get("record_id", ""),
                "topic_id": cell_text(f.get("选题编号")),
                "title": cell_text(f.get("选题标题")),
                "slug": cell_text(f.get("目标Slug")),
                "category": cat,
                "priority": cell_text(f.get("优先级")),
                "direction_id": cell_text(f.get("来源方向")).upper(),
                "combos": parse_combo_pairs(cell_text(f.get("覆盖组合"))),
                "status": status,
            }
        )

    wanted_dir = direction_id.strip().upper() if direction_id and direction_id.strip() else None
    directions_out: list[dict[str, Any]] = []

    for row in dir_rows:
        f = row.get("fields") or {}
        did = cell_text(f.get("方向编号")).upper()
        if not did:
            continue
        if wanted_dir and did != wanted_dir:
            continue

        entities = split_pool(cell_text(f.get("实体词池")))
        intents = split_pool(cell_text(f.get("意图词池")))
        modifiers = split_pool(cell_text(f.get("修饰与地区变体词")))
        priority = cell_text(f.get("优先级")).upper() or "P1"
        state = cell_text(f.get("状态")) or "活跃"
        deadline_note = cell_text(f.get("时效截止与备注"))
        deadline = _parse_deadline(deadline_note)

        all_combos: list[tuple[str, str]] = [(e, i) for e in entities for i in intents]
        combo_lookup: dict[tuple[str, str], tuple[str, str]] = {
            (e.lower(), i.lower()): (e, i) for e, i in all_combos
        }

        covered_map: dict[tuple[str, str], dict[str, Any]] = {}
        dir_topics = [t for t in active_topics if t["direction_id"] == did]

        for t in active_topics:
            if t["direction_id"] and t["direction_id"] != did:
                continue
            for e, i in t["combos"]:
                key = (e.lower(), i.lower())
                if key not in combo_lookup:
                    continue
                display_e, display_i = combo_lookup[key]
                candidate = {
                    "combo": canonical_combo(display_e, display_i),
                    "source": "pipeline",
                    "status": t["status"] or "待备料",
                    "topic_id": t["topic_id"],
                    "slug": t["slug"],
                    "title": t["title"],
                }
                prev = covered_map.get(key)
                if prev is None or STATUS_RANK.get(candidate["status"], -1) > STATUS_RANK.get(prev["status"], -1):
                    covered_map[key] = candidate

        for key, (display_e, display_i) in combo_lookup.items():
            if key in covered_map:
                continue
            e_low, i_low = key
            for post in published_cms:
                if e_low in post["haystack"] and i_low in post["haystack"]:
                    covered_map[key] = {
                        "combo": canonical_combo(display_e, display_i),
                        "source": "cms_legacy",
                        "status": "已发布",
                        "topic_id": "",
                        "slug": post["slug"],
                        "title": post["title"],
                    }
                    break

        covered_list: list[dict[str, Any]] = []
        uncovered_list: list[str] = []
        status_breakdown: dict[str, int] = {}
        for e, i in all_combos:
            key = (e.lower(), i.lower())
            if key in covered_map:
                entry = covered_map[key]
                covered_list.append(entry)
                bk_key = "cms_legacy" if entry["source"] == "cms_legacy" else entry["status"]
                status_breakdown[bk_key] = status_breakdown.get(bk_key, 0) + 1
            else:
                uncovered_list.append(canonical_combo(e, i))

        total_combos = len(all_combos)
        covered_count = len(covered_list)
        uncovered_count = len(uncovered_list)
        coverage_pct = round((covered_count / total_combos) * 100.0, 1) if total_combos else 0.0

        briefed_topics = [t["topic_id"] for t in dir_topics if t["status"] == "briefed"]
        blocked_topics = [t["topic_id"] for t in dir_topics if t["status"] == "阻塞"]

        recommendations: list[dict[str, str]] = []
        if state == "活跃":
            if deadline is not None and uncovered_count > 0:
                days_left = (deadline - ref_day).days
                if days_left <= 30:
                    recommendations.append(
                        {
                            "code": "URGENT_DEADLINE",
                            "message": f"距截止 {deadline.isoformat()} 仅剩 {days_left} 天，仍有 {uncovered_count} 个未覆盖组合，建议优先定向开卡",
                        }
                    )
            if blocked_topics:
                recommendations.append(
                    {
                        "code": "BLOCKED_TOPICS",
                        "message": f"存在 {len(blocked_topics)} 张阻塞卡片（{', '.join(blocked_topics)}），需先解阻",
                    }
                )
            if uncovered_count > 0 and not briefed_topics:
                recommendations.append(
                    {
                        "code": "NEEDS_MINING",
                        "message": f"当前 briefed 库存为 0，尚有 {uncovered_count} 个未覆盖组合可直接挖题",
                    }
                )
            if total_combos > 0 and uncovered_count == 0:
                recommendations.append(
                    {
                        "code": "DIRECTION_COMPLETE",
                        "message": "当前词池已 100% 覆盖，可将状态改为「已完成」或向实体/意图词池补充新词",
                    }
                )

        dir_item: dict[str, Any] = {
            "record_id": row.get("record_id", ""),
            "direction_id": did,
            "name": cell_text(f.get("方向名称")),
            "priority": priority,
            "state": state,
            "category": cell_text(f.get("博客分类")),
            "entities": entities,
            "intents": intents,
            "modifiers": modifiers,
            "anti_cannibal": cell_text(f.get("目标载体与防互抢")),
            "required_links": split_pool(cell_text(f.get("必绑内链目标"))),
            "deadline": deadline.isoformat() if deadline else "",
            "deadline_note": deadline_note,
            "current_progress_cell": cell_text(f.get("进度总览")),
            "total_combos": total_combos,
            "covered_count": covered_count,
            "uncovered_count": uncovered_count,
            "coverage_pct": coverage_pct,
            "status_breakdown": status_breakdown,
            "covered": covered_list,
            "uncovered": uncovered_list,
            "recommendations": recommendations,
        }
        dir_item["progress_summary"] = format_progress_summary(dir_item)
        directions_out.append(dir_item)

    directions_out.sort(key=lambda d: (PRIORITY_RANK.get(d["priority"], 3), d["direction_id"]))
    if wanted_dir and not directions_out:
        raise TopicDirectionError(f"选题方向库中未找到方向：{wanted_dir}")

    empty_categories = [cat for cat in CANONICAL_CATEGORIES if category_counts.get(cat, 0) == 0]
    totals = {
        "directions": len(directions_out),
        "total_combos": sum(d["total_combos"] for d in directions_out),
        "covered_combos": sum(d["covered_count"] for d in directions_out),
        "uncovered_combos": sum(d["uncovered_count"] for d in directions_out),
    }

    return {
        "date": ref_day.isoformat(),
        "totals": totals,
        "empty_categories": empty_categories,
        "category_counts": category_counts,
        "directions": directions_out,
    }


def sync_direction_progress(client: Any, cfg: dict[str, Any], report: dict[str, Any]) -> int:
    base_token, _, directions_table_id = _topics_tables(cfg)
    updated = 0
    for item in report.get("directions") or []:
        summary = item.get("progress_summary") or ""
        if not item.get("record_id") or summary == item.get("current_progress_cell"):
            continue
        client.upsert_record(
            base_token,
            directions_table_id,
            {"进度总览": summary},
            record_id=item["record_id"],
        )
        updated += 1
    return updated


def _next_topic_id(topic_rows: list[dict[str, Any]]) -> str:
    max_num = 0
    for row in topic_rows:
        tid = cell_text((row.get("fields") or {}).get("选题编号"))
        match = _SL_ID_RE.fullmatch(tid)
        if match:
            max_num = max(max_num, int(match.group(1)))
    return f"SL-{max_num + 1:03d}"


def add_topic_card(
    client: Any,
    cfg: dict[str, Any],
    *,
    title: str,
    keyword: str,
    intent: str,
    category: str,
    slug: str,
    evidence: str,
    anti_cannibal: str,
    direction_id: str | None = None,
    covered_combos: str = "",
    priority: str | None = None,
    topic_id: str | None = None,
    sync_progress: bool = False,
    locks_dir: Path = LOCKS_DIR,
    today: date | None = None,
) -> dict[str, Any]:
    ref_day = today or now_bj().date()
    clean_title = title.strip()
    clean_slug = slug.strip()
    clean_keyword = keyword.strip()
    clean_evidence = evidence.strip()
    clean_anti = anti_cannibal.strip()
    clean_dir = direction_id.strip().upper() if direction_id and direction_id.strip() else ""

    if not clean_title or len(clean_title) > 120:
        raise TopicDirectionError("选题标题不能为空且不能超过 120 字")
    if not SLUG_RE.fullmatch(clean_slug):
        raise TopicDirectionError(f"目标Slug 格式非法：{clean_slug!r}（仅允许小写字母、数字和连字符）")
    if category not in CANONICAL_CATEGORIES:
        raise TopicDirectionError(f"博客分类非法：{category!r}（须为 10 规范分类之一）")
    if intent not in VALID_INTENTS:
        raise TopicDirectionError(f"意图类型非法：{intent!r}（可选：{', '.join(VALID_INTENTS)}）")
    if not clean_keyword or not clean_evidence or not clean_anti:
        raise TopicDirectionError("目标关键词、需求证据、承接页防互抢均不能为空")

    parsed_combos = parse_combo_pairs(covered_combos)
    if covered_combos.strip() and not parsed_combos:
        raise TopicDirectionError(f"覆盖组合格式无效：{covered_combos!r}（期望「实体 | 意图」，多组用逗号分隔）")
    normalized_combos_str = ", ".join(canonical_combo(e, i) for e, i in parsed_combos)

    base_token, topics_table_id, directions_table_id = _topics_tables(cfg)

    with file_lock("topics-add", blocking=True, locks_dir=locks_dir):
        effective_priority = (priority or "").strip().upper()
        if clean_dir and clean_dir != "ADHOC":
            dir_rows = client.list_records(base_token, directions_table_id)
            dir_row = next(
                (r for r in dir_rows if cell_text((r.get("fields") or {}).get("方向编号")).upper() == clean_dir),
                None,
            )
            if not dir_row:
                raise TopicDirectionError(f"选题方向库中不存在来源方向：{clean_dir}")
            if not effective_priority:
                effective_priority = cell_text((dir_row.get("fields") or {}).get("优先级")).upper() or "P1"
        if not effective_priority:
            effective_priority = "P1"
        if effective_priority not in VALID_PRIORITIES:
            raise TopicDirectionError(f"优先级非法：{effective_priority!r}（仅支持 P0 / P1 / P2）")

        cms_rows = _load_cms_rows(client, cfg)
        cms_slugs = {cell_text((r.get("fields") or {}).get("Slug")) for r in cms_rows}
        if clean_slug in cms_slugs:
            raise TopicDirectionError(f"目标Slug 与线上博客 CMS 重复：{clean_slug}")

        topic_rows = client.list_records(base_token, topics_table_id)
        existing_ids: set[str] = set()
        existing_slugs: set[str] = set()
        existing_dir_combos: set[tuple[str, str]] = set()
        for row in topic_rows:
            f = row.get("fields") or {}
            tid = cell_text(f.get("选题编号"))
            if tid:
                existing_ids.add(tid.upper())
            st = cell_text(f.get("管线状态"))
            if st == "弃用":
                continue
            r_slug = cell_text(f.get("目标Slug"))
            if r_slug:
                existing_slugs.add(r_slug)
            if clean_dir and cell_text(f.get("来源方向")).upper() == clean_dir:
                for e, i in parse_combo_pairs(cell_text(f.get("覆盖组合"))):
                    existing_dir_combos.add((e.lower(), i.lower()))

        if clean_slug in existing_slugs:
            raise TopicDirectionError(f"目标Slug 与现有选题管线重复：{clean_slug}")

        if clean_dir and parsed_combos:
            dups = [
                canonical_combo(e, i)
                for e, i in parsed_combos
                if (e.lower(), i.lower()) in existing_dir_combos
            ]
            if dups:
                raise TopicDirectionError(
                    f"方向 {clean_dir} 下以下组合已被现有非弃用选题覆盖，拒绝重复开卡：{', '.join(dups)}"
                )

        assigned_id = topic_id.strip().upper() if topic_id and topic_id.strip() else _next_topic_id(topic_rows)
        if assigned_id in existing_ids:
            raise TopicDirectionError(f"选题编号已存在：{assigned_id}")

        payload: dict[str, Any] = {
            "选题编号": assigned_id,
            "选题标题": clean_title,
            "目标关键词": clean_keyword,
            "意图类型": intent,
            "博客分类": category,
            "目标Slug": clean_slug,
            "需求证据": clean_evidence,
            "承接页防互抢": clean_anti,
            "优先级": effective_priority,
            "来源方向": clean_dir or "ADHOC",
            "覆盖组合": normalized_combos_str,
            "管线状态": "briefed",
            "更新日期": ref_day.isoformat(),
        }
        res = client.upsert_record(base_token, topics_table_id, payload)
        record_id = ((res.get("record") or {}).get("record_id_list") or [res.get("record_id") or ""])[0]

        progress_synced = 0
        if sync_progress and clean_dir and clean_dir != "ADHOC":
            rep = analyze_directions(client, cfg, direction_id=clean_dir, today=ref_day)
            progress_synced = sync_direction_progress(client, cfg, rep)

    return {
        "record_id": record_id,
        "topic_id": assigned_id,
        "title": clean_title,
        "slug": clean_slug,
        "category": category,
        "priority": effective_priority,
        "direction_id": clean_dir or "ADHOC",
        "covered_combos": normalized_combos_str,
        "status": "briefed",
        "progress_synced": progress_synced,
    }


def _print_human_report(report: dict[str, Any], synced: int | None = None) -> None:
    totals = report["totals"]
    print(
        f"选题方向库盘点（{report['date']}）：共 {totals['directions']} 个方向，"
        f"组合 {totals['covered_combos']}/{totals['total_combos']} 已覆盖，"
        f"未覆盖 {totals['uncovered_combos']}。"
    )
    if report["empty_categories"]:
        print(f"空白博客分类（0 篇）：{', '.join(report['empty_categories'])}")
    if synced is not None:
        print(f"已同步回写飞书进度总览：{synced} 个方向")
    for d in report["directions"]:
        print(f"\n[{d['priority']}][{d['state']}] {d['direction_id']} · {d['name']} ({d['category']})")
        print(f"  进度：{d['progress_summary']}")
        if d["covered"]:
            cov_text = "; ".join(
                f"{c['combo']} ({c['topic_id'] or c['source']}:{c['status']})" for c in d["covered"]
            )
            print(f"  已做：{cov_text}")
        if d["uncovered"]:
            print(f"  未做：{', '.join(d['uncovered'])}")
        for rec in d["recommendations"]:
            print(f"  建议 [{rec['code']}]：{rec['message']}")


def main(argv: list[str] | None = None) -> int:
    raw_argv = list(sys.argv[1:] if argv is None else argv)
    if raw_argv and raw_argv[0] == "add-topic":
        parser = argparse.ArgumentParser(description="校验并写入新 briefed 选题卡到飞书选题与内容管线")
        parser.add_argument("--title", required=True, help="选题标题（≤120 字）")
        parser.add_argument("--keyword", required=True, help="目标关键词")
        parser.add_argument("--intent", required=True, choices=VALID_INTENTS, help="意图类型")
        parser.add_argument("--category", required=True, choices=CANONICAL_CATEGORIES, help="博客分类")
        parser.add_argument("--slug", required=True, help="目标Slug（kebab-case）")
        parser.add_argument("--evidence", required=True, help="需求证据（附实测 URL 或数据）")
        parser.add_argument("--anti-cannibal", required=True, help="承接页防互抢说明")
        parser.add_argument("--direction", help="来源方向编号（如 DIR-001，临时定向可不填自动记 ADHOC）")
        parser.add_argument("--combos", default="", help="覆盖组合（如 'n8n | 迁移教程, n8n | 替代方案'）")
        parser.add_argument("--priority", choices=VALID_PRIORITIES, help="优先级 P0/P1/P2（默认继承方向优先级或 P1）")
        parser.add_argument("--topic-id", help="指定选题编号（省略则自动递增 SL-NNN）")
        parser.add_argument("--no-sync-progress", action="store_true", help="开卡后不回写选题方向库进度总览")
        parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
        parser.add_argument("--json", action="store_true", dest="as_json", help="输出 JSON")
        args = parser.parse_args(raw_argv[1:])

        cfg = load_config()
        identity = args.identity or cfg.get("runtime_identity") or "bot"
        client = LarkClient(identity=identity)
        try:
            res = add_topic_card(
                client,
                cfg,
                title=args.title,
                keyword=args.keyword,
                intent=args.intent,
                category=args.category,
                slug=args.slug,
                evidence=args.evidence,
                anti_cannibal=args.anti_cannibal,
                direction_id=args.direction,
                covered_combos=args.combos,
                priority=args.priority,
                topic_id=args.topic_id,
                sync_progress=not args.no_sync_progress,
                locks_dir=LOCKS_DIR,
            )
        except TopicDirectionError as exc:
            print(f"[TOPIC_ERROR] {exc}", file=sys.stderr)
            return 2

        if args.as_json:
            print(json.dumps(res, ensure_ascii=False, indent=2))
        else:
            print(
                f"[briefed] [{res['priority']}] {res['topic_id']} ({res['direction_id']}) "
                f"{res['title']} -> slug={res['slug']}"
            )
        return 0

    if raw_argv and raw_argv[0] == "report":
        raw_argv = raw_argv[1:]

    parser = argparse.ArgumentParser(description="盘点选题方向库覆盖进度、未做缺口与优化建议")
    parser.add_argument("--direction", help="只盘点指定方向编号（如 DIR-001）")
    parser.add_argument("--sync-progress", action="store_true", help="将最新进度总览同步写回飞书选题方向库")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    parser.add_argument("--json", action="store_true", dest="as_json", help="输出 JSON")
    args = parser.parse_args(raw_argv)

    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)
    try:
        report = analyze_directions(client, cfg, direction_id=args.direction)
        synced = sync_direction_progress(client, cfg, report) if args.sync_progress else None
    except TopicDirectionError as exc:
        print(f"[DIRECTION_ERROR] {exc}", file=sys.stderr)
        return 2

    if synced is not None:
        report["progress_synced"] = synced

    if args.as_json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        _print_human_report(report, synced=synced)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
