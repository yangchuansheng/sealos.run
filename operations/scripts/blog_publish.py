#!/usr/bin/env python3
"""Four-gate enforced auto-publish & 90s live verification for Sealos Feishu Blog CMS."""
from __future__ import annotations

import argparse
import html
import json
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any, Callable

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from blog_preflight import _default_link_checker, run_preflight
from checklist import now_bj
from feishu_ops import LarkClient, cell_text, load_config
from locks import LOCKS_DIR, file_lock


class PublishGateError(RuntimeError):
    """Raised when one of the four mandatory publish gates is not satisfied."""


class PublishFailedError(RuntimeError):
    """Raised when Feishu Blog CMS transitions the record to 发布失败."""


class PublishTimeoutError(RuntimeError):
    """Raised when live publish verification does not succeed within the timeout window."""


def _default_page_fetcher(url: str, timeout: int = 20) -> dict[str, Any]:
    req = urllib.request.Request(url, headers={"User-Agent": "sealos-blog-ops-verify/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read(256 * 1024).decode("utf-8", errors="replace")
            return {"url": url, "status": resp.status, "body": body}
    except urllib.error.HTTPError as exc:
        return {"url": url, "status": exc.code, "body": ""}
    except Exception as exc:
        return {"url": url, "status": 0, "body": "", "error": f"{type(exc).__name__}: {exc}"}


def _load_cms_draft(work_dir: Path) -> dict[str, Any] | None:
    cms_file = work_dir / "cms-draft.json"
    if not cms_file.is_file():
        return None
    data = json.loads(cms_file.read_text(encoding="utf-8"))
    return data if isinstance(data, dict) else None


def _resolve_record_id(
    meta: dict[str, Any],
    cms_draft: dict[str, Any] | None,
    explicit_record_id: str | None,
) -> str:
    if explicit_record_id and explicit_record_id.strip():
        return explicit_record_id.strip()
    if cms_draft and str(cms_draft.get("recordId") or "").strip():
        return str(cms_draft["recordId"]).strip()
    if str(meta.get("record_id") or "").strip():
        return str(meta["record_id"]).strip()
    return ""


def _update_topic_row(
    client: Any,
    cfg: dict[str, Any],
    topic_id: str | None,
    patch: dict[str, Any],
    *,
    locks_dir: Path,
) -> None:
    if not topic_id:
        return
    topics_cfg = (cfg.get("ops_space") or {}).get("topics_base") or {}
    base_token = topics_cfg.get("base_token")
    table_id = topics_cfg.get("table_id")
    if not (base_token and table_id):
        return
    with file_lock(f"topic-{topic_id}", blocking=True, locks_dir=locks_dir):
        rows = client.list_records(base_token, table_id)
        target = next((r for r in rows if cell_text((r.get("fields") or {}).get("选题编号")) == topic_id), None)
        if not target:
            return
        full_patch = dict(patch)
        full_patch["更新日期"] = now_bj().date().isoformat()
        client.upsert_record(base_token, table_id, full_patch, record_id=target["record_id"])


def publish_blog_post(
    work_dir: Path,
    *,
    client: Any,
    cfg: dict[str, Any],
    record_id: str | None = None,
    topic_id: str | None = None,
    check_links: bool = True,
    timeout_sec: int = 90,
    interval_sec: int = 5,
    now_utc: datetime | None = None,
    link_checker: Callable[[str], dict[str, Any]] = _default_link_checker,
    page_fetcher: Callable[[str], dict[str, Any]] = _default_page_fetcher,
    sleep_fn: Callable[[float], None] = time.sleep,
    monotonic_fn: Callable[[], float] = time.monotonic,
    locks_dir: Path = LOCKS_DIR,
) -> dict[str, Any]:
    site_base = cfg.get("site_base_url", "https://sealos.cn").rstrip("/")

    # Gates 1, 2, 3: claim-check + <=72h fresh independent review + mechanical preflight
    preflight = run_preflight(
        work_dir,
        check_links=check_links,
        require_publish_review=True,
        now_utc=now_utc,
        site_base_url=site_base,
        link_checker=link_checker,
    )
    if not preflight["ok"] or not preflight["meta"]:
        raise PublishGateError("未通过四道发布门禁，拒绝切「待发布」：\n- " + "\n- ".join(preflight["errors"]))

    meta = preflight["meta"]
    cms_draft = _load_cms_draft(work_dir)
    effective_record_id = _resolve_record_id(meta, cms_draft, record_id)
    if not effective_record_id:
        raise PublishGateError("缺少博客 CMS recordId（未找到 cms-draft.json 或 --record-id），拒绝发布")

    cms_cfg = cfg.get("blog_cms") or {}
    cms_base = cms_cfg.get("index_base_token")
    cms_table = cms_cfg.get("index_table_id")
    if not (cms_base and cms_table):
        raise PublishGateError("operations/config/feishu.json 缺少 blog_cms 索引表配置")

    effective_topic_id = topic_id or (str(meta.get("topic_id") or "").strip() or None)
    slug = str(meta["slug"]).strip()
    title = str(meta["title"]).strip()
    live_url = f"{site_base}/blog/{slug}"

    # Pre-flip safety gate: verify cms-draft.json binding & live CMS record slug/status BEFORE mutating Feishu
    draft_matches_record = bool(
        cms_draft and str(cms_draft.get("recordId") or "").strip() == effective_record_id
    )
    if draft_matches_record and cms_draft is not None:
        draft_slug = str(cms_draft.get("slug") or "").strip()
        if draft_slug and draft_slug != slug:
            raise PublishGateError(
                f"cms-draft.json 的 slug（{draft_slug!r}）与 meta.json（{slug!r}）不一致，拒绝发布"
            )

    pre_rows = client.list_records(cms_base, cms_table)
    pre_rec = next((r for r in pre_rows if r.get("record_id") == effective_record_id), None)
    if not pre_rec:
        raise PublishGateError(f"博客索引表中未找到目标记录：{effective_record_id}，拒绝发布")
    pre_fields = pre_rec.get("fields") or {}
    cms_slug = cell_text(pre_fields.get("Slug"))
    if cms_slug != slug:
        raise PublishGateError(
            f"博客 CMS 记录 {effective_record_id} 的 Slug（{cms_slug!r}）与 meta.json（{slug!r}）不一致，拒绝发布"
        )
    cms_status = cell_text(pre_fields.get("发布状态"))
    if cms_status != "待审核":
        raise PublishGateError(
            f"博客 CMS 记录 {effective_record_id} 当前状态为「{cms_status or '空'}」（期望「待审核」），拒绝切待发布"
        )
    if draft_matches_record and cms_draft is not None:
        draft_wiki_token = str(cms_draft.get("wikiNodeToken") or "").strip()
        cms_wiki_token = cell_text(pre_fields.get("Wiki节点Token"))
        if draft_wiki_token and cms_wiki_token and draft_wiki_token != cms_wiki_token:
            raise PublishGateError(
                f"博客 CMS 记录 {effective_record_id} 的 Wiki节点Token（{cms_wiki_token!r}）与 cms-draft.json（{draft_wiki_token!r}）不一致，拒绝发布"
            )

    # Gate 4a: Flip Feishu Blog CMS index status to 待发布
    client.upsert_record(cms_base, cms_table, {"发布状态": "待发布"}, record_id=effective_record_id)

    # Gate 4b: Poll up to timeout_sec for CMS 已发布 + live HTTP 200 with title
    start_ts = monotonic_fn()
    last_cms_status = "待发布"
    last_http_status = 0

    while True:
        cms_rows = client.list_records(cms_base, cms_table)
        rec = next((r for r in cms_rows if r.get("record_id") == effective_record_id), None)
        if not rec:
            raise PublishFailedError(f"博客索引表中未找到记录：{effective_record_id}")
        fields = rec.get("fields") or {}
        last_cms_status = cell_text(fields.get("发布状态"))
        sync_note = cell_text(fields.get("同步状态说明"))

        if last_cms_status == "发布失败":
            reason = f"博客发布失败（{effective_record_id}）：{sync_note or '同步状态说明为空'}"
            _update_topic_row(
                client,
                cfg,
                effective_topic_id,
                {"管线状态": "阻塞", "阻塞原因与备注": reason},
                locks_dir=locks_dir,
            )
            raise PublishFailedError(reason)

        if last_cms_status == "已发布":
            page = page_fetcher(live_url)
            last_http_status = int(page.get("status") or 0)
            body = str(page.get("body") or "")
            if last_http_status == 200 and (title in body or title in html.unescape(body)):
                _update_topic_row(
                    client,
                    cfg,
                    effective_topic_id,
                    {
                        "管线状态": "已发布",
                        "关联博客RecordID": effective_record_id,
                        "博客审阅链接": live_url,
                    },
                    locks_dir=locks_dir,
                )
                return {
                    "ok": True,
                    "record_id": effective_record_id,
                    "slug": slug,
                    "url": live_url,
                    "status": "已发布",
                    "topic_id": effective_topic_id,
                }

        elapsed = monotonic_fn() - start_ts
        remaining = timeout_sec - elapsed
        if remaining <= 0:
            break
        sleep_fn(min(interval_sec, remaining))

    timeout_msg = (
        f"发布核验超时（{timeout_sec}s）：record={effective_record_id}，"
        f"CMS 状态={last_cms_status}，页面 {live_url} HTTP={last_http_status}"
    )
    _update_topic_row(
        client,
        cfg,
        effective_topic_id,
        {"管线状态": "阻塞", "阻塞原因与备注": timeout_msg},
        locks_dir=locks_dir,
    )
    raise PublishTimeoutError(timeout_msg)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="四门禁校验 → 切飞书博客索引表待发布 → 90s 线上 HTTP 200 核验")
    parser.add_argument("work_dir", help="文章工作目录（含 meta.json、06-draft-final.md、claim-check.md、08-publish-review.md）")
    parser.add_argument("--record-id", help="博客索引表 record_id（默认读取 work_dir/cms-draft.json）")
    parser.add_argument("--topic-id", help="选题与内容管线选题编号（默认读取 meta.json topic_id）")
    parser.add_argument("--timeout", type=int, default=90, help="发布核验超时秒数（默认 90）")
    parser.add_argument("--interval", type=int, default=5, help="轮询间隔秒数（默认 5）")
    parser.add_argument("--no-link-check", action="store_true", help="跳过正文站内链接 HTTP 200 检查")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    args = parser.parse_args(argv)

    cfg = load_config()
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)
    result = publish_blog_post(
        Path(args.work_dir),
        client=client,
        cfg=cfg,
        record_id=args.record_id,
        topic_id=args.topic_id,
        check_links=not args.no_link_check,
        timeout_sec=args.timeout,
        interval_sec=args.interval,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
