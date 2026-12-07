#!/usr/bin/env python3
"""Archive operational reports into Feishu 运营报告归档/YYYY-MM/ by date."""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from checklist import now_bj
from feishu_ops import LarkClient, load_config
from locks import LOCKS_DIR, file_lock

REPORT_TYPES = ("daily", "webmaster", "weekly")
REPORTS_ROOT_INTRO = (
    "按月份（`YYYY-MM`）归档，每月目录下直接按日期平铺日报、站长分析与周报"
    "（如 `YYYY-MM-DD 官网运营日报`、`YYYY-MM-DD 站长分析`、`YYYY-Www 官网运营周报`）。"
)


class ReportArchiveError(RuntimeError):
    """Raised when report archiving input or Feishu configuration is invalid."""


def month_title_for(day: date) -> str:
    return day.strftime("%Y-%m")


def report_title_for(report_type: str, day: date, custom_title: str | None = None) -> str:
    if custom_title and custom_title.strip():
        return custom_title.strip()
    if report_type == "daily":
        return f"{day.isoformat()} 官网运营日报"
    if report_type == "webmaster":
        return f"{day.isoformat()} 站长分析"
    if report_type == "weekly":
        iso_year, iso_week, _ = day.isocalendar()
        return f"{iso_year}-W{iso_week:02d} 官网运营周报"
    raise ReportArchiveError(
        f"不支持的报告类型：{report_type!r}（仅支持 {', '.join(REPORT_TYPES)}，或通过 --title 指定标题）"
    )


def render_reports_root_index(tenant: str, month_nodes: list[dict[str, Any]]) -> str:
    base = tenant.rstrip("/")
    ordered = sorted(month_nodes, key=lambda n: str(n.get("title") or ""), reverse=True)
    lines = ["# 运营报告归档", "", REPORTS_ROOT_INTRO, "", "## 按月归档"]
    if not ordered:
        lines.append("（暂无归档月份）")
    for node in ordered:
        lines.append(f"- [{node['title']}]({base}/wiki/{node['node_token']})")
    lines.append("")
    return "\n".join(lines)


def render_month_index(month_title: str, tenant: str, report_nodes: list[dict[str, Any]]) -> str:
    base = tenant.rstrip("/")
    ordered = sorted(report_nodes, key=lambda n: str(n.get("title") or ""), reverse=True)
    lines = [
        f"# {month_title}",
        "",
        "本月日报、站长分析与周报按日期倒序归档于此。",
        "",
        "## 本月报告",
    ]
    if not ordered:
        lines.append("（本月暂无报告，运行 `report_archive.py` 后自动归档）")
    for node in ordered:
        lines.append(f"- [{node['title']}]({base}/wiki/{node['node_token']})")
    lines.append("")
    return "\n".join(lines)


def _ensure_matching_h1(title: str, markdown: str) -> str:
    """Keep leading H1 identical to Wiki node title so Feishu overwrite never renames the node."""
    lines = markdown.replace("\r\n", "\n").splitlines()
    first_idx = next((i for i, line in enumerate(lines) if line.strip()), None)
    if first_idx is None:
        return f"# {title}\n"
    first_line = lines[first_idx].strip()
    if first_line == f"# {title}":
        return markdown
    if first_line.startswith("# "):
        lines[first_idx] = f"## {first_line[2:].strip()}"
    body = "\n".join(lines[first_idx:])
    return f"# {title}\n\n{body}\n"


def _find_or_create_docx(
    client: Any,
    space_id: str,
    parent_node_token: str,
    title: str,
) -> tuple[dict[str, Any], list[dict[str, Any]], bool]:
    children = client.list_wiki_children(space_id, parent_node_token)
    for item in children:
        if item.get("title") == title and item.get("obj_type") == "docx":
            return item, children, False
    created = client.create_wiki_node(
        space_id=space_id,
        parent_node_token=parent_node_token,
        title=title,
        obj_type="docx",
    )
    node = {
        "node_token": created.get("node_token") or "",
        "obj_token": created.get("obj_token") or "",
        "obj_type": created.get("obj_type") or "docx",
        "title": created.get("title") or title,
    }
    if not node["node_token"] or not node["obj_token"]:
        raise ReportArchiveError(f"创建飞书报告节点 {title} 未返回 node_token/obj_token：{created}")
    children.append(node)
    return node, children, True


