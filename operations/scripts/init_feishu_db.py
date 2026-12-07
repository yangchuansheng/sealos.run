#!/usr/bin/env python3
"""Idempotent Feishu operational database bootstrapper under 官网运营（禁删）."""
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
from feishu_ops import CONFIG_PATH, FeishuError, LarkClient, cell_text, cell_url, load_config, save_config
from report_archive import month_title_for, render_month_index, render_reports_root_index
from seed_content import (
    CHECKLIST_TABLE_FIELDS,
    DIRECTIONS_TABLE_FIELDS,
    JOBS_TABLE_FIELDS,
    STARTER_DIRECTIONS,
    STARTER_JOBS,
    TOPICS_TABLE_FIELDS,
    render_folder_index,
    render_root_index,
    render_truth_docs,
)


def _extract_table_id(resp: dict[str, Any]) -> str:
    for key in ("table_id", "id"):
        if isinstance(resp.get(key), str) and resp[key]:
            return resp[key]
    nested = resp.get("table")
    if isinstance(nested, dict):
        for key in ("id", "table_id"):
            if isinstance(nested.get(key), str) and nested[key]:
                return nested[key]
    raise FeishuError(f"create_table 未返回 table_id：{resp}")


def _ensure_table_schema(
    client: Any,
    base_token: str,
    table_id: str,
    target_name: str,
    target_fields: list[dict[str, Any]],
    *,
    current_name: str | None = None,
    delete_blank_primary: bool = True,
) -> None:
    if current_name != target_name:
        client.update_table(base_token, table_id, target_name)

    existing_fields = client.list_fields(base_token, table_id)
    if not existing_fields:
        raise FeishuError(f"表 {table_id} 未返回任何字段")

    primary_target = target_fields[0]
    existing_names = {f.get("name") for f in existing_fields}
    if primary_target["name"] not in existing_names:
        primary_candidate = (
            next((f for f in existing_fields if f.get("is_primary")), None)
            or next((f for f in existing_fields if f.get("name") in ("文本", "多行文本", "Text")), None)
            or next((f for f in existing_fields if f.get("type") == "text"), None)
            or existing_fields[0]
        )
        client.update_field(base_token, table_id, primary_candidate["id"], primary_target)
        existing_names.discard(primary_candidate.get("name"))
        existing_names.add(primary_target["name"])

    for field_def in target_fields[1:]:
        if field_def["name"] not in existing_names:
            client.create_field(base_token, table_id, field_def)
            existing_names.add(field_def["name"])

    if delete_blank_primary:
        rows = client.list_records(base_token, table_id)
        blank_ids = [
            r["record_id"]
            for r in rows
            if all(not cell_text(v) for v in (r.get("fields") or {}).values())
        ]
        if blank_ids:
            client.delete_records(base_token, table_id, blank_ids)


def _ensure_wiki_child(
    client: Any,
    space_id: str,
    parent_token: str,
    title: str,
    *,
    obj_type: str = "docx",
    children_cache: dict[str, list[dict[str, Any]]] | None = None,
) -> tuple[dict[str, Any], bool]:
    if children_cache is not None and parent_token in children_cache:
        siblings = children_cache[parent_token]
    else:
        siblings = client.list_wiki_children(space_id, parent_token)
        if children_cache is not None:
            children_cache[parent_token] = siblings

    for item in siblings:
        if item.get("title") == title and item.get("obj_type") == obj_type:
            return item, False

    created = client.create_wiki_node(
        space_id=space_id,
        parent_node_token=parent_token,
        title=title,
        obj_type=obj_type,
    )
    node = {
        "node_token": created.get("node_token") or "",
        "obj_token": created.get("obj_token") or "",
        "obj_type": created.get("obj_type") or obj_type,
        "title": created.get("title") or title,
    }
    if not node["node_token"] or not node["obj_token"]:
        raise FeishuError(f"创建知识库节点 {title} 未返回 node_token/obj_token：{created}")
    siblings.append(node)
    return node, True


