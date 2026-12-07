#!/usr/bin/env python3
"""Fetch a Job's live specification Markdown directly from Feishu 任务总表."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from feishu_ops import FeishuError, LarkClient, cell_text, load_config


def fetch_job_markdown(client: LarkClient, cfg: dict, job_id: str) -> tuple[dict, str]:
    tb = cfg["ops_space"]["tasks_base"]
    rows = client.list_records(tb["base_token"], tb["jobs_table_id"])
    row = next((r for r in rows if cell_text((r.get("fields") or {}).get("任务ID")) == job_id), None)
    if not row:
        raise FeishuError(f"任务总表中未找到任务：{job_id}")
    fields = row.get("fields") or {}
    doc_token = cell_text(fields.get("作业书Token"))
    if not doc_token:
        raise FeishuError(f"任务 {job_id} 缺少「作业书Token」字段")
    markdown = client.fetch_doc_markdown(doc_token)
    return fields, markdown


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="从飞书实时拉取指定 Job 的完整说明书正文")
    parser.add_argument("job_id", help="任务ID（如 content-shift、topic-mining）")
    parser.add_argument("--out", help="可选：写入本地文件路径")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    args = parser.parse_args(argv)

    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)
    fields, markdown = fetch_job_markdown(client, cfg, args.job_id)

    header = (
        f"<!-- job_id={args.job_id} status={cell_text(fields.get('启用状态'))} "
        f"cadence={cell_text(fields.get('频率'))} at={cell_text(fields.get('执行时间'))} "
        f"trigger={cell_text(fields.get('所属班次'))} -->\n"
    )
    content = header + markdown.rstrip() + "\n"
    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(content, encoding="utf-8")
        print(f"已写入 {out_path}（{len(content)} 字符）")
    else:
        print(content, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
