#!/usr/bin/env python3
"""Check live Sealos blog, blog sitemap, and Feishu ops table reachability."""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Callable

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from checklist import now_bj
from feishu_ops import FeishuError, LarkClient, load_config
from locks import HEALTH_DIR, HEALTH_LATEST_PATH, atomic_write_json


def _default_http_check(url: str, timeout: int = 15) -> dict[str, Any]:
    req = urllib.request.Request(url, headers={"User-Agent": "sealos-blog-ops-health/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body_preview = resp.read(2048).decode("utf-8", errors="replace")
            return {"url": url, "ok": resp.status == 200, "status": resp.status, "bytes_sample": len(body_preview)}
    except urllib.error.HTTPError as exc:
        return {"url": url, "ok": False, "status": exc.code, "error": str(exc)}
    except Exception as exc:
        return {"url": url, "ok": False, "status": 0, "error": f"{type(exc).__name__}: {exc}"}


def run_health_check(
    client: Any,
    cfg: dict[str, Any],
    *,
    http_checker: Callable[[str], dict[str, Any]] = _default_http_check,
    health_dir: Path = HEALTH_DIR,
    latest_path: Path = HEALTH_LATEST_PATH,
) -> dict[str, Any]:
    site_base = cfg.get("site_base_url", "https://sealos.cn").rstrip("/")
    blog_res = http_checker(f"{site_base}/blog")
    sitemap_res = http_checker(f"{site_base}/blog/sitemap.xml")

    tb = cfg["ops_space"]["tasks_base"]
    try:
        jobs = client.list_records(tb["base_token"], tb["jobs_table_id"])
        feishu_res: dict[str, Any] = {"ok": True, "jobs_count": len(jobs)}
    except (FeishuError, Exception) as exc:
        feishu_res = {"ok": False, "error": str(exc)}

    now = now_bj()
    overall_ok = bool(blog_res["ok"] and sitemap_res["ok"] and feishu_res["ok"])
    report = {
        "checked_at": now.isoformat(timespec="seconds"),
        "ok": overall_ok,
        "verdict": "healthy" if overall_ok else "unhealthy",
        "checks": {
            "blog_index": blog_res,
            "blog_sitemap": sitemap_res,
            "feishu_tasks_table": feishu_res,
        },
    }

    health_dir.mkdir(parents=True, exist_ok=True)
    dated_path = health_dir / f"{now.date().isoformat()}.jsonl"
    with dated_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(report, ensure_ascii=False) + "\n")
    atomic_write_json(latest_path, report, indent=2, sort_keys=False)
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="检查 Sealos 博客线上与飞书任务表健康状态")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    args = parser.parse_args(argv)

    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)
    report = run_health_check(client, cfg)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
