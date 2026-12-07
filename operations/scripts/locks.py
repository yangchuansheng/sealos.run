"""Single-host file locking and atomic JSON state persistence for Sealos ops."""
from __future__ import annotations

import contextlib
import fcntl
import json
import os
import re
import tempfile
from pathlib import Path
from typing import Any, Callable, Iterator

OPS_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = OPS_ROOT.parent
DATA_DIR = OPS_ROOT / "data"
WORK_DIR = OPS_ROOT / "work"
LOCKS_DIR = DATA_DIR / ".locks"
STATE_PATH = DATA_DIR / "ops-state.json"
HEALTH_DIR = DATA_DIR / "health"
HEALTH_LATEST_PATH = HEALTH_DIR / "latest.json"
INSIGHTS_DIR = DATA_DIR / "insights"
PATROL_HEARTBEAT_PATH = Path("/tmp/sealos-ops-patrol.heartbeat")


class LockBusyError(RuntimeError):
    """Raised when a non-blocking exclusive lock is already held."""


def _safe_lock_name(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", name).strip("_")
    if not cleaned:
        raise ValueError(f"invalid lock name: {name!r}")
    return cleaned


@contextlib.contextmanager
def file_lock(
    name: str,
    *,
    blocking: bool = True,
    locks_dir: Path = LOCKS_DIR,
) -> Iterator[Path]:
    """Acquire an exclusive advisory flock under locks_dir."""
    locks_dir.mkdir(parents=True, exist_ok=True)
    lock_path = locks_dir / f"{_safe_lock_name(name)}.lock"
    fd = os.open(str(lock_path), os.O_CREAT | os.O_RDWR, 0o600)
    flags = fcntl.LOCK_EX if blocking else (fcntl.LOCK_EX | fcntl.LOCK_NB)
    try:
        try:
            fcntl.flock(fd, flags)
        except BlockingIOError as exc:
            raise LockBusyError(f"锁已被占用：{lock_path.name}") from exc
        yield lock_path
    finally:
        try:
            fcntl.flock(fd, fcntl.LOCK_UN)
        finally:
            os.close(fd)


def load_ops_state(path: Path = STATE_PATH) -> dict[str, Any]:
    if not path.exists():
        return {}
    raw = path.read_text(encoding="utf-8").strip()
    if not raw:
        return {}
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError(f"ops state must be a JSON object: {path}")
    return data


def atomic_write_json(
    path: Path,
    data: Any,
    *,
    indent: int = 2,
    sort_keys: bool = True,
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}-", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, indent=indent, sort_keys=sort_keys)
            fh.write("\n")
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def save_ops_state(state: dict[str, Any], path: Path = STATE_PATH) -> None:
    atomic_write_json(path, state, indent=2, sort_keys=True)


def mutate_ops_state(
    mutator: Callable[[dict[str, Any]], Any],
    *,
    path: Path = STATE_PATH,
    locks_dir: Path = LOCKS_DIR,
) -> dict[str, Any]:
    """Perform an atomic locked read-modify-write on ops-state.json."""
    with file_lock("ops-state", blocking=True, locks_dir=locks_dir):
        state = load_ops_state(path)
        mutator(state)
        save_ops_state(state, path)
        return state