def init_feishu_database(
    client: Any,
    cfg: dict[str, Any],
    *,
    overwrite_docs: bool = False,
    skip_bot_grant: bool = False,
    save_path: Path | None = CONFIG_PATH,
    today: date | None = None,
) -> dict[str, Any]:
    ref_today = today or now_bj().date()
    tenant = cfg["tenant_base_url"].rstrip("/")
    ops = cfg["ops_space"]
    space_id = ops["space_id"]
    root_node_token = ops["root_node_token"]
    bot_app_id = cfg["bot_app_id"]
    children_cache: dict[str, list[dict[str, Any]]] = {}
    created_any = False

    # 1. Grant bot access to Sealos 国区运营 space (always via user identity)
    bot_granted = False
    if not skip_bot_grant:
        members = client.list_wiki_members(space_id, identity="user")
        already_member = any(m.get("member_id") == bot_app_id for m in members)
        if not already_member:
            try:
                client.add_wiki_member(
                    space_id,
                    member_type="appid",
                    member_id=bot_app_id,
                    member_role="admin",
                    identity="user",
                )
                bot_granted = True
            except FeishuError as exc:
                # Feishu stores appid members under their bot open_id, so member-list does not show cli_*
                if "131008" not in str(exc) and "already exist" not in str(exc).lower():
                    raise

    # 2. Configure existing 任务总表 (tblM588xYVAHylTo)
    tasks_cfg = ops["tasks_base"]
    tasks_base_token = tasks_cfg["base_token"]
    jobs_table_id = tasks_cfg["jobs_table_id"]
    task_tables = client.list_tables(tasks_base_token)
    jobs_tbl_meta = next((t for t in task_tables if t.get("id") == jobs_table_id), None)
    if not jobs_tbl_meta:
        raise FeishuError(f"任务列表 Base ({tasks_base_token}) 中未找到表 {jobs_table_id}")
    _ensure_table_schema(
        client,
        tasks_base_token,
        jobs_table_id,
        "任务总表",
        JOBS_TABLE_FIELDS,
        current_name=jobs_tbl_meta.get("name"),
        delete_blank_primary=True,
    )

    # 3. Create or verify 每日执行清单 table inside same Base
    checklist_meta = next((t for t in task_tables if t.get("name") == "每日执行清单"), None)
    if checklist_meta is None:
        created_tbl = client.create_table(tasks_base_token, "每日执行清单", CHECKLIST_TABLE_FIELDS)
        checklist_table_id = _extract_table_id(created_tbl)
        created_any = True
        _ensure_table_schema(
            client,
            tasks_base_token,
            checklist_table_id,
            "每日执行清单",
            CHECKLIST_TABLE_FIELDS,
            current_name="每日执行清单",
            delete_blank_primary=True,
        )
    else:
        checklist_table_id = checklist_meta["id"]
        _ensure_table_schema(
            client,
            tasks_base_token,
            checklist_table_id,
            "每日执行清单",
            CHECKLIST_TABLE_FIELDS,
            current_name=checklist_meta.get("name"),
            delete_blank_primary=True,
        )
    tasks_cfg["checklist_table_id"] = checklist_table_id

    # 4a. 任务说明书 folder + 8 starter Job docs
    job_docs_folder, folder_created = _ensure_wiki_child(
        client, space_id, root_node_token, "任务说明书", obj_type="docx", children_cache=children_cache
    )
    created_any = created_any or folder_created
    ops["job_docs_folder_token"] = job_docs_folder["node_token"]

    job_doc_nodes: dict[str, dict[str, Any]] = {}
    job_links: list[tuple[str, str]] = []
    for job in STARTER_JOBS:
        doc_title = f"{job['job_id']} · {job['name']}"
        node, node_created = _ensure_wiki_child(
            client,
            space_id,
            job_docs_folder["node_token"],
            doc_title,
            obj_type="docx",
            children_cache=children_cache,
        )
        created_any = created_any or node_created
        if node_created or overwrite_docs:
            client.overwrite_doc_markdown(node["obj_token"], job["doc_markdown"])
        job_doc_nodes[job["job_id"]] = node
        job_links.append((doc_title, f"{tenant}/wiki/{node['node_token']}"))

    if folder_created or overwrite_docs:
        client.overwrite_doc_markdown(
            job_docs_folder["obj_token"],
            render_folder_index(
                "任务说明书",
                "每个定时任务对应一篇独立作业书；直接在此编辑文档内容，下次调度运行自动按最新文档执行。",
                job_links,
            ),
        )

    # 4b. 选题与内容管线 Bitable
    topics_node, topics_created = _ensure_wiki_child(
        client, space_id, root_node_token, "选题与内容管线", obj_type="bitable", children_cache=children_cache
    )
    created_any = created_any or topics_created
    topics_base_token = topics_node["obj_token"]
    topics_tables = client.list_tables(topics_base_token)
    topics_tbl_meta = next((t for t in topics_tables if t.get("name") == "选题与内容管线"), None)
    if topics_tbl_meta is not None:
        topics_table_id = topics_tbl_meta["id"]
        topics_current_name = topics_tbl_meta.get("name")
    elif topics_tables:
        topics_table_id = topics_tables[0]["id"]
        topics_current_name = topics_tables[0].get("name")
    else:
        created_topics_tbl = client.create_table(topics_base_token, "选题与内容管线", TOPICS_TABLE_FIELDS)
        topics_table_id = _extract_table_id(created_topics_tbl)
        topics_current_name = "选题与内容管线"
        created_any = True

    _ensure_table_schema(
        client,
        topics_base_token,
        topics_table_id,
        "选题与内容管线",
        TOPICS_TABLE_FIELDS,
        current_name=topics_current_name,
        delete_blank_primary=True,
    )

    # 4b-2. 选题方向库 table inside the same topics_base (idempotent schema + starter seed)
    directions_meta = next((t for t in topics_tables if t.get("name") == "选题方向库"), None)
    if directions_meta is None:
        created_dir_tbl = client.create_table(topics_base_token, "选题方向库", DIRECTIONS_TABLE_FIELDS)
        directions_table_id = _extract_table_id(created_dir_tbl)
        directions_current_name = "选题方向库"
        created_any = True
    else:
        directions_table_id = directions_meta["id"]
        directions_current_name = directions_meta.get("name")

    _ensure_table_schema(
        client,
        topics_base_token,
        directions_table_id,
        "选题方向库",
        DIRECTIONS_TABLE_FIELDS,
        current_name=directions_current_name,
        delete_blank_primary=True,
    )

    existing_dirs = client.list_records(topics_base_token, directions_table_id)
    existing_dir_ids = {
        cell_text((r.get("fields") or {}).get("方向编号"))
        for r in existing_dirs
        if cell_text((r.get("fields") or {}).get("方向编号"))
    }
    directions_created = 0
    directions_existing = 0
    for direction in STARTER_DIRECTIONS:
        if direction["方向编号"] in existing_dir_ids:
            directions_existing += 1
            continue
        client.upsert_record(topics_base_token, directions_table_id, dict(direction))
        directions_created += 1

    ops["topics_base"] = {
        "node_token": topics_node["node_token"],
        "base_token": topics_base_token,
        "table_id": topics_table_id,
        "directions_table_id": directions_table_id,
    }

    # 4c. 产品真源与决策 folder + 3 truth docs
    truth_folder, truth_folder_created = _ensure_wiki_child(
        client, space_id, root_node_token, "产品真源与决策", obj_type="docx", children_cache=children_cache
    )
    created_any = created_any or truth_folder_created
    ops["truth_folder_token"] = truth_folder["node_token"]

    truth_links: list[tuple[str, str]] = []
    for key, (doc_title, md) in render_truth_docs(cfg).items():
        node, node_created = _ensure_wiki_child(
            client,
            space_id,
            truth_folder["node_token"],
            doc_title,
            obj_type="docx",
            children_cache=children_cache,
        )
        created_any = created_any or node_created
        if node_created or overwrite_docs:
            client.overwrite_doc_markdown(node["obj_token"], md)
        ops["truth_docs"][key] = node["node_token"]
        truth_links.append((doc_title, f"{tenant}/wiki/{node['node_token']}"))

    if truth_folder_created or overwrite_docs:
        client.overwrite_doc_markdown(
            truth_folder["obj_token"],
            render_folder_index(
                "产品真源与决策",
                "所有选题、写作与独立审稿的唯一事实依据，禁止超出本文档与官网实测凭空编造。",
                truth_links,
            ),
        )

    # 4d. 运营报告归档 folder + YYYY-MM month directory (reports flat inside each month with date prefix)
    reports_folder, reports_folder_created = _ensure_wiki_child(
        client, space_id, root_node_token, "运营报告归档", obj_type="docx", children_cache=children_cache
    )
    created_any = created_any or reports_folder_created
    ops["reports_folder_token"] = reports_folder["node_token"]
    ops.pop("reports_subfolders", None)

    cur_month = month_title_for(ref_today)
    month_node, month_created = _ensure_wiki_child(
        client,
        space_id,
        reports_folder["node_token"],
        cur_month,
        obj_type="docx",
        children_cache=children_cache,
    )
    created_any = created_any or month_created
    if month_created or overwrite_docs:
        month_reports = client.list_wiki_children(space_id, month_node["node_token"])
        client.overwrite_doc_markdown(
            month_node["obj_token"],
            render_month_index(cur_month, tenant, month_reports),
        )

    if reports_folder_created or month_created or overwrite_docs:
        all_months = children_cache.get(reports_folder["node_token"]) or client.list_wiki_children(
            space_id, reports_folder["node_token"]
        )
        client.overwrite_doc_markdown(
            reports_folder["obj_token"],
            render_reports_root_index(tenant, all_months),
        )

    # 5. Upsert 8 starter Jobs into 任务总表 (preserve user edits on existing jobs!)
    existing_jobs = client.list_records(tasks_base_token, jobs_table_id)
    existing_by_id = {
        cell_text((r.get("fields") or {}).get("任务ID")): r
        for r in existing_jobs
        if cell_text((r.get("fields") or {}).get("任务ID"))
    }
    jobs_created = 0
    jobs_existing = 0

    for job in STARTER_JOBS:
        jid = job["job_id"]
        doc_node = job_doc_nodes[jid]
        doc_token = doc_node["node_token"]
        doc_url = f"{tenant}/wiki/{doc_token}"

        if jid in existing_by_id:
            jobs_existing += 1
            row = existing_by_id[jid]
            cur_fields = row.get("fields") or {}
            patch: dict[str, Any] = {}
            if cell_text(cur_fields.get("作业书Token")) != doc_token:
                patch["作业书Token"] = doc_token
            if cell_url(cur_fields.get("作业书文档")) != doc_url:
                patch["作业书文档"] = doc_url
            if patch:
                client.upsert_record(tasks_base_token, jobs_table_id, patch, record_id=row["record_id"])
            continue

        row_payload: dict[str, Any] = {
            "任务ID": jid,
            "任务名称": job["name"],
            "分类": job["category"],
            "启用状态": job["status"],
            "频率": job["cadence"],
            "执行时间": job["schedule"],
            "所属班次": job["owner"],
            "作业书文档": doc_url,
            "作业书Token": doc_token,
            "最近状态": "未运行",
            "版本号": job["version"],
        }
        if job.get("timeout_min") is not None:
            row_payload["超时分钟"] = job["timeout_min"]
        client.upsert_record(tasks_base_token, jobs_table_id, row_payload)
        jobs_created += 1

    # 6. Write root navigation homepage and persist operations/config/feishu.json
    if created_any or overwrite_docs:
        root_doc_target = ops.get("root_doc_id") or root_node_token
        client.overwrite_doc_markdown(root_doc_target, render_root_index(cfg, job_links))

    if save_path is not None:
        save_config(cfg, save_path)

    return {
        "bot_granted": bot_granted,
        "jobs_created": jobs_created,
        "jobs_existing": jobs_existing,
        "directions_created": directions_created,
        "directions_existing": directions_existing,
        "checklist_table_id": checklist_table_id,
        "topics_base": ops["topics_base"],
        "config": cfg,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="幂等初始化飞书「官网运营（禁删）」运营数据库")
    parser.add_argument("--overwrite-docs", action="store_true", help="强制覆盖重写已存在的作业书、真源与首页文档")
    parser.add_argument("--skip-bot-grant", action="store_true", help="跳过为机器人添加知识空间成员步骤")
    parser.add_argument("--as", dest="identity", default="user", choices=("user", "bot"), help="初始化使用的飞书身份（默认 user）")
    args = parser.parse_args(argv)

    cfg = load_config()
    client = LarkClient(identity=args.identity)
    result = init_feishu_database(
        client,
        cfg,
        overwrite_docs=args.overwrite_docs,
        skip_bot_grant=args.skip_bot_grant,
        save_path=CONFIG_PATH,
    )
    summary = {k: v for k, v in result.items() if k != "config"}
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
