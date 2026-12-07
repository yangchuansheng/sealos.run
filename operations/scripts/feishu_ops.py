"""Strict fail-closed lark-cli wrapper for Sealos Feishu ops database."""
from __future__ import annotations

import json
import os
import re
import subprocess
from pathlib import Path
from typing import Any, Callable

from locks import LOCKS_DIR, OPS_ROOT, file_lock

CONFIG_PATH = OPS_ROOT / "config" / "feishu.json"
_MARKDOWN_LINK_RE = re.compile(r"^\[[^\]]*\]\((https?://[^)\s]+)\)$")


class FeishuError(RuntimeError):
    """Raised whenever lark-cli fails or returns ok != true."""


def load_config(path: Path | None = None) -> dict[str, Any]:
    cfg_path = path or CONFIG_PATH
    if not cfg_path.exists():
        raise FeishuError(f"缺少飞书配置文件：{cfg_path}")
    data = json.loads(cfg_path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise FeishuError(f"飞书配置文件不是 JSON 对象：{cfg_path}")
    return data


def save_config(cfg: dict[str, Any], path: Path | None = None) -> None:
    cfg_path = path or CONFIG_PATH
    cfg_path.parent.mkdir(parents=True, exist_ok=True)
    cfg_path.write_text(json.dumps(cfg, ensure_ascii=False, indent="\t") + "\n", encoding="utf-8")


def _extract_json_envelope(raw: str) -> dict[str, Any]:
    text = raw.strip()
    if not text:
        raise FeishuError("lark-cli 返回空输出")
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        idx = text.find("\n{")
        if idx == -1:
            idx = text.find("{")
        if idx == -1:
            raise FeishuError(f"lark-cli 返回非 JSON 输出：{text[:200]}")
        candidate = text[idx:].strip()
        try:
            parsed = json.loads(candidate)
        except json.JSONDecodeError as exc:
            raise FeishuError(f"lark-cli JSON 解析失败：{exc}；原文前缀={text[:200]}") from exc
    if not isinstance(parsed, dict):
        raise FeishuError(f"lark-cli 返回顶层非对象：{type(parsed).__name__}")
    return parsed


def _format_error(envelope: dict[str, Any], stderr: str, returncode: int) -> str:
    err = envelope.get("error")
    if isinstance(err, dict):
        code = err.get("code")
        msg = err.get("message") or err.get("subtype") or str(err)
        hint = err.get("hint")
        parts = [f"code={code}" if code is not None else f"rc={returncode}", str(msg)]
        if hint:
            parts.append(f"hint={hint}")
        return " | ".join(parts)
    detail = stderr.strip() or json.dumps(envelope, ensure_ascii=False)[:300]
    return f"rc={returncode} | {detail}"


class LarkClient:
    """Thin, fail-closed wrapper over lark-cli with per-table serialization."""

    def __init__(
        self,
        *,
        identity: str = "bot",
        runner: Callable[..., subprocess.CompletedProcess[str]] = subprocess.run,
        locks_dir: Path = LOCKS_DIR,
        timeout: int = 60,
    ) -> None:
        if identity not in ("bot", "user"):
            raise ValueError(f"identity 必须是 bot 或 user，收到：{identity!r}")
        self.identity = identity
        self.runner = runner
        self.locks_dir = locks_dir
        self.timeout = timeout

    def run(
        self,
        args: list[str],
        *,
        stdin_text: str | None = None,
        identity: str | None = None,
        add_format: bool = True,
    ) -> dict[str, Any]:
        as_id = identity or self.identity
        cmd = ["lark-cli", *args]
        if "--as" not in args:
            cmd.extend(["--as", as_id])
        if add_format and "--format" not in args:
            cmd.extend(["--format", "json"])

        env = os.environ.copy()
        env["LARKSUITE_CLI_NO_UPDATE_NOTIFIER"] = "1"
        env["LARKSUITE_CLI_NO_SKILLS_NOTIFIER"] = "1"

        proc = self.runner(
            cmd,
            input=stdin_text,
            capture_output=True,
            text=True,
            timeout=self.timeout,
            env=env,
        )

        combined_raw = proc.stdout if proc.stdout and proc.stdout.strip() else (proc.stderr or "")
        if proc.returncode != 0:
            try:
                env_obj = _extract_json_envelope(combined_raw)
                raise FeishuError(f"lark-cli 调用失败（{' '.join(args[:2])}）：{_format_error(env_obj, proc.stderr or '', proc.returncode)}")
            except FeishuError as exc:
                if "lark-cli 调用失败" in str(exc):
                    raise
                raise FeishuError(
                    f"lark-cli 退出码 {proc.returncode}（{' '.join(args[:2])}）：{(proc.stderr or proc.stdout or '').strip()[:300]}"
                ) from exc

        envelope = _extract_json_envelope(proc.stdout)
        if envelope.get("ok") is not True:
            raise FeishuError(f"lark-cli 返回 ok!=true（{' '.join(args[:2])}）：{_format_error(envelope, proc.stderr or '', proc.returncode)}")
        data = envelope.get("data")
        return data if isinstance(data, dict) else {"value": data}

    # --- Base / Bitable operations ---

    def list_tables(self, base_token: str) -> list[dict[str, Any]]:
        data = self.run(["base", "+table-list", "--base-token", base_token])
        return list(data.get("tables") or [])

    def create_table(self, base_token: str, name: str, fields: list[dict[str, Any]]) -> dict[str, Any]:
        with file_lock(f"feishu-base-{base_token}", locks_dir=self.locks_dir):
            return self.run(
                [
                    "base",
                    "+table-create",
                    "--base-token",
                    base_token,
                    "--name",
                    name,
                    "--fields",
                    json.dumps(fields, ensure_ascii=False),
                ]
            )

    def update_table(self, base_token: str, table_id: str, name: str) -> dict[str, Any]:
        with file_lock(f"feishu-table-{table_id}", locks_dir=self.locks_dir):
            return self.run(
                [
                    "base",
                    "+table-update",
                    "--base-token",
                    base_token,
                    "--table-id",
                    table_id,
                    "--name",
                    name,
                ]
            )

    def list_fields(self, base_token: str, table_id: str) -> list[dict[str, Any]]:
        data = self.run(["base", "+field-list", "--base-token", base_token, "--table-id", table_id])
        return list(data.get("fields") or [])

    def create_field(self, base_token: str, table_id: str, field_def: dict[str, Any]) -> dict[str, Any]:
        with file_lock(f"feishu-table-{table_id}", locks_dir=self.locks_dir):
            return self.run(
                [
                    "base",
                    "+field-create",
                    "--base-token",
                    base_token,
                    "--table-id",
                    table_id,
                    "--json",
                    json.dumps(field_def, ensure_ascii=False),
                ]
            )

    def update_field(self, base_token: str, table_id: str, field_id: str, field_def: dict[str, Any]) -> dict[str, Any]:
        with file_lock(f"feishu-table-{table_id}", locks_dir=self.locks_dir):
            return self.run(
                [
                    "base",
                    "+field-update",
                    "--base-token",
                    base_token,
                    "--table-id",
                    table_id,
                    "--field-id",
                    field_id,
                    "--json",
                    json.dumps(field_def, ensure_ascii=False),
                    "--yes",
                ]
            )

    def list_records(
        self,
        base_token: str,
        table_id: str,
        *,
        field_ids: list[str] | None = None,
        limit: int = 200,
    ) -> list[dict[str, Any]]:
        records: list[dict[str, Any]] = []
        offset = 0
        while True:
            args = [
                "base",
                "+record-list",
                "--base-token",
                base_token,
                "--table-id",
                table_id,
                "--limit",
                str(limit),
                "--offset",
                str(offset),
            ]
            for fid in field_ids or []:
                args.extend(["--field-id", fid])
            data = self.run(args)
            field_names = list(data.get("fields") or [])
            record_ids = list(data.get("record_id_list") or [])
            rows = list(data.get("data") or [])
            if len(record_ids) != len(rows):
                raise FeishuError(
                    f"记录行数不一致：record_id_list={len(record_ids)} vs data={len(rows)}"
                )
            for rec_id, row_values in zip(record_ids, rows):
                row_map: dict[str, Any] = {}
                for idx, col_name in enumerate(field_names):
                    row_map[col_name] = row_values[idx] if idx < len(row_values) else None
                records.append({"record_id": rec_id, "fields": row_map})
            if not data.get("has_more"):
                break
            if not rows:
                raise FeishuError("飞书分页返回 has_more=true 但当前页为空，已中止防死循环")
            offset += len(rows)
        return records

    def upsert_record(
        self,
        base_token: str,
        table_id: str,
        fields: dict[str, Any],
        *,
        record_id: str | None = None,
    ) -> dict[str, Any]:
        args = [
            "base",
            "+record-upsert",
            "--base-token",
            base_token,
            "--table-id",
            table_id,
            "--json",
            json.dumps(fields, ensure_ascii=False),
        ]
        if record_id:
            args.extend(["--record-id", record_id])
        with file_lock(f"feishu-table-{table_id}", locks_dir=self.locks_dir):
            return self.run(args)

    def delete_records(self, base_token: str, table_id: str, record_ids: list[str]) -> dict[str, Any]:
        if not record_ids:
            return {"deleted": 0}
        args = ["base", "+record-delete", "--base-token", base_token, "--table-id", table_id, "--yes"]
        for rec_id in record_ids:
            args.extend(["--record-id", rec_id])
        with file_lock(f"feishu-table-{table_id}", locks_dir=self.locks_dir):
            return self.run(args)

    # --- Wiki & Docs operations ---

    def list_wiki_members(self, space_id: str, *, identity: str | None = None) -> list[dict[str, Any]]:
        data = self.run(["wiki", "+member-list", "--space-id", space_id, "--page-all"], identity=identity)
        return list(data.get("members") or [])

    def add_wiki_member(
        self,
        space_id: str,
        *,
        member_type: str,
        member_id: str,
        member_role: str = "admin",
        identity: str = "user",
    ) -> dict[str, Any]:
        return self.run(
            [
                "wiki",
                "+member-add",
                "--space-id",
                space_id,
                "--member-type",
                member_type,
                "--member-id",
                member_id,
                "--member-role",
                member_role,
            ],
            identity=identity,
        )

    def list_wiki_children(
        self,
        space_id: str,
        parent_node_token: str,
        *,
        identity: str | None = None,
    ) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        page_token = ""
        while True:
            params: dict[str, Any] = {"space_id": space_id, "parent_node_token": parent_node_token, "page_size": 50}
            if page_token:
                params["page_token"] = page_token
            data = self.run(
                ["wiki", "nodes", "list", "--params", json.dumps(params, ensure_ascii=False)],
                identity=identity,
            )
            page_items = list(data.get("items") or [])
            items.extend(page_items)
            if not data.get("has_more"):
                break
            page_token = str(data.get("page_token") or "")
            if not page_token:
                raise FeishuError("wiki.nodes.list 返回 has_more=true 但缺少 page_token")
        return items

    def create_wiki_node(
        self,
        *,
        space_id: str,
        parent_node_token: str,
        title: str,
        obj_type: str = "docx",
        identity: str | None = None,
    ) -> dict[str, Any]:
        return self.run(
            [
                "wiki",
                "+node-create",
                "--space-id",
                space_id,
                "--parent-node-token",
                parent_node_token,
                "--title",
                title,
                "--obj-type",
                obj_type,
            ],
            identity=identity,
        )

    def fetch_doc_markdown(self, doc_token: str, *, identity: str | None = None) -> str:
        data = self.run(
            ["docs", "+fetch", "--doc", doc_token, "--doc-format", "markdown", "--detail", "simple"],
            identity=identity,
        )
        doc = data.get("document") or {}
        content = doc.get("content")
        if not isinstance(content, str):
            raise FeishuError(f"文档 {doc_token} 未返回正文 content")
        return content

    def overwrite_doc_markdown(
        self,
        doc_token: str,
        markdown: str,
        *,
        identity: str | None = None,
    ) -> dict[str, Any]:
        return self.run(
            [
                "docs",
                "+update",
                "--doc",
                doc_token,
                "--command",
                "overwrite",
                "--doc-format",
                "markdown",
                "--content",
                "-",
            ],
            stdin_text=markdown,
            identity=identity,
        )


def cell_text(value: Any) -> str:
    """Normalize a Bitable cell value returned by lark-cli into plain text."""
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, (int, float, bool)):
        return str(value)
    if isinstance(value, dict):
        for key in ("link", "text", "name", "url"):
            if isinstance(value.get(key), str) and value[key].strip():
                return value[key].strip()
        return json.dumps(value, ensure_ascii=False)
    if isinstance(value, list):
        parts = [cell_text(item) for item in value]
        return ", ".join(p for p in parts if p)
    return str(value).strip()


def cell_url(value: Any) -> str:
    """Extract a clean URL from a Bitable URL cell (unwrapping Feishu [text](url) format)."""
    if value is None:
        return ""
    if isinstance(value, dict):
        for key in ("link", "url"):
            if isinstance(value.get(key), str) and value[key].strip():
                return value[key].strip()
    raw = cell_text(value)
    match = _MARKDOWN_LINK_RE.fullmatch(raw)
    if match:
        return match.group(1).strip()
    return raw