def _resolve_reports_root_obj_token(client: Any, cfg: dict[str, Any]) -> str | None:
    ops = cfg.get("ops_space") or {}
    space_id = ops.get("space_id")
    root_token = ops.get("root_node_token")
    reports_token = ops.get("reports_folder_token")
    if not (space_id and root_token and reports_token):
        return None
    siblings = client.list_wiki_children(space_id, root_token)
    node = next((n for n in siblings if n.get("node_token") == reports_token), None)
    return str(node.get("obj_token")) if node and node.get("obj_token") else None


def archive_report(
    client: Any,
    cfg: dict[str, Any],
    *,
    report_type: str,
    markdown: str,
    day: date | None = None,
    title: str | None = None,
    locks_dir: Path = LOCKS_DIR,
) -> dict[str, Any]:
    if not markdown or not markdown.strip():
        raise ReportArchiveError("报告正文为空，拒绝归档")

    target_day = day or now_bj().date()
    report_title = report_title_for(report_type, target_day, custom_title=title)
    month_title = month_title_for(target_day)

    tenant = cfg["tenant_base_url"].rstrip("/")
    ops = cfg.get("ops_space") or {}
    space_id = ops.get("space_id")
    reports_token = ops.get("reports_folder_token")
    if not (space_id and reports_token):
        raise ReportArchiveError("operations/config/feishu.json 缺少 reports_folder_token，请先运行 init_feishu_db.py")

    with file_lock("feishu-reports-archive", blocking=True, locks_dir=locks_dir):
        month_node, month_siblings, month_created = _find_or_create_docx(
            client, space_id, reports_token, month_title
        )
        report_node, report_siblings, report_created = _find_or_create_docx(
            client, space_id, month_node["node_token"], report_title
        )
        client.overwrite_doc_markdown(report_node["obj_token"], _ensure_matching_h1(report_title, markdown))
        client.overwrite_doc_markdown(
            month_node["obj_token"],
            render_month_index(month_title, tenant, report_siblings),
        )
        if month_created:
            root_obj = _resolve_reports_root_obj_token(client, cfg)
            if root_obj:
                client.overwrite_doc_markdown(
                    root_obj,
                    render_reports_root_index(tenant, month_siblings),
                )

    return {
        "created": report_created,
        "month": month_title,
        "month_node_token": month_node["node_token"],
        "title": report_title,
        "node_token": report_node["node_token"],
        "obj_token": report_node["obj_token"],
        "url": f"{tenant}/wiki/{report_node['node_token']}",
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="将运营报告按 YYYY-MM 归档到飞书「运营报告归档」")
    parser.add_argument(
        "--type",
        dest="report_type",
        default="daily",
        choices=REPORT_TYPES,
        help="报告类型：daily / webmaster / weekly（默认 daily）",
    )
    parser.add_argument("--date", help="归档日期 YYYY-MM-DD（默认今日北京时间）")
    parser.add_argument("--title", help="自定义报告标题（可选，覆盖默认日期标题）")
    src = parser.add_mutually_exclusive_group(required=True)
    src.add_argument("--file", help="Markdown 正文文件路径")
    src.add_argument("--content", help="直接传入 Markdown 正文，传 '-' 表示从 stdin 读取")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    parser.add_argument("--json", action="store_true", dest="as_json", help="输出 JSON")
    args = parser.parse_args(argv)

    if args.file:
        markdown = Path(args.file).read_text(encoding="utf-8")
    elif args.content == "-":
        markdown = sys.stdin.read()
    else:
        markdown = args.content or ""

    day = date.fromisoformat(args.date) if args.date else now_bj().date()
    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)

    try:
        res = archive_report(
            client,
            cfg,
            report_type=args.report_type,
            markdown=markdown,
            day=day,
            title=args.title,
            locks_dir=LOCKS_DIR,
        )
    except ReportArchiveError as exc:
        print(f"[REPORT_ARCHIVE_ERROR] {exc}", file=sys.stderr)
        return 2

    if args.as_json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        verb = "新建" if res["created"] else "更新"
        print(f"[{verb}] {res['month']}/{res['title']} -> {res['url']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
