#!/usr/bin/env python3
"""Preflight and push a verified blog draft to /api/blog/drafts (status=待审核)."""
from __future__ import annotations

import argparse
import json
import mimetypes
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Callable

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from blog_insights import DEFAULT_SECRETS_PATH, load_draft_token
from blog_preflight import (
    REVIEW_TIME_RE,
    _default_link_checker,
    _has_explicit_pass,
    resolve_image_files,
    run_preflight,
)
from checklist import now_bj
from feishu_ops import LarkClient, cell_text, load_config
from locks import LOCKS_DIR, file_lock

ALLOWED_DRAFT_STATUSES = ("草稿", "待审核")


class DraftPushError(RuntimeError):
    """Raised when preflight fails or /api/blog/drafts rejects the upload."""


def encode_multipart_form_data(
    fields: list[tuple[str, str]],
    files: list[tuple[str, str, bytes, str]],
) -> tuple[bytes, str]:
    boundary = f"----SealosBlogOps{uuid.uuid4().hex}"
    parts: list[bytes] = []
    for name, value in fields:
        parts.append(f"--{boundary}\r\n".encode("utf-8"))
        parts.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode("utf-8"))
        parts.append(value.encode("utf-8"))
        parts.append(b"\r\n")
    for field_name, file_name, content, content_type in files:
        safe_name = file_name.replace('"', "_")
        parts.append(f"--{boundary}\r\n".encode("utf-8"))
        parts.append(
            f'Content-Disposition: form-data; name="{field_name}"; filename="{safe_name}"\r\n'.encode("utf-8")
        )
        parts.append(f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"))
        parts.append(content)
        parts.append(b"\r\n")
    parts.append(f"--{boundary}--\r\n".encode("utf-8"))
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def _guess_mime(path: Path) -> str:
    guessed, _ = mimetypes.guess_type(path.name)
    return guessed or "application/octet-stream"


def build_review_audit_summary(work_dir: Path, preflight: dict[str, Any]) -> str:
    """Build a compact human-readable audit & manual-verification summary for Feishu."""
    parts: list[str] = []

    claim_path = work_dir / "claim-check.md"
    if claim_path.is_file():
        claim_text = claim_path.read_text(encoding="utf-8")
        parts.append("事实核查:通过" if _has_explicit_pass(claim_text) else "事实核查:未通过")
    else:
        parts.append("事实核查:缺失")

    review_path = work_dir / "08-publish-review.md"
    if review_path.is_file():
        review_text = review_path.read_text(encoding="utf-8")
        verdict = "通过" if _has_explicit_pass(review_text) else "未通过"
        tm = REVIEW_TIME_RE.search(review_text)
        ts = tm.group(1).strip().strip("`*_") if tm else ""
        parts.append(f"独立审稿:{verdict}({ts})" if ts else f"独立审稿:{verdict}")
    else:
        parts.append("独立审稿:待执行")

    mv = preflight.get("manual_verification") or {}
    if mv.get("required") and not mv.get("verified"):
        items = list(mv.get("items") or [])
        formatted = "; ".join(f"{i}) {it}" for i, it in enumerate(items, 1))
        parts.append(f"需人工二次复核({len(items)}项，已拦自动发布): {formatted}")
    elif mv.get("required") and mv.get("verified"):
        parts.append(f"人工实操复核:已确认({mv.get('verified_by')})")
    else:
        parts.append("实操复核:无需")

    return "｜".join(parts)


def _sync_topic_after_draft_push(
    client: Any,
    cfg: dict[str, Any],
    topic_id: str,
    *,
    record_id: str,
    review_url: str,
    review_summary: str,
    locks_dir: Path,
) -> None:
    topics_cfg = (cfg.get("ops_space") or {}).get("topics_base") or {}
    base_token = topics_cfg.get("base_token")
    table_id = topics_cfg.get("table_id")
    if not (base_token and table_id):
        return
    with file_lock(f"topic-{topic_id}", blocking=True, locks_dir=locks_dir):
        rows = client.list_records(base_token, table_id)
        target = next((r for r in rows if cell_text((r.get("fields") or {}).get("选题编号")) == topic_id), None)
        if not target:
            raise DraftPushError(f"选题与内容管线中未找到选题编号：{topic_id}")
        patch: dict[str, Any] = {
            "关联博客RecordID": record_id,
            "博客审阅链接": review_url,
            "管线状态": "已进博客CMS",
            "更新日期": now_bj().date().isoformat(),
        }
        if review_summary:
            patch["审稿与复核记录"] = review_summary
        client.upsert_record(
            base_token,
            table_id,
            patch,
            record_id=target["record_id"],
        )


def push_blog_draft(
    work_dir: Path,
    *,
    cfg: dict[str, Any],
    draft_token: str,
    client: Any | None = None,
    record_id: str | None = None,
    topic_id: str | None = None,
    status: str = "待审核",
    cover_path: Path | None = None,
    check_links: bool = True,
    link_checker: Callable[[str], dict[str, Any]] = _default_link_checker,
    opener: Callable[..., Any] = urllib.request.urlopen,
    locks_dir: Path = LOCKS_DIR,
    timeout: int = 60,
) -> dict[str, Any]:
    if status not in ALLOWED_DRAFT_STATUSES:
        raise DraftPushError(f"草稿接口仅允许状态 {ALLOWED_DRAFT_STATUSES}，收到：{status!r}")

    site_base = cfg.get("site_base_url", "https://sealos.cn").rstrip("/")
    preflight = run_preflight(
        work_dir,
        check_links=check_links,
        require_publish_review=False,
        site_base_url=site_base,
        link_checker=link_checker,
    )
    if not preflight["ok"] or not preflight["meta"]:
        raise DraftPushError("预检未通过，拒绝推送草稿：\n- " + "\n- ".join(preflight["errors"]))

    meta = preflight["meta"]
    markdown = (work_dir / "06-draft-final.md").read_text(encoding="utf-8")
    payload: dict[str, Any] = {
        "title": str(meta["title"]).strip(),
        "slug": str(meta["slug"]).strip(),
        "category": str(meta["category"]).strip(),
        "tags": list(meta.get("tags") or []),
        "description": str(meta["description"]).strip(),
        "author": str(meta.get("author") or "Sealos 工程团队").strip(),
        "date": str(meta["date"]).strip(),
        "status": status,
        "featured": bool(meta.get("featured", False)),
        "faqs": list(meta.get("faqs") or []),
        "markdown": markdown,
    }

    files: list[tuple[str, str, bytes, str]] = []
    image_files, missing_imgs = resolve_image_files(work_dir, meta, preflight["image_keys"])
    if missing_imgs:
        raise DraftPushError(f"缺少正文图片文件：{', '.join(missing_imgs)}")
    for img_key, img_path in image_files.items():
        files.append((img_key, img_path.name, img_path.read_bytes(), _guess_mime(img_path)))

    effective_cover = cover_path
    if effective_cover is None and isinstance(meta.get("cover"), str) and meta["cover"].strip():
        raw_cover = Path(meta["cover"].strip())
        effective_cover = raw_cover if raw_cover.is_absolute() else (work_dir / raw_cover)
    if effective_cover is not None:
        if not effective_cover.is_file():
            raise DraftPushError(f"封面图片不存在：{effective_cover}")
        files.append(("cover", effective_cover.name, effective_cover.read_bytes(), _guess_mime(effective_cover)))

    body_bytes, content_type = encode_multipart_form_data(
        [("payload", json.dumps(payload, ensure_ascii=False))],
        files,
    )
    method = "PUT" if record_id else "POST"
    url = f"{site_base}/api/blog/drafts/{record_id}" if record_id else f"{site_base}/api/blog/drafts"
    req = urllib.request.Request(
        url,
        data=body_bytes,
        headers={
            "Authorization": f"Bearer {draft_token.strip()}",
            "Content-Type": content_type,
            "Accept": "application/json",
            "User-Agent": "sealos-blog-ops/1.0",
        },
        method=method,
    )
    try:
        with opener(req, timeout=timeout) as resp:
            raw_resp = resp.read().decode("utf-8", errors="replace")
            http_status = getattr(resp, "status", 200)
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")[:400]
        raise DraftPushError(f"{method} {url} 返回 HTTP {exc.code}：{err_body}") from exc
    except Exception as exc:
        raise DraftPushError(f"推送博客草稿失败：{type(exc).__name__}: {exc}") from exc

    if http_status not in (200, 201):
        raise DraftPushError(f"{method} {url} 返回非预期状态码 {http_status}：{raw_resp[:300]}")
    try:
        resp_data = json.loads(raw_resp)
    except json.JSONDecodeError as exc:
        raise DraftPushError(f"博客草稿接口返回非 JSON：{raw_resp[:200]}") from exc
    if not isinstance(resp_data, dict) or not resp_data.get("ok") or not resp_data.get("recordId"):
        raise DraftPushError(f"博客草稿接口返回异常：{raw_resp[:300]}")

    review_summary = build_review_audit_summary(work_dir, preflight)
    manual_verification = preflight.get("manual_verification") or {
        "required": False,
        "verified": True,
        "verified_by": "",
        "items": [],
    }
    cms_meta = {
        "recordId": resp_data["recordId"],
        "wikiNodeToken": resp_data.get("wikiNodeToken", ""),
        "docId": resp_data.get("docId", ""),
        "reviewUrl": resp_data.get("reviewUrl", ""),
        "status": resp_data.get("status", status),
        "slug": payload["slug"],
        "pushed_at": now_bj().isoformat(timespec="seconds"),
        "manual_verification": manual_verification,
        "review_summary": review_summary,
    }
    (work_dir / "cms-draft.json").write_text(
        json.dumps(cms_meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    effective_topic_id = topic_id or (str(meta.get("topic_id") or "").strip() or None)
    if effective_topic_id and client is not None:
        _sync_topic_after_draft_push(
            client,
            cfg,
            effective_topic_id,
            record_id=cms_meta["recordId"],
            review_url=cms_meta["reviewUrl"],
            review_summary=review_summary,
            locks_dir=locks_dir,
        )

    return cms_meta


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="执行机械预检并将终稿推送到飞书博客 CMS（待审核）")
    parser.add_argument("work_dir", help="文章工作目录")
    parser.add_argument("--record-id", help="可选：更新已有草稿记录（PUT /api/blog/drafts/<recordId>）")
    parser.add_argument("--topic-id", help="可选：回写选题与内容管线的选题编号（默认读 meta.json topic_id）")
    parser.add_argument("--status", choices=ALLOWED_DRAFT_STATUSES, default="待审核")
    parser.add_argument("--cover", help="可选：封面图路径")
    parser.add_argument("--no-link-check", action="store_true", help="跳过站内链接 HTTP 200 实测")
    parser.add_argument("--owner", help="BLOG_DRAFT_KEYS 中的指定 owner")
    parser.add_argument("--secrets-file", default=str(DEFAULT_SECRETS_PATH), help="本地密钥文件路径")
    parser.add_argument("--as", dest="identity", help="覆盖飞书身份 bot/user")
    args = parser.parse_args(argv)

    cfg = load_config()
    token = load_draft_token(secrets_path=Path(args.secrets_file), owner=args.owner)
    identity = args.identity or cfg.get("runtime_identity") or "bot"
    client = LarkClient(identity=identity)
    result = push_blog_draft(
        Path(args.work_dir),
        cfg=cfg,
        draft_token=token,
        client=client,
        record_id=args.record_id,
        topic_id=args.topic_id,
        status=args.status,
        cover_path=Path(args.cover) if args.cover else None,
        check_links=not args.no_link_check,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    mv = result.get("manual_verification") or {}
    if mv.get("required") and not mv.get("verified"):
        items_text = "；".join(mv.get("items") or [])
        print(
            f"[MANUAL_VERIFY_REQUIRED] 本篇含未实测实操步骤，已停在「待审核」并禁止自动发布，请人工二次复核：{items_text}",
            file=sys.stderr,
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
