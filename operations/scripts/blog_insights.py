#!/usr/bin/env python3
"""Fetch live blog insights from GET /api/blog/insights and persist daily snapshot."""
from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path
from typing import Any, Callable, Mapping

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from checklist import now_bj
from feishu_ops import load_config
from locks import INSIGHTS_DIR

DEFAULT_SECRETS_PATH = Path.home() / ".sealos-blog-preview" / "prod-blog-secrets.txt"


class BlogAuthError(RuntimeError):
    """Raised when BLOG_DRAFT_KEYS / BLOG_DRAFT_TOKEN is missing or invalid."""


class BlogPipelineError(RuntimeError):
    """Raised when blog API requests fail or return invalid payloads."""


def _strip_quotes(raw: str) -> str:
    val = raw.strip()
    if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
        return val[1:-1].strip()
    return val


def _parse_secrets_file(path: Path) -> dict[str, str]:
    parsed: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if stripped.startswith("export "):
            stripped = stripped[len("export ") :].strip()
        if "=" not in stripped:
            continue
        key, val = stripped.split("=", 1)
        key = key.strip()
        if key:
            parsed[key] = _strip_quotes(val)
    return parsed


def parse_draft_keys(raw: str) -> list[tuple[str, str]]:
    """Mirror libs/blog/auth.ts parseDraftKeys: comma-separated owner:token pairs."""
    entries: list[tuple[str, str]] = []
    for part in raw.split(","):
        trimmed = part.strip()
        if not trimmed or ":" not in trimmed:
            continue
        owner, token = trimmed.split(":", 1)
        owner = owner.strip()
        token = token.strip()
        if owner and token:
            entries.append((owner, token))
    return entries


def _select_from_draft_keys(raw: str, owner: str | None) -> str:
    entries = parse_draft_keys(raw)
    if not entries:
        raise BlogAuthError("BLOG_DRAFT_KEYS 格式无效（期望 owner:token，逗号分隔）")
    if owner:
        for entry_owner, token in entries:
            if entry_owner == owner:
                return token
        raise BlogAuthError(f"BLOG_DRAFT_KEYS 中未找到指定 owner：{owner}")
    return entries[0][1]


def load_draft_token(
    *,
    secrets_path: Path = DEFAULT_SECRETS_PATH,
    owner: str | None = None,
    env: Mapping[str, str] | None = None,
) -> str:
    """Resolve Bearer token for /api/blog/{insights,drafts}; fail closed, never leak token."""
    source_env = os.environ if env is None else env

    if owner is None:
        direct_tok = (source_env.get("BLOG_DRAFT_TOKEN") or "").strip()
        if direct_tok:
            return direct_tok

    env_keys = (source_env.get("BLOG_DRAFT_KEYS") or "").strip()
    if env_keys:
        return _select_from_draft_keys(env_keys, owner)

    if secrets_path.is_file():
        file_vars = _parse_secrets_file(secrets_path)
        if owner is None and file_vars.get("BLOG_DRAFT_TOKEN"):
            return file_vars["BLOG_DRAFT_TOKEN"]
        if file_vars.get("BLOG_DRAFT_KEYS"):
            return _select_from_draft_keys(file_vars["BLOG_DRAFT_KEYS"], owner)

    raise BlogAuthError(
        f"缺少 BLOG_DRAFT_KEYS（未在环境变量或 {secrets_path} 中找到有效凭据），严格中止"
    )


def fetch_insights(
    base_url: str,
    draft_key: str,
    *,
    status: str | None = None,
    category: str | None = None,
    sort: str = "views_desc",
    opener: Callable[..., Any] = urllib.request.urlopen,
    timeout: int = 30,
) -> dict[str, Any]:
    if not draft_key.strip():
        raise BlogAuthError("draft_key 不能为空")
    params: dict[str, str] = {"sort": sort}
    if status:
        params["status"] = status
    if category:
        params["category"] = category
    url = f"{base_url.rstrip('/')}/api/blog/insights?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {draft_key.strip()}",
            "Accept": "application/json",
            "User-Agent": "sealos-blog-ops/1.0",
        },
        method="GET",
    )
    try:
        with opener(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            code = getattr(resp, "status", 200)
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:300]
        raise BlogPipelineError(f"GET /api/blog/insights 返回 HTTP {exc.code}：{body}") from exc
    except Exception as exc:
        raise BlogPipelineError(f"请求 /api/blog/insights 失败：{type(exc).__name__}: {exc}") from exc

    if code != 200:
        raise BlogPipelineError(f"GET /api/blog/insights 返回非 200 状态码：{code}")
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise BlogPipelineError(f"/api/blog/insights 返回非 JSON：{raw[:200]}") from exc
    if not isinstance(payload, dict) or not isinstance(payload.get("items"), list):
        raise BlogPipelineError("/api/blog/insights 返回结构缺少 items 数组")
    return payload


def save_insights_snapshot(
    payload: dict[str, Any],
    *,
    day: date | None = None,
    insights_dir: Path = INSIGHTS_DIR,
) -> Path:
    now = now_bj()
    target_day = day or now.date()
    insights_dir.mkdir(parents=True, exist_ok=True)
    out_path = insights_dir / f"{target_day.isoformat()}.json"
    record = {
        "fetched_at": now.isoformat(timespec="seconds"),
        "date": target_day.isoformat(),
        "total": int(payload.get("total", len(payload.get("items") or []))),
        "items": payload.get("items") or [],
    }
    fd, tmp_name = tempfile.mkstemp(prefix=".insights-", suffix=".tmp", dir=str(insights_dir))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(record, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, out_path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise
    return out_path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="拉取 Sealos 站内博客浏览与目录快照")
    parser.add_argument("--date", help="快照日期 YYYY-MM-DD（默认今日北京时间）")
    parser.add_argument("--status", help="按发布状态筛选（如 已发布）")
    parser.add_argument("--category", help="按分类筛选")
    parser.add_argument("--sort", choices=("views_desc", "date_desc"), default="views_desc")
    parser.add_argument("--owner", help="BLOG_DRAFT_KEYS 中的指定 owner")
    parser.add_argument("--secrets-file", default=str(DEFAULT_SECRETS_PATH), help="本地密钥文件路径")
    args = parser.parse_args(argv)

    cfg = load_config()
    base_url = cfg.get("site_base_url", "https://sealos.cn")
    token = load_draft_token(secrets_path=Path(args.secrets_file), owner=args.owner)
    data = fetch_insights(base_url, token, status=args.status, category=args.category, sort=args.sort)
    target_day = date.fromisoformat(args.date) if args.date else None
    out_path = save_insights_snapshot(data, day=target_day)
    print(f"已落盘 {out_path}（共 {data.get('total', len(data.get('items', [])))} 篇文章）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
